// Drafts of the proposed fixes, for measuring only. Nothing in the product reads this file.
const { kindOf } = require('./kinds.cjs');
const { elig, cosine } = require('./lib.cjs');
const { normalizeName } = elig;

// Fix 2: one interest counts once. Per kind, only the place's tag the person likes most, and never
// more than today's cosine. Without that cap, pizza places (tagged pizza-slice, italian, european)
// become full matches for "natural wine, small plates", which lists european.
// Needs only the place's tags and the similarity the query already returns, so no reload.
function onceOnly(user, slots, _vec, p) {
  const best = {};
  for (const t of p.tags) { const k = kindOf(t), u = user[slots.get(t)]; if (best[k] === undefined || u > best[k]) best[k] = u; }
  const v = Object.values(best);
  return v.length ? v.reduce((a, b) => a + b, 0) / Math.sqrt(v.length) : 0;
}
const onceKind = (user, slots, vec, p) => Math.min(cosine(user, slots, vec), onceOnly(user, slots, vec, p));

// Fix 4: Overture's placeholder confidence: an "open" signal and no evidence beyond the listing.
const PLACEHOLDER = Math.fround(0.9199122190475464);
const unproven = (p) => Math.fround(p.confidence) === PLACEHOLDER;

// Fix 6: names that say it is not somewhere to go. `soft` terms spare venues, as the trade rule does.
const HARD = ['herbalife', 'nutrition', 'nutricion', 'nuru', 'massage', 'bodywork', 'virtual kitchen', 'laser hair removal'];
const SOFT = ['smoke shop', 'vape', 'cannabis', 'dispensary', 'nail', 'nails', 'nail salon', 'hair salon', 'beauty salon', 'barber shop', 'barbershop', 'aesthetics', 'urgent care', 'vet care'];
const LABELS = ['mount sinai doctors centre street', 'nyc tri state area', 'new york lower east side', 'estatua de la libertad new york', 'croton point park croton', 'maplecrest park maplewood nj', 'xuat khau lao đong cac nuoc uy tin nhat'];
const has = (n, terms) => terms.find((t) => ` ${n} `.includes(` ${t} `)) ?? null;
function junk(p) {
  const n = normalizeName(p.name);
  const hard = has(n, HARD); if (hard) return hard;
  if (LABELS.includes(n)) return 'listed by name';
  if (p.categories.includes('wine_bar') && has(n, ['liquor', 'liquors'])) return 'liquor store as wine bar';
  if (p.categories.some((c) => elig.NAME_PLAY_CATEGORIES.includes(c))) return null;
  const soft = has(n, SOFT);
  return soft && !has(n, elig.VENUE_NAME_WORDS) ? soft : null;
}

// Fix 3: the kinds of a place the person leans toward (all its kinds if none).
function likedKinds(p, user, slots) {
  const liked = p.tags.filter((t) => user[slots.get(t)] > 0);
  return new Set((liked.length ? liked : p.tags).map(kindOf));
}
/**
 * The day's quest: the best place of a kind not offered in the last `recent.length` days. If the
 * person's interests can't fill that many days, the oldest day is forgiven, then the next; with
 * nothing at all, the best place. `recent` is oldest first, each day a set of kinds.
 */
function varied(ranked, recent, user, slots) {
  const liked = ranked.filter((p) => p.taste > 0).map((p) => ({ p, k: [...likedKinds(p, user, slots)] }));
  for (let from = 0; from < recent.length; from++) {
    const used = new Set(recent.slice(from).flatMap((s) => [...s]));
    const hit = liked.find((x) => !x.k.some((k) => used.has(k)));
    if (hit) return { pick: hit.p, kept: recent.length - from };
  }
  return { pick: ranked[0], kept: 0 };
}
module.exports = { onceKind, onceOnly, unproven, junk, likedKinds, varied, kindOf };
