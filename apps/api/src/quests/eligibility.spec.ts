import type { Schedule } from '../hours/schedule';
import {
  applyStaticGate,
  isBlockedPlace,
  isUnvouchedListing,
  isEventPlace,
  CATEGORY_EXCEPTION_IDS,
  BLOCKED_CATEGORIES,
  BLOCKED_CATEGORY_GROUPS,
  blockedGroup,
  dedupe,
  DEFAULT_MIN_CONFIDENCE,
  isBlockedCategory,
  nameContradictsCategory,
  tradeTermIn,
  TRADE_NAME_TERMS,
  TRADE_NAME_EXCEPTION_IDS,
  meetsConfidence,
  minConfidenceFromEnv,
  normalizeName,
  type BlockedGroup,
  type DedupeItem,
  arrivalGateFromEnv,
  openOnArrival,
} from './eligibility';
import { CHECKED_OPEN, CLOSED_FOR_NOW, CLOSED_PLACES, NOT_PLACES } from './blocked-places';
import { HOLIDAY_MARKETS, NOT_EVENTS, YEARLY_EVENTS } from './event-places';
import { haversineM } from './geo';

describe('MIN_CONFIDENCE and QUEST_MIN_CONFIDENCE', () => {
  it('defaults to 0.7 and reads the override', () => {
    expect(minConfidenceFromEnv(undefined)).toBe(DEFAULT_MIN_CONFIDENCE);
    expect(minConfidenceFromEnv('')).toBe(DEFAULT_MIN_CONFIDENCE);
    expect(DEFAULT_MIN_CONFIDENCE).toBe(0.7);
    expect(minConfidenceFromEnv('0.85')).toBe(0.85);
    expect(minConfidenceFromEnv('0.5')).toBe(0.5);
    expect(minConfidenceFromEnv('1')).toBe(1);
  });

  it.each(['0.49', '1.01', '-1', 'abc', 'NaN', 'Infinity'])('refuses %s: outside [0.5, 1]', (raw) => {
    expect(() => minConfidenceFromEnv(raw)).toThrow(/QUEST_MIN_CONFIDENCE/);
  });
});

describe('meetsConfidence: the boundary', () => {
  it('passes exactly at the threshold, fails just below, passes just above', () => {
    expect(meetsConfidence(0.7, 0.7)).toBe(true);
    expect(meetsConfidence(0.6999, 0.7)).toBe(false);
    expect(meetsConfidence(0.7001, 0.7)).toBe(true);
    expect(meetsConfidence(Math.fround(0.6999), 0.7)).toBe(false);
    expect(meetsConfidence(Math.fround(0.7001), 0.7)).toBe(true);
  });

  it("passes a float32-rounded 0.7 (what Postgres's real column hands back) at a 0.7 threshold", () => {
    const stored = Math.fround(0.7); // 0.699999988079071
    expect(stored).toBeLessThan(0.7); // a plain >= would refuse the place
    expect(stored >= 0.7).toBe(false);
    expect(meetsConfidence(stored, 0.7)).toBe(true);
  });

  it.each([0.5, 0.55, 0.6, 0.7, 0.75, 0.77, 0.8, 0.85, 0.9, 0.92, 0.95, 1])(
    'a place stored at exactly %s passes a threshold of %s',
    (v) => {
      expect(meetsConfidence(Math.fround(v), v)).toBe(true);
    },
  );

  it('uses the default threshold when none is given', () => {
    expect(meetsConfidence(0.69)).toBe(false);
    expect(meetsConfidence(0.71)).toBe(true);
  });
});

