// Draft: which tags are one interest. Every taxonomy tag is in exactly one kind; a tag not
// listed is its own kind. Built from the tags that fire together in the data (overlap.cjs).
const KINDS = {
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
const OF = new Map(Object.entries(KINDS).flatMap(([k, ts]) => ts.map((t) => [t, k])));
const kindOf = (tag) => OF.get(tag) ?? tag;
module.exports = { KINDS, kindOf };
