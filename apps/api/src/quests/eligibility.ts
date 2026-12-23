// The trust gate: what may be offered as a quest or a lead at all. Pure functions, so the
// rules are testable without a database; quests.service wires them in (rank() for the
// rules that don't depend on the clock, today() for e and i, which do).
//
//   a) Overture confidence at least MIN_CONFIDENCE.
//   b) Not in a blocked category (medical, adult, worship, schools, government, residential,
//      day care, funeral, courts and jails, gambling).
//   c) Not a duplicate of a better-confidence place with the same name within 50 m.
//   d) Not a place whose name says it is a trade or service business while its category says
//      leisure (a plumber filed as a hobby shop): the name contradicts the category.
//   e) Not a place whose hand-verified hours say it will be closed when the walk there ends
//      (behind a flag). Unverified and unknown hours are still offered.
//   f) Not a one-off or yearly event: on the reviewed list (event-places.ts), or named like one.
//   g) Not closed for good, not a label, and not a service whose name gives it away, such as a
//      nutrition club filed as a tea room (blocked-places.ts).
//   h) Not a listing with only Overture's default score, unless it was checked by hand.
//   i) Not a community garden from November to March. In season, a lead; the day's quest only
//      with hours checked by hand (gardens.ts).
//
// The gate never revokes a quest the user already has: it decides what gets offered next.

import { createHash } from 'node:crypto';
import { stateAt, type Schedule } from '../hours/schedule';
import {
  CHECKED_OPEN,
  CLOSED_FOR_NOW,
  CLOSED_PLACES,
  JUNK_NAME_TERMS,
  JUNK_NAME_TERMS_UNLESS_VENUE,
  NOT_PLACES,
} from './blocked-places';
import { HOLIDAY_MARKETS, NOT_EVENTS, YEARLY_EVENTS } from './event-places';
import { COMMUNITY_GARDENS } from './gardens';
import { haversineM } from './geo';
import { KINDS } from './kinds';

// --- a) confidence ----------------------------------------------------------------

// Chosen from data/nyc.parquet (566k Overture places, 80k of them in categories the
// taxonomy loads): of the loaded places 9.7% score below 0.7, and they sit on two
// round values (0.55 and 0.65) that are Overture's low-evidence confidences; just above
// them are the 0.75 and 0.77 masses, which are kept. 0.8 would cost 20% of coverage.
export const DEFAULT_MIN_CONFIDENCE = 0.7;
export const MIN_CONFIDENCE_FLOOR = 0.5; // ingest already drops everything below it

// QUEST_MIN_CONFIDENCE overrides it, for tuning without a deploy. Invalid values throw
// at start, like a bad QUEST_WEIGHTS: a silently ignored typo would leave the gate at a
// threshold nobody chose.
export function minConfidenceFromEnv(raw = process.env.QUEST_MIN_CONFIDENCE): number {
  if (raw === undefined || raw.trim() === '') return DEFAULT_MIN_CONFIDENCE;
  const v = Number(raw);
  if (!Number.isFinite(v) || v < MIN_CONFIDENCE_FLOOR || v > 1) {
    throw new Error(`QUEST_MIN_CONFIDENCE must be a number in [${MIN_CONFIDENCE_FLOOR}, 1], got ${JSON.stringify(raw)}`);
  }
  return v;
}

export const MIN_CONFIDENCE = minConfidenceFromEnv();

// places.confidence is a Postgres `real` (float32): 0.7 is stored as 0.699999988..., which
// is below the double 0.7. So both sides are compared as float32, the way Postgres
// compares `confidence >= $n::real` in the candidates query. This is the one place the
// comparison is written in TypeScript. A place exactly at the threshold passes.
export function meetsConfidence(confidence: number, min: number = MIN_CONFIDENCE): boolean {
  return Math.fround(confidence) >= Math.fround(min);
}

// --- b) categories ----------------------------------------------------------------

