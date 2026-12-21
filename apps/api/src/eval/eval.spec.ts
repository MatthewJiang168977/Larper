import { readFileSync } from 'fs';
import { join } from 'path';
import { DEFAULT_WEIGHTS } from '../quests/scoring';
import { deckFor, evaluate, EvalPlace, EvalResult, POINTS, PROFILES, regressions } from './eval';
import { MAX_CANDIDATES } from '../quests/ranker';
import { fixture, tradeNameTrap } from './fixture';
import { parseGoldenCsv, toGoldenCsv } from './golden';
import { VIBE_CARDS } from '../profile/cards';

// The regression gate CI runs: the ranker on the synthetic fixture against the committed
// baseline (docs/eval/baseline.json). If a scoring change is meant to move these numbers,
// re-write the baseline with `pnpm --filter @larper/api eval -- --update-baseline` and say
// why in the PR.
const ROOT = join(__dirname, '../../../..');
const baseline = JSON.parse(readFileSync(join(ROOT, 'docs/eval/baseline.json'), 'utf8')) as EvalResult;

describe('offline eval', () => {
  const { places, golden } = fixture();

  it('does not regress against the committed baseline', () => {
    const result = evaluate(places, golden);
    expect(regressions(result, baseline)).toEqual([]);
    expect(result.runs).toBe(baseline.runs);
  });

  it("applies the candidate limit after the gate's filters, as the service does", () => {
    const at = POINTS[0];
    const make = (id: number, confidence: number): EvalPlace => ({
      id: String(id), overtureId: `synthetic-${id}`, name: `Synthetic ${id}`, lat: at.lat, lng: at.lng,
      categories: ['synthetic'], tags: ['cafe'], vec: { cafe: 1 }, confidence, chainLocations: 1,
    });
    const doubtful = Array.from({ length: MAX_CANDIDATES }, (_, i) => make(i + 1, 0.6));
    const deck = deckFor([...doubtful, make(MAX_CANDIDATES + 1, 0.99)], [], new Map(), at);
    expect(deck.map((p) => p.id)).toEqual([String(MAX_CANDIDATES + 1)]);
  });

  it('never offers a trade business filed under a leisure category (gate rule d)', () => {
    const at = POINTS[0];
    const { trap, control } = tradeNameTrap(at);
    const slots = new Map([['art-supply', 0], ['hobby-shop', 1]]);
    const likesHobbyShops = [1, 1];
    const deck = deckFor([trap, control], likesHobbyShops, slots, at);
    // The control is offered, so the trap was a candidate worth offering: only the gate kept it out.
    expect(deck.map((p) => p.overtureId)).toEqual([control.overtureId]);
  });

  it('has twenty profiles, of real cards', () => {
    expect(PROFILES).toHaveLength(20);
    for (const id of PROFILES.flat()) expect(VIBE_CARDS.map((c) => c.id)).toContain(id);
  });

  it('is sensitive to the scoring: dropping the chain and confidence penalties fails the gate', () => {
    const worse = evaluate(places, golden, { ...DEFAULT_WEIGHTS, taste: 0.7, rarity: 0, indie: -1, quality: -1 });
    expect(regressions(worse, baseline)).not.toEqual([]);
  });

  it('fails past the margins and not within them', () => {
    const base = { runs: 10, top1Great: 0.4, top3Great: 0.7, badOrClosed: 0.1, rated: 1 };
    expect(regressions({ ...base, top1Great: 0.35, badOrClosed: 0.12 }, base)).toEqual([]);
    expect(regressions({ ...base, top1Great: 0.34 }, base)).toHaveLength(1);
    expect(regressions({ ...base, badOrClosed: 0.13 }, base)).toHaveLength(1);
    expect(regressions({ ...base, runs: 0 }, base)).not.toEqual([]);
  });
});

describe('golden set', () => {
  it('reads the committed file, and a header alone', () => {
    expect(() => parseGoldenCsv(readFileSync(join(ROOT, 'data/golden-places.csv'), 'utf8'))).not.toThrow();
    expect(parseGoldenCsv('overture_id,rating,note,rated_at\n')).toEqual(new Map());
  });

  it('round-trips notes with commas and quotes, and refuses a bad file', () => {
    const csv = toGoldenCsv([{ overtureId: 'a', rating: 'great', note: 'go "late", after 9', ratedAt: '2026-11-26' }]);
    expect(parseGoldenCsv(csv)).toEqual(new Map([['a', 'great']]));
    expect(() => parseGoldenCsv('id,rating\n')).toThrow('header');
    expect(() => parseGoldenCsv('overture_id,rating,note,rated_at\na,superb,,2026-11-26\n')).toThrow('row 2');
    expect(() => parseGoldenCsv('overture_id,rating,note,rated_at\na,bad,,d\na,fine,,d\n')).toThrow('twice');
  });
});
