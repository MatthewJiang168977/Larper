import { readFileSync } from 'fs';
import { join } from 'path';
import { kindOf, KINDS, matchByKind, OWN_KIND } from './kinds';
import { rankCandidates, type RankRow } from './ranker';
import { DEFAULT_WEIGHTS } from './scoring';

const taxonomy = () => {
  const yaml = readFileSync(join(__dirname, '../../../../workers/internal/taxonomy/taxonomy.yaml'), 'utf8');
  return [...yaml.matchAll(/id:\s*\d+,\s*tag:\s*([a-z0-9-]+)/g)].map((m) => m[1]);
};

describe('kinds', () => {
  it('puts every taxonomy tag in exactly one place, and names no other', () => {
    const listed = [...Object.values(KINDS).flat(), ...OWN_KIND];
    expect(taxonomy().length).toBeGreaterThan(100); // the regex still reads the file
    expect([...listed].sort()).toEqual([...taxonomy()].sort());
  });

  it('gives a tag that is its own kind a name no group uses', () => {
    expect(OWN_KIND.filter((t) => t in KINDS)).toEqual([]);
  });

  it('groups the tags that fire together', () => {
    expect(new Set(['hand-pulled-noodles', 'noodles', 'ramen'].map(kindOf)).size).toBe(1);
    expect(kindOf('antiques')).toBe(kindOf('thrift'));
    expect(kindOf('bathhouse')).toBe('bathhouse');
  });
});

describe('matchByKind', () => {
  const user: Record<string, number> = { noodles: 0.6, ramen: 0.6, vinyl: 0.5, sushi: -0.1 };
  const w = (t: string) => user[t] ?? 0;

  it('counts one interest once, however many tags name it', () => {
    expect(matchByKind(['noodles', 'ramen'], w)).toBeCloseTo(matchByKind(['noodles'], w));
  });
  it('still rewards two different interests', () => {
    expect(matchByKind(['noodles', 'vinyl'], w)).toBeCloseTo(1.1 / Math.sqrt(2));
  });
  it('keeps a dislike when nothing else of the kind is liked', () => {
    expect(matchByKind(['sushi'], w)).toBeCloseTo(-0.1);
  });
  it('is 0 for a place with no tags', () => expect(matchByKind([], w)).toBe(0));
});

describe('rankCandidates counts one interest once', () => {
  const u = 1 / Math.sqrt(3);
  const area = { total: 100, tagCounts: { 'hand-pulled-noodles': 5, noodles: 5, ramen: 5, vinyl: 5, pizza: 5 } };
  const row = (id: string, tags: string[], taste: number): RankRow => ({
    id, overtureId: id, name: id, lat: 40.7 + Number(id) / 100, lng: -74, category: 'x', categories: ['x'], tags, taste,
    chainLocations: 1, confidence: 0.95, distanceM: 100, website: null, instagram: null, phone: null,
  });
  const rank = (rows: RankRow[], weightOf: (t: string) => number) =>
    rankCandidates(rows, area, weightOf, { radiusM: 1500, minConfidence: 0.7, weights: DEFAULT_WEIGHTS });

  it('a shop tagged noodles three times no longer beats a stronger single interest', () => {
    const user: Record<string, number> = { 'hand-pulled-noodles': 0.3, noodles: 0.3, ramen: 0.3, vinyl: 0.5 };
    const out = rank(
      [row('1', ['hand-pulled-noodles', 'noodles', 'ramen'], 0.9 / Math.sqrt(3)), row('2', ['vinyl'], 0.5)],
      (t) => user[t] ?? 0,
    );
    expect(out.map((p) => p.id)).toEqual(['2', '1']);
    expect(out[1].taste).toBeCloseTo(0.3);
  });

  it('never raises a match above its cosine: a pizza place, for someone who likes european', () => {
    const [p] = rank([row('1', ['pizza-slice', 'italian', 'european'], u * 0.5)], (t) => (t === 'european' ? 0.5 : 0));
    expect(p.taste).toBeCloseTo(u * 0.5);
  });
});
