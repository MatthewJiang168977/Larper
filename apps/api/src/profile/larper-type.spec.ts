import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { VIBE_CARDS } from './cards';
import { CALIBRATION, SCALES, SWITCH_MARGIN, TYPE_NAMES, larperType, rawScores, signedLeans } from './larper-type';
import { TAG_WEIGHTS, TASTE_GROUPS } from './larper-type-weights';
import { seedTasteVector } from './taste';
import { ALL_TYPES, calibrate, simSlotOf, simTagOf, simulateOnboarding, typeShares } from './type-simulation';

// The taxonomy's tags by section, read from the comment headers in taxonomy.yaml.
const SECTIONS: Record<string, string> = {
  'sips & sweets': 'sips',
  eats: 'eats',
  'drinks & nightlife': 'drinks',
  'do something': 'do',
  'dig through stuff': 'dig',
  outside: 'outside',
  'body & mind': 'body',
  vibes: 'vibes',
};
function taxonomy(): Record<string, string[]> {
  const yaml = readFileSync(join(__dirname, '../../../../workers/internal/taxonomy/taxonomy.yaml'), 'utf8');
  const out: Record<string, string[]> = {};
  let group = '';
  for (const line of yaml.split('\n')) {
    const header = /^\s*# --- (.+) ---/.exec(line)?.[1];
    if (header) {
      group = SECTIONS[header];
      if (!group) throw new Error(`taxonomy.yaml has a new section "${header}": give it a taste group`);
      out[group] = [];
    }
    // "- { id: 0, tag: matcha, ... }" or, for a long entry, "- id: 101" with "tag: historic" below.
    const tag = /^\s*(?:- \{ id: \d+,\s*)?tag: ([\w-]+)/.exec(line)?.[1];
    if (tag) out[group].push(tag);
  }
  // Every entry has an id: none was missed, whatever its layout.
  expect(Object.values(out).flat()).toHaveLength(yaml.split('\n').filter((l) => /^\s*-?[\s{]*id:/.test(l)).length);
  return out;
}

const dims = 160;
const vecOf = (weights: Record<string, number>) => {
  const v = new Array<number>(dims).fill(0);
  for (const [tag, w] of Object.entries(weights)) {
    const slot = simSlotOf(tag);
    if (slot === undefined) throw new Error(`no tag ${tag}`);
    v[slot] = w;
  }
  return v;
};
const typeOf = (...tags: string[]) => larperType(vecOf(Object.fromEntries(tags.map((t) => [t, 1]))), simTagOf)!.code;
const cards = (...ids: string[]) =>
  larperType(seedTasteVector(VIBE_CARDS.filter((c) => ids.includes(c.id)), [], simSlotOf, dims)!, simTagOf)!.code;

describe('tag weights', () => {
  it('give every taxonomy tag a weight and a group, the one of its section, and nothing else', () => {
    const ours = Object.fromEntries(TASTE_GROUPS.map((g) => [g, Object.keys(TAG_WEIGHTS[g]).sort()]));
    const theirs = Object.fromEntries(Object.entries(taxonomy()).map(([g, tags]) => [g, tags.sort()]));
    expect(ours).toEqual(theirs);
  });

  it('are four numbers from -1 to 1', () => {
    for (const w of Object.values(TAG_WEIGHTS).flatMap((g) => Object.values(g))) {
      expect(w).toHaveLength(4);
      for (const x of w) expect(Math.abs(x)).toBeLessThanOrEqual(1);
    }
  });

  it('a tag that clearly leans gets that letter when it is all someone likes', () => {
    for (const [tag, w] of Object.values(TAG_WEIGHTS).flatMap((g) => Object.entries(g))) {
      const code = typeOf(tag);
      w.forEach((x, i) => {
        if (Math.abs(x) >= 0.5) expect(`${tag} ${code[i]}`).toBe(`${tag} ${SCALES[i][x < 0 ? 0 : 1]}`);
      });
    }
  });
});

describe('larperType', () => {
  it("lands on the owner's four examples", () => {
    expect(typeOf('dive-bar', 'speakeasy', 'underground', 'cocktail-bar')).toBe('BNLW');
    expect(cards('hidden-bar')).toBe('BNLW');
    expect(typeOf('used-books', 'bookstore', 'stationery', 'antiques', 'thrift')).toBe('TDRC');
    expect(typeOf('bakery', 'donut', 'bagel', 'chocolate', 'cheese')).toBe('BDRC');
    expect(typeOf('live-music', 'comedy', 'jazz', 'theater')).toBe('TNLW');
  });

  it('has a name and a line for all 16 types, and no two share a name', () => {
    expect(ALL_TYPES).toHaveLength(16);
    expect(Object.keys(TYPE_NAMES).sort()).toEqual([...ALL_TYPES].sort());
    for (const [code, { name, line }] of Object.entries(TYPE_NAMES)) {
      expect(`${code} ${name.trim()}`).toMatch(/^.{4} ./);
      expect(`${code} ${line.trim()}`).toMatch(/^.{4} ./);
    }
    expect(new Set(Object.values(TYPE_NAMES).map((t) => t.name)).size).toBe(16);
  });

  it('is the same for the same vector, and whatever its length', () => {
    const v = vecOf({ matcha: 0.6, vinyl: 0.5, park: -0.2 });
    expect(larperType(v, simTagOf)).toEqual(larperType([...v], simTagOf));
    expect(larperType(v.map((x) => x * 3), simTagOf)).toEqual(larperType(v, simTagOf));
  });

  it('measures each lean from the shifted middle, so it never disagrees with the letter shown', () => {
    let shifted = 0; // letters whose raw score is on the other side of the plain center
    for (const v of simulateOnboarding(2000, 3)) {
      const raw = rawScores(v, simTagOf)!;
      const signed = signedLeans(v, simTagOf)!;
      const plain = larperType(v, simTagOf)!;
      expect(plain.letters.map((l) => l.letter).join('')).toBe(plain.code);
      plain.letters.forEach(({ letter, lean }, i) => {
        const side = SCALES[i].indexOf(letter as never) === 0 ? -1 : 1;
        expect(lean).toBeCloseTo(side * signed[i], 2); // toward the letter, by the shifted middle
        if (side * (raw[i] - CALIBRATION[i].center) < 0) shifted++;
      });
      // Holding any other type: still 0 to 1, and 0 for a letter held past the middle.
      for (const shown of ['BNLW', 'TDRC']) {
        larperType(v, simTagOf, shown)!.letters.forEach(({ letter, lean }, i) => {
          const side = SCALES[i].indexOf(letter as never) === 0 ? -1 : 1;
          expect(lean).toBeGreaterThanOrEqual(0);
          expect(lean).toBeLessThanOrEqual(1);
          expect(lean).toBeCloseTo(Math.max(0, side * signed[i]), 2);
        });
      }
    }
    expect(shifted).toBeGreaterThan(100); // or this never tested the shift
  });

  it('is null for a vector with no known tag, and ignores slots without one', () => {
    expect(larperType(new Array(dims).fill(0), simTagOf)).toBeNull();
    const v = vecOf({ matcha: 1 });
    v[dims - 1] = 5;
    expect(larperType(v, simTagOf)).toEqual(larperType(vecOf({ matcha: 1 }), simTagOf));
  });

  // Mix two tastes to put the first scale (which depends on no other) at an exact lean.
  const atLean = (lean: number) => {
    const { center, spread } = CALIBRATION[0];
    const want = center + lean * spread; // chinese is -1 on B/T, costume is +1
    return vecOf({ chinese: (1 - want) / 2, costume: (1 + want) / 2 });
  };

  it('keeps the shown letter until the lean is clearly past the middle', () => {
    const first = (lean: number, shown: string | null) => larperType(atLean(lean), simTagOf, shown)!.letters[0];
    const M = SWITCH_MARGIN;
    expect(first(0.05, null).letter).toBe('T');
    expect(first(0.05, 'BDRW')).toEqual({ letter: 'B', lean: 0 });
    expect(first(M - 0.01, 'BDRW').letter).toBe('B');
    expect(first(M + 0.01, 'BDRW').letter).toBe('T');
    expect(first(-(M - 0.01), 'TDRW').letter).toBe('T');
    expect(first(-(M + 0.01), 'TDRW').letter).toBe('B');
    for (const notAType of ['x', 'BDR', 'BDRWX', 'BDRX', '']) expect(first(0.05, notAType).letter).toBe('T');
  });

  it('checks the margin on the whole type: a small move near one middle never flips a second letter', () => {
    const differ = (a: string, b: string) => [0, 1, 2, 3].filter((i) => a[i] !== b[i]);
    let flippedTwoWithout = 0;
    let heldASecond = 0;
    for (const v of simulateOnboarding(3000, 17)) {
      const shown = larperType(v, simTagOf)!.code;
      const before = signedLeans(v, simTagOf)!;
      for (const [tag, by] of [['market', 0.03], ['dive-bar', 0.03], ['costume', 0.03], ['tea-house', 0.03], ['jazz', 0.3], ['trail', 0.3]] as const) {
        const moved = [...v];
        moved[simSlotOf(tag)!] += by;
        const after = signedLeans(moved, simTagOf)!;
        const plain = differ(shown, larperType(moved, simTagOf)!.code);
        const changed = differ(shown, larperType(moved, simTagOf, shown)!.code);
        // Nothing moved by more than the margin: nothing changes, however near the middles.
        if (after.every((x, i) => Math.abs(x - before[i]) <= SWITCH_MARGIN)) {
          expect(changed).toEqual([]);
          if (plain.length > 1) flippedTwoWithout++;
        }
        // A bigger move changes only the letters that are clearly past their own middle.
        for (const i of changed) expect(Math.abs(after[i])).toBeGreaterThan(SWITCH_MARGIN);
        if (changed.length && plain.length > changed.length) heldASecond++;
      }
    }
    // Both happen without the rule, so this test would notice if it were gone.
    expect(flippedTwoWithout).toBeGreaterThan(0);
    expect(heldASecond).toBeGreaterThan(0);
  });

  it('gives an exact tie the first letter, leaning 0, or keeps the letter shown', () => {
    const tied = larperType(atLean(0), simTagOf)!.letters[0];
    expect(tied).toEqual({ letter: 'B', lean: 0 });
    expect(larperType(atLean(1e-7), simTagOf)!.letters[0]).toEqual(tied); // float noise is still a tie
    expect(larperType(atLean(-1e-7), simTagOf)!.letters[0]).toEqual(tied);
    expect(larperType(atLean(0), simTagOf, 'TDRW')!.letters[0]).toEqual({ letter: 'T', lean: 0 });
  });

  it('gives a scale with no signal the first letter, whatever the other scales say', () => {
    // The bathhouse card alone: its tags say nothing about bites or treasures.
    const card = VIBE_CARDS.find((c) => c.id === 'bathhouse')!;
    const only = larperType(seedTasteVector([card], [], simSlotOf, dims)!, simTagOf)!;
    expect(only.code).toBe('BDLC');
    expect(only.letters[0]).toEqual({ letter: 'B', lean: 0 });
    // One tag at a time: every scale it says nothing about gets its first letter.
    for (const [tag, w] of Object.values(TAG_WEIGHTS).flatMap((g) => Object.entries(g))) {
      const { letters } = larperType(vecOf({ [tag]: 1 }), simTagOf)!;
      w.forEach((x, i) => {
        if (x === 0) expect({ tag, ...letters[i] }).toEqual({ tag, letter: SCALES[i][0], lean: 0 });
      });
    }
    // Swiped for real, passing on the other 17 cards: those do say something, and they lean T.
    const swiped = seedTasteVector([card], VIBE_CARDS.filter((c) => c !== card), simSlotOf, dims)!;
    expect(larperType(swiped, simTagOf)!.code).toBe('TDLC');
  });
});

describe('the 16 types over simulated onboarding', () => {
  const people = simulateOnboarding(60_000, 7); // not the seed CALIBRATION came from

  it('none is under 2%', () => {
    const shares = typeShares(people);
    expect(shares.size).toBe(16);
    expect(new Set(ALL_TYPES).size).toBe(16);
    expect([...shares].filter(([, s]) => s < 0.02)).toEqual([]);
  });

  it('CALIBRATION is what the simulation gives for the current weights', () => {
    calibrate(simulateOnboarding(60_000)).forEach((c, i) => {
      expect(Math.abs(c.center - CALIBRATION[i].center)).toBeLessThan(0.01);
      expect(Math.abs(c.spread - CALIBRATION[i].spread)).toBeLessThan(0.01);
      c.after.forEach((a, j) => expect(Math.abs(a - CALIBRATION[i].after[j])).toBeLessThan(0.02));
    });
    for (const x of rawScores(people[0], simTagOf)!) expect(Math.abs(x)).toBeLessThanOrEqual(1);
  });
});
