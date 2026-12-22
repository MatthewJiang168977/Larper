import { TAG_WEIGHTS, type TypeWeights } from './larper-type-weights';

// The Larper type: a pure function over the taste vector. The scales and every tag's weights
// are in larper-type-weights.ts. For display only: it never reaches the ranker
// (profile-ranking.db.spec.ts).
//
//   raw(scale)  = sum(taste[tag] * weight[tag][scale]) / sum(|taste[tag]|), in [-1, 1]
//   lean(scale) = (raw - middle) / spread, clamped to [-1, 1]
//
// The middle isn't 0, because the vibe cards aren't balanced: they lean toward food, and the
// night cards are nearly all sit-down places. So each scale has a center, and moves partly with
// the scales before it: someone who goes out at night has to linger a little more than a day
// person to be an L. Without that, four of the 16 types were about 1% or less. The shift is
// TYPE_SHIFT of the full correlation (type-simulation.ts), the most that still gives every tag
// with a clear lean its own letter (larper-type.spec.ts checks both).

export const SCALES = [
  ['B', 'T'],
  ['D', 'N'],
  ['L', 'R'],
  ['C', 'W'],
] as const;

export interface ScaleCalibration {
  /** The simulated median, once `after` is taken off. */
  center: number;
  /** How much the middle moves with each earlier scale's raw score. */
  after: readonly number[];
  /** Two standard deviations: this far from the middle is a full lean. */
  spread: number;
}

/** From type-simulation.ts, on simulated onboarding swipes. Re-run it after changing a weight. */
export const CALIBRATION: readonly ScaleCalibration[] = [
  { center: -0.060, after: [], spread: 0.435 },
  { center: 0.029, after: [-0.174], spread: 0.274 },
  { center: 0.003, after: [0.130, -0.447], spread: 0.198 },
  { center: -0.015, after: [0.107, 0.448, 0.301], spread: 0.088 },
];

/**
 * A letter already shown to the user changes only once the lean is this far past the middle
 * on the other side, so one check-in near the middle doesn't flip the type back and forth.
 */
export const SWITCH_MARGIN = 0.2;

const WEIGHTS = new Map<string, TypeWeights>(Object.values(TAG_WEIGHTS).flatMap((group) => Object.entries(group)));

export interface LetterLean {
  letter: string;
  /**
   * How far it leans to that letter: 0 is the middle, 1 is as far as it goes. Slightly
   * negative while a shown letter is being kept inside SWITCH_MARGIN.
   */
  lean: number;
}
export interface LarperType {
  code: string;
  letters: LetterLean[];
}

type TagOf = (slot: number) => string | undefined;

/** The four raw scores in [-1, 1], or null for a vector with no weighted tag. */
export function rawScores(vec: readonly number[], tagOf: TagOf): number[] | null {
  const sums = [0, 0, 0, 0];
  let total = 0;
  vec.forEach((v, slot) => {
    if (v === 0) return;
    const tag = tagOf(slot);
    const weights = tag === undefined ? undefined : WEIGHTS.get(tag);
    if (!weights) return;
    total += Math.abs(v);
    weights.forEach((w, scale) => (sums[scale] += v * w));
  });
  return total === 0 ? null : sums.map((s) => s / total);
}

/**
 * The type for a taste vector. `shown` is the type the user last saw: each of its letters
 * stays until the lean passes SWITCH_MARGIN on the other side.
 */
export function larperType(vec: readonly number[], tagOf: TagOf, shown: string | null = null): LarperType | null {
  const raw = rawScores(vec, tagOf);
  if (!raw) return null;
  const letters = raw.map((r, i): LetterLean => {
    const { center, after, spread } = CALIBRATION[i];
    const middle = after.reduce((sum, a, j) => sum + a * raw[j], center);
    const signed = Math.max(-1, Math.min(1, (r - middle) / spread)); // negative: first letter
    const [first, second] = SCALES[i];
    let letter: string = signed < 0 ? first : second;
    const kept = shown?.[i];
    if ((kept === first || kept === second) && kept !== letter && Math.abs(signed) <= SWITCH_MARGIN) letter = kept;
    const lean = letter === first ? -signed : signed;
    return { letter, lean: Math.round(lean * 100) / 100 + 0 };
  });
  return { code: letters.map((l) => l.letter).join(''), letters };
}

/** The types named so far. The owner is writing the other 12; until then they have no name. */
export const TYPE_NAMES: Readonly<Record<string, { name: string; line: string }>> = {
  BNLW: { name: 'basement regular', line: 'knows the bartender, not the address' },
  TDRC: { name: 'professional browser', line: 'one more shop, every time' },
  BDRC: { name: 'snack scout', line: 'lunch in four locations' },
  TNLW: { name: 'front row menace', line: 'claps first, usually alone' },
};
