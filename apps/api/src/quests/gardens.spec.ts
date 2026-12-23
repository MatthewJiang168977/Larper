import { COMMUNITY_GARDENS, gardenSeason, isCommunityGarden } from './gardens';
import { rankCandidates, type RankRow } from './ranker';
import { DEFAULT_WEIGHTS } from './scoring';

describe('community gardens', () => {
  it.each([
    ['2026-04-01T03:59:00Z', false], // 31 March, 23:59 in New York
    ['2026-04-01T04:00:00Z', true],
    ['2026-07-01T12:00:00Z', true],
    ['2026-11-01T03:59:00Z', true], // 31 October, 23:59
    ['2026-11-01T04:00:00Z', false],
    ['2026-12-22T17:00:00Z', false],
    ['2027-01-15T17:00:00Z', false],
  ])('season at %s: %s', (at, open) => expect(gardenSeason(new Date(at))).toBe(open));

  it('lists each garden once, by a well-formed id', () => {
    const ids = COMMUNITY_GARDENS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });

  it('are marked by the ranker, so the season can be applied to a cached deck', () => {
    const row = (id: string, overtureId: string): RankRow => ({
      id, overtureId, name: id, lat: 40.7 + Number(id) / 100, lng: -74, category: 'park', categories: ['park'], tags: ['park'],
      taste: 0, chainLocations: 1, confidence: 0.95, distanceM: 100, website: null, instagram: null, phone: null,
    });
    const out = rankCandidates([row('1', COMMUNITY_GARDENS[0].id), row('2', 'unlisted')], { total: 100, tagCounts: { park: 5 } }, () => 0, {
      radiusM: 1500, minConfidence: 0.7, weights: DEFAULT_WEIGHTS,
    });
    expect(Object.fromEntries(out.map((p) => [p.id, p.garden]))).toEqual({ '1': true, '2': undefined });
  });

  it('leaves out the garden open every day of the year', () => {
    expect(COMMUNITY_GARDENS.some((p) => p.name === 'West Side Community Garden')).toBe(false);
    expect(isCommunityGarden(COMMUNITY_GARDENS[0].id)).toBe(true);
    expect(isCommunityGarden('unlisted')).toBe(false);
  });
});