describe('the category blocklist', () => {
  const hierarchies: Record<BlockedGroup, string[][]> = {
    medical: [
      ['health_care', 'outpatient_care_facility', 'dental_clinic'],
      ['health_care', 'hospital'],
      ['shopping', 'specialty_store', 'pharmacy_and_drug_store', 'pharmacy'],
      ['shopping', 'specialty_store', 'pharmacy_and_drug_store', 'drugstore'],
      ['lifestyle_services', 'wellness_service', 'spa', 'medical_spa'],
    ],
    adult: [
      ['arts_and_entertainment', 'nightlife_venue', 'strip_club'],
      ['shopping', 'specialty_store', 'adult_store'],
      ['arts_and_entertainment', 'nightlife_venue', 'adult_entertainment_venue'],
    ],
    worship: [
      ['cultural_and_historic', 'place_of_worship', 'christian_place_of_worship', 'baptist_place_of_worship'],
      ['cultural_and_historic', 'place_of_worship', 'muslim_place_of_worship'],
      ['cultural_and_historic', 'place_of_worship', 'jewish_place_of_worship'],
      ['cultural_and_historic', 'place_of_worship', 'hindu_place_of_worship'],
      ['cultural_and_historic', 'religious_organization', 'monastery'],
    ],
    schools: [
      ['education', 'place_of_learning', 'school'],
      ['education', 'place_of_learning', 'college_university'],
      ['education', 'place_of_learning', 'specialty_school', 'art_school'],
      ['education', 'educational_facility', 'campus_building'],
    ],
    government: [
      ['community_and_government', 'government_office', 'courthouse'],
      ['community_and_government', 'public_safety_service', 'police_station'],
      ['community_and_government', 'military_site'],
    ],
    residential: [
      ['services_and_business', 'real_estate_service', 'real_estate_agent'],
      ['services_and_business', 'housing_or_property_service', 'apartment'],
      ['services_and_business', 'housing_or_property_service', 'condominium'],
      ['services_and_business', 'senior_living_facility', 'retirement_home'],
    ],
    day_care: [
      ['services_and_business', 'family_service', 'child_care_and_day_care', 'day_care_preschool'],
      ['services_and_business', 'family_service', 'child_care_and_day_care'],
      ['preschool'], // cut short: the real one is education > place_of_learning > school > preschool, under `schools`
    ],
    funeral: [
      ['services_and_business', 'family_service', 'funeral_service'],
      ['services_and_business', 'family_service', 'funeral_service', 'cremation_service'],
      ['lifestyle_services', 'animal_or_pet_service', 'pet_cemetery_and_crematorium_service'],
    ],
    // Overture files these under government_office / public_safety_service (blocked as
    // `government`); the names themselves are what is tested here.
    courts_and_jails: [['courthouse'], ['jail_or_prison'], ['jail_or_prison', 'juvenile_detention_center']],
    gambling: [
      ['arts_and_entertainment', 'gaming_venue', 'casino'],
      ['arts_and_entertainment', 'gaming_venue', 'betting_center'],
      ['arts_and_entertainment', 'gaming_venue', 'bingo_hall'],
    ],
    // Hierarchies as they occur in the 2026-09 extract.
    facilities: [
      ['lifestyle_services', 'wellness_service', 'public_bath_house'],
      ['community_and_government', 'public_facility', 'public_restroom'],
      ['travel_and_transportation', 'parking'],
      ['travel_and_transportation', 'vehicle_service', 'automotive_service', 'towing_service'],
      ['travel_and_transportation', 'vehicle_service', 'automotive_service', 'automotive_repair'],
      ['shopping', 'second_hand_store', 'junkyard'],
      ['services_and_business', 'home_service', 'recycling_center'],
      ['services_and_business', 'home_service', 'junk_removal_and_hauling'],
    ],
    restricted_retail: [
      ['shopping', 'food_and_beverage_store', 'tobacco_shop'],
      ['shopping', 'specialty_store', 'smoke_and_vape_store'],
      ['shopping', 'specialty_store', 'smoke_and_vape_store', 'cannabis_dispensary'],
      ['shopping', 'second_hand_store', 'pawn_shop'],
      ['services_and_business', 'legal_service', 'bail_bonds_service'],
    ],
  };

  it('still allows real bathhouses and spas, thrift shops and the rest of their parents', () => {
    expect(isBlockedCategory(['lifestyle_services', 'wellness_service', 'spa'])).toBe(false); // Brooklyn Banya, Russian and Turkish Baths
    expect(isBlockedCategory(['lifestyle_services', 'wellness_service', 'sauna'])).toBe(false);
    expect(isBlockedCategory(['shopping', 'second_hand_store', 'second_hand_clothing_store'])).toBe(false);
    expect(isBlockedCategory(['shopping', 'specialty_store', 'cosmetics_and_fragrance_store'])).toBe(false);
  });

  it.each(Object.entries(hierarchies) as [BlockedGroup, string[][]][])('blocks %s', (group, list) => {
    for (const h of list) {
      expect({ h, blocked: isBlockedCategory(h) }).toEqual({ h, blocked: true });
      expect(blockedGroup(h)).toBe(group);
    }
  });

  it('matches any element of the hierarchy, not just the leaf', () => {
    expect(isBlockedCategory(['health_care', 'some_unknown_leaf'])).toBe(true); // the root
    expect(isBlockedCategory(['x', 'place_of_worship', 'some_unknown_leaf'])).toBe(true); // the middle
    expect(isBlockedCategory(['x', 'y', 'strip_club'])).toBe(true); // the leaf
  });

  it('is case-insensitive', () => {
    expect(isBlockedCategory(['Health_Care'])).toBe(true);
    expect(isBlockedCategory(['SHOPPING', 'ADULT_STORE'])).toBe(true);
    expect(isBlockedCategory(['cultural_and_historic', 'Place_Of_Worship'])).toBe(true);
  });

  it('matches whole names only', () => {
    expect(isBlockedCategory(['education', 'place_of_learning', 'adult_education_center'])).toBe(true); // a school
    expect(isBlockedCategory(['shopping', 'adult_store_supplies'])).toBe(false); // not a substring match
    expect(isBlockedCategory(['x', 'apartment_cleaning'])).toBe(false);
  });

  it.each([
    ['cafe', ['food_and_drink', 'casual_eatery', 'cafe']],
    ['coffee shop', ['food_and_drink', 'non_alcoholic_beverage_venue', 'coffee_shop']],
    ['bookstore', ['shopping', 'specialty_store', 'books_music_and_video_store', 'bookstore']],
    ['park', ['sports_and_recreation', 'park']],
    ['playground', ['sports_and_recreation', 'park', 'playground']],
    ['museum', ['arts_and_entertainment', 'museum', 'art_museum']],
    ['library (under the education root)', ['education', 'library']],
    ['historic site', ['cultural_and_historic', 'historic_site']],
    ['monument', ['cultural_and_historic', 'memorial_site', 'monument']],
    ['public plaza', ['community_and_government', 'public_facility', 'public_plaza']],
    ['community center', ['community_and_government', 'social_or_community_service', 'community_center']],
    ['hostel', ['lodging', 'hostel']],
    ['bed and breakfast', ['lodging', 'bed_and_breakfast']],
    ['inn', ['lodging', 'inn']],
    ['holiday rental home (private lodging)', ['lodging', 'private_lodging', 'holiday_rental_home']],
    ['guest house (private lodging)', ['lodging', 'private_lodging', 'guest_house']],
    ['cemetery', ['cultural_and_historic', 'memorial_site', 'cemetery']],
    ['arcade', ['arts_and_entertainment', 'gaming_venue', 'arcade']],
    ['escape room', ['arts_and_entertainment', 'gaming_venue', 'escape_room']],
    ['lottery vendor (a newsstand that sells tickets)', ['arts_and_entertainment', 'gaming_venue', 'lottery_vendor']],
    // Campus attractions: none of these carries college_university in Overture's hierarchy.
    ['university museum', ['arts_and_entertainment', 'museum']],
    ['university art gallery', ['arts_and_entertainment', 'arts_and_crafts_space', 'art_gallery']],
    ['university library', ['education', 'library']],
    ['university theater', ['arts_and_entertainment', 'performing_arts_venue', 'theater']],
    ['campus park', ['sports_and_recreation', 'park']],
    ['beach', ['geographic_entities', 'land_feature', 'beach']],
    ['no hierarchy', []],
  ])('passes a %s', (_name, h) => {
    expect(isBlockedCategory(h)).toBe(false);
  });

  it('blocks the real hierarchies of day care, funeral homes, courthouses, jails and casinos', () => {
    for (const h of [
      ['education', 'place_of_learning', 'school', 'preschool'],
      ['community_and_government', 'government_office', 'courthouse'],
      ['community_and_government', 'public_safety_service', 'jail_or_prison', 'juvenile_detention_center'],
    ]) {
      expect({ h, blocked: isBlockedCategory(h) }).toEqual({ h, blocked: true });
    }
  });

  it('blocks a place that is itself a college or university, and its schools', () => {
    expect(isBlockedCategory(['education', 'place_of_learning', 'college_university'])).toBe(true);
    expect(isBlockedCategory(['education', 'place_of_learning', 'college_university', 'law_school'])).toBe(true);
  });

  it('keeps private lodging and bed and breakfasts out of the blocklist', () => {
    for (const n of ['private_lodging', 'holiday_rental_home', 'guest_house', 'bed_and_breakfast', 'inn', 'lodging', 'cemetery', 'arcade']) {
      expect(BLOCKED_CATEGORIES).not.toContain(n);
    }
  });

  it('treats a missing hierarchy as nothing to block', () => {
    expect(isBlockedCategory(null)).toBe(false);
    expect(isBlockedCategory(undefined)).toBe(false);
  });

  it('exports one lowercase list, with every name in exactly one group', () => {
    const all = Object.values(BLOCKED_CATEGORY_GROUPS).flat();
    expect(BLOCKED_CATEGORIES).toHaveLength(new Set(all).size);
    expect(all).toHaveLength(new Set(all).size); // no name in two groups
    expect([...BLOCKED_CATEGORIES].sort()).toEqual(all.map((n) => n.toLowerCase()).sort());
    expect(BLOCKED_CATEGORIES.every((n) => n === n.toLowerCase())).toBe(true);
  });

  it('does not block the education root, which libraries sit under', () => {
    expect(BLOCKED_CATEGORIES).not.toContain('education');
    expect(BLOCKED_CATEGORIES).not.toContain('community_and_government');
  });
});

