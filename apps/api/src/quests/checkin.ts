// The check-in geofence, kept pure so the rule can be tested on its own.
//
// A check-in counts within CHECKIN_RADIUS_M of the place, plus the phone's reported GPS
// accuracy capped at MAX_ACCURACY_BONUS_M (so a vague fix can't check in from blocks
// away). When it fails, the message depends on whether the fix could tell: if its own
// uncertainty circle still reaches the place's radius, the user may well be there and
// the fix is too rough to say; otherwise they're confidently somewhere else.
// A three-tier alternative (accept rough fixes as "unverified" at reduced weight) is
// written up in docs/decisions/0002-checkin-accuracy-tiers.md, deferred until the
// check-in log below shows real distances and accuracies.

export const CHECKIN_RADIUS_M = 75;
export const MAX_ACCURACY_BONUS_M = 50;

export type GeofenceOutcome = 'accepted' | 'too_far' | 'too_rough';

export interface Geofence {
  outcome: GeofenceOutcome;
  distanceM: number;
  accuracyM: number | null;
  allowedM: number;
}

export function judgeCheckIn(distanceM: number, accuracyM?: number): Geofence {
  const allowedM = CHECKIN_RADIUS_M + Math.min(accuracyM ?? 0, MAX_ACCURACY_BONUS_M);
  const base = { distanceM, accuracyM: accuracyM ?? null, allowedM };
  if (distanceM <= allowedM) return { outcome: 'accepted', ...base };
  const couldBeThere = accuracyM !== undefined && distanceM - accuracyM <= CHECKIN_RADIUS_M;
  return { outcome: couldBeThere ? 'too_rough' : 'too_far', ...base };
}

const FEET_PER_M = 3.28084;
const M_PER_MILE = 1609.344;

/**
 * "390 ft", "1.8 mi", "190 mi": feet, to the nearest ten, up to 1,000, then miles. Only for words
 * people read (the rule and the log stay in metres), and the same as apps/web/lib/format.ts.
 */
export function formatDistance(m: number): string {
  const feet = Math.max(10, Math.round((m * FEET_PER_M) / 10) * 10);
  if (feet < 1000) return `${feet} ft`;
  const miles = m / M_PER_MILE;
  return `${miles < 100 ? Number(miles.toFixed(1)) : Math.round(miles)} mi`;
}

/** The 422 body for a rejected check-in: a message for people, a code for the client. */
export function rejection(g: Geofence) {
  if (g.outcome === 'too_rough') {
    return {
      code: 'too_rough' as const,
      accuracyM: Math.round(g.accuracyM ?? 0),
      message:
        `Your location is too rough to tell (±${formatDistance(g.accuracyM ?? 0)}). ` +
        'Turn on precise location or step outside, then try again.',
    };
  }
  return {
    code: 'too_far' as const,
    distanceM: Math.round(g.distanceM),
    message: `You're ${formatDistance(g.distanceM)} away. Check in when you're there.`,
  };
}

/** Every check-in attempt's final outcome, as logged. */
export type CheckInOutcome = GeofenceOutcome | 'no_position' | 'not_found' | 'conflict' | 'error';

export interface CheckInAttempt {
  questId: string;
  userId: string;
  outcome: CheckInOutcome;
  geofence?: Geofence;
  /** The shared demo account (demo/demo-account.ts): recorded, but reported apart. */
  demo: boolean;
  /**
   * The demo account checked in away from the place: the geofence said no (outcome keeps
   * what it said), but the quest completes anyway as a labelled simulated check-in, since
   * demo visitors are mostly nowhere near the demo area. Only ever with `demo`.
   */
  simulated?: boolean;
}

// Each attempt is also stored (migration 0014, kept 90 days), since logs go with the
// pod; ops/checkin-report.ts summarizes them. The quest id is stored only if the quest
// is the user's own, so a not_found or someone else's id records NULL.
export const RECORD_ATTEMPT_SQL = `INSERT INTO checkin_attempts (quest_id, outcome, distance_m, accuracy_m, allowed_m, demo)
  VALUES ((SELECT id FROM quests WHERE id = $1::bigint AND user_id = $2::bigint), $3, $4, $5, $6, $7)`;

export function attemptParams(a: CheckInAttempt) {
  const g = a.geofence;
  return [a.questId, a.userId, a.outcome, g?.distanceM ?? null, g?.accuracyM ?? null, g?.allowedM ?? null, a.demo];
}

// One line per attempt, JSON after a fixed prefix, so `grep checkin` + a JSON parser
// gives distance / accuracy / outcome over time. Nothing that identifies the user: no
// coordinates (distance to the place is all the rule needs) and no user id. The quest id
// is enough to tie a Try again to its first attempt; tying it back to a person takes the
// database, not the logs.
export function checkInLogLine(a: CheckInAttempt): string {
  const g = a.geofence;
  return `checkin ${JSON.stringify({
    questId: a.questId,
    outcome: a.outcome,
    distanceM: g ? Math.round(g.distanceM * 10) / 10 : null,
    accuracyM: g?.accuracyM != null ? Math.round(g.accuracyM * 10) / 10 : null,
    allowedM: g ? Math.round(g.allowedM * 10) / 10 : null,
    ...(a.simulated ? { simulated: true } : {}),
  })}`;
}
