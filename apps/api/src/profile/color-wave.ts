import { TAG_WEIGHTS, TASTE_GROUPS, type TasteGroup } from './larper-type-weights';

// The color wave: the 3 to 5 taste groups a user leans toward most, with their shares. A pure
// function over the taste vector, so the same vector always gives the same wave. Ids only: the
// web app owns the colors.

export const WAVE_MIN = 3;
export const WAVE_MAX = 5;
/** A group past the third needs this share of the taste. Also what a filler group counts as. */
export const WAVE_MIN_SHARE = 0.05;

export interface WaveBand {
  group: TasteGroup;
  /** Two decimals; the shares of a wave add up to 1. */
  share: number;
}

const GROUP_OF = new Map(TASTE_GROUPS.flatMap((g) => Object.keys(TAG_WEIGHTS[g]).map((tag) => [tag, g] as const)));

/** Strongest first, or null for a vector that likes nothing. */
export function colorWave(vec: readonly number[], tagOf: (slot: number) => string | undefined): WaveBand[] | null {
  const liked = new Map<TasteGroup, number>(TASTE_GROUPS.map((g) => [g, 0]));
  const net = new Map(liked);
  vec.forEach((v, slot) => {
    const tag = tagOf(slot);
    const group = tag === undefined ? undefined : GROUP_OF.get(tag);
    if (!group) return;
    if (v > 0) liked.set(group, liked.get(group)! + v);
    net.set(group, net.get(group)! + v);
  });
  const total = [...liked.values()].reduce((a, b) => a + b, 0);
  if (total === 0) return null;

  // Rounded before comparing, so float noise can't reorder two equal groups. Ties keep the
  // order of TASTE_GROUPS (the sort is stable); groups with no liking at all go by how little
  // they were passed on.
  const round = (x: number) => Math.round((x / total) * 1e4) / 1e4;
  const ranked = TASTE_GROUPS.map((group) => ({ group, share: round(liked.get(group)!), net: round(net.get(group)!) })).sort(
    (a, b) => b.share - a.share || b.net - a.net,
  );
  // Someone who liked one kind of thing still gets three bands: the rest are thin fillers.
  const bands = ranked
    .filter((b, i) => i < WAVE_MIN || (i < WAVE_MAX && b.share >= WAVE_MIN_SHARE))
    .map((b) => ({ group: b.group, weight: Math.max(b.share, WAVE_MIN_SHARE) }));

  // Hundredths, rounded down; what's left goes one each from the strongest, so a stronger band
  // is never the smaller one.
  const sum = bands.reduce((s, b) => s + b.weight, 0);
  const hundredths = bands.map((b) => Math.floor((b.weight / sum) * 100));
  const left = 100 - hundredths.reduce((a, b) => a + b, 0); // less than one per band
  for (let i = 0; i < left; i++) hundredths[i]++;
  return bands.map((b, i) => ({ group: b.group, share: hundredths[i] / 100 }));
}