describe('normalizeName', () => {
  it('folds case, punctuation, whitespace, accents and a leading "the"', () => {
    const same = ["Joe's Coffee", 'JOES  COFFEE!', 'The Joes Coffee', '  the   JOE’S coffee ', 'Jöes Cöffee'];
    expect(new Set(same.map(normalizeName))).toEqual(new Set(['joes coffee']));
  });

  it('normalizes the common spellings to one name', () => {
    expect(normalizeName('The Smith & Wollensky')).toBe('smith and wollensky');
    expect(normalizeName('Smith and Wollensky')).toBe('smith and wollensky');
    expect(normalizeName('Café  Mogador')).toBe('cafe mogador');
    expect(normalizeName('Cafe Mogador.')).toBe('cafe mogador');
    expect(normalizeName('Joe’s')).toBe(normalizeName("Joe's"));
    expect(normalizeName('Joe’s')).toBe(normalizeName('Joes'));
  });

  it('drops "the" only at the start, and only as a word', () => {
    expect(normalizeName('Café The Best')).toBe('cafe the best');
    expect(normalizeName('Theodore Tea')).toBe('theodore tea');
    expect(normalizeName('The')).toBe('the'); // nothing left to compare otherwise
  });

  it('keeps non-Latin names apart from each other', () => {
    expect(normalizeName('東京ラーメン')).toBe('東京ラーメン');
    expect(normalizeName('東京ラーメン')).not.toBe(normalizeName('大阪ラーメン'));
  });
});