// Overture taxonomy names (release 2026-09-23.1, as in places.categories: the whole
// hierarchy, root first). A place is blocked when ANY element of its hierarchy is in
// here, so a root or a mid-level name blocks everything below it. They are matched whole
// (never as substrings: "adult_education_center" is not adult content) and case-insensitively.
//
// Not blocked on purpose: the `education` root itself, because libraries live at
// education > library; and community_and_government's parks, plazas, fountains and
// community centers, charities, and cemeteries/memorials (cultural_and_historic).
// Also kept: places visitors stay in. bed_and_breakfast, inn, hostel and the rest of
// `lodging` pass, and so does `private_lodging` (holiday rentals and guest houses, which
// are hosted for visitors, not homes). Attractions on a campus (museums, galleries,
// theaters, libraries) pass too: in the data they never carry college_university in
// their hierarchy, which is only ever education > place_of_learning > college_university
// (> a school of it), so a place that is itself a college stays blocked and its museum doesn't.
export const BLOCKED_CATEGORY_GROUPS = {
  // health_care is the whole tree: hospitals, clinics, dental, pharmacies' care side,
  // mental health, cannabis clinics...
  // Retail pharmacies and drugstores too (shopping > ... > pharmacy, drugstore): the
  // fragrance tag's "apothecary" keyword pulled chain pharmacies into decks. Medical spas
  // are clinics that sell treatments.
  medical: ['health_care', 'hospital', 'medical_research_institute', 'pharmacy_and_drug_store', 'pharmacy', 'drugstore', 'medical_spa'],
  // Nightlife and shops that sell sex.
  adult: ['adult_entertainment_venue', 'strip_club', 'adult_store'],
  // Every Overture worship type is a child of place_of_worship; the list is the type and
  // its children as they occur, so a hierarchy cut short still matches.
  worship: [
    'place_of_worship',
    'anglican_or_episcopal_place_of_worship',
    'baptist_place_of_worship',
    'buddhist_place_of_worship',
    'christian_place_of_worship',
    'eastern_orthodox_place_of_worship',
    'greek_orthodox_place_of_worship',
    'hindu_place_of_worship',
    'jehovahs_witness_place_of_worship',
    'jewish_place_of_worship',
    'lutheran_place_of_worship',
    'methodist_place_of_worship',
    'muslim_place_of_worship',
    'pentecostal_place_of_worship',
    'protestant_place_of_worship',
    'restorationist_place_of_worship',
    'roman_catholic_place_of_worship',
    'russian_orthodox_place_of_worship',
    'sikh_place_of_worship',
    'religious_organization',
    'monastery',
    'seminary',
  ],
  // place_of_learning is every school, college, art/music/driving school and adult
  // education center; the others are campus buildings, tutoring and the education offices.
  schools: [
    'place_of_learning',
    'school',
    'specialty_school',
    'college_university',
    'religious_school',
    'educational_facility',
    'educational_service',
    'education_office',
  ],
  // Offices and utilities of the state: not parks, plazas or community centers.
  government: ['government_office', 'public_safety_service', 'military_site', 'public_utility'],
  // Homes, and the businesses that sell or manage them.
  residential: [
    'real_estate_service',
    'housing_or_property_service',
    'apartment',
    'condominium',
    'housing_cooperative',
    'mobile_home_park',
    'low_income_housing',
    'university_housing',
    'senior_living_facility',
    'retirement_home',
    'assisted_living_facility',
    'service_apartment',
    'housing_authority',
    'homeless_shelter',
  ],
  // Children's day care, child care and preschools (services_and_business > family_service >
  // child_care_and_day_care > day_care_preschool; preschool is education > ... > school >
  // preschool, already under `schools`, and is listed here too so a cut-short hierarchy matches).
  day_care: ['child_care_and_day_care', 'day_care_preschool', 'preschool'],
  // Funeral homes, funeral services, mortuaries and crematoria (funeral_service is the parent
  // of cremation_service in Overture, which has no separate mortuary type). Cemeteries are NOT
  // here: cultural_and_historic > memorial_site > cemetery stays allowed. A pet crematorium is
  // a crematorium, and its parent name says cemetery too, so it is listed by its whole name.
  funeral: ['funeral_service', 'cremation_service', 'pet_cemetery_and_crematorium_service'],
  // Courthouses, jails and prisons. Overture files all of them under government_office and
  // public_safety_service, which the `government` group already blocks; these names keep
  // them blocked if the hierarchy is ever cut short or the parents change.
  courts_and_jails: ['courthouse', 'jail_or_prison', 'juvenile_detention_center'],
  // Gambling venues: casinos, betting centers (sportsbooks) and bingo halls. Not the whole
  // arts_and_entertainment > gaming_venue parent, which also holds arcades and escape rooms,
  // and not lottery_vendor, which is mostly newsstands and candy shops that sell tickets.
  gambling: ['casino', 'betting_center', 'bingo_hall'],
  // Not destinations: restrooms and park field houses (every public_bath_house in the
  // 2026-09 extract, 64 at confidence >= 0.7, 58 of them named "Public Restroom"; real
  // banyas and bathhouses are filed as spa), parking, towing and car repair (the late-night
  // tag's "24 hour" keyword and waterfront's "pier" pulled in impound lots and tow yards).
  // Salvage yards, junk haulers and recycling centers too: Overture files junkyard under
  // shopping > second_hand_store, so auto wreckers were offered as thrift. Only the junkyard
  // leaf: second_hand_store itself and its other children stay.
  facilities: [
    'public_bath_house', 'public_restroom', 'parking', 'towing_service', 'automotive_service',
    'junkyard', 'recycling_center', 'junk_removal_and_hauling',
  ],
  // Age-restricted or a bad first impression, and none of them a quest: tobacco, smoke and
  // vape shops and dispensaries (the candy tag's keyword matched "Candy & Smoke Shop"),
  // pawn shops (filed as second-hand, so offered as thrift) and bail bonds.
  restricted_retail: ['tobacco_shop', 'smoke_and_vape_store', 'cannabis_dispensary', 'pawn_shop', 'bail_bonds_service', 'liquor_store', 'shooting_range'],
} as const;

