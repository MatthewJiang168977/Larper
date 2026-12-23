// Placeholder-confidence places worth a look before they are dropped: any in the top 4 of any
// spot and taste at any step, or in the top 8 for any taste card downtown.
//   node rescue.cjs BEFORE.json AFTER.json OUT.json
const { writeFileSync } = require('node:fs');
const L = require('./lib.cjs'); const F = require('./fixes.cjs');
const [beforeFile, afterFile, out] = process.argv.slice(2);
const found = new Map();
const note = (p, where) => {
  if (!F.unproven(p) || F.junk(p)) return;
  const e = found.get(p.overtureId) ?? { overtureId: p.overtureId, name: p.name, category: p.category, lat: p.lat, lng: p.lng, grid: [], downtown: [] };
  if (!e[where[0]].includes(where[1])) e[where[0]].push(where[1]);
  found.set(p.overtureId, e);
};
for (const [file, sims] of [[beforeFile, [L.cosine]], [afterFile, [L.cosine, F.onceKind]]]) {
  const places = L.loadPlaces(file), slots = L.slotsFor(places);
  for (const s of L.SPOTS) {
    const ctx = L.spotContext(places, s);
    for (const pr of L.PROFILES) for (const similarity of sims) L.deck(L.rank(ctx, L.tasteOf(pr.liked, slots), slots, { similarity, keep: (p) => !F.junk(p) }), 4).forEach((p, i) => note(p, ['grid', `${s.name} / ${pr.name} #${i + 1}`]));
  }
  if (file !== afterFile) continue;
  // The same downtown points and ranking as the hand-check list.
  const pts = [[40.7265, -73.9815], [40.7286, -73.9876], [40.7359, -73.9906], [40.7347, -73.9878], [40.7308, -73.9973], [40.7295, -74.0012]].map(([lat, lng]) => L.spotContext(places, { lat, lng }));
  for (const card of L.VIBE_CARDS) {
    const user = L.tasteOf([card.id], slots), sum = new Map();
    for (const ctx of pts) for (const p of L.rank(ctx, user, slots, { similarity: F.onceKind, keep: (x) => !F.junk(x) })) if (p.taste > 0) { const e = sum.get(p.id) ?? { p, s: 0 }; e.s += p.score; sum.set(p.id, e); }
    [...sum.values()].sort((a, b) => b.s - a.s).slice(0, 8).forEach(({ p }) => note(p, ['downtown', card.id]));
  }
}
const list = [...found.values()].sort((a, b) => b.downtown.length - a.downtown.length || b.grid.length - a.grid.length);
writeFileSync(out, JSON.stringify(list, null, 1));
console.log(list.length, 'placeholder places;', list.filter((x) => x.downtown.length).length, 'rank high downtown;', list.filter((x) => x.grid.length).length, 'in the grid top 4');
