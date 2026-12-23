// How many hand-checked places a pilot area needs before every quest can be one of them.
// For each of the 18 taste cards, check the best M places; a share PASS turn out good. Then
// people with 3 to 14 liked cards take one quest a day for 14 days.  node verified.cjs AFTER.json
const L = require('./lib.cjs'); const F = require('./fixes.cjs');
const { random } = L.api('eval/fixture.js');
const places = L.loadPlaces(process.argv[2]), slots = L.slotsFor(places);
const spot = (n) => L.SPOTS.filter((s) => n.includes(s.name));
const DOWNTOWN = [['East Village, Tompkins Sq', 40.7265, -73.9815], ['East Village, St Marks', 40.7286, -73.9876], ['Union Square, park', 40.7359, -73.9906], ['Union Square, east', 40.7347, -73.9878], ['Greenwich Village, Washington Sq', 40.7308, -73.9973], ['Greenwich Village, Bleecker', 40.7295, -74.0012]].map(([name, lat, lng]) => ({ name, lat, lng }));
const AREAS = {
  'East Village + Union Sq + Greenwich Village': DOWNTOWN,
  'Midtown + Hell\'s Kitchen': spot(['Midtown, Bryant Park', 'Midtown East, Grand Central', 'Hell\'s Kitchen']),
  'Lower East Side + Chinatown + SoHo': spot(['Lower East Side', 'Chinatown, Columbus Park', 'SoHo']),
  Williamsburg: spot(['Williamsburg']), Bushwick: spot(['Bushwick']), 'Flushing': spot(['Flushing, Main St']),
};
const PASS = Number(process.env.PASS ?? 0.7), DAYS = 14, PEOPLE = 40;
const cards = L.VIBE_CARDS.map((c) => c.id);
const opts = { similarity: F.onceKind, keep: (p) => !F.unproven(p) && !F.junk(p) };
for (const [name, points] of Object.entries(AREAS)) {
  const ctxs = points.map((s) => L.spotContext(places, s));
  const best = cards.map((c) => {
    const user = L.tasteOf([c], slots), sum = new Map();
    for (const ctx of ctxs) for (const p of L.rank(ctx, user, slots, opts)) if (p.taste > 0) sum.set(p.id, (sum.get(p.id) ?? 0) + p.score);
    return [...sum].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  });
  const next = random(11);
  const people = Array.from({ length: PEOPLE }, (_, i) => {
    const pool = [...cards], liked = []; const n = [3, 5, 8, 14][i % 4];
    while (liked.length < n) liked.push(pool.splice(Math.floor(next() * pool.length), 1)[0]);
    return { liked, ctx: ctxs[i % ctxs.length] };
  });
  const ranks = people.map((q) => { const user = L.tasteOf(q.liked, slots); return { user, r: L.rank(q.ctx, user, slots, opts) }; });
  const out = [];
  for (const m of [2, 3, 4, 6, 8, 10, Infinity]) {
    const checked = new Set(m === Infinity ? places.map((p) => p.id) : best.flatMap((b) => b.slice(0, m)));
    const roll = random(5), good = new Set([...checked].filter(() => m === Infinity || roll() < PASS));
    let ok = 0, relaxed = 0, score = 0;
    for (const { user, r } of ranks) {
      let left = r.filter((p) => p.taste > 0 && good.has(p.id)); const past = [];
      for (let d = 0; d < DAYS && left.length; d++) {
        const recent = past.slice(-3), { pick, kept } = F.varied(left, recent, user, slots);
        ok++; score += pick.score; if (kept < recent.length) relaxed++;
        past.push(F.likedKinds(pick, user, slots)); left = left.filter((p) => p.id !== pick.id);
      }
    }
    out.push({ perCard: m === Infinity ? 'all places' : m, toCheck: m === Infinity ? '-' : checked.size, good: m === Infinity ? '-' : good.size, 'days with a checked quest': `${((100 * ok) / (PEOPLE * DAYS)).toFixed(0)}%`, 'same kind within 3 days': `${((100 * relaxed) / Math.max(1, ok)).toFixed(0)}%`, 'average score': (score / Math.max(1, ok)).toFixed(3) });
  }
  console.log(`\n${name}`); console.table(out);
}
