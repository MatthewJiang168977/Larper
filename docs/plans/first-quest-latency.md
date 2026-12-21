# First quest latency

In production a brand-new account's first `GET /quests/today` was reported to take about a
minute. A reload took 146 ms.

**The minute was not reproduced, and its cause is not known.** Locally a cold deck build for a
single new user had a p95 of at most 677 ms (the UTF8 runs below), even with Postgres held to a
quarter of a CPU. This change adds the
measurements that will show where the time goes the next time. It changes no query.

## What was measured

### Setup

- A throwaway Postgres 17 (the stack's image: PostGIS, pgvector; UTF8 database) and Redis 7.4 in
  Docker, on a 20-thread x86 laptop. Migrations 0001 to 0026, then `load-places` on `data/nyc.parquet`:
  80,001 places in 123 areas.
- `QuestsService.today()` called directly from Node on the host, as the `larper_api` role, pool 5,
  `max_parallel_workers_per_gather=0`, radius 1500 m, at Union Square.
- Each cold sample: a new user with a taste vector and an empty Redis. Warm: the same call again.
  The case without a taste vector is measured separately below.
- The script was a throwaway harness and is not committed.
- `shared_buffers` 128 MB (the demo profile's). CPU limited with `docker update --cpus`.
- Other agents were running tests on the same machine, so treat single numbers as noisy.

### Results

| Postgres CPUs | cold p50 / p95 (n), max | warm p50 / p95 |
|---|---|---|
| 2 | 441 / 580 ms (40), 827 ms | 20 / 79 ms |
| 0.5 | 226 / 299 ms (40), 308 ms | 18 / 26 ms |
| 0.25 | 368 / 483 ms (40), 714 ms | 18 / 25 ms |
| 0.5, radius 3000 m | 308 / 432 ms (20), 797 ms | 18 / 51 ms |

The 2 CPU row being the slowest is the machine's other load, not the setting: it also shows
scoring, which runs in Node, at 174 ms against about 50 ms in the other rows. An earlier run of the
same script (on a database that turned out to be SQL_ASCII, so not used above) gave 165 / 196 ms
at 2 CPUs and 650 / 986 ms at 0.25. Expect a factor of two to three of noise.

First request after a Postgres restart (empty shared buffers; the OS page cache stayed warm):
656 ms at 2 CPUs, 398 ms at 0.5, 707 ms at 0.25.

Ten new users at the same moment, empty cache, five rounds (n=50):

| Postgres CPUs | p50 | p95 |
|---|---|---|
| 2 | 1.1 s | 1.4 s |
| 0.5 | 1.9 s | 2.9 s (4.8 s in the earlier SQL_ASCII run, otherwise not used here) |

The target (first quest under 3 s at p95, locally) is met for a single new user at every setting
tried. A simultaneous burst at half a CPU is at or over it.

### Before onboarding: no taste vector

The web app sends `/quests/today` without waiting for `/me`
(`apps/web/components/quest/quest-home.tsx`), so a new account's **first** request can arrive
before onboarding, with no taste profile. If the area is loaded it builds a deck and writes an
offer, which onboarding then expires (`profile.controller.ts`); the next request builds a deck
again, under the new taste. Measured in a later session of the same setup, 40 cold samples each:

| Postgres CPUs | with taste, p50 / p95 | without taste, p50 / p95 |
|---|---|---|
| 2 | 158 / 239 ms | 148 / 210 ms |
| 0.5 | 213 / 358 ms | 230 / 365 ms |
| 0.25 | 357 / 605 ms | 411 / 677 ms |

No meaningful difference. When looking for `slow quests/today` for a new account, expect two
requests that each build a deck.

### Where a cold request spends its time

Mean per phase at 0.5 CPUs: candidates query 144 ms, scoring 54 ms, everything else under 10 ms
each. At 0.25 CPUs the candidates query is 300 ms.

`EXPLAIN (ANALYZE, BUFFERS)` of the candidates query (a user with no taste row), the only slow one (62 ms execution, all buffer
hits):

- The GiST index finds 11,731 places in the box; the filters keep 6,730; a top-N sort keeps 3,000.
- 16,020 buffers are touched, 12,000 of them by the second pass that fetches the 3,000 winners
  by primary key.
- The blocked-category test is a `SubPlan` that unnests every row's categories (10,568 loops).
- The planner expects 36 rows and gets 6,730. The plan is still a reasonable one (tables were
  analyzed).

No missing index showed up.

## How this differs from production

- Prod is one Oracle Ampere VM (arm64) shared by Postgres, the API, Redis, Redpanda, the workers
  and k3s. Here the API ran on a fast x86 core with no limit, and only Postgres was limited.
- No disk latency: the data was in memory. Prod reads a network boot volume after a restart.
- No memory pressure, swap, or competing workload like prod's.
- Not the k3d stack, and no HTTP: the API accepts only Clerk tokens, and getting one means calling
  Clerk. So the auth guard (including the two Clerk lookups a new account gets under
  `PRIVACY_DELETES=all`), Traefik, TLS and CORS were not measured.
- Empty `quests`, `place_facts`, `place_reliability` and hours tables.
- Prod's loaded areas, statistics and VM size were not checked.

## Hypotheses

| Hypothesis | Status |
|---|---|
| Cold deck build for a user with no history | Real cost, but for a single user p95 was at most 677 ms here. It does not explain a minute unless prod is dozens of times slower. |
| Slow query or missing index | Not found locally. |
| `DECK_CACHE_VERSION` bump | Only forces one cold build per user. A new account has no cached deck anyway. |
| A missing area being ingested | Possible, untested on prod. See below. |
| Time outside `today()` (token, auth guard, Clerk, network, geolocation) | Possible, not measured. |
| The VM busy or swapping just after the deploy | Possible, not measured. |

**Ingest.** `today()` does not wait for an ingest: it enqueues one and answers at once, with a
deck from what is loaded and **no quest**. The web app then polls every 4 s until the area is in,
for at most 3 minutes (`SURVEY_MAX_MS`).
With one area removed from `areas_ingested`, requests took 0.1 to 0.2 s, returned
`surveying.pending` and no quest, and did not get faster on repeat (nothing is cached). An ingest
takes about a minute on one core (`infra/oci-k3s/README.md`). So "a minute until the first quest
card" fits this path; "one request that took a minute" does not.

**A conflict in the report.** The web app aborts any API call after 15 s
(`REQUEST_TIMEOUT_MS`, `apps/web/lib/api.ts`). The 15 s covers the `fetch` only: Clerk's `getToken()`
runs before it and is not bounded by it. A single browser request cannot show a minute. It
was probably several requests (timeouts and retries, or survey polls), time before the request was
sent, or a measurement from another client. Knowing how the minute was measured would narrow this
a lot. A server request that outlived its abort could still have filled the deck cache, which
would fit a fast reload.

## What this change adds

- `quest_today_duration_seconds{path, offer}`: `path` is `cache_hit`, `deck_build`,
  `ingest_wait` or `failed` (the request threw); `offer` is `written` (`offer()` returned; another request may have won
  the insert) or `none` (no offer was attempted, or `offer()` threw: then `path` is `failed`).
- `quest_today_phase_duration_seconds{phase}`: `expire`, `survey`, `taste`, `deck`,
  `area_stats`, `candidates`, `score`, `filters`, `quest`, `offer_write`, `hours`.
- A warn line when `today()` takes more than 2 s, with the total, path and phase timings. No user
  id, position or cell.

**The demo profile has monitoring off**, so on the current VM nothing scrapes the histograms. The
warn line is what will be visible, in the API pods' logs (`kubectl -n larper logs deploy/api`
reads one pod only, there can be two, and a replaced pod's lines are gone).

Both cover the service only. No warn line in **any** API pod's logs, with none lost to a restart,
means no **completed** `today()` call took over 2 s. It does not rule out:

- a request hung in a query: it has not reached the end of `today()`, where the line is written,
  and the pool sets no query or statement timeout;
- a request whose pod was killed or replaced before it finished;
- many fast calls, such as the polling while an area is ingested.

## Next steps

Read-only checks on prod (the owner, or with approval):

1. API logs around the slow request: `enqueued ingest for ...`, `Clerk user check failed`,
   Redis or Postgres warnings.
2. `SELECT dedupe_key, status, created_at, updated_at FROM jobs WHERE queue = 'ingest-area'
   ORDER BY created_at DESC LIMIT 20;` and the count of `areas_ingested` (a full NYC load here
   gives 123).
3. After deploying this: create a new account and look for `slow quests/today`.

## Options, if the phases point at the deck build

None is implemented: the local target is already met, and none of them can be shown to fix the
reported minute.

| Option | Gain | Cost |
|---|---|---|
| Cheaper candidates query: filter blocked categories without a per-row `SubPlan` (a column or flag set at load) | Part of the largest phase; size unmeasured | Migration and loader change; needs review |
| Narrow the first pass (a covering or expression index) | Fewer buffer reads on a cold disk; unmeasured | Migration |
| Precompute taste-free candidates per cell and radius in Redis | Removes most of the cold build for every user in a cell | More code, invalidation on reload, Redis memory |
| Warm popular cells after a deploy | Helps buffers only; decks are per user | A job to run and maintain |
| Resize to 2 OCPU / 12 GB, if prod is on 1 / 6 | Roughly doubles CPU | $0 within the free tier, a reboot; needs approval |
| Preload every NYC area, if any is missing | Removes the ingest wait | A load on the VM; needs approval |
