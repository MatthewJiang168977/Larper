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
  { center: -0.051, after: [], spread: 0.434 },
  { center: 0.031, after: [-0.162], spread: 0.277 },
  { center: 0.002, after: [0.127, -0.454], spread: 0.198 },
  { center: -0.015, after: [0.104, 0.443, 0.303], spread: 0.088 },
];

/**
 * Once a type has been shown, it is kept as a whole until some letter's lean is this far past
 * the middle on the other side; then only the letters that are that far past change. The middles
 * move with the earlier scales, so without this a small move on one scale could flip another.
 */
export const SWITCH_MARGIN = 0.2;

/** Closer to the middle than this is a tie: float4 storage alone moves a lean about this much. */
const TIE = 1e-5;

const WEIGHTS = new Map<string, TypeWeights>(Object.values(TAG_WEIGHTS).flatMap((group) => Object.entries(group)));

export interface LetterLean {
  letter: string;
  /** How far it leans to that letter, from the scale's own (shifted) middle: 0 to 1, never negative. */
  lean: number;
}
export interface LarperType {
  code: string;
  letters: LetterLean[];
}

type TagOf = (slot: number) => string | undefined;

/** The four raw scores in [-1, 1], or null for a vector with no weighted tag. */
export function rawScores(vec: readonly number[], tagOf: TagOf): number[] | null {
  return scores(vec, tagOf)?.raw ?? null;
}

function scores(vec: readonly number[], tagOf: TagOf) {
  const sums = [0, 0, 0, 0];
  const signal = [false, false, false, false];
  let total = 0;
  vec.forEach((v, slot) => {
    if (v === 0) return;
    const tag = tagOf(slot);
    const weights = tag === undefined ? undefined : WEIGHTS.get(tag);
    if (!weights) return;
    total += Math.abs(v);
    weights.forEach((w, scale) => {
      sums[scale] += v * w;
      if (w !== 0) signal[scale] = true;
    });
  });
  return total === 0 ? null : { raw: sums.map((s) => s / total), signal };
}

/**
 * Each scale's lean from its shifted middle, in [-1, 1]: negative is the first letter, positive
 * the second. 0 for a tie, and for a scale none of the vector's tags say anything about, which
 * would otherwise get its letter from the other scales.
 */
export function signedLeans(vec: readonly number[], tagOf: TagOf): number[] | null {
  const s = scores(vec, tagOf);
  if (!s) return null;
  return s.raw.map((r, i) => {
    if (!s.signal[i]) return 0;
    const { center, after, spread } = CALIBRATION[i];
    const middle = after.reduce((sum, a, j) => sum + a * s.raw[j], center);
    const lean = Math.max(-1, Math.min(1, (r - middle) / spread));
    return Math.abs(lean) < TIE ? 0 : lean;
  });
}

const isType = (code: string | null): code is string =>
  code?.length === SCALES.length && SCALES.every((letters, i) => (letters as readonly string[]).includes(code[i]));

/**
 * The type for a taste vector, or null for one with no known tag. `shown` is the type the user
 * last saw (SWITCH_MARGIN). With none shown, a lean of exactly 0 gets the scale's first letter:
 * B, D, L or C.
 */
export function larperType(vec: readonly number[], tagOf: TagOf, shown: string | null = null): LarperType | null {
  const leans = signedLeans(vec, tagOf);
  if (!leans) return null;
  const letters = leans.map((signed, i): LetterLean => {
    const [first, second] = SCALES[i];
    const now = signed <= 0 ? first : second;
    const letter = isType(shown) && Math.abs(signed) <= SWITCH_MARGIN ? shown[i] : now;
    // A letter being held just past the middle leans 0, not to the other side.
    return { letter, lean: letter === now ? Math.round(Math.abs(signed) * 100) / 100 : 0 };
  });
  return { code: letters.map((l) => l.letter).join(''), letters };
}

/** Every type's name and line, in the owner's words: don't reword them. */
export const TYPE_NAMES: Readonly<Record<string, { name: string; line: string }>> = {
  BDLC: { name: 'coffee connoisseur', line: 'one coffee. four hours.' },
  BDLW: { name: 'ibuprofen hangover', line: 'brunch is a recovery plan.' },
  BDRC: { name: 'snack scout', line: 'lunch in four locations' },
  BDRW: { name: 'tapioca overdose', line: '"one more boba," four bobas ago.' },
  BNLC: { name: 'eye bags', line: 'the chairs are up. still talking.' },
  BNLW: { name: 'basement regular', line: 'knows the bartender, not the address' },
  BNRC: { name: 'second dinner', line: 'the first one was research.' },
  BNRW: { name: 'werewolf ripping his shirt off', line: 'was normal until about 11pm.' },
  TDLC: { name: 'library ghost', line: "has a chair. everyone knows it's theirs." },
  TDLW: { name: 'main character', line: 'went to the matinee alone. best company there.' },
  TDRC: { name: 'professional browser', line: 'one more shop, every time' },
  TDRW: { name: 'thrift goat', line: "paid five dollars for it. can't say what it is." },
  TNLC: { name: 'malibu nights', line: 'slow songs, low lights, no plans to leave.' },
  TNLW: { name: 'front row menace', line: 'claps first, usually alone' },
  TNRC: { name: 'closing time browser', line: '"five more minutes," said to every bookstore.' },
  TNRW: { name: 'spontaneous spark', line: 'left for one thing. came home with a story.' },
};
