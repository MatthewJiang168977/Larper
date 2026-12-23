// Seven days at each spot, one quest a day and never the same place twice: how often a day
// repeats a kind from the three days before.  node week.cjs BEFORE.json AFTER.json
const L = require('./lib.cjs'); const F = require('./fixes.cjs');
const DAYS = 7;
const run = (file, fixed, window, profiles) => {
  const places = L.loadPlaces(file), slots = L.slotsFor(places);
  let days = 0, repeats = 0, yesterday = 0, fallback = 0, kinds = 0, people = 0, score = 0;
  for (const s of L.SPOTS) {
    const ctx = L.spotContext(places, s);
    for (const liked of profiles) {
      const user = L.tasteOf(liked, slots);
      let ranked = L.rank(ctx, user, slots, fixed ? { similarity: F.onceKind, keep: (p) => !F.unproven(p) && !F.junk(p) } : {});
      const past = []; const all = new Set(); people++;
      for (let d = 0; d < DAYS && ranked.length; d++) {
        const { pick, kept } = F.varied(ranked, window ? past.slice(-window) : [], user, slots);
        const k = F.likedKinds(pick, user, slots);
        if (d) { days++; if (past.slice(-3).some((x) => [...x].some((y) => k.has(y)))) repeats++; if ([...past.at(-1)].some((y) => k.has(y))) yesterday++; if (window && kept < Math.min(window, past.length)) fallback++; }
        score += pick.score; past.push(k); k.forEach((x) => all.add(x)); ranked = ranked.filter((p) => p.id !== pick.id);
      }
      kinds += all.size;
    }
  }
  const pct = (a, b) => `${((100 * a) / b).toFixed(0)}%`;
  return `same kind as yesterday ${pct(yesterday, days)} | as any of the last 3 days ${pct(repeats, days)} | rule relaxed ${window ? pct(fallback, days) : '-'} | kinds in 7 days ${(kinds / people).toFixed(1)} | average score ${(score / people / DAYS).toFixed(3)}`;
};
const [before, after] = process.argv.slice(2);
const three = L.PROFILES.map((p) => p.liked);
console.log('Six profiles'); console.log('  before           ', run(before, false, 0, three)); console.log('  other fixes only ', run(after, true, 0, three));
for (const w of [2, 3, 5]) console.log(`  plus variety, ${w} d`, run(after, true, w, three));
const one = [['noodle-counter'], ['matcha'], ['bathhouse'], ['thrift'], ['live-set'], ['green']];
console.log('People who liked one card'); console.log('  before           ', run(before, false, 0, one)); for (const w of [2, 3]) console.log(`  plus variety, ${w} d`, run(after, true, w, one));
