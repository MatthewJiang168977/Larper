// The Larper type's tag weights, and which taste group each tag belongs to. This is the one
// file to review or edit: larper-type.ts and color-wave.ts only do arithmetic on it.
//
// A Larper type is four letters, one from each scale:
//
//   1. What you hunt:        B = bites (food and drink, bars included)
//                            T = treasures (books, records, art, odd museums, shops, shows)
//   2. When you come alive:  D = day      N = night
//   3. How you move:         L = linger in one seat      R = roam and browse
//   4. The room you want:    C = cozy     W = wild
//
// Each weight is from -1 to 1. Negative leans to the scale's first letter (B, D, L, C),
// positive to its second (T, N, R, W).
//
// - 0 means the tag doesn't clearly lean. Don't force a side.
// - Judge the usual visit to that kind of place, not the exception.
// - Some tags split: a jazz bar is T, N, L and only slightly C or W. A night market is B, N, R, W.
// - The letters are descriptions, not grades. Neither side is better.
//
// Every tag in workers/internal/taxonomy/taxonomy.yaml needs a row (larper-type.spec.ts fails
// otherwise). Changing a weight moves the cutoffs: re-run the simulation (type-simulation.ts)
// and update CALIBRATION in larper-type.ts. Nothing here is used to pick quests.

/** The taste groups, one per section of taxonomy.yaml. Ids only: the web app picks the colors. */
export const TASTE_GROUPS = ['sips', 'eats', 'drinks', 'do', 'dig', 'outside', 'body', 'vibes'] as const;
export type TasteGroup = (typeof TASTE_GROUPS)[number];

/** [B(-) T(+),  D(-) N(+),  L(-) R(+),  C(-) W(+)] */
export type TypeWeights = readonly [bt: number, dn: number, lr: number, cw: number];

