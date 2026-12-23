import { NEIGHBORHOODS } from '../curation/neighborhoods';
import { checkedKey, handCheckedAreasFromEnv, isInside } from './hand-checked';
import { rankCandidates, type RankRow } from './ranker';
import { DEFAULT_WEIGHTS } from './scoring';

describe('QUEST_HAND_CHECKED', () => {
  const slugs = (raw?: string) => handCheckedAreasFromEnv(raw).map((n) => n.slug);

  it('is off unless it names a neighborhood', () => {
    for (const raw of ['', ' ', 'off', 'OFF']) expect(slugs(raw)).toEqual([]);
    expect(slugs('downtown')).toEqual(['east-village', 'union-square', 'greenwich-village']);
    expect(slugs('union-square, east-village')).toEqual(['east-village', 'union-square']);
  });

  it.each(['on', 'true', 'east village', 'east-village,', 'downtown,union-square'])('refuses %j at start', (raw) =>
    expect(() => handCheckedAreasFromEnv(raw)).toThrow(/QUEST_HAND_CHECKED/),
  );
});

describe('isInside', () => {
  it.each([
    ['Tompkins Square', 40.7265, -73.9815, true],
    ['Union Square', 40.7359, -73.9906, true],
    ['Washington Square', 40.7308, -73.9973, true],
    ['Bryant Park', 40.7536, -73.9832, false],
    ['Lower East Side', 40.7185, -73.988, false],
    ['Bushwick', 40.704, -73.921, false],
  ])('%s', (_name, lat, lng, inside) => expect(isInside(NEIGHBORHOODS, { lat, lng })).toBe(inside));

  it('is never inside when the flag is off', () => expect(isInside([], { lat: 40.7265, lng: -73.9815 })).toBe(false));
});

describe('a checked place', () => {
  it('stays in the ranking however low it comes', () => {
    const row = (n: number): RankRow => ({
      id: String(n), overtureId: String(n), name: `Place ${n}`, lat: 40.7 + n / 1000, lng: -74, category: 'x', categories: ['x'], tags: ['vinyl'],
      taste: 1 / n, chainLocations: 1, confidence: 0.95, distanceM: 100, website: null, instagram: null, phone: null,
    });
    const rows = [1, 2, 3, 4, 5].map(row);
    const ids = (keep?: Set<string>) =>
      rankCandidates(rows, { total: 100, tagCounts: { vinyl: 5 } }, () => 1, {
        radiusM: 1500, minConfidence: 0.7, weights: DEFAULT_WEIGHTS, limit: 2, keep,
      }).map((p) => p.id);
    expect(ids()).toEqual(['1', '2']);
    expect(ids(new Set(['1', '5']))).toEqual(['1', '2', '5']);
  });

  it('changes the cache key when it is added, not when the order differs', () => {
    expect(checkedKey(new Set(['1', '2']))).toBe(checkedKey(new Set(['2', '1'])));
    expect(checkedKey(new Set(['1', '2']))).not.toBe(checkedKey(new Set(['1'])));
  });
});
