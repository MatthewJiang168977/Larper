import { WAVE_MIN_SHARE, colorWave } from './color-wave';
import { TASTE_GROUPS } from './larper-type-weights';
import { simSlotOf, simTagOf, simulateOnboarding } from './type-simulation';

const vecOf = (weights: Record<string, number>) => {
  const v = new Array<number>(160).fill(0);
  for (const [tag, w] of Object.entries(weights)) v[simSlotOf(tag)!] = w;
  return v;
};
const wave = (weights: Record<string, number>) => colorWave(vecOf(weights), simTagOf)!;

describe('colorWave', () => {
  it('always has 3 to 5 different known groups, strongest first, with shares that add up to 1', () => {
    for (const v of simulateOnboarding(2000, 11)) {
      const w = colorWave(v, simTagOf)!;
      expect(w.length).toBeGreaterThanOrEqual(3);
      expect(w.length).toBeLessThanOrEqual(5);
      expect(new Set(w.map((b) => b.group)).size).toBe(w.length);
      for (const b of w) {
        expect(TASTE_GROUPS).toContain(b.group);
        expect(b.share).toBeGreaterThan(0);
      }
      const shares = w.map((b) => b.share);
      expect(shares.reduce((s, x) => s + Math.round(x * 100), 0)).toBe(100);
      expect(shares).toEqual([...shares].sort((a, b) => b - a));
    }
  });

  it('gives the same wave for the same vector, and with float noise', () => {
    const v = vecOf({ matcha: 0.5, vinyl: 0.5, jazz: 0.5, park: 0.5 }); // all tied
    expect(colorWave([...v], simTagOf)).toEqual(colorWave(v, simTagOf));
    expect(colorWave(v.map((x, i) => x + (i % 2 ? 1e-7 : -1e-7) * Math.sign(x)), simTagOf)).toEqual(colorWave(v, simTagOf));
  });

  it('weighs groups by liked tags only', () => {
    expect(wave({ matcha: 0.6, cafe: 0.2, vinyl: 0.2, jazz: 0.2, 'dive-bar': -0.9 })).toEqual([
      { group: 'sips', share: 0.67 },
      { group: 'do', share: 0.17 },
      { group: 'dig', share: 0.16 },
    ]);
  });

  it('fills up to three with thin bands, least passed on first', () => {
    const w = wave({ matcha: 1, ramen: -0.2, 'dive-bar': -0.1 });
    expect(w[0].group).toBe('sips');
    expect(w.slice(1).map((b) => b.group)).toEqual(['do', 'dig']);
    for (const b of w.slice(1)) expect(b.share).toBeCloseTo(WAVE_MIN_SHARE, 1);
  });

  it('is null when nothing is liked', () => {
    expect(colorWave(new Array(160).fill(0), simTagOf)).toBeNull();
  });
});
