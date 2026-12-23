// Shared by the pilot quest-quality measurements (docs/plans/quest-quality-pilot.md).
// Ranks real places with the API's own code: build apps/api first. Read-only.
const { createRequire } = require('node:module');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ROOT = join(__dirname, '../../..');
const api = (p) => require(join(ROOT, 'apps/api/dist', p));
const apiRequire = createRequire(join(ROOT, 'apps/api/package.json'));
const ngeohash = apiRequire('ngeohash');
const ev = api('eval/eval.js');
const { VIBE_CARDS } = api('profile/cards.js');
const { seedTasteVector } = api('profile/taste.js');
const { DEMO_TASTE } = api('demo/demo-account.js');
const { cellOf, cellsCovering, haversineM } = api('quests/geo.js');
const { rankCandidates, MAX_CANDIDATES, DECK_SIZE } = api('quests/ranker.js');
const { mmr, DEFAULT_WEIGHTS } = api('quests/scoring.js');
const elig = api('quests/eligibility.js');

const SPOTS = [
  ['Midtown, Bryant Park', 40.7536, -73.9832], ['Midtown East, Grand Central', 40.7527, -73.9772],
  ['Hell\'s Kitchen', 40.7638, -73.9918], ['Chelsea', 40.7465, -74.0014], ['Union Square', 40.7359, -73.9906],
  ['East Village, Tompkins Sq', 40.7265, -73.9815], ['Greenwich Village, Washington Sq', 40.7308, -73.9973],
  ['Lower East Side', 40.7185, -73.9880], ['Chinatown, Columbus Park', 40.7155, -73.9995], ['SoHo', 40.7233, -74.0000],
  ['Financial District', 40.7075, -74.0090], ['Upper West Side', 40.7857, -73.9757], ['Upper East Side', 40.7736, -73.9566],
  ['Harlem, 125th St', 40.8090, -73.9480], ['Washington Heights', 40.8420, -73.9390], ['Williamsburg', 40.7145, -73.9615],
  ['Greenpoint', 40.7300, -73.9545], ['Bushwick', 40.7040, -73.9210], ['Bed-Stuy', 40.6870, -73.9440],
  ['Fort Greene', 40.6892, -73.9745], ['Park Slope', 40.6720, -73.9780], ['Crown Heights', 40.6720, -73.9500],
  ['Sunset Park, 8th Ave', 40.6370, -74.0040], ['Coney Island', 40.5755, -73.9810], ['Long Island City', 40.7447, -73.9485],
  ['Astoria', 40.7644, -73.9235], ['Jackson Heights', 40.7475, -73.8915], ['Flushing, Main St', 40.7596, -73.8300],
  ['Bronx, Arthur Ave', 40.8547, -73.8885], ['Staten Island, St George', 40.6430, -74.0760],
].map(([name, lat, lng]) => ({ name, lat, lng }));

const PROFILES = [
  { name: 'Demo account', liked: DEMO_TASTE.liked },
  { name: 'Food', liked: ['noodle-counter', 'counter-seat', 'late-night'] },
  { name: 'Sweets and tea', liked: ['matcha', 'boba', 'line-dessert'] },
  { name: 'Night out', liked: ['hidden-bar', 'live-set', 'natty-wine'] },
  { name: 'Digger', liked: ['crate-digging', 'thrift', 'paper'] },
  { name: 'Outdoors and culture', liked: ['green', 'odd-museum', 'bathhouse'] },
];

const loadPlaces = (file) => JSON.parse(readFileSync(file, 'utf8'));

function slotsFor(places) {
  const tags = new Set(VIBE_CARDS.flatMap((c) => c.tags));
  for (const p of places) for (const t of Object.keys(p.vec)) tags.add(t);
  return new Map([...tags].sort().map((t, i) => [t, i]));
}
const tasteOf = (liked, slots) =>
  seedTasteVector(VIBE_CARDS.filter((c) => liked.includes(c.id)), [], (t) => slots.get(t), slots.size);

// Everything about a spot that doesn't depend on the person.
function spotContext(places, spot) {
  const center = cellOf(spot.lat, spot.lng);
  const cells = new Set(cellsCovering(center.lat, center.lng, ev.RADIUS_M));
  const area = { total: 0, tagCounts: {} };
  const near = [];
  for (const p of places) {
    if (Math.abs(p.lat - center.lat) > 0.05 || Math.abs(p.lng - center.lng) > 0.07) continue;
    if (cells.has(ngeohash.encode(p.lat, p.lng, 6))) {
      area.total++;
      for (const t of p.tags) area.tagCounts[t] = (area.tagCounts[t] ?? 0) + 1;
    }
    const distanceM = haversineM(center.lat, center.lng, p.lat, p.lng);
    if (distanceM > ev.RADIUS_M || !elig.meetsConfidence(p.confidence, elig.DEFAULT_MIN_CONFIDENCE)) continue;
    if (!elig.CATEGORY_EXCEPTION_IDS.includes(p.overtureId) && elig.isBlockedCategory(p.categories)) continue;
    near.push({ p, distanceM });
  }
  return { area, near };
}

const cosine = (user, slots, vec) => {
  let dot = 0, norm = 0, un = 0;
  for (const [t, w] of Object.entries(vec)) { dot += user[slots.get(t)] * w; norm += w * w; }
  for (const u of user) un += u * u;
  return norm && un ? dot / Math.sqrt(norm * un) : 0;
};

// The ranked list. opts.similarity replaces the cosine, opts.keep filters places.
function rank(ctx, user, slots, opts = {}) {
  const sim = opts.similarity ?? cosine;
  const rows = ctx.near.filter(({ p }) => !opts.keep || opts.keep(p)).map(({ p, distanceM }) => ({
    ...p, category: p.categories.at(-1) ?? '', taste: sim(user, slots, p.vec, p), distanceM, website: null, instagram: null, phone: null,
  })).sort((a, b) => b.taste - a.taste || a.id.length - b.id.length || (a.id < b.id ? -1 : 1)).slice(0, MAX_CANDIDATES);
  const byId = new Map(rows.map((r) => [r.id, r]));
  return rankCandidates(rows, ctx.area, (t) => user[slots.get(t) ?? -1] ?? 0, {
    radiusM: ev.RADIUS_M, minConfidence: elig.DEFAULT_MIN_CONFIDENCE, weights: opts.weights ?? DEFAULT_WEIGHTS,
  }).map((s) => ({ ...s, categories: byId.get(s.id).categories, overtureId: byId.get(s.id).overtureId, vec: byId.get(s.id).vec }));
}
const deck = (ranked, k = DECK_SIZE) => mmr(ranked, k);

module.exports = { ROOT, api, apiRequire, ev, elig, SPOTS, PROFILES, VIBE_CARDS, loadPlaces, slotsFor, tasteOf, spotContext, cosine, rank, deck, mmr, haversineM };
