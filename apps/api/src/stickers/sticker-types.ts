// The stickers a journal can hold (docs/plans/journal-stickers.md, "Sticker types"). No imports,
// so a web test can load this file and check the web app's poster lines and art against it.
//
// The database accepts the same 42 names (migration 0028; stickers.db.spec.ts compares them).
// They are stored for good: never rename or reuse one.

/** Each place type with its tags. Order matters: the first row that has one of a place's tags wins. */
export const PLACE_TYPE_TAGS = [
  ['photo', ['photobooth', 'film-camera']],
  ['ice-cream', ['soft-serve', 'ice-cream', 'shaved-ice']],
  ['dumpling', ['dumplings']],
  ['noodles', ['ramen', 'noodles', 'hand-pulled-noodles', 'hot-pot']],
  ['fish', ['seafood', 'sushi', 'omakase-counter']],
  ['deli', ['deli', 'bagel']],
  ['pizza', ['pizza-slice']],
  ['taco', ['tacos']],
  ['pastry', ['bakery', 'donut', 'mochi', 'ube', 'black-sesame', 'dessert', 'chocolate', 'candy']],
  ['boba', ['bubble-tea', 'thai-tea']],
  ['tea', ['matcha', 'hojicha', 'tea-house']],
  ['music', ['vinyl', 'jazz', 'live-music', 'listening-bar', 'piano-bar', 'instruments']],
  ['disco', ['karaoke', 'dancing', 'dance-class']],
  ['ticket', ['comedy', 'theater', 'cinema', 'circus']],
  ['game', ['arcade', 'video-games', 'board-games', 'escape-room', 'hobby-shop']],
  ['sport', ['bowling', 'billiards', 'mini-golf', 'skating', 'climbing', 'target-sports', 'combat-sports', 'skate-surf', 'bike']],
  ['book', ['used-books', 'bookstore', 'comics', 'zines', 'library', 'stationery']],
  ['art', ['gallery', 'museum', 'public-art', 'art-supply', 'tattoo']],
  ['animal', ['creatures', 'cat-cafe', 'dog-park']],
  ['water', ['waterfront', 'on-the-water']],
  ['plant', ['plants', 'botanical', 'park', 'trail']],
  ['mystic', ['mystic', 'crystals', 'spooky']],
  ['bath', ['bathhouse', 'meditation', 'fragrance']],
  ['find', ['thrift', 'antiques', 'flea-market', 'boutique', 'sneakers', 'home-goods', 'souvenirs', 'costume']],
  ['landmark', ['historic', 'cemetery', 'temple', 'cultural-center', 'social-club']],
  ['grocery', ['specialty-grocery', 'cheese', 'market', 'juice-bar']],
  ['drink', [
    'speakeasy', 'cocktail-bar', 'dive-bar', 'wine-bar', 'natural-wine', 'beer', 'whiskey', 'sake', 'tiki', 'pub',
    'izakaya', 'hookah', 'cigar', 'hotel-bar', 'queer-bar', 'sports-bar', 'lounge',
  ]],
  ['coffee', ['specialty-coffee', 'cafe', 'hk-cafe', 'internet-cafe']],
  ['plate', [
    'korean', 'japanese', 'chinese-regional', 'chinese', 'southeast-asian', 'south-asian', 'middle-eastern',
    'caucasus-central-asian', 'african', 'caribbean', 'latin-american', 'eastern-european', 'european', 'italian',
    'diner', 'bbq-southern', 'vegan', 'food-hall', 'street-food', 'brunch', 'halal', 'kosher', 'korean-bbq',
    'theme-restaurant', 'fresh-pasta',
  ]],
  // Also the answer for a place with no tag in any row.
  ['star', ['mall', 'rooftop', 'underground', 'late-night']],
] as const;

/** Stickers for no kind of place: people swap to them, and a check-in never gives one. */
export const EXTRA_TYPES = [
  'blob', 'trust-me', 'made-it', 'sleepy', 'bwa', 'grumpy', 'frog-mode',
  'rat', 'cherries', 'denim-star', 'red-swirl', 'blue-swirl',
] as const;

/** In code points: count with textLength (text/one-line.ts), never .length. */
export const CAPTION_MAX = 140;

export type PlaceType = (typeof PLACE_TYPE_TAGS)[number][0];
export type StickerType = PlaceType | (typeof EXTRA_TYPES)[number];

export const PLACE_TYPES: readonly PlaceType[] = PLACE_TYPE_TAGS.map(([type]) => type);
export const STICKER_TYPES: readonly StickerType[] = [...PLACE_TYPES, ...EXTRA_TYPES];

export const isStickerType = (x: unknown): x is StickerType => STICKER_TYPES.includes(x as StickerType);

/** The sticker a check-in gives, from the place's tags. */
export const placeTypeOf = (tags: readonly string[]): PlaceType =>
  PLACE_TYPE_TAGS.find(([, own]) => own.some((tag) => tags.includes(tag)))?.[0] ?? 'star';
