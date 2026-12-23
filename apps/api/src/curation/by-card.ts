import { applyStaticGate, MIN_CONFIDENCE } from '../quests/eligibility';
import { rankCandidates, type RankRow } from '../quests/ranker';
import { weightsFromEnv, type Scored } from '../quests/scoring';

/**
 * The places of one area as the quest ranking would order them for someone with this taste (a unit
 * vector), leaving distance out: only those that match it at all. `rows` hold the match as `taste`.
 */
export function rankForCard(
  rows: readonly Omit<RankRow, 'distanceM'>[],
  taste: readonly number[],
  slotOf: (tag: string) => number | undefined,
): Scored[] {
  const gated = applyStaticGate(rows, MIN_CONFIDENCE);
  const tagCounts: Record<string, number> = {};
  for (const p of gated) for (const t of new Set(p.tags)) tagCounts[t] = (tagCounts[t] ?? 0) + 1;
  return rankCandidates(
    gated.map((r) => ({ ...r, distanceM: 0 })),
    { total: gated.length, tagCounts },
    (tag) => taste[slotOf(tag) ?? -1] ?? 0,
    { radiusM: 1, minConfidence: MIN_CONFIDENCE, weights: weightsFromEnv(), limit: Infinity },
  ).filter((p) => p.taste > 0);
}