export type BlockedGroup = keyof typeof BLOCKED_CATEGORY_GROUPS;

const BLOCKED_BY_NAME = new Map<string, BlockedGroup>(
  (Object.entries(BLOCKED_CATEGORY_GROUPS) as [BlockedGroup, readonly string[]][]).flatMap(([group, names]) =>
    names.map((n) => [n.toLowerCase(), group] as const),
  ),
);

/** The same names, lowercase: the one list the candidates query is given (no second copy to drift). */
export const BLOCKED_CATEGORIES: readonly string[] = [...BLOCKED_BY_NAME.keys()];

// Stable source IDs from data/nyc.parquet; local bigint IDs vary between imports.
// These venues override only the category rule.
export const CATEGORY_EXCEPTION_IDS: readonly string[] = [
  'a34c2d08-e912-4cb7-87a2-975da0bec848', // C.O. Bigelow Chemists
  'e20895ef-44ff-47f6-82e0-e020ea156250', // Dichter Pharmacy & Soda Shop
  '70d5bf1f-edda-455a-bad1-dc88f85e6d94', // Bill Rainey Park
];
const CATEGORY_EXCEPTIONS = new Set(CATEGORY_EXCEPTION_IDS);

/** The group that blocks this hierarchy, or null if nothing in it is blocked. */
export function blockedGroup(categories: readonly string[] | null | undefined): BlockedGroup | null {
  for (const c of categories ?? []) {
    const g = BLOCKED_BY_NAME.get(c.toLowerCase());
    if (g) return g;
  }
  return null;
}

export const isBlockedCategory = (categories: readonly string[] | null | undefined) => blockedGroup(categories) !== null;

// --- c) duplicates ----------------------------------------------------------------

export const DUPLICATE_RADIUS_M = 50;

/**
 * "Same name" for dedupe: Unicode-normalized (accents folded), lowercase, "&" read as
 * "and", apostrophes dropped, other punctuation and runs of whitespace collapsed to one
 * space, a leading "the " dropped. "The Joe's Coffee" and "joes  coffee!" are one name.
 */
