-- Take the shared demo account's reports out of place reliability (docs/plans/quality-engine.md,
-- section 2: the demo account emits no PlaceReport).
--
-- Migration 0024's backfill copied every "was it open?" answer in place_hours_facts, the demo
-- account's included: SQL can't tell it from a person, but its quests can be told apart. A
-- demo reset deletes the quests: place_hours_facts.quest_id goes NULL with them, so a
-- backfilled demo answer has no quest, and a report's own quest_id (no foreign key) dangles. A simulated check-in is marked in the quest's reasons.
-- Neither is a person's report. (Reports with no user are the curator's verdicts: kept.)
--
-- Data only, additive for old pods: apply with the API rollout or before it. The places that
-- lose a report are marked stale, so the reliability-worker recomputes them. A suspension
-- stays until a hand verification lifts it, as after a history deletion (0024).

WITH gone AS (
  DELETE FROM place_reports r
  WHERE r.user_id IS NOT NULL
    AND (r.quest_id IS NULL
         -- place_reports.quest_id has no foreign key: a quest deleted by the demo reset leaves it
         -- dangling. A person's quests are deleted only with their reports (delete_my_history).
         OR NOT EXISTS (SELECT FROM quests q WHERE q.id = r.quest_id)
         OR EXISTS (SELECT FROM quests q
                    WHERE q.id = r.quest_id AND coalesce((q.reasons->>'simulated')::boolean, false)))
  RETURNING r.place_id
)
INSERT INTO place_reliability (place_id, stale)
SELECT DISTINCT place_id, true FROM gone
-- Locked in place order, as delete_my_history does, so concurrent writers can't deadlock.
ORDER BY place_id
ON CONFLICT (place_id) DO UPDATE SET stale = true;
