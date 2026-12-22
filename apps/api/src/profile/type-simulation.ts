import { random } from '../eval/fixture';
import { VIBE_CARDS } from './cards';
import { SCALES, larperType, rawScores, type ScaleCalibration } from './larper-type';
import { TAG_WEIGHTS } from './larper-type-weights';
import { seedTasteVector } from './taste';

// Simulated onboarding swipes, to set larper-type.ts's CALIBRATION and to check how common
// each type is. Synthetic: every card is swiped, and each simulated person likes cards
// independently at a rate of their own, from picky to easygoing. Real tastes come in clusters,
// so this says no type is out of reach, not what real people will get.
//
//   pnpm --filter @larper/api build && node apps/api/dist/profile/type-simulation.js

export const ALL_TYPES = [0, 1, 2, 3].reduce<string[]>(
  (codes, i) => codes.flatMap((c) => SCALES[i].map((l) => c + l)),
  [''],
);

const TAGS = Object.values(TAG_WEIGHTS).flatMap((group) => Object.keys(group));
const SLOTS = new Map(TAGS.map((t, i) => [t, i]));
export const simSlotOf = (tag: string) => SLOTS.get(tag);
export const simTagOf = (slot: number): string | undefined => TAGS[slot];

/** Taste vectors for `people` simulated onboardings, each liking cards at a rate in `rates`. */
export function simulateOnboarding(people: number, seed = 20261221, rates: readonly [number, number] = [0.15, 0.75]): number[][] {
  const next = random(seed);
  const out: number[][] = [];
  while (out.length < people) {
    const rate = rates[0] + next() * (rates[1] - rates[0]);
    const likes = VIBE_CARDS.map(() => next() < rate);
    const vec = seedTasteVector(
      VIBE_CARDS.filter((_, i) => likes[i]),
      VIBE_CARDS.filter((_, i) => !likes[i]),
      simSlotOf,
      TAGS.length,
    );
    if (vec) out.push(vec); // no likes: onboarding refuses it too
  }
  return out;
}

/** How much of the correlation between the scales the middles follow. See larper-type.ts. */
export const TYPE_SHIFT = 0.67;

/** The calibration these vectors give: least squares on the earlier scales, then the median. */
export function calibrate(vecs: readonly number[][]): ScaleCalibration[] {
  const raw = vecs.map((v) => rawScores(v, simTagOf)!);
  const mean = SCALES.map((_, i) => raw.reduce((s, r) => s + r[i], 0) / raw.length);
  const cov = (i: number, j: number) => raw.reduce((s, r) => s + (r[i] - mean[i]) * (r[j] - mean[j]), 0) / raw.length;
  return SCALES.map((_, i) => {
    const earlier = [...Array(i).keys()];
    const after = solve(earlier.map((a) => earlier.map((b) => cov(a, b))), earlier.map((a) => cov(a, i))).map((b) => b * TYPE_SHIFT);
    const xs = raw.map((r) => after.reduce((x, b, j) => x - b * r[j], r[i])).sort((a, b) => a - b);
    const m = xs.reduce((s, x) => s + x, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / xs.length);
    return { center: xs[Math.floor(xs.length / 2)], after, spread: 2 * sd };
  });
}

// Gaussian elimination, for the symmetric positive definite systems above (at most 3 x 3).
function solve(a: number[][], b: number[]): number[] {
  const rows = a.map((r, i) => [...r, b[i]]);
  const n = b.length;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const f = rows[j][i] / rows[i][i];
      rows[j] = rows[j].map((x, k) => x - f * rows[i][k]);
    }
  }
  return rows.map((r, i) => r[n] / r[i]);
}

export function typeShares(vecs: readonly number[][]): Map<string, number> {
  const shares = new Map(ALL_TYPES.map((t) => [t, 0]));
  for (const v of vecs) {
    const { code } = larperType(v, simTagOf)!;
    shares.set(code, shares.get(code)! + 1 / vecs.length);
  }
  return shares;
}

if (require.main === module) {
  const scenarios: [string, readonly [number, number]][] = [
    ['picky to easygoing (calibration)', [0.15, 0.75]],
    ['picky: likes about 1 card in 6', [0.1, 0.25]],
    ['easygoing: likes about 3 in 4', [0.65, 0.85]],
  ];
  for (const c of calibrate(simulateOnboarding(100_000))) {
    console.log(`{ center: ${c.center.toFixed(3)}, after: [${c.after.map((x) => x.toFixed(3)).join(', ')}], spread: ${c.spread.toFixed(3)} },`);
  }
  for (const [name, r] of scenarios) {
    const shares = [...typeShares(simulateOnboarding(100_000, 7, r))].sort((a, b) => b[1] - a[1]);
    console.log(`\n${name}`);
    for (const [t, s] of shares) console.log(`${t} ${(100 * s).toFixed(1).padStart(5)}%`);
  }
}