describe('dedupe', () => {
  const LAT = 40.73;
  const LNG = -73.99;
  const M_PER_DEG_LAT = 111_320;
  // A point this many meters north of the origin.
  const north = (m: number) => ({ lat: LAT + m / M_PER_DEG_LAT, lng: LNG });
  const mk = (id: string, name: string, confidence: number, m = 0): DedupeItem => ({
    id,
    name,
    confidence,
    ...north(m),
  });
  const ids = (xs: DedupeItem[]) => xs.map((x) => x.id).sort();

  it('keeps the higher-confidence one of two same-name places 10 m apart', () => {
    expect(ids(dedupe([mk('1', 'Blue Door Cafe', 0.8), mk('2', 'Blue Door Cafe', 0.95, 10)]))).toEqual(['2']);
    expect(ids(dedupe([mk('2', 'Blue Door Cafe', 0.95, 10), mk('1', 'Blue Door Cafe', 0.8)]))).toEqual(['2']);
  });

  it('keeps both when the same name is 500 m apart', () => {
    expect(ids(dedupe([mk('1', 'Blue Door Cafe', 0.8), mk('2', 'Blue Door Cafe', 0.95, 500)]))).toEqual(['1', '2']);
  });

  it('keeps both when the names differ at the same spot', () => {
    expect(ids(dedupe([mk('1', 'Blue Door Cafe', 0.8), mk('2', 'Red Door Cafe', 0.95)]))).toEqual(['1', '2']);
  });

  it('breaks a confidence tie by the lower id, whichever order they arrive in', () => {
    const a = mk('7', 'Blue Door Cafe', 0.9);
    const b = mk('12', 'Blue Door Cafe', 0.9, 5);
    expect(ids(dedupe([a, b]))).toEqual(['7']);
    expect(ids(dedupe([b, a]))).toEqual(['7']);
    // ids compare as numbers, not as text: 9 < 10
    expect(ids(dedupe([mk('10', 'X Bar', 0.9), mk('9', 'X Bar', 0.9)]))).toEqual(['9']);
  });

  it('treats punctuation, case and a leading "The" as the same name', () => {
    const out = dedupe([mk('1', 'The Blue-Door Café', 0.8), mk('2', 'blue door cafe!', 0.9, 20)]);
    expect(ids(out)).toEqual(['2']);
  });

  it('is the same set of places whatever the input order', () => {
    const items = [
      mk('1', 'Blue Door Cafe', 0.8, 0),
      mk('2', 'Blue Door Cafe', 0.9, 30),
      mk('3', 'Blue Door Cafe', 0.9, 45),
      mk('4', 'Blue Door Cafe', 0.7, 300),
      mk('5', 'Other Place', 0.9, 0),
      mk('6', 'Other Place', 0.9, 10),
    ];
    const expected = ids(dedupe(items));
    expect(expected).toEqual(['2', '4', '5']); // 2 beats 1 (confidence) and 3 (id); 6 loses to 5 (id)
    let seed = 42;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32;
    for (let i = 0; i < 50; i++) {
      const shuffled = [...items].sort(() => rnd() - 0.5);
      expect(ids(dedupe(shuffled))).toEqual(expected);
    }
  });

  it('keeps the input order of what it keeps', () => {
    const out = dedupe([mk('3', 'Zed', 0.9), mk('1', 'Alpha', 0.9), mk('2', 'Alpha', 0.5, 5)]);
    expect(out.map((p) => p.id)).toEqual(['3', '1']);
  });

  it('uses 50 m as the limit', () => {
    expect(ids(dedupe([mk('1', 'Same', 0.9), mk('2', 'Same', 0.8, 49)]))).toEqual(['1']);
    expect(ids(dedupe([mk('1', 'Same', 0.9), mk('2', 'Same', 0.8, 51)]))).toEqual(['1', '2']);
  });

  it('never drops places with nothing to compare (empty names)', () => {
    expect(ids(dedupe([mk('1', '', 0.9), mk('2', '!!!', 0.9)]))).toEqual(['1', '2']);
  });

  it('is not quadratic over 3000 candidates', () => {
    const items: DedupeItem[] = Array.from({ length: 3000 }, (_, i) => ({
      id: String(i + 1),
      name: `Place ${i % 1500}`,
      confidence: 0.8 + (i % 7) / 100,
      lat: LAT + (i % 60) * 0.001,
      lng: LNG + Math.floor(i / 60) * 0.001,
    }));
    const t = Date.now();
    const out = dedupe(items);
    expect(Date.now() - t).toBeLessThan(1000);
    expect(out.length).toBeLessThanOrEqual(3000);
    // every pair that is left and shares a name is more than 50 m apart
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        if (out[i].name === out[j].name) {
          expect(haversineM(out[i].lat, out[i].lng, out[j].lat, out[j].lng)).toBeGreaterThan(50);
        }
      }
    }
  });
});