export const TAG_WEIGHTS: Record<TasteGroup, Record<string, TypeWeights>> = {
  // sips & sweets               B/T   D/N   L/R   C/W
  sips: {
    'matcha':                  [-1.0, -0.6, -0.3, -0.5],
    'hojicha':                 [-1.0, -0.5, -0.4, -0.6],
    'bubble-tea':              [-1.0,  0.0,  0.4,  0.0],
    'thai-tea':                [-1.0,  0.0,  0.0,  0.0],
    'tea-house':               [-1.0, -0.5, -0.9, -0.9],
    'specialty-coffee':        [-1.0, -0.9, -0.4, -0.3],
    'cafe':                    [-1.0, -0.8, -0.6, -0.7],
    'hk-cafe':                 [-1.0, -0.4, -0.5,  0.0],
    'juice-bar':               [-1.0, -0.9,  0.5,  0.0],
    'bakery':                  [-1.0, -0.9,  0.4, -0.5],
    'mochi':                   [-1.0,  0.0,  0.4, -0.3],
    'donut':                   [-1.0, -0.8,  0.4, -0.2],
    'ube':                     [-1.0,  0.0,  0.3,  0.0],
    'black-sesame':            [-1.0,  0.0,  0.2,  0.0],
    'soft-serve':              [-1.0,  0.0,  0.5,  0.0],
    'ice-cream':               [-1.0,  0.0,  0.5, -0.2],
    'shaved-ice':              [-1.0,  0.0, -0.3,  0.0],
    'dessert':                 [-1.0,  0.2, -0.2, -0.3],
    'chocolate':               [-1.0, -0.4,  0.4, -0.4],
    'candy':                   [-1.0, -0.4,  0.5,  0.2],
    'bagel':                   [-1.0, -1.0,  0.4, -0.2],
  },
  // eats                        B/T   D/N   L/R   C/W
  eats: {
    'dumplings':               [-1.0,  0.0, -0.2, -0.3],
    'hand-pulled-noodles':     [-1.0,  0.0, -0.4,  0.0],
    'ramen':                   [-1.0,  0.3, -0.5, -0.5],
    'noodles':                 [-1.0,  0.0, -0.4, -0.4],
    'omakase-counter':         [-1.0,  0.8, -1.0, -0.5],
    'sushi':                   [-1.0,  0.3, -0.6, -0.2],
    'izakaya':                 [-1.0,  0.8, -0.7,  0.3],
    'korean':                  [-1.0,  0.3, -0.5,  0.0],
    'japanese':                [-1.0,  0.2, -0.6, -0.3],
    'chinese-regional':        [-1.0,  0.2, -0.5,  0.0],
    'chinese':                 [-1.0,  0.0, -0.4,  0.0],
    'southeast-asian':         [-1.0,  0.0, -0.4,  0.0],
    'south-asian':             [-1.0,  0.0, -0.5,  0.0],
    'middle-eastern':          [-1.0,  0.0, -0.3,  0.0],
    'caucasus-central-asian':  [-1.0,  0.2, -0.6, -0.3],
    'african':                 [-1.0,  0.2, -0.6,  0.0],
    'caribbean':               [-1.0,  0.0, -0.2,  0.2],
    'latin-american':          [-1.0,  0.0, -0.3,  0.0],
    'tacos':                   [-1.0,  0.2,  0.3,  0.3],
    'eastern-european':        [-1.0,  0.0, -0.6, -0.5],
    'european':                [-1.0,  0.4, -0.7, -0.4],
    'italian':                 [-1.0,  0.5, -0.7, -0.5],
    'pizza-slice':             [-1.0,  0.3,  0.4,  0.2],
    'deli':                    [-1.0, -0.8,  0.4,  0.0],
    'diner':                   [-1.0,  0.0, -0.6, -0.5],
    'bbq-southern':            [-1.0,  0.2, -0.5,  0.3],
    'vegan':                   [-1.0, -0.2, -0.4, -0.2],
    'food-hall':               [-1.0, -0.3,  0.8,  0.3],
    'street-food':             [-1.0,  0.2,  0.9,  0.4],
    'brunch':                  [-1.0, -1.0, -0.7,  0.0],
    'seafood':                 [-1.0,  0.3, -0.6,  0.0],
    'halal':                   [-1.0,  0.2,  0.3,  0.0],
    'kosher':                  [-1.0, -0.3, -0.3,  0.0],
    'hot-pot':                 [-1.0,  0.6, -0.9,  0.0],
    'korean-bbq':              [-1.0,  0.7, -0.8,  0.5],
    'theme-restaurant':        [-0.7,  0.3, -0.6,  0.8],
    'fresh-pasta':             [-0.9, -0.6,  0.3, -0.5],
    'specialty-grocery':       [-0.7, -0.6,  0.8,  0.0],
    'cheese':                  [-0.9, -0.5,  0.4, -0.4],
    'market':                  [-0.7, -0.8,  1.0,  0.2],
  },
  // drinks & nightlife          B/T   D/N   L/R   C/W
  drinks: {
    'speakeasy':               [-0.9,  1.0, -0.7,  0.3],
    'cocktail-bar':            [-1.0,  0.9, -0.7,  0.2],
    'dive-bar':                [-1.0,  0.9, -0.7,  0.6],
    'wine-bar':                [-1.0,  0.8, -0.8, -0.5],
    'beer':                    [-1.0,  0.6, -0.5,  0.4],
    'whiskey':                 [-1.0,  0.8, -0.8, -0.2],
    'sake':                    [-1.0,  0.8, -0.8, -0.3],
    'tiki':                    [-1.0,  0.8, -0.6,  0.8],
    'pub':                     [-1.0,  0.7, -0.8, -0.2],
    'hookah':                  [-0.6,  0.9, -0.9,  0.2],
    'cigar':                   [-0.5,  0.7, -0.9, -0.3],
    'rooftop':                 [-0.8,  0.6, -0.3,  0.6],
    'hotel-bar':               [-1.0,  0.8, -0.8, -0.4],
    'queer-bar':               [-0.8,  1.0, -0.2,  0.9],
    'sports-bar':              [-1.0,  0.6, -0.7,  0.8],
    'lounge':                  [-0.8,  0.9, -0.7,  0.0],
    'karaoke':                 [ 0.3,  1.0, -0.4,  1.0],
    'dancing':                 [ 0.4,  1.0,  0.3,  1.0],
  },
  // do something                B/T   D/N   L/R   C/W
  do: {
    'jazz':                    [ 0.8,  0.9, -0.9, -0.2],
    'live-music':              [ 0.9,  0.9, -0.5,  0.7],
    'comedy':                  [ 0.9,  0.9, -0.9,  0.4],
    'theater':                 [ 1.0,  0.7, -0.9,  0.0],
    'cinema':                  [ 1.0,  0.5, -1.0, -0.4],
    'arcade':                  [ 0.8,  0.5,  0.4,  0.8],
    'photobooth':              [ 0.8,  0.2,  0.4,  0.5],
    'escape-room':             [ 0.9,  0.2, -0.3,  0.6],
    'board-games':             [ 0.7,  0.3, -0.9, -0.5],
    'bowling':                 [ 0.8,  0.5, -0.3,  0.6],
    'billiards':               [ 0.5,  0.7, -0.4,  0.3],
    'mini-golf':               [ 0.8, -0.2,  0.6,  0.4],
    'skating':                 [ 0.8,  0.0,  0.6,  0.5],
    'climbing':                [ 0.8, -0.2,  0.3,  0.6],
    'target-sports':           [ 0.8,  0.3, -0.2,  0.8],
    'spooky':                  [ 0.9,  0.3,  0.5,  0.8],
    'mystic':                  [ 0.8,  0.2, -0.6,  0.0],
    'circus':                  [ 1.0,  0.4, -0.6,  0.9],
    'gallery':                 [ 1.0, -0.6,  0.8, -0.2],
    'museum':                  [ 1.0, -0.9,  0.8, -0.2],
    'creatures':               [ 0.9, -0.9,  0.8,  0.2],
    'public-art':              [ 0.9, -0.7,  0.9,  0.3],
    'historic':                [ 0.9, -0.8,  0.6, -0.3],
    'cemetery':                [ 0.7, -0.9,  0.8, -0.2],
    'social-club':             [ 0.0,  0.5, -0.7,  0.0],
  },
  // dig through stuff           B/T   D/N   L/R   C/W
  dig: {
    'used-books':              [ 1.0, -0.6,  0.6, -0.8],
    'bookstore':               [ 1.0, -0.6,  0.5, -0.7],
    'comics':                  [ 1.0, -0.5,  0.7,  0.0],
    'vinyl':                   [ 1.0, -0.4,  0.7,  0.0],
    'video-games':             [ 1.0,  0.0,  0.5,  0.3],
    'thrift':                  [ 1.0, -0.7,  1.0,  0.2],
    'antiques':                [ 1.0, -0.7,  0.9, -0.3],
    'flea-market':             [ 1.0, -0.9,  1.0,  0.4],
    'stationery':              [ 1.0, -0.7,  0.7, -0.6],
    'art-supply':              [ 1.0, -0.7,  0.7, -0.4],
    'hobby-shop':              [ 1.0, -0.5,  0.7,  0.0],
    'plants':                  [ 0.9, -0.8,  0.6, -0.5],
    'crystals':                [ 0.9, -0.5,  0.6,  0.2],
    'film-camera':             [ 1.0, -0.7,  0.5,  0.0],
    'instruments':             [ 1.0, -0.6,  0.5,  0.0],
    'skate-surf':              [ 1.0, -0.6,  0.6,  0.6],
    'boutique':                [ 1.0, -0.7,  0.8,  0.0],
    'sneakers':                [ 1.0, -0.6,  0.7,  0.3],
    'fragrance':               [ 1.0, -0.6,  0.6, -0.3],
    'home-goods':              [ 1.0, -0.7,  0.7, -0.5],
    'souvenirs':               [ 1.0, -0.7,  0.7,  0.0],
    'zines':                   [ 1.0, -0.5,  0.6,  0.3],
    'costume':                 [ 1.0, -0.5,  0.6,  0.8],
  },
  // outside                     B/T   D/N   L/R   C/W
  outside: {
    'park':                    [ 0.0, -0.9,  0.6, -0.3],
    'botanical':               [ 0.4, -0.9,  0.7, -0.5],
    'waterfront':              [ 0.0, -0.7,  0.8,  0.0],
    'dog-park':                [ 0.0, -0.8,  0.3,  0.2],
    'trail':                   [ 0.0, -1.0,  1.0,  0.3],
    'on-the-water':            [ 0.0, -0.9,  0.7,  0.6],
    'bike':                    [ 0.0, -0.9,  1.0,  0.5],
  },
  // body & mind                 B/T   D/N   L/R   C/W
  body: {
    'bathhouse':               [ 0.0,  0.0, -0.9, -0.6],
    'tattoo':                  [ 0.5,  0.0, -0.7,  0.7],
    'meditation':              [ 0.0, -0.6, -0.9, -0.8],
    'dance-class':             [ 0.3,  0.3,  0.3,  0.5],
    'combat-sports':           [ 0.0,  0.0,  0.0,  0.8],
  },
  // vibes                       B/T   D/N   L/R   C/W
  vibes: {
    'underground':             [ 0.0,  0.7, -0.4,  0.5],
    'mall':                    [ 0.6, -0.6,  0.9,  0.0],
    'late-night':              [-0.5,  1.0,  0.0,  0.4],
    'internet-cafe':           [ 0.4,  0.6, -0.9,  0.2],
    'library':                 [ 1.0, -0.9, -0.6, -0.9],
    'cultural-center':         [ 0.8, -0.5,  0.3,  0.0],
    'temple':                  [ 0.4, -0.7, -0.2, -0.4],
    'cat-cafe':                [-0.3, -0.7, -0.8, -0.7],
    'listening-bar':           [-0.3,  0.9, -0.9, -0.3],
    'natural-wine':            [-1.0,  0.8, -0.7,  0.0],
    'piano-bar':               [ 0.0,  1.0, -0.7,  0.3],
  },
};
