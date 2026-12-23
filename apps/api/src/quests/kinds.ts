// Which tags are one interest. Many places carry several tags for the same thing: every pizza
// place is also italian and european, and a hand-pulled noodle shop is tagged noodles and ramen
// too. Ranking counts each kind once (ranker.ts).
//
// Built from the tags that fire together on real places (docs/plans/quest-quality-pilot.md,
// section 2). A tag is in at most one kind; a tag in OWN_KIND is a kind by itself. A new taxonomy
// tag must be put in one or the other: kinds.spec.ts fails until it is.

export const KINDS: Readonly<Record<string, readonly string[]>> = {
  noodles: ['hand-pulled-noodles', 'ramen', 'noodles'],
  chinese: ['chinese', 'chinese-regional', 'hot-pot'],
  dumplings: ['dumplings'],
  japanese: ['japanese', 'sushi', 'omakase-counter', 'izakaya', 'sake'],
  korean: ['korean', 'korean-bbq'],
  tea: ['matcha', 'hojicha', 'tea-house', 'bubble-tea', 'thai-tea'],
  coffee: ['cafe', 'specialty-coffee', 'internet-cafe', 'hk-cafe'],
  sweets: ['dessert', 'ice-cream', 'soft-serve', 'shaved-ice', 'ube', 'black-sesame', 'mochi', 'donut', 'chocolate', 'candy'],
  bakery: ['bakery', 'bagel'],
  european: ['european', 'italian', 'pizza-slice', 'eastern-european', 'fresh-pasta'],
  'middle-eastern': ['middle-eastern', 'caucasus-central-asian'],
  latin: ['latin-american', 'tacos', 'caribbean'],
  'cocktail-bar': ['cocktail-bar', 'speakeasy', 'underground', 'listening-bar', 'lounge', 'rooftop', 'hotel-bar', 'tiki', 'whiskey'],
  'wine-bar': ['wine-bar', 'natural-wine'],
  pub: ['dive-bar', 'pub', 'beer', 'sports-bar', 'billiards'],
  stage: ['jazz', 'live-music', 'theater', 'comedy', 'piano-bar', 'karaoke', 'circus'],
  secondhand: ['thrift', 'antiques', 'flea-market'],
  crafts: ['art-supply', 'hobby-shop', 'stationery', 'costume'],
  books: ['used-books', 'bookstore', 'comics', 'zines', 'library'],
  records: ['vinyl', 'instruments'],
  games: ['arcade', 'board-games', 'bowling', 'mini-golf', 'escape-room'],
  art: ['gallery', 'museum', 'public-art'],
  outdoors: ['park', 'botanical', 'waterfront', 'trail', 'dog-park', 'on-the-water', 'bike'],
  grocery: ['specialty-grocery', 'cheese', 'market', 'food-hall'],
};

export const OWN_KIND: readonly string[] = [
  'juice-bar', 'southeast-asian', 'south-asian', 'african', 'deli', 'diner', 'bbq-southern', 'vegan',
  'street-food', 'brunch', 'seafood', 'halal', 'kosher', 'theme-restaurant', 'hookah', 'cigar',
  'queer-bar', 'dancing', 'cinema', 'photobooth', 'skating', 'climbing', 'target-sports', 'spooky',
  'mystic', 'creatures', 'cemetery', 'social-club', 'video-games', 'plants', 'crystals', 'film-camera',
  'skate-surf', 'boutique', 'sneakers', 'fragrance', 'home-goods', 'souvenirs', 'bathhouse', 'tattoo',
  'meditation', 'dance-class', 'combat-sports', 'mall', 'late-night', 'cultural-center', 'temple',
  'cat-cafe',
];

const KIND_OF = new Map(Object.entries(KINDS).flatMap(([kind, tags]) => tags.map((t) => [t, kind] as const)));

/** The kind a tag belongs to: its own name when nothing else is like it. */
export const kindOf = (tag: string): string => KIND_OF.get(tag) ?? tag;

/**
 * How well a place matches a taste vector (unit length) when each kind counts once, by the tag of
 * that kind the person likes most: the cosine with a place that has one equal tag per kind.
 */
export function matchByKind(tags: readonly string[], weightOf: (tag: string) => number): number {
  const best = new Map<string, number>();
  for (const tag of tags) {
    const kind = kindOf(tag);
    best.set(kind, Math.max(best.get(kind) ?? -Infinity, weightOf(tag)));
  }
  if (!best.size) return 0;
  return [...best.values()].reduce((a, b) => a + b, 0) / Math.sqrt(best.size);
}