describe('applyStaticGate', () => {
  const base = { name: 'Place', lat: 40.73, lng: -73.99, categories: ['food_and_drink', 'cafe'], overtureId: 'ordinary' };
  it('applies confidence, categories and dedupe together', () => {
    const out = applyStaticGate(
      [
        { ...base, id: '1', name: 'Good Cafe', confidence: Math.fround(0.7) }, // exactly at the threshold
        { ...base, id: '2', name: 'Shaky Cafe', confidence: Math.fround(0.65) },
        { ...base, id: '3', name: 'City Clinic', confidence: 0.99, categories: ['health_care', 'hospital'] },
        { ...base, id: '4', name: 'Twin Cafe', confidence: 0.8 },
        { ...base, id: '5', name: 'The Twin Cafe', confidence: 0.9 },
      ],
      0.7,
    );
    expect(out.map((p) => p.id)).toEqual(['1', '5']);
  });

  it('allows only the listed places through their category blocks and still checks confidence', () => {
    const exceptions = CATEGORY_EXCEPTION_IDS.map((overtureId, index) => ({
      ...base, overtureId, id: String(index + 1), name: `Exception ${index}`,
      confidence: 0.99, categories: [index === 2 ? 'public_bath_house' : 'pharmacy'],
    }));
    expect(applyStaticGate(exceptions)).toEqual(exceptions);
    expect(applyStaticGate([{ ...exceptions[0], overtureId: 'different-id' }])).toEqual([]);
    expect(applyStaticGate([{ ...exceptions[0], confidence: 0.5 }])).toEqual([]);
  });

  it.each(['second_hand_store', 'second_hand_clothing_store', 'antique_store', 'flea_market'])(
    'keeps a second-hand shop that is not a salvage yard: %s',
    (leaf) => {
      const categories = leaf === 'second_hand_store' ? ['shopping', leaf] : ['shopping', 'second_hand_store', leaf];
      expect(isBlockedCategory(categories)).toBe(false);
    },
  );

  it.each(['junkyard', 'recycling_center', 'junk_removal_and_hauling'])('blocks %s by its own name', (category) => {
    expect(BLOCKED_CATEGORY_GROUPS.facilities).toContain(category);
    expect(isBlockedCategory([category])).toBe(true);
  });

  it.each(['liquor_store', 'shooting_range'])('excludes %s from the deck', (category) => {
    expect(applyStaticGate([{ ...base, id: '1', confidence: 0.99, categories: [category] }])).toEqual([]);
  });
});

