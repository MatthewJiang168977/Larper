// What kind of place it is, from its tags: which poster line it gets, and which sticker. The
// API gives the sticker (apps/api/src/stickers/sticker-types.ts), and this is a copy of its
// table: place-types.test.ts fails if the two differ, so the poster and the sticker match.

/** Each place type with its tags. Order matters: the first row that has one of a place's tags wins. */
export const PLACE_TYPE_TAGS = [
  ["photo", ["photobooth", "film-camera"]],
  ["ice-cream", ["soft-serve", "ice-cream", "shaved-ice"]],
  ["dumpling", ["dumplings"]],
  ["noodles", ["ramen", "noodles", "hand-pulled-noodles", "hot-pot"]],
  ["fish", ["seafood", "sushi", "omakase-counter"]],
  ["deli", ["deli", "bagel"]],
  ["pizza", ["pizza-slice"]],
  ["taco", ["tacos"]],
  ["pastry", ["bakery", "donut", "mochi", "ube", "black-sesame", "dessert", "chocolate", "candy"]],
  ["boba", ["bubble-tea", "thai-tea"]],
  ["tea", ["matcha", "hojicha", "tea-house"]],
  ["music", ["vinyl", "jazz", "live-music", "listening-bar", "piano-bar", "instruments"]],
  ["disco", ["karaoke", "dancing", "dance-class"]],
  ["ticket", ["comedy", "theater", "cinema", "circus"]],
  ["game", ["arcade", "video-games", "board-games", "escape-room", "hobby-shop"]],
  ["sport", ["bowling", "billiards", "mini-golf", "skating", "climbing", "target-sports", "combat-sports", "skate-surf", "bike"]],
  ["book", ["used-books", "bookstore", "comics", "zines", "library", "stationery"]],
  ["art", ["gallery", "museum", "public-art", "art-supply", "tattoo"]],
  ["animal", ["creatures", "cat-cafe", "dog-park"]],
  ["water", ["waterfront", "on-the-water"]],
  ["plant", ["plants", "botanical", "park", "trail"]],
  ["mystic", ["mystic", "crystals", "spooky"]],
  ["bath", ["bathhouse", "meditation", "fragrance"]],
  ["find", ["thrift", "antiques", "flea-market", "boutique", "sneakers", "home-goods", "souvenirs", "costume"]],
  ["landmark", ["historic", "cemetery", "temple", "cultural-center", "social-club"]],
  ["grocery", ["specialty-grocery", "cheese", "market", "juice-bar"]],
  ["drink", [
    "speakeasy", "cocktail-bar", "dive-bar", "wine-bar", "natural-wine", "beer", "whiskey", "sake", "tiki", "pub",
    "izakaya", "hookah", "cigar", "hotel-bar", "queer-bar", "sports-bar", "lounge",
  ]],
  ["coffee", ["specialty-coffee", "cafe", "hk-cafe", "internet-cafe"]],
  ["plate", [
    "korean", "japanese", "chinese-regional", "chinese", "southeast-asian", "south-asian", "middle-eastern",
    "caucasus-central-asian", "african", "caribbean", "latin-american", "eastern-european", "european", "italian",
    "diner", "bbq-southern", "vegan", "food-hall", "street-food", "brunch", "halal", "kosher", "korean-bbq",
    "theme-restaurant", "fresh-pasta",
  ]],
  // Also the answer for a place with no tag in any row.
  ["star", ["mall", "rooftop", "underground", "late-night"]],
] as const;

export type PlaceType = (typeof PLACE_TYPE_TAGS)[number][0];

export const placeTypeOf = (tags: readonly string[]): PlaceType =>
  PLACE_TYPE_TAGS.find(([, own]) => own.some((tag) => tags.includes(tag)))?.[0] ?? "star";