export function normalizeName(name: string): string {
  let s = name
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['‘’ʼ`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  if (s.startsWith('the ')) s = s.slice(4).trim();
  return s;
}

// Ids are bigints in text form: shorter is smaller, same length compares as text.
const compareIds = (a: string, b: string) => (a.length !== b.length ? a.length - b.length : a < b ? -1 : a > b ? 1 : 0);

export interface DedupeItem {
  id: string;
  name: string;
  lat: number;
  lng: number;
  confidence: number;
}

/**
 * Drops near-identical places: the same normalized name within 50 m. Of each cluster the
 * one with the higher confidence stays, a tie goes to the lower id, so the answer doesn't
 * depend on the order of the input. Grouped by name first, so the distance checks are only
 * among places that share one (no pass over all pairs). Keeps the input's order.
 */
export function dedupe<T extends DedupeItem>(items: readonly T[], radiusM = DUPLICATE_RADIUS_M): T[] {
  const byName = new Map<string, T[]>();
  for (const p of items) {
    const key = normalizeName(p.name);
    if (key === '') continue; // nothing to compare: kept below
    const group = byName.get(key);
    if (group) group.push(p);
    else byName.set(key, [p]);
  }
  const dropped = new Set<T>();
  for (const group of byName.values()) {
    if (group.length < 2) continue;
    const best = [...group].sort((a, b) => b.confidence - a.confidence || compareIds(a.id, b.id));
    const kept: T[] = [];
    for (const p of best) {
      if (kept.some((k) => haversineM(k.lat, k.lng, p.lat, p.lng) <= radiusM)) dropped.add(p);
      else kept.push(p);
    }
  }
  return items.filter((p) => !dropped.has(p));
}

// --- d) name against category -----------------------------------------------------

// Overture sometimes files a trade business under a leisure category: "1st Ave Plumbing and
// Heating" came as a hobby shop (and so fired the art-supply and hobby-shop tags). The data
// has it the other way round too: law offices and realtors filed as restaurants. A place whose
// name holds one of these terms as a whole word is not offered when its category is a leisure
// one. Matched on normalizeName() of the name, so case, accents, "&" and punctuation don't
// matter ("Dry-Clean" reads "dry clean").
export const TRADE_NAME_TERMS: readonly { term: string; why: string }[] = [
  { term: 'plumbing', why: 'plumbers: the 1st Ave Plumbing and Heating mislabel that started this rule' },
  { term: 'plumber', why: 'plumbers' },
  { term: 'plumbers', why: 'plural of plumber; whole-word matching would miss it' },
  { term: 'heating', why: 'heating contractors, usually paired with plumbing' },
  { term: 'hvac', why: 'heating and air-conditioning contractors' },
  { term: 'electrical', why: 'electrical contractors and supply houses' },
  { term: 'electrician', why: 'electricians' },
  { term: 'electricians', why: 'plural of electrician' },
  { term: 'contractor', why: 'general contractors' },
  { term: 'contractors', why: 'plural of contractor' },
  { term: 'construction', why: 'builders; the data has them as pools, hobby shops and restaurants' },
  { term: 'roofing', why: 'roofers' },
  { term: 'locksmith', why: 'locksmiths, filed as convenience stores in the data' },
  { term: 'insurance', why: 'insurance brokers and agencies' },
  { term: 'attorney', why: 'law practices' },
  { term: 'attorneys', why: 'plural of attorney' },
  { term: 'law office', why: 'law practices, filed as restaurants in the data' },
  { term: 'law firm', why: 'law practices' },
  { term: 'accounting', why: 'accountants, filed as restaurants in the data' },
  { term: 'tax service', why: 'tax preparers' },
  { term: 'realty', why: 'real-estate brokers, filed as restaurants in the data' },
  { term: 'real estate', why: 'real-estate brokers and managers' },
  { term: 'dental', why: 'dentists (the medical block only sees the category)' },
  { term: 'dentist', why: 'dentists' },
  { term: 'clinic', why: 'medical, beauty and repair clinics the category hides' },
  { term: 'storage', why: 'storage units and luggage storage, not a destination' },
  { term: 'moving', why: 'moving companies' },
  { term: 'laundromat', why: 'laundromats, filed as restaurants in the data' },
  { term: 'dry clean', why: 'dry cleaners' },
  { term: 'auto repair', why: 'garages' },
  { term: 'collision', why: 'auto-body shops' },
];

// A trade term only counts under these roots. A plumber in services_and_business or a garage in
// travel_and_transportation is not leisure material, and this rule is not what keeps it out.
export const LEISURE_ROOT_CATEGORIES: readonly string[] = [
  'food_and_drink', 'shopping', 'arts_and_entertainment', 'sports_and_recreation', 'cultural_and_historic', 'lodging',
];

// A place with one of these anywhere in its hierarchy is a venue whose name is branding, so a
// trade word in it is a pun or a landmark's old name: "The Locksmith" and "Red Hook Locksmith"
// are bars, "Storage" is a gallery, "Moving Visions Dance" a dance studio, "Margaret Sanger
// Clinic" a historic site.
export const NAME_PLAY_CATEGORIES: readonly string[] = [
  'alcoholic_beverage_venue', 'bar', 'museum', 'art_gallery', 'performing_arts_venue', 'music_venue', 'theatre_venue',
  'dance_studio', 'historic_site',
];

// Words that make the name itself say it is a venue: "Plumbing Bar" is a bar even if the
// listing's category is vague. Whole words, as normalizeName() writes them.
export const VENUE_NAME_WORDS: readonly string[] = [
  'bar', 'pub', 'tavern', 'cafe', 'coffee', 'brewery', 'brewing', 'taproom', 'lounge', 'speakeasy', 'bistro',
  'gallery', 'museum', 'theater', 'theatre', 'cinema',
];

// Phrases where the trade word is something else.
export const TRADE_NAME_PHRASE_EXCEPTIONS: readonly { phrase: string; why: string }[] = [
  { phrase: 'moving image', why: '"Moving Image" is film (museums, cinemas, archives), not a mover' },
  { phrase: 'moving images', why: 'same, plural' },
  { phrase: 'moving picture', why: 'film, not a mover' },
  { phrase: 'moving pictures', why: 'same, plural' },
];

// Stable source IDs (as CATEGORY_EXCEPTION_IDS): real leisure places the rule would drop.
export const TRADE_NAME_EXCEPTION_IDS: readonly string[] = [
  '768b1a1b-d13e-4f69-a1dc-2fed274632d3', // Fulgurances, Laundromat: a restaurant in a former laundromat
];
const TRADE_NAME_EXCEPTIONS = new Set(TRADE_NAME_EXCEPTION_IDS);

const padded = (s: string) => ` ${normalizeName(s)} `;

/** The trade term this name holds as a whole word, or null. */
export function tradeTermIn(name: string): string | null {
  const n = padded(name);
  for (const { term } of TRADE_NAME_TERMS) if (n.includes(padded(term))) return term;
  return null;
}

/** Its category or its own name says it is a venue, so another word in the name is branding. */
function isVenueByName(p: { name: string; categories: readonly string[] }): boolean {
  if (p.categories.some((c) => NAME_PLAY_CATEGORIES.includes(c.toLowerCase()))) return true;
  const n = padded(p.name);
  return VENUE_NAME_WORDS.some((w) => n.includes(padded(w)));
}

/**
 * True when the name says trade or service and the category says leisure, and nothing says
 * the name is a venue's branding. Such a place is not eligible.
 */
export function nameContradictsCategory(p: { name: string; categories: readonly string[]; overtureId?: string }): boolean {
  if (p.overtureId && TRADE_NAME_EXCEPTIONS.has(p.overtureId)) return false;
  const cats = p.categories.map((c) => c.toLowerCase());
  if (!cats.some((c) => LEISURE_ROOT_CATEGORIES.includes(c))) return false;
  if (tradeTermIn(p.name) === null) return false;
  if (isVenueByName(p)) return false;
  const n = padded(p.name);
  if (TRADE_NAME_PHRASE_EXCEPTIONS.some((e) => n.includes(padded(e.phrase)))) return false;
  return true;
}

// --- f) events --------------------------------------------------------------------

// Overture lists events as if they were places: "BC/EFA Broadway Flea Market", one day each
// September, was offered day after day. Two parts. The reviewed list (event-places.ts) is for
// what a name can't settle: most "flea markets" are weekly, so none is matched by name. These
// phrases are narrow enough to catch listings nobody has reviewed yet; on the 2026-12-16.0
// NYC data one of their matches was wrong (it is on NOT_EVENTS). Matched as whole words on
// normalizeName(), and never under food and drink, where such names are a business's branding.
export const EVENT_NAME_PHRASES: readonly string[] = [
  'art fair', 'book fair', 'zine fair', 'street fair', 'state fair', 'art show', 'open studios',
  'film festival', 'music festival', 'jazz festival', 'arts festival', 'theater festival', 'theatre festival',
  'biennale', 'biennial',
];

const EVENT_IDS = new Set([...YEARLY_EVENTS, ...HOLIDAY_MARKETS].map((p) => p.id));
const NOT_EVENT_IDS = new Set(NOT_EVENTS.map((p) => p.id));

export function isEventPlace(p: { name: string; categories: readonly string[]; overtureId: string }): boolean {
  if (NOT_EVENT_IDS.has(p.overtureId)) return false;
  if (EVENT_IDS.has(p.overtureId)) return true;
  if (p.categories.some((c) => c.toLowerCase() === 'food_and_drink')) return false;
  const n = ` ${normalizeName(p.name)} `;
  return EVENT_NAME_PHRASES.some((phrase) => n.includes(` ${phrase} `));
}

// --- g) closed, not a place, or a service by name -----------------------------------

const BLOCKED_IDS = new Set([...CLOSED_PLACES, ...CLOSED_FOR_NOW, ...NOT_PLACES].map((p) => p.id));

export function isBlockedPlace(p: { name: string; categories: readonly string[]; overtureId: string }): boolean {
  if (BLOCKED_IDS.has(p.overtureId)) return true;
  const n = padded(p.name);
  const named = (terms: readonly { term: string }[]) => terms.some(({ term }) => n.includes(padded(term)));
  if (named(JUNK_NAME_TERMS)) return true;
  // Liquor stores are blocked by category, but some are filed as wine bars. Only under wine_bar:
  // delis and restaurants sell liquor too.
  if (p.categories.some((c) => c.toLowerCase() === 'wine_bar') && (n.includes(' liquor ') || n.includes(' liquors '))) return true;
  return named(JUNK_NAME_TERMS_UNLESS_VENUE) && !isVenueByName(p);
}

// --- h) nothing behind the score ----------------------------------------------------

/**
 * The score Overture gives a listing it knows nothing more about. In 2026-12-16.0, 18,499 of the
 * 79,552 places we could offer have exactly this one. It passes any reasonable minimum, and long
 * closed places have it (Obscura Antiques, closed January 2020). places.confidence is a float32,
 * hence the fround. A new Overture release may use another number: recount when moving to one.
 */
export const DEFAULT_SCORE = Math.fround(0.9199122190475464);
export const CHECKED_OPEN_IDS: readonly string[] = CHECKED_OPEN.map((p) => p.id);

export function isUnvouchedListing(p: { confidence: number; overtureId: string }): boolean {
  return Math.fround(p.confidence) === DEFAULT_SCORE && !CHECKED_OPEN_IDS.includes(p.overtureId);
}

/** Changes whenever a reviewed list, its phrases or the kinds do: part of the deck cache key (quests.service). */
export const GATE_LISTS_HASH = createHash('sha256')
  .update(JSON.stringify([
    [...EVENT_IDS], [...NOT_EVENT_IDS], EVENT_NAME_PHRASES,
    [...BLOCKED_IDS], CHECKED_OPEN_IDS, JUNK_NAME_TERMS.map((t) => t.term), JUNK_NAME_TERMS_UNLESS_VENUE.map((t) => t.term),
    COMMUNITY_GARDENS.map((p) => p.id), // cached decks mark them (ranker.ts)
    KINDS, // not a gate list, but ranking reads it (ranker.ts)
  ]))
  .digest('hex')
  .slice(0, 8);

// --- the static rules together ----------------------------------------------------

export interface GateItem extends DedupeItem {
  categories: readonly string[];
  overtureId: string;
}

/** a), b), d), f), g), h), then c): what rank() runs on the candidates before scoring them. */
export function applyStaticGate<T extends GateItem>(items: readonly T[], minConfidence: number = MIN_CONFIDENCE): T[] {
  return dedupe(items.filter((p) =>
    meetsConfidence(p.confidence, minConfidence) &&
    (CATEGORY_EXCEPTIONS.has(p.overtureId) || !isBlockedCategory(p.categories)) &&
    !nameContradictsCategory(p) &&
    !isEventPlace(p) &&
    !isBlockedPlace(p) &&
    !isUnvouchedListing(p),
  ));
}

// --- e) closed on arrival ---------------------------------------------------------

export interface GateConfig {
  minConfidence: number;
  // QUEST_GATE_CLOSED_ON_ARRIVAL=on: nothing is offered that will be closed when you get there.
  closedOnArrival: boolean;
}

// "on" or "off", parsed here and nowhere else. Off by default. A typo throws.
export function arrivalGateFromEnv(raw = process.env.QUEST_GATE_CLOSED_ON_ARRIVAL): boolean {
  const v = (raw ?? '').trim().toLowerCase();
  if (v === '' || v === 'off') return false;
  if (v === 'on') return true;
  throw new Error(`QUEST_GATE_CLOSED_ON_ARRIVAL must be "on" or "off", got ${JSON.stringify(raw)}`);
}

export const gateConfigFromEnv = (): GateConfig => ({
  minConfidence: minConfidenceFromEnv(),
  closedOnArrival: arrivalGateFromEnv(),
});

/**
 * Whether the place may be offered to someone who would get there `walkMinutes` from `now`.
 * `schedule` is its hand-verified regular schedule, if it has a current one. Only a schedule
 * that says "closed" holds a place back: no hours, or hours that cannot say, never do.
 */
export function openOnArrival(schedule: Schedule | null | undefined, now: Date, walkMinutes: number): boolean {
  return stateAt(schedule ?? null, new Date(now.getTime() + walkMinutes * 60_000)) !== 'closed';
}