describe('d) name against category', () => {
  const hobby = ['shopping', 'specialty_store', 'arts_crafts_and_hobby_store', 'hobby_shop'];
  const bar = ['food_and_drink', 'alcoholic_beverage_venue', 'bar', 'cocktail_bar'];
  const contradicts = (name: string, categories: string[] = hobby, overtureId = 'x') =>
    nameContradictsCategory({ name, categories, overtureId });

  it('drops the 1st Ave Plumbing and Heating case: trade name, hobby shop category', () => {
    expect(contradicts('1st Ave Plumbing and Heating')).toBe(true);
    const out = applyStaticGate([{
      id: '1', overtureId: 'p', name: '1st Ave Plumbing and Heating', lat: 40.73, lng: -73.99,
      confidence: 0.92, categories: hobby,
    }]);
    expect(out).toEqual([]);
  });

  it.each(TRADE_NAME_TERMS.map((t) => t.term))('drops a leisure-category place whose name has "%s"', (term) => {
    expect(contradicts(`Acme ${term} Co`)).toBe(true);
  });

  it('matches whole words, case-insensitively, through punctuation and "&"', () => {
    expect(tradeTermIn('PLUMBING & HEATING')).toBe('plumbing');
    expect(tradeTermIn('Dry-Clean Express')).toBe('dry clean');
    expect(tradeTermIn("Joe's Law Office")).toBe('law office');
    expect(tradeTermIn('Acme  Real   Estate')).toBe('real estate');
  });

  it.each(['Heatingly Good Pies', 'Constructionist Books', 'Dentalium Shell Shop', 'Storages R Us'])(
    'does not match a term inside a longer word: %s',
    (name) => {
      expect(tradeTermIn(name)).toBeNull();
      expect(contradicts(name)).toBe(false);
    },
  );

  it('keeps a leisure place with no trade term', () => {
    expect(contradicts('Tompkins Square Hobby Shop')).toBe(false);
  });

  it('only applies under a leisure root', () => {
    expect(contradicts('Acme Plumbing', ['services_and_business', 'home_service', 'plumbing'])).toBe(false);
    expect(contradicts('Acme Collision', ['travel_and_transportation', 'automotive_service'])).toBe(false);
    expect(contradicts('Acme Plumbing', [])).toBe(false);
  });

  it('drops realtors, lawyers and laundromats filed as restaurants', () => {
    const restaurant = ['food_and_drink', 'restaurant'];
    expect(contradicts('Black Rock Realty Llc', restaurant)).toBe(true);
    expect(contradicts('Law Office Of Dehai Zhang', restaurant)).toBe(true);
    expect(contradicts('Y & W Accounting Services Llc', restaurant)).toBe(true);
  });

  describe('stays eligible: the term is decoration or the place really is leisure', () => {
    it('"Plumbing Bar": a bar by category and by name', () => {
      expect(contradicts('Plumbing Bar', bar)).toBe(false);
      expect(contradicts('Plumbing Bar', ['food_and_drink', 'restaurant'])).toBe(false); // the name says bar
    });
    it('"The Locksmith" and "Red Hook Locksmith": bars', () => {
      expect(contradicts('The Locksmith', bar)).toBe(false);
      expect(contradicts('Red Hook Locksmith Inc.', ['food_and_drink', 'alcoholic_beverage_venue', 'bar', 'wine_bar'])).toBe(false);
    });
    it('"Moving Image": a museum by category, and by phrase whatever the category', () => {
      expect(contradicts('Museum of the Moving Image', ['cultural_and_historic', 'museum'])).toBe(false);
      expect(contradicts('Moving Image Archive', ['arts_and_entertainment'])).toBe(false);
      expect(contradicts('Moving Pictures Film Club', ['arts_and_entertainment'])).toBe(false);
      expect(contradicts('Moving Company', ['arts_and_entertainment'])).toBe(true); // the control: a mover
    });
    it('galleries, dance studios, historic sites and music venues keep their names', () => {
      expect(contradicts('Storage', ['arts_and_entertainment', 'arts_and_crafts_space', 'art_gallery'])).toBe(false);
      expect(contradicts('Moving Visions Dance', ['sports_and_recreation', 'sport_or_fitness_facility', 'dance_studio'])).toBe(false);
      expect(contradicts('Margaret Sanger Clinic', ['cultural_and_historic', 'historic_site'])).toBe(false);
      expect(contradicts('Dental Floss Social Club', ['arts_and_entertainment', 'music_venue'])).toBe(false);
    });
    it('cafes and coffee shops with a trade word in the name', () => {
      expect(contradicts('Laundromat Cafe', ['food_and_drink', 'restaurant'])).toBe(false);
      expect(contradicts('Construction Coffee', ['food_and_drink'])).toBe(false);
    });
    it('the listed exception ids, and only those', () => {
      expect(contradicts('Fulgurances, Laundromat', ['food_and_drink', 'restaurant'], TRADE_NAME_EXCEPTION_IDS[0])).toBe(false);
      expect(contradicts('Fulgurances, Laundromat', ['food_and_drink', 'restaurant'], 'other')).toBe(true);
    });
  });

  it('is applied by applyStaticGate and leaves the others in place', () => {
    const base = { lat: 40.73, lng: -73.99, confidence: 0.92, overtureId: 'o' };
    const out = applyStaticGate([
      { ...base, id: '1', name: '1st Ave Plumbing and Heating', categories: hobby },
      { ...base, id: '2', name: 'Plumbing Bar', categories: bar, lat: 40.74 },
      { ...base, id: '3', name: 'Tompkins Hobby Shop', categories: hobby, lat: 40.75 },
    ]);
    expect(out.map((p) => p.id)).toEqual(['2', '3']);
  });
});

