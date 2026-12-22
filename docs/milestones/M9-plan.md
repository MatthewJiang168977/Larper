# M9 plan: Profile & Taste Identity

> **Profile backend, 2026-12-21.** `0027_profile_prefs` is the profile's own table
> ([Profile backend](#profile-backend-2026-12-21)). Place inspections (#186) are on hold and take
> the next free number when they come back. The placeholders `profile_stats`, `tag_families` and `share_cards` below take the next
> free numbers when they're built. MBTI and a star sign are back, as optional labels the user
> picks: this replaces the spec's "no MBTI" and the "star sign is dropped" lines below.

> **Renumbered a third time, 2026-12-01.** `0026_drop_demo_reports` (the shared demo account's
> reports leave place reliability) takes `0026`, so M9's placeholders are now
> `0027_profile_stats`, `0028_tag_families`, `0029_share_cards`, here and below.
>
> **Renumbered again, 2026-11-26.** `docs/plans/quality-engine.md` takes `0023`-`0025`
> (`place_facts`, place reliability, "worth it?"), so M9's placeholders are now
> `0027_profile_stats`, `0028_tag_families`, `0029_share_cards`, here and below.
>
> **Migrations renumbered, 2026-11-23.** M9 phases 2-5 are parked by
> `docs/plans/industry-ready-plan.md`. `db/migrations` now runs to **0022**
> (`0017` is `saved_places`, `0018`-`0019` place hours, `0020` `delete_my_data`, `0021`
> `clerk_deletions_pending`, `0022` `weekly_email`). M9's remaining
> migrations start at **0023**: `0023_profile_stats`,
> `0024_tag_families`, `0025_share_cards`. The star sign (formerly 0022) is dropped.
> **These are placeholders**: numbers are assigned at merge, so re-check `db/migrations`
> when work resumes. [Profile v1](#profile-v1-the-smallest-version-worth-shipping) needs only one
> of them (share cards) and takes the next free number.
>
> Earlier renumbering, 2026-11-16: `0017` taken by `saved_places` (#90), `0018` by place hours.

> **Renumbered 2026-10-25.** Migrations 0010-0015 are taken (service roles, skip reasons,
> the demo reset, check-in attempts, `places.location_suspect`), so M9's start at **0016**;
> decision records 0002-0004 are taken too, so M9's are **0005** and **0006**. The
> per-service database roles (0010, decision 0003) are live: every M9 migration grants its
> tables to the roles that need them and updates `apps/api/src/db/roles.db.spec.ts`.
> Other parts of this plan predate the public demo (restricted sign-ups, the shared demo
> account and its nightly reset, rate limits already in place, the web app on Vercel). The
> next section folds in the owner's decisions of 2026-10-25; where it and the older text
> below disagree, it wins.

## Phases and decisions (2026-10-25, checked against `main` on 2026-11-08)

Each phase is its own PR, and each deploy is approved separately.

| Phase | What | Migration |
|---|---|---|
| 1 | Quest facts: `accepted_at`, `completed_at`, `rarity` on `quests` | `0016_quest_facts` |
| 2 | `profile_stats`, the profile-stats consumer, rebuild, lag metric, demo-reset change | `0027_profile_stats` |
| 3 | Tag families, palette, archetypes | `0028_tag_families` |
| 4 | `GET /me/profile`, web profile page | none |
| 5 | Share cards | `0029_share_cards` |

The star sign from archetype or birthday (build step 16, open question 11) is **dropped**, and with it
its migration. Since 2026-12-21 a user can pick a star sign from a list instead.

**Profile v1 (below) is a thin slice across phases 3-5** for when users have a few
check-ins each. It deliberately skips phase 2 and most of phase 3.

Decisions, which close the matching open questions below:

1. **Consumer (open question 1).** Keep the separate profile-stats consumer, the spec's
   two-consumer design.
2. **Demo account.** It gets a profile but no share cards (the API answers 403). The
   nightly reset **restores a baseline profile**, so a visitor never sees an empty
   "surveying" page, and the demo skips the 5-accept archetype cold start.
3. **Streaks (open question 2).** Days are counted in the metro time zone
   (`America/New_York`), with no per-user zone column: the shared demo account would flip
   between its visitors' zones. **Expansion must use each region's own time zone.**
4. **Percentile (open question 3).** Shown only once at least 20 users have at least 3
   check-ins each.
5. **Connections.** Raise `max_connections` rather than shrink the API's pool, but only
   where it's needed: 60 in `values-demo.yaml` for the 1 OCPU / 6 GB VM, which is full at
   50 of 50. The live VM stays at 100 (below).

Skips, also from the 2026-10-25 proposal: `status = 'skipped'` where `skip_reason` is NULL
(a plain Skip) or `not_my_thing`. The other "Not today" reasons, and `unstated`, are
neutral, as #25 decided. `not-today` is only allowed from `accepted`, so those quests
still count as accepts.

### For Phase 2 (2026-11-08)

None of these affects Phase 1. The owner decided the first two, and the rules on
`places.location_suspect` and the day boundary.

- **`max_connections` (decided).** `values-oci-a1max.yaml`, the live VM, stays at **100**:
  70 are used (60 of role limits plus 10 reserved), so the new role fits with no change,
  and 60 there would make the chart refuse to render. `values-demo.yaml` goes to **60**.
- **Baseline demo profile (decided): a baseline flag on the row.** The consumer recomputes
  a user from `quests`, and the reset deletes the demo's quests, so the first event after
  a reset would otherwise overwrite the baseline with near-empty stats. `profile_stats`
  gets a baseline flag, the nightly reset writes the demo's baseline row with it set, and
  the recompute leaves a flagged row alone. Rebuild, and so `rebuild -compare`, must treat
  a flagged row the same way.
- **Simulated check-ins** are `completed` quests marked `reasons.simulated`, only on the
  demo account, and they skip the geofence. Their facts are stored as for any check-in.
  They must stay out of the percentile, along with the demo's row, and out of anything
  that says a user was really somewhere. `reasons || '{"simulated": true}'` leaves
  `reasons->'rarest'` intact.
- **`places.location_suspect` (decided): the recompute doesn't read it.** A reload can set
  it after a check-in, and a flag changing would alter stats with no event, so `rebuild
  -compare` would report differences. A real check-in passed the geofence at that point
  anyway. It already keeps suspect places out of decks and of `area_stats`, so rarity
  stored at offer time isn't computed from them.
- **One quest a day** means at most one check-in per metro day except on the demo, so
  streak days and check-ins nearly coincide, and the 5-accept cold start takes at least
  five days. **Shared day boundary (decided):** streak days use the same boundary as
  `doneToday` (`DAY_TIME_ZONE` in `quests.service.ts`), and the Go consumer has to match
  it, with a test that fails if the two differ.
- **`rarity` can be 0** for a real offer (fewer than two places in the area, or no tag
  rarer than the rest). The niche score treats 0 as a value and NULL as unknown.
- **PostHog** stays separate: its events are client-side funnel counts with no user id, so
  they can't feed `profile_stats`. Phase 4 adds any profile events to `lib/analytics.ts`
  and keeps `/privacy` in step; Phase 1 sends none.

## Profile backend (2026-12-21)

The API and database half of Profile v1, without share cards. It extends v1 with what the user
writes and with the Larper type, which takes the place of the archetypes for now.

**Stored** in `profile_prefs`, one row per user, deleted with the user: a class line (40
characters), up to 3 answered prompts (a known id and 120 characters), an optional MBTI and star
sign from fixed lists, and a drawing. No birthday. The drawing is pen and eraser strokes (whole
numbers on a 1000 x 1000 canvas) with a `wobbly` or `paper` style, at most 64 KB, never SVG, HTML
or an image. The row also keeps the Larper type last shown.

The eight prompts are the owner's. Ids are permanent:

| Id | Prompt |
|---|---|
| `best-seat` | the best seat in the city is… |
| `cross-a-bridge` | i will cross a bridge for… |
| `gatekeeping` | a place i'm gatekeeping (borough only) |
| `my-order` | my order, and don't judge me |
| `peaked-at` | i peaked at… |
| `hill-to-die-on` | the hill i'll die on |
| `perfect-thursday` | a perfect thursday ends at… |
| `ask-me-about` | ask me about the time i… |

"Borough only" is a request in the wording. The API stores free text and can't check it.

**`GET /me/profile`** calculates the rest on read, from real check-ins only (simulated ones don't
count): check-ins, areas (distinct geohash6 cells, about 0.9 x 0.6 km), New York calendar weeks with a
check-in, the first find, mood and milestones. **`PUT /me/profile`** replaces everything the user
can save; every field is required and null clears one, so a forgotten field can't erase anything.
The shared demo account reads a made-up sample and can't save.

**Mood** is the blob's, never stored, by New York calendar days since the last real check-in:
`new` (none yet), `bright` (0 to 2), `waiting` (3 to 6), `asleep` (7 or more). There is no sad,
angry or disappointed mood: staying home is never punished. The API returns only the name.

**Milestones** are which of 1, 3 and 7 check-ins the user has reached. They only go back if the
user deletes their history.

### Larper type

Four letters, one from each scale:

| Scale | | |
|---|---|---|
| What you hunt | **B** bites: food and drink, bars included | **T** treasures: books, records, art, odd museums, shops, shows |
| When you come alive | **D** day | **N** night |
| How you move | **L** linger in one seat | **R** roam and browse |
| The room you want | **C** cozy | **W** wild |

Every tag has a weight from -1 to 1 on each scale, in
`apps/api/src/profile/larper-type-weights.ts`: 0 when it doesn't clearly lean, judged by the usual
visit to that kind of place. A jazz bar is T, N, L and only slightly C or W; a night market is B,
N, R, W. The letters are descriptions, not grades. The names and lines are the owner's:

| Type | Name | Line |
|---|---|---|
| BDLC | coffee connoisseur | one coffee. four hours. |
| BDLW | ibuprofen hangover | brunch is a recovery plan. |
| BDRC | snack scout | lunch in four locations |
| BDRW | tapioca overdose | "one more boba," four bobas ago. |
| BNLC | eye bags | the chairs are up. still talking. |
| BNLW | basement regular | knows the bartender, not the address |
| BNRC | second dinner | the first one was research. |
| BNRW | werewolf ripping his shirt off | was normal until about 11pm. |
| TDLC | library ghost | has a chair. everyone knows it's theirs. |
| TDLW | main character | went to the matinee alone. best company there. |
| TDRC | professional browser | one more shop, every time |
| TDRW | thrift goat | paid five dollars for it. can't say what it is. |
| TNLC | malibu nights | slow songs, low lights, no plans to leave. |
| TNLW | front row menace | claps first, usually alone |
| TNRC | closing time browser | "five more minutes," said to every bookstore. |
| TNRW | spontaneous spark | left for one thing. came home with a story. |

The cutoffs come from 100,000 simulated onboardings (`type-simulation.ts`). Night cards are nearly
all sit-down places (day/night and linger/roam correlate at about -0.76), so with fixed cutoffs four
types were at 1% or less. Each scale's middle therefore moves partly with the scales before it.
Shares on a fresh sample:

| BDLC | BDLW | BDRC | BDRW | BNLC | BNLW | BNRC | BNRW |
|---|---|---|---|---|---|---|---|
| 8.5% | 2.3% | 7.8% | 4.8% | 9.9% | 8.2% | 2.9% | 5.7% |

| TDLC | TDLW | TDRC | TDRW | TNLC | TNLW | TNRC | TNRW |
|---|---|---|---|---|---|---|---|
| 5.5% | 2.6% | 8.9% | 9.8% | 4.6% | 7.9% | 2.3% | 8.2% |

**The cutoffs come from simulated swipes, not real people.** Simulated people like each card
independently, at rates from 15% to 75%. Real tastes cluster, so real shares will differ; people
who like very few or nearly all cards push some types to about 1%. Recheck the cutoffs against
real users after the pilot, and don't tune them further before then.

Rules (`larper-type.spec.ts` tests each):

- How far a letter leans is measured from its own shifted middle, from 0 to 1, so it never
  disagrees with the letter shown.
- The last shown type is kept as a whole until some letter's lean is more than 0.2 past the middle
  on the other side. Then only the letters that far past change, so a small move near one middle
  can't flip a second letter. A letter held just past its middle leans 0.
- An exact tie, or a scale none of the user's tags say anything about, gets the first letter (B, D,
  L or C) with a lean of 0, or keeps the letter already shown. Liking only bathhouses says nothing
  about bites or treasures, so it is a B. Passing on a card counts as saying something:
  liking the bathhouse card and passing on the other 17 is a T.
- No taste profile, no type: null, never a default.

**The type, MBTI and star sign never affect ranking** (`profile-ranking.db.spec.ts`), and neither
does mood. The color wave is 3 to 5 taste groups (the taxonomy's sections) with shares; the web
app owns the colors.

## Profile v1: the smallest version worth shipping

Written 2026-11-22 for pickup in mid-December, once users have about **3 check-ins each**.
Checked against `main` on 2026-11-22. The decisions above stand; where v1 differs from the
full plan it says so, and three of its choices were confirmed by the owner on 2026-11-22 (marked ⚑).

### What v1 is

A private profile page at `/profile`, linked from the header next to the journal, with:

| Piece | Where it comes from |
|---|---|
| **Color wave** | The user's `taste_profiles.vec`, mapped to 3-5 colors: stable hue per tag family, weighted by the top families; same vector, same palette. Rendered client-side. |
| **Check-in count** | `count(*)` of the user's `quests` with `status = 'completed'`, excluding `reasons.simulated`. |
| **Areas visited** | Distinct `places.geohash6` over those check-ins, about 0.9 x 0.6 km each. Called areas, not neighborhoods: `places` has no neighborhood field (owner, 2026-12-21; the full plan below still says geohash5). |
| **Journal link** | A link to the existing `/journal`. No new journal UI. |
| **Share card** | An opt-in card with the palette, the check-in count and the area count, and nothing else: **no place names, addresses, coordinates or times**. Unguessable random token, only its SHA-256 stored, revocable, one active card per user, `GET /share/:token` public and rate-limited, unknown and revoked tokens both 404 identically. The demo account gets a profile but no card (403), as decided. |

Below 3 check-ins the page shows the palette and "n of 3 check-ins until your card", with
no share button. A zero-check-in user still sees their colors, so the page is never empty.

### How v1 differs from the full plan

- ⚑ **Decided: computed on read, no `profile_stats`, no consumer.** One query per profile view over
  a user's own quests (a few dozen rows), which is open question 1's own alternative. This
  skips phase 2 entirely: no new table, no worker, no rebuild, no lag metric, no chaos run.
  Phase 2's consumer is still the plan for percentiles and archetypes; v1's read model
  would be replaced by it, not migrated.
- ⚑ **Decided: tag families are a committed map, not a column.** A tag-to-family map in
  `apps/api/src/profile/` (generated from the comment headers in `taxonomy.yaml`), with a
  test that fails if a taxonomy tag has no family. That skips `0028_tag_families` and the
  `syncTags` change. If families should live in Postgres later, add the column then.
- **One migration: `share_cards`**, shaped as in the schema table below (`token_hash
  bytea PK`, `user_id` cascading from `users`, `payload jsonb`, `created_at`, `revoked_at`,
  one active card per user). It takes the next free number (`0027` went to `profile_prefs`),
  and the numbers above shift up by one. It must grant to the API's role and update
  `apps/api/src/db/roles.db.spec.ts`, as every M9 migration does.
- ⚑ **Decided: the card is a snapshot** (open question 4's recommendation): `payload` is built when
  the card is created from a whitelist of fields, so a later check-in can't leak into an
  old link. Creating a new card revokes the old one.
- **The share page is a normal web route** (`/share/:token`). The web app is on Vercel now,
  which closes open question 5. The server-rendered OG image is deferred.

Tests v1 still needs: palette determinism (same vector, same colors; tiny float noise,
same colors; 3-5 colors), the share payload whitelist (no place names, coordinates, ISO
dates or user ids), and the 404/429/403 behaviors. Account deletion exists now (`0020`,
`0021`), so `ON DELETE CASCADE` on `share_cards` covers it; check the delete-my-data test
lists the new table. `/privacy` and the PostHog events in `lib/analytics.ts` stay in step.

### What's deferred

| Deferred | Why |
|---|---|
| **Archetypes** (k-means, names, `archetypes.json`) | Needs 5 accepts per user and enough users to cluster; the demo would need a baseline. A name for a profile with three check-ins would be noise. |
| **Niche score and percentile** | The percentile needs 20 users with 3 check-ins each (decision 4), and the score needs stored `rarity`, which is NULL on every quest offered before 0016. |
| **Streaks** | One quest a day makes streak days and check-ins nearly the same number. The metro-day boundary (decision 3) and its Go/TypeScript test come with the consumer. |
| **`profile_stats`, consumer, rebuild, lag metric, chaos test** | Phase 2. Not needed to show three numbers. |
| **Rarest category** | Privacy edge (open question 12): `nearby = 1` can narrow down a place. |
| **OG image for the share link** | Cosmetic; add once cards get shared. |
| ~~**Star sign**~~ | Built 2026-12-21 as an optional pick from a list, with no birthday. |

### What Phase 1 has collected, and what's missing

Phase 1 (`0016_quest_facts`, #79) is merged on `main`: `act()` sets `accepted_at` and
`completed_at`, and `offer()` stores `rarity`. What v1 can use:

- **Check-ins: all history.** `status = 'completed'` is stored for every quest, and
  `coalesce(completed_at, updated_at)` is the exact check-in time (completed is terminal),
  so the count and the neighborhoods work for quests from before 0016 too.
- **Taste vector.** `taste_profiles.vec` for every user who finished onboarding (source
  `onboarding`, or `events` once the taste-worker has updated it), plus `tags (slot, tag)`
  to name the slots.
- **Place geography.** `places.geohash6` for the neighborhood cells.
- **`accepted_at` and `rarity` from the deploy of 0016 onward**, and `reasons.rarest`
  (`{tag, nearby}`) on every quest, though v1 doesn't show it.

What's missing:

- **No neighborhood names**: only geohash cells.
- **No tag families in the database**, only comment headers in `taxonomy.yaml` (v1's map
  fixes that in code).
- **No `profile_stats`, no `share_cards`**, no consumer.
- **No stored `rarity` on older quests** (NULL), and `accepted_at` is NULL on older
  skipped quests, so accepts and skips can't be split exactly before 0016.
- **No user time zone**; days use `America/New_York` (decision 3).
- **I haven't checked live data.** Whether 0016 is deployed on the Oracle VM, and how many
  users have 3 check-ins, is unknown from the repo. Before pickup, run a read-only count
  (a person with access, since this is a live system):
  `SELECT count(*) FILTER (WHERE n >= 3) AS users_with_3, count(*) AS users_with_any FROM (SELECT user_id, count(*) n FROM quests WHERE status = 'completed' AND NOT coalesce((reasons->>'simulated')::boolean, false) GROUP BY user_id) c;`
  and `SELECT count(*) FILTER (WHERE rarity IS NOT NULL) FROM quests;` to see how much
  rarity has accumulated.

Plan for the spec in [`M9-profile.md`](M9-profile.md), written 2026-10-17 against commit
`b843f4e`. Phase 1 (quest facts) is built and merged; nothing else is. File paths are real unless marked **new**. Decisions
that need the owner are collected under [Open questions](#open-questions-and-risks); where
the plan picks a default, it says so.

## What the codebase gives us

- **Events.** The API writes a protobuf `QuestEvent` (`event_id`, `user_id`, `quest_id`,
  `place_id`, `action`, `occurred_at`; `proto/larper/events/v1/events.proto`) to `outbox`
  in the same transaction as the quest update (`apps/api/src/quests/quests.service.ts`
  `act()`, `apps/api/src/events/outbox.ts`). `outbox-relay` publishes to `user.events`
  (6 partitions, keyed by user id) after commit and prunes sent rows after 7 days
  (`workers/cmd/outbox-relay/main.go:25, 64-69`). Only accept, skip and complete produce
  events; offers and expiries don't.
- **Consumer pattern.** `taste-worker` (`workers/cmd/taste-worker/main.go`): consumer group,
  manual commits after the DB commit, `processed_events (consumer, event_id)` insert in
  the same transaction as the effect, retry with backoff, poison records to
  `user.events.dlq`. The `processed_events` primary key is already `(consumer, event_id)`
  (`db/migrations/0005_events.up.sql`), so a second consumer needs no schema change for
  dedupe.
- **Quest facts.** `quests` keeps only the current `status` plus `created_at` and
  `updated_at` (`db/migrations/0003_quests.up.sql`). `completed` and `skipped` are
  terminal (`apps/api/src/quests/transitions.ts`), so a completed row's `updated_at` is
  its check-in time. But a skipped row doesn't say whether it was accepted first (skip is
  allowed from `offered` and `accepted`), and the offer-time rarity isn't stored: the
  score's rarity part exists in `Scored.parts.rarity` (`apps/api/src/quests/scoring.ts`)
  and only `score` and `reasons` (`liked`, `rarest: {tag, nearby}`, `indie`) are saved.
- **Tags.** 150 tags in `workers/internal/taxonomy/taxonomy.yaml`, grouped only by
  comment headers (sips & sweets, eats, drinks & nightlife, do something, dig through
  stuff, outside, body & mind, vibes). There is no machine-readable family. The API reads
  slot/tag from the `tags` table (`apps/api/src/profile/tags.service.ts`), which
  `places.syncTags` writes on every load (`workers/internal/places/places.go`).
- **Gaps that matter for M9.** Workers expose no metrics, and the only ServiceMonitor and
  dashboard are the API's (`infra/helm/larper/templates/monitoring.yaml`,
  `infra/helm/larper/dashboards/api.json`). The API has no rate limiting. The k6 scripts
  only call `GET /quests/today` (`loadtest/quests.js`), so no load test produces events.
  The web app isn't deployed by the chart (no template for it; it runs with `pnpm
  web:dev`), which matters for a public share URL.

## Redpanda retention: rebuild from Postgres

The topics Job creates `user.events` with partitions and replication only
(`infra/helm/larper/templates/workers.yaml:23-25`), and nothing else in the chart or the
code sets a retention, so the topic inherits the broker's defaults. Checked on the k3d
stack (Redpanda v24.2.7, started with `--mode=dev-container`, which doesn't change these)
with `rpk cluster config get log_retention_ms` and `rpk topic describe user.events -c`:

| Setting | Value | Source |
|---|---|---|
| `retention.ms` | 604800000 (7 days) | `DEFAULT_CONFIG` (cluster `log_retention_ms`) |
| `retention.bytes` | -1 (no size limit) | `DEFAULT_CONFIG` |
| `cleanup.policy` | `delete` | `DEFAULT_CONFIG` |
| `segment.ms` / `segment.bytes` | 1209600000 (14 days) / 128 MiB | `DEFAULT_CONFIG` |

Retention deletes whole closed segments, so 7 days is a floor, not the window: on a topic
as quiet as this one a segment only closes when it is 14 days old (it would take far more
than 128 MiB of events to fill one first), and its events go 7 days after that. An event
can stay readable for up to ~21 days, and the oldest offset moves in jumps. Neither number
is something to build on. Even with infinite retention, Kafka would not be a complete
history:

- Redpanda is one broker on a 2Gi PVC with no backup (`templates/redpanda.yaml`). Cloud
  clusters are destroyed after each demo, and the Oracle rebuild restores **Postgres only**
  (Barman, `templates/backup.yaml`).
- The outbox can't refill it either: sent rows are deleted after 7 days.

Postgres is the only durable, backed-up record of what users did, so the projection
must be **rebuildable from Postgres**. That also fixes the consumer design (next
section).

## Schema changes

All additive. Under the README's expand/contract rule (migrations run as a pre-upgrade
hook, `templates/migrate.yaml:14`, and must work for the pods still running), new
nullable columns and new tables are safe in one release: old pods never read or write
them. No contract step is needed in M9. Each migration gets a `.down.sql`.

| Migration (**new**) | Change | Why / rollout note |
|---|---|---|
| `0016_quest_facts` | `quests` add `accepted_at timestamptz`, `completed_at timestamptz`, `rarity real` (all nullable) | Makes the projection a function of stored facts. The new API sets them in `act()` and `offer()`. Rows written by old pods during the rollout, and all earlier rows, have NULLs; the projection reads `coalesce(completed_at, updated_at)` for completed rows (exact, since completed is terminal) and treats `status = 'completed'` as accepted (complete is only allowed from accepted). Legacy `rarity` stays NULL (see open question 6). |
| `0027_profile_stats` | `profile_stats (user_id PK → users ON DELETE CASCADE, checkins, neighborhoods, accepts, skips, streak_longest, streak_run, streak_last_day date, niche_score real, rarest_tag text, projection_version int, updated_at)`; index on `niche_score` | The consumer's projection. `streak_run`/`streak_last_day` let the API compute the *current* streak at read time (it decays without events). |
| `0028_tag_families` | `tags` add `family text` (nullable) | Hue per family for the palette. Old ingest-workers keep upserting `(slot, tag)` without it. |
| `0029_share_cards` | `share_cards (token_hash bytea PK, user_id → users ON DELETE CASCADE, payload jsonb, created_at, revoked_at)`; partial unique index on `user_id WHERE revoked_at IS NULL` | Only a SHA-256 of the token is stored, so a database leak doesn't expose live links. One active card per user (open question 4). |
| ~~`0022_star_sign`~~ (dropped) | `users` add `birth_month smallint`, `birth_day smallint`, both nullable, with range checks | Opt-in only; month and day, never a year. |

The per-service database roles (`docs/audit-2026-10.md` item 3, migration 0010) are live,
so each of these migrations also grants its tables to the roles that need them, and
profile-stats gets its own role (`profile_stats` read/write, `quests`, `places`,
`processed_events` read/insert).

## profile-stats consumer

**New** `workers/cmd/profile-stats/main.go`, consumer group `profile-stats` on
`user.events`, built into the existing workers image (`workers/Dockerfile`) and deployed
next to taste-worker in `templates/workers.yaml` (2 replicas sharing the 6 partitions).

**Design: per-user recompute, not deltas (recommended).** On each event, in one
transaction:

1. `INSERT INTO processed_events ('profile-stats', event_id) ON CONFLICT DO NOTHING`; if
   nothing was inserted, commit and report a duplicate (same as taste-worker).
2. `pg_advisory_xact_lock(<class>, user_id)`, the same two-int pattern as
   `stats.Recompute`'s per-chain lock (`workers/internal/stats/stats.go:12-46`), so the
   consumer and a concurrent rebuild serialize per user.
3. Recompute that user's row from `quests` joined to `places` and upsert
   `profile_stats`.

The recompute is **new** `workers/internal/profile` (`Recompute(ctx, tx, userID)`),
shared by the consumer and the rebuild command, so "rebuild gives identical stats" holds
by construction. Why not apply deltas from the event payload:

- Deltas double-count on bootstrap: a new group starts at the earliest retained offset
  (at least the last 7 days of events, up to ~21 on a quiet topic; see the retention
  section) on top of a rebuild that already counted them, and there is no
  clean watermark between a Postgres snapshot and a Kafka offset.
- A rebuild must equal the incremental result, and deltas depend on values that drift
  (area rarity changes when areas are re-ingested). Freezing rarity on the quest row and
  recomputing removes the drift.
- The relay publishes only after the quest transaction commits, so a recompute triggered
  by an event always sees at least that event's state.

The cost is a small aggregate per event (one user's quests, via `quests_user_recent`),
and the event payload is used only for `user_id`. The ADR has to say so honestly (see
open question 1).

**Projection** (definitions to confirm, open question 3):

| Field | Definition |
|---|---|
| check-ins | quests with `status = 'completed'` |
| distinct neighborhoods | distinct `left(places.geohash6, 5)` over check-ins (a geohash5 is about 5 × 5 km) |
| current / longest streak | consecutive local days with at least one check-in (gaps and islands over `coalesce(completed_at, updated_at)` in the user's time zone, open question 2) |
| niche score | mean of `quests.rarity` over check-ins with non-NULL rarity; NULL until there is one |
| percentile | computed at read time: share of users with ≥ N check-ins whose niche score is lower (indexed count on `profile_stats.niche_score`) |
| rarest category | `reasons->'rarest'->>'tag'` of the check-in with the highest `rarity` (ties: lower `nearby`, then tag name) |
| accept/skip ratio | accepts / (accepts + skips), accepts = `accepted_at IS NOT NULL OR status = 'completed'`, skips = `status = 'skipped'`; expired offers count as neither |

**Shared consumer loop.** taste-worker's poll/commit/retry/DLQ loop is ~100 lines. Extract
it into **new** `workers/internal/consumer` in its own commit before profile-stats uses
it, with taste-worker's behaviour unchanged. If the extraction stops being mechanical,
copy the loop instead and note the duplication.

**Rebuild.** `profile-stats rebuild [-user ID] [-compare]` (a subcommand of the same
binary): recompute every user (or one) under the same lock. `-compare` writes nothing and
prints rows whose stored projection differs from a fresh recompute; this is what the
chaos test and the "identical stats" test call. Run it once after the first deploy
(a value-gated Helm `post-install,post-upgrade` hook Job, or by hand; open question 8)
so users with no new events get a row. Bump `projection_version` when a definition
changes and rebuild.

**Lag metric and Grafana.** A consumer can't report its own lag while it's dead, which is
exactly what the chaos test needs to show. Preferred: Redpanda's own metrics on its admin
port (9644, not exposed by the chart today) scraped by a **new** ServiceMonitor, with
consumer-group metrics enabled in the cluster config. Whether v24.2.7 exposes lag
directly or only committed offsets needs checking (open question 7). Fallback: each
worker computes lag with franz-go's `kadm` every 15 s and exports
`larper_consumer_lag{group,partition}`, plus an "absent" panel for a dead consumer.
Either way: a metrics port in **new** `workers/internal/platform/metrics.go` (applied,
duplicate, dead-lettered counters), a ServiceMonitor for the workers in
`templates/monitoring.yaml`, and **new** `infra/helm/larper/dashboards/workers.json`
(lag per group, events/s by outcome, outbox unsent).

## Taste palette

- **Families.** Add `family:` to every tag in `taxonomy.yaml` (the eight existing section
  headers) and a top-level `families:` list with a fixed hue per family. Parse it in
  `workers/internal/taxonomy/taxonomy.go`; `syncTags` writes `tags.family`. Call
  `syncTags` at ingest-worker startup as well as per load, so a rollout fills the column
  without waiting for an ingest.
- **Function.** **New** `apps/api/src/profile/palette.ts`: taste vector → family weights
  (sum of positive slot weights per family) → top 3-5 families → colors (family hue;
  lightness and saturation from weight rank) and wave params (amplitude from the top
  weight, frequency from the number of significant families, phase from a hash of the
  rounded weights). No randomness and no `Date`, and weights are rounded before hashing
  so float noise can't change the output.
- **Where it runs.** The API computes the parameters; the browser only draws them (**new**
  `apps/web/components/profile/taste-palette.tsx`, SVG). This keeps one implementation and
  means the public share card never carries the raw 160-dim taste vector, which isn't on
  the spec's list of shareable aggregates.

## Taste archetypes

- **Offline k-means.** **New** `workers/cmd/archetypes`: builds synthetic taste vectors
  from the taxonomy (for each family and each pair of families, sample tag subsets with
  weights, normalize, add small noise; fixed seed), optionally adds real
  `taste_profiles.vec` rows with `-db`, runs k-means (k between 8 and 12, cosine distance,
  k-means++ with a fixed seed), and writes **new**
  `apps/api/src/profile/archetypes.json` (version, centroids, each centroid's top tags).
  Committed to the repo, so assignment is reviewable and reproducible.
- **Names.** **New** `apps/api/src/profile/archetype-names.ts`, a curated map from a
  centroid's top tags to a name. A test fails if any centroid in `archetypes.json` has no
  name, the same check `TagsService` does for vibe cards.
- **Online assignment.** In the API at read time: cosine to each centroid, nearest wins.
  It runs in the API rather than the consumer because the taste vector is written by
  taste-worker, a different consumer group with no ordering guarantee relative to
  profile-stats.
- **Cold start.** No archetype until accepts ≥ 5 (every check-in was an accept first, so
  this covers "check-ins/accepts"); the response says "still surveying your taste" with
  progress `n/5`.
- **Document** in the README that the clusters come from synthetic vectors because there
  are few real users, and how to re-run with `-db`.

## API

All in `apps/api/src/profile/` unless noted.

| Route | Guard | Returns |
|---|---|---|
| `GET /me/profile` | `ClerkAuthGuard` | stats (with current streak and percentile computed at read time), palette params, archetype or `{ surveying: true, progress }`, top tags (existing `topTags`), share status (`active`, no token) |
| `POST /me/share-card` | `ClerkAuthGuard` | `{ token, url }`. Builds a snapshot payload, stores it with `sha256(token)`, revokes any previous active card. Token: 32 bytes from `crypto.randomBytes`, base64url |
| `DELETE /me/share-card` | `ClerkAuthGuard` | 204; sets `revoked_at` |
| `GET /share/:token` | none; rate limited | the snapshot payload only. Unknown and revoked tokens give the same 404. `Cache-Control: no-store` so a revoke takes effect immediately |
| `PUT/DELETE /me/star-sign` (optional) | `ClerkAuthGuard` | opt-in birth month/day |

- **Payload whitelist.** **New** `share-card.ts` builds the public payload field by field
  (`palette`, `archetype`, `checkins`, `neighborhoods`, `longestStreak`, `percentile`,
  `rarestCategory`), never by spreading a row. No user id, no place names, no
  coordinates, no timestamps.
- **Snapshot, not live (recommended).** A live card would change when the user checks in,
  so anyone polling it could learn *when* they did, which is the timestamp the spec rules
  out. The owner re-shares to refresh (open question 4).
- **Rate limiting.** **New** `apps/api/src/common/rate-limit.guard.ts`: fixed window in
  Redis (`INCR` + `EXPIRE`, key per client IP and route), for example 60 requests a
  minute per IP, 429 with `Retry-After`. Redis is already shared by all replicas, so the
  limit holds across pods; a per-pod in-memory limit wouldn't. The client IP comes from
  `X-Forwarded-For` through Traefik, so Express needs `trust proxy` set to the ingress hop
  count (open question 9). A Traefik `RateLimit` middleware on `/share` could be added as
  a coarse outer limit. If Redis is down, fail open like `CacheService` does, or closed
  (open question 10).
- **Controllers.** `ProfileController` has a class-level guard, so the public route goes
  in a separate **new** `share.controller.ts`, registered in `apps/api/src/app.module.ts`.

## Web (apps/web)

- **New** `app/profile/page.tsx` (inside `RequireSignIn`): palette, archetype or "Still
  surveying your taste (3/5)", stats, and share controls: create (Web Share API, falling
  back to copy-to-clipboard), revoke with a confirmation, and a plain list of exactly
  what the card shows and never shows. Link it from the header in
  `components/quest/quest-home.tsx` next to Journal. Types in `lib/api.ts`.
- **New** `app/share/[token]/page.tsx`: public server component, fetching
  `${API_URL}/share/:token` server-side (the same `API_URL` `next.config.ts` already uses),
  rendering the card with a "Get your own" link. `generateMetadata` sets OG tags and
  `robots: noindex`; set `Referrer-Policy: no-referrer` so the token doesn't leak through
  outbound links. With `cacheComponents: true` the fetch must be uncached (revocation).
- **New** `app/share/[token]/opengraph-image.tsx`: `ImageResponse` from `next/og`
  drawing the same palette waves and aggregates. This is the "server-rendered OG image".
- Reuse the error and loading treatment from audit item 2 for both pages.

## Test plan

| Acceptance criterion | Test |
|---|---|
| Consumer idempotent (duplicate event) | **New** `workers/cmd/profile-stats/main_test.go` (DB-backed, `TEST_DATABASE_URL`, rolled back like `internal/stats/stats_test.go`): handle the same event twice → second is `duplicate`, `profile_stats` unchanged, one `processed_events` row. Also: two different events for one user processed concurrently → same result as serially (advisory lock). |
| Rebuildable, identical stats | **New** `workers/internal/profile/profile_test.go`: fixture users with completed, skipped-from-offered, skipped-after-accept, expired and legacy (NULL facts) quests; replay their events through the handler, then `rebuild -compare` → zero differences. Plus hand-computed expected values for each field, including streak edge cases (gap days, two check-ins in one day, a day boundary in a non-UTC zone). |
| Lag in Grafana | `helm template` renders the ServiceMonitor and dashboard ConfigMap with monitoring on; manual check on k3d that the lag panel rises while profile-stats is scaled to 0 and drains after. Screenshot into the results folder. |
| Chaos: kill consumer, no lost or double-counted stats | Extend `loadtest/chaos.sh`: kill a profile-stats pod (force and graceful) next to taste-worker at t=180, and at the end wait for lag 0 on both groups (`rpk group describe profile-stats`), then run `profile-stats rebuild -compare` and record the number of differing rows (must be 0). Needs a **new** k6 scenario that produces events: accept the offered quest, then complete it posting the place's own coordinates (passes the geofence), then fetch the next offer. Uses the existing load-test users (Clerk dev cap of 100). |
| Palette deterministic | **New** `apps/api/src/profile/palette.spec.ts`: same vector → deep-equal output across calls; a vector with tiny float noise → same output; 3-5 colors always; a family's hue never depends on other families; snapshot of a few fixed vectors. |
| Share-card payload has no place names, coordinates or timestamps | **New** `apps/api/src/profile/share-card.spec.ts`: build the payload from a fixture user whose places have distinctive names; assert its keys equal the whitelist exactly, that no string in it contains a fixture place name, and that no value matches a coordinate pattern, an ISO date or a user id. Controller test: unknown and revoked tokens both 404 with identical bodies; the 61st request in a window gets 429. |
| README M9 section + ADRs | Review: `docs/decisions/0005-profile-stats-consumer.md` and `docs/decisions/0006-aggregate-only-sharing.md` (**new**), README section and trade-offs entry. |

Also: migrations up/down on an empty database and on one with M8 data; archetype names
test; `buf breaking` unaffected (no proto change unless the "closed" action from audit
item 10 is added).

## Build order (one commit each)

1. **ADRs as drafts.** `docs/decisions/0005-profile-stats-consumer.md` (separate consumer
   vs computing in the API; per-user recompute; rebuild from Postgres and why) and
   `0006-aggregate-only-sharing.md` (snapshot payload, whitelist, hashed tokens). Locks
   the decisions before code; finalized in step 15.
2. **Quest facts.** Migration 0016; `act()` sets `accepted_at`/`completed_at`, `offer()`
   stores `rarity`; Jest for both.
3. **Extract the consumer loop** into `workers/internal/consumer`; taste-worker uses it,
   behaviour unchanged.
4. **Projection.** Its migration takes the next free number; `workers/internal/profile` with `Recompute` and the
   advisory lock; DB-backed tests with hand-computed values.
5. **profile-stats consumer.** `cmd/profile-stats` (consume, dedupe, DLQ), Deployment in
   `templates/workers.yaml`; duplicate-event test.
6. **Rebuild command** (`rebuild`, `-user`, `-compare`), optional hook Job; replay-vs-rebuild
   test.
7. **Worker metrics and lag.** `platform/metrics.go`, ServiceMonitor(s), `workers.json`
   dashboard.
8. **Tag families.** `taxonomy.yaml` families, parser, a migration (next free number), `syncTags` at
   ingest-worker startup; taxonomy tests.
9. **Palette.** `palette.ts` and its tests.
10. **Archetypes.** `cmd/archetypes`, committed `archetypes.json`, name map, nearest
    centroid and cold-start gating; tests.
11. **`GET /me/profile`** with read-time streak and percentile; tests.
12. **Share cards.** A migration (next free number), `POST`/`DELETE /me/share-card`, `GET /share/:token`,
    rate-limit guard; payload whitelist and 404/429 tests.
13. **Web profile page** and header link.
14. **Web share page and OG image.**
15. **Chaos and docs.** k6 event scenario, `chaos.sh` changes, run it and commit the
    report under `loadtest/results/`; README M9 section, privacy trade-offs, Status line;
    finalize the ADRs.
16. ~~Optional: star sign.~~ Dropped.

Steps 2-7 can ship before any UI, since nothing reads the new data yet. Every migration is
additive, so they can go out together or release by release.

## Open questions and risks

1. **Is a separate consumer justified?** With per-user recompute from Postgres, the API
   could compute the same stats on read at today's scale (one user's quests is a few
   dozen rows). The consumer keeps aggregation off the request path, keeps
   `profile_stats` warm for the percentile, and is the fan-out the spec wants to show.
   The ADR should state this trade-off rather than overstate the need.
2. **Time zone for streaks.** Nothing stores a user's time zone. Options: store an IANA
   zone from the browser on `users` (set by `/me/profile`), or use UTC (streaks break at
   7-8 pm in New York). Default in this plan: a stored zone, UTC until set.
3. **Definitions.** Streak unit (day vs week, given one quest a day); whether abandoning an
   accepted quest counts as a skip; minimum check-ins before a user enters the percentile
   population (proposed 3) and before a percentile is shown.
4. **Share card shape.** Snapshot (recommended, above) vs live. One active card per user
   vs several. Whether creating a new card should revoke the old link.
5. **Where the public page lives.** The chart deploys only the API; the web app runs
   locally, and Clerk's authorized parties are `http://localhost:3001`
   (`infra/helm/larper/values.yaml`). A shareable link needs the web app hosted somewhere
   public (a Deployment in the chart, or Vercel) with the share route reachable and
   `API_URL` set. This is outside M9's spec but blocks its demo.
6. **Legacy rarity.** Quests offered before 0016 have no stored rarity. Leave them out of
   the niche score (proposed), or backfill once from current `area_stats` and accept that
   those values aren't offer-time values.
7. **Lag source.** Check whether Redpanda v24.2.7's metrics include consumer-group lag or
   only committed offsets, and which cluster config enables them; otherwise use the kadm
   fallback.
8. **Initial rebuild.** A Helm hook Job on every upgrade (simple, idempotent, cost grows
   with users) vs a documented manual command.
9. **Client IP for rate limiting.** On EKS, Traefik sits behind an NLB; without proxy
   protocol or `externalTrafficPolicy: Local`, every request may appear to come from a
   node IP, so a per-IP limit would throttle everyone together. Needs a check on each
   target (k3d, EKS, Oracle k3s).
10. **Rate limiter when Redis is down.** Fail open (consistent with the cache) or closed
    (safer for a public route).
11. **Star sign semantics.** "Star sign from archetype" plus an optional birthday is
    ambiguous: a playful archetype-to-sign mapping, the real sign from month/day, or both.
    It's optional and last, so it can wait for a decision.
12. **Privacy edge.** A rarest category with `nearby = 1` ("the only ube spot around
    here") combined with a small neighborhood count could narrow down a place for someone
    who knows the city. Consider showing the rarest category only when its `nearby` is
    above a threshold.
13. **Account deletion.** `profile_stats` and `share_cards` cascade from `users`, but
    account deletion exists now (migrations 0020 and 0021), so the cascade covers both; the delete-my-data tests should list them.
