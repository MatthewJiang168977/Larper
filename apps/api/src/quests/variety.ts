import { kindOf } from './kinds';

// The day's quest is not the same kind of place as the last few days' quests. Without this, 47%
// of days repeated the day before's kind (docs/plans/quest-quality-pilot.md, section 3). It picks
// the quest only: leads are not filtered. Pure functions; quests.service reads the history.

/** Days a kind rests after a quest of that kind was offered. */
export const KIND_REST_DAYS = 3;

/** A quest offered lately: how many New York days ago (0 = today), and its tags. */
export interface RecentQuest {
  daysAgo: number;
  tags: string[];
  /** Its tags the person liked at the time (reasons.liked). */
  liked: string[];
}

interface Pickable {
  score: number;
  taste: number;
  tags: string[];
  reasons: { liked: string[] };
}

/** What a place is to this person: the kinds they like it for, or all its kinds if none. */
export const kindsFor = (tags: readonly string[], liked: readonly string[]): string[] => [
  ...new Set((liked.length ? liked : tags).map(kindOf)),
];

/**
 * The best place of a kind not offered in the last KIND_REST_DAYS days. If the person's interests
 * can't fill that many days, the oldest day is forgiven, then the next. With nothing left, the
 * best place. `places` is not empty, in any order: reports of a place not being open lower its score
 * after ranking (applyReliability), so it's sorted here.
 */
export function pickVaried<T extends Pickable>(places: readonly T[], recent: readonly RecentQuest[]): T {
  const ranked = [...places].sort((a, b) => b.score - a.score);
  // Someone with a taste only gets a different kind they like, never just anything else.
  const liked = ranked.filter((p) => p.taste > 0);
  const choices = (liked.length ? liked : ranked).map((p) => ({ p, kinds: kindsFor(p.tags, p.reasons.liked) }));
  for (let days = KIND_REST_DAYS; days >= 0; days--) {
    const used = new Set(recent.filter((q) => q.daysAgo <= days).flatMap((q) => kindsFor(q.tags, q.liked)));
    if (!used.size) break;
    const hit = choices.find((c) => !c.kinds.some((k) => used.has(k)));
    if (hit) return hit.p;
  }
  return ranked[0];
}