describe('closed on arrival', () => {
  const nineToFive: Schedule = {
    v: 1, tz: 'America/New_York', always: false,
    weekly: [1, 2, 3, 4, 5, 6, 7].map((d) => ({ d, from: 540, to: 1020 })),
    dates: [], holidays: 'open', partial: 'none',
  };
  const at = new Date('2026-07-15T20:55:00Z'); // Wednesday 16:55 EDT

  it('holds a place back only when its schedule says closed at the arrival time', () => {
    expect(openOnArrival(nineToFive, at, 4)).toBe(true);
    expect(openOnArrival(nineToFive, at, 5)).toBe(false);
  });

  it('never holds back unknown hours', () => {
    expect(openOnArrival(undefined, at, 500)).toBe(true);
    expect(openOnArrival({ ...nineToFive, partial: 'restrictive' }, at, 0)).toBe(true);
  });

  it('QUEST_GATE_CLOSED_ON_ARRIVAL: on / off, default off, anything else is an error', () => {
    expect(arrivalGateFromEnv(undefined)).toBe(false);
    expect(arrivalGateFromEnv('off')).toBe(false);
    expect(arrivalGateFromEnv(' ON ')).toBe(true);
    expect(() => arrivalGateFromEnv('true')).toThrow(/QUEST_GATE_CLOSED_ON_ARRIVAL/);
  });
});

describe('events (rule f)', () => {
  const FLEA = ['shopping', 'second_hand_store', 'flea_market'];
  const bcefa = {
    id: '1', name: 'BC/EFA Broadway Flea Market', lat: 40.759, lng: -73.987, confidence: 0.77,
    categories: FLEA, overtureId: '90d28e53-368a-44cc-866f-bfcf73a95346',
  };
  const brooklyn = { ...bcefa, id: '2', name: 'Brooklyn Flea', overtureId: '4e49ce73-aa9e-42f2-9cba-c8550a8a4d9e' };
  const named = (name: string, categories = ['arts_and_entertainment']) => isEventPlace({ name, categories, overtureId: 'unreviewed' });

  it('drops the yearly flea market and keeps the weekly one', () => {
    expect(applyStaticGate([bcefa, brooklyn], 0.7).map((p) => p.name)).toEqual(['Brooklyn Flea']);
  });

  it.each([
    ['Armory Show', 'fbafada1-a94d-4a0d-b7f9-59c9e07523e7'],
    ['Big Apple Circus', 'c89b9a8c-22db-478f-acfe-a61f73cf2a91'],
    ['Holiday Lights At the Bronx Zoo', '02bf86e8-c45d-4ed4-bdcd-233f45a7ef3f'],
    ['SoHo Trees: Christmas Trees and Market', '0e787c43-6e07-4d62-a943-b86ffbb864f8'],
  ])('drops %s, which only the list can catch', (name, overtureId) => {
    expect(named(name)).toBe(false);
    expect(isEventPlace({ name, categories: ['arts_and_entertainment'], overtureId })).toBe(true);
  });

  it('keeps the list by Overture id, whatever the listing is now called', () => {
    expect(isEventPlace({ ...bcefa, name: 'Broadway Flea' })).toBe(true);
  });

  it.each(['Affordable Art Fair', 'Golden Door International Film Festival', 'Bushwick Open Studios', 'Harlem Biennale'])(
    'catches an unreviewed listing named %s',
    (name) => expect(named(name)).toBe(true),
  );

  it.each(['Brooklyn Flea', 'Grand Bazaar NYC', 'Queens Night Market', 'Prospect Park Parade Ground', 'Gala Art Center', 'Party Fair', 'Fair Warning'])(
    'leaves %s alone',
    (name) => expect(named(name)).toBe(false),
  );

  it('does not read a food business\'s name as an event', () => {
    expect(named('Vegan Street Fair Grand Bazaar', ['food_and_drink', 'restaurant'])).toBe(false);
  });

  it('lets through the name rule\'s one false match', () => {
    const office = { name: 'Williamstown Theatre Festival NYC Offices', categories: ['arts_and_entertainment'] };
    expect(isEventPlace({ ...office, overtureId: '4a9b5160-ae1f-465c-b56f-2826dd1eeac9' })).toBe(false);
    expect(isEventPlace({ ...office, overtureId: 'unreviewed' })).toBe(true);
  });

  it('lists each place once, by a well-formed id', () => {
    const ids = [...YEARLY_EVENTS, ...HOLIDAY_MARKETS, ...NOT_EVENTS].map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });
});

describe('closed places, labels and services by name (rule g)', () => {
  const at = { id: '1', lat: 40.73, lng: -73.99, confidence: 0.95 };
  const blocked = (name: string, categories: string[], overtureId = 'unlisted') => isBlockedPlace({ name, categories, overtureId });
  const TEA = ['food_and_drink', 'casual_eatery', 'tea_room'];
  const FRAGRANCE = ['shopping', 'specialty_store', 'cosmetics_and_fragrance_store'];
  const BAR = ['food_and_drink', 'alcoholic_beverage_venue', 'bar'];

  it('is applied by applyStaticGate: Club Empire goes, a real tea room stays', () => {
    const out = applyStaticGate([
      { ...at, name: 'Club Empire Nutrition Herbalife', categories: TEA, overtureId: 'a' },
      { ...at, id: '2', name: 'The Tea Factory', categories: TEA, overtureId: 'b' },
    ]);
    expect(out.map((p) => p.name)).toEqual(['The Tea Factory']);
  });

  it("drops closed places by id, and not another place with the name", () => {
    for (const p of [...CLOSED_PLACES, ...CLOSED_FOR_NOW]) {
      expect(blocked(p.name, ['shopping'], p.id)).toBe(true);
      expect(blocked(p.name, ['shopping'])).toBe(false);
    }
  });

  it.each([
    ['Lexington Nutrición', ['food_and_drink', 'smoothie_juice_bar']],
    ['California Massage', ['food_and_drink', 'restaurant', 'italian_restaurant']],
    ['Nuru Massage NYC', ['lifestyle_services', 'spa', 'sauna']],
    ['Yaso Virtual Kitchen In Soba Mama', ['food_and_drink', 'restaurant', 'dumpling_restaurant']],
    ['Mochi Nail', ['lifestyle_services', 'nail_salon']],
    ['Candy Beauty Salon', FRAGRANCE],
    ['Vintage Barber Shop', FRAGRANCE],
    ['Harlem Smoke Shop', ['shopping', 'candy_store']],
    ['5 Star Wine & Liquor', [...BAR, 'wine_bar']],
  ])('drops %s', (name, categories) => expect(blocked(name, categories)).toBe(true));

  it.each([
    ['The Rusty Nail', BAR],
    ['The Barber Shop Lounge', ['food_and_drink', 'restaurant']],
    ['Snails Bistro', ['food_and_drink', 'restaurant']], // not "nails": whole words only
    ['Mount Sinai Greenmarket', ['shopping', 'farmers_market']],
    ["Doctor's Cave Cafe", ['food_and_drink', 'cafe']],
    ['Corner Deli Beer & Liquor', ['food_and_drink', 'delicatessen']],
    ['99 Cent Pizza', ['food_and_drink', 'restaurant', 'pizza_restaurant']],
  ])('leaves %s alone', (name, categories) => expect(blocked(name, categories)).toBe(false));

  it('lists each place once, by a well-formed id', () => {
    const ids = [...CLOSED_PLACES, ...CLOSED_FOR_NOW, ...NOT_PLACES, ...CHECKED_OPEN].map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });
});

describe("listings with only Overture's default score (rule h)", () => {
  const SCORE = 0.9199122190475464;
  const at = { id: '1', name: 'Obscura Antiques & Oddities', lat: 40.73, lng: -73.99, categories: ['shopping', 'antique_store'], overtureId: 'x' };
  const kept = (confidence: number, overtureId = 'x') => applyStaticGate([{ ...at, confidence, overtureId }]).length === 1;

  it('drops the score as a double, and as Postgres returns a real', () => {
    expect(kept(SCORE)).toBe(false);
    expect(kept(Math.fround(SCORE))).toBe(false);
    expect(kept(0.9199122)).toBe(false);
  });

  it('drops that exact score only: a little more or less is evidence', () => {
    expect(kept(0.9199)).toBe(true);
    expect(kept(0.92)).toBe(true);
  });

  it('keeps the places checked by hand', () => {
    for (const p of CHECKED_OPEN) expect(isUnvouchedListing({ confidence: SCORE, overtureId: p.id })).toBe(false);
  });
});
