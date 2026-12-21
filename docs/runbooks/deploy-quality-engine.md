# Deploy: the quality engine (migrations 0023-0026, reliability-worker)

**Outcome: deployed 2026-12-03.** Commit `589c5d3`, helm revision 24. Rollback revision: 23.
Backup taken before the deploy: `pg-before-quality-engine-20261203t200232`. The text below was
written before the deploy and corrected afterwards from what happened.

The first deploy since `1f31403` (#129), which is what prod runs today (checked 2026-12-02:
`schema_migrations` at version 22, not dirty; api, outbox-relay, taste-worker and ingest-worker
all on `1f31403`; no reliability-worker). It applies four migrations and creates one component.

This is a runbook, not an approval. Every step that changes the VM or the database needs the
owner's go-ahead (CLAUDE.md, "Live systems"). The read-only steps say so.

## What it changes

- **Migrations** (the chart's `migrate` Job, a pre-upgrade hook, so before any pod changes):
  - 0023 `place_facts` (curation), additive.
  - 0024 `place_reports` and `place_reliability`, role `larper_reliability`, a backfill from
    `place_hours_facts`, and a changed `delete_my_history` (it also removes the user's reports and
    returns what it returned before).
  - 0025 `quests.worth_it` and `worth_it_at`, additive.
  - 0026 data only: removes the demo account's reports from reliability and marks those places
    stale.
- **New component:** `reliability-worker` (1 replica, Recreate; same workers image; DB role
  `larper_reliability`, pool 2, connection limit 2).
- **Connection budget:** 104 of 150 becomes 106 (owner 4 -> 3, relay 3 -> 2, reliability 2).
- **Config:** `ADMIN_USER_IDS` is wired in and empty (every `/admin/*` route answers 404);
  `QUEST_GATE_EVENING_UNKNOWN_HOURS` becomes `QUEST_GATE_CLOSED_ON_ARRIVAL`, off by default.
- **Behavior after the API rolls:** curation facts, reliability suspensions, the "worth it?"
  prompt and the 04:00 accepted-quest expiry. If #158 (name against category) is merged first, its
  deck-cache bump ships too.

## How the deploy works (read before running it)

The prod deploy is **`scripts/oci-up.sh`**. (`scripts/up.sh` is the *local* k3d stack: it builds
`:dev` images into `localhost:5111` and never touches the VM. Do not use it here.)

`oci-up.sh`, in order (read from the script):

1. refuses a dirty tree (`--allow-dirty` overrides; do not);
2. runs `infra/oci-k3s/bootstrap.sh` on the VM (OS updates, firewall, k3s at
   `K3S_VERSION`, default `v1.35.5+k3s1`), with a 3-minute firewall rollback timer it cancels
   once a new SSH connection works;
3. **opens its own SSH tunnel** on `127.0.0.1:16443` (it already sets `ServerAliveInterval=30`
   and `ExitOnForwardFailure=yes`) and rewrites `~/.kube/larper-oci.yaml`;
4. builds five arm64 images tagged with the short commit SHA and imports them into k3s;
5. creates or updates the Secrets, installs cert-manager, CloudNativePG and the Barman plugin at
   pinned chart versions;
6. runs `scripts/pg-owner-createrole.sh`, then `helm upgrade --install larper ... --wait
   --timeout 20m` (so: migrate Job first, then every Deployment, in one release);
7. opens the security list last, if `PUBLIC_HOST` is set.

There is **no** `kubectl rollout restart` in `oci-up.sh`: the new image tags roll the pods.

## 1. Preflight (all read-only unless stated)

**1.1 Choose the commit and deploy it from `C:\dev\larper`.** `oci-up.sh` deploys the checkout it
lives in (`cd "$(dirname "$0")/.."`), tagged with `git rev-parse --short HEAD`. It also reads the
Terraform state of `infra/terraform/aws` (through `terraform output`, for the SQS key) by
relative path; that state is gitignored and exists only in `C:\dev\larper`. So a fresh worktree
fails at the `terraform output`. Do not deploy from a worktree, do not copy the state or
`apps/web/.env.local` into one, and never run `terraform init` in a worktree.

The Clerk key comes from `WEB_ENV`: `~/.oci/larper-web-prod.env` when it exists, else
`apps/web/.env.local` (this deploy, before the Clerk cutover, used the latter). Deploys now use
the production file; see [clerk-production.md](clerk-production.md), "After the cutover".

In `C:\dev\larper`, `git status --short` must print nothing before you switch. Note the branch
you are on, then detach at the commit to deploy:

```bash
cd /c/dev/larper
git status --short                      # must be empty
git branch --show-current               # note it, to switch back
git fetch origin
git switch --detach <commit-to-deploy>  # not a branch with unreviewed work
git rev-parse --short HEAD              # the image tag
```

Do not switch branches or edit anything in `C:\dev\larper` while the script runs. When the deploy
(and any redeploy from section 4) is finished, go back with `git switch <that branch>`.

**1.2 Keep #149 out of this deploy.** #149 is an open Dependabot bump of the Postgres image. The
Postgres image tag follows the contents of `infra/postgres` (`scripts/pg-tag.sh`); when it
changes, the deploy restarts Postgres. This deploy should not. The commit must not include #149,
and the tag the script computes must equal the running one:

```bash
scripts/pg-tag.sh
kubectl -n larper get cluster pg -o jsonpath='{.spec.imageName}{"\n"}'   # ends in the same tag
```

If they differ, stop: the commit includes a Postgres image change. Roll that one separately.

**1.3 Open a read-only tunnel, with keepalives.** If `kubectl` cannot connect, the tunnel is down
(a dropped tunnel is the usual cause).

```bash
ssh -i ~/.ssh/larper_oci -o ServerAliveInterval=30 -N -L 16443:127.0.0.1:6443 ubuntu@<VM public IP>
```

In another terminal: `export KUBECONFIG="$HOME/.kube/larper-oci.yaml"; kubectl get nodes` shows
`larper-k3s` Ready. **Close this tunnel (Ctrl+C) before step 2.** `oci-up.sh` opens its own on the
same port; with yours still up, its `ssh -L` fails (`ExitOnForwardFailure`), its background
process exits, and kubectl then runs over your tunnel with nothing to restart it if it drops
mid-deploy.

**1.4 The owner role can create roles.** Migration 0024 runs `CREATE ROLE larper_reliability`
inside the pre-upgrade hook, which is before CNPG's managed roles are updated by the same
release. The Job's `wait-for-roles` init container passes when the owner has CREATEROLE **or** the
four older service roles exist (`larper_api`, `larper_relay`, `larper_taste`, `larper_ingest`),
and prod has those four. So it passes on a cluster where `larper` lacks CREATEROLE, and 0024 then
fails and leaves golang-migrate **dirty** at 24 (nothing from 0024 is left behind; section 4 has the recovery). Check:

```bash
pod=$(kubectl -n larper get pods -l cnpg.io/cluster=pg,cnpg.io/instanceRole=primary -o name | head -n1)
kubectl -n larper exec -i "$pod" -c postgres -- env PGOPTIONS='-c default_transaction_read_only=on' \
  psql -U postgres -d larper -XAtq -c "SELECT rolcreaterole FROM pg_roles WHERE rolname='larper'"
```

`t` means fine. `f` is expected on a cluster from before migration 0010; it is not a stop,
because step 6 of `oci-up.sh` runs `scripts/pg-owner-createrole.sh` (`ALTER ROLE larper
CREATEROLE`, a write) right before `helm upgrade`. Record the answer, and confirm the script
printed `pg-owner-createrole: larper has CREATEROLE` in the deploy output.

**1.5 What else the script will change on the VM.** It runs the operators at pinned versions
(cert-manager `v1.21.1`, CloudNativePG chart `0.29.1`, Barman plugin chart `0.8.1`) and k3s at
`v1.35.5+k3s1`. If prod is older, this deploy upgrades them too, and a CNPG operator upgrade can
restart Postgres. Compare first:

```bash
helm list -A
kubectl get nodes -o wide      # the k3s version
```

If they differ, decide whether to take the upgrade in this deploy.

**1.6 The public settings are present.** Without `PUBLIC_HOST` (environment or
`~/.oci/larper-public.env`) the script **closes** the public API (security list `closed`,
`public.enabled=false`). Confirm the file exists and has `PUBLIC_HOST`, `WEB_ORIGIN`, `ACME_ENV`,
and that `ACME_ENV` is not a downgrade from what is live (`helm -n larper get values larper`).

**1.7 Record how to go back.**

```bash
helm -n larper history larper          # note the current revision number and its chart/app
kubectl -n larper get deploy -o wide   # the current image tags (1f31403 at the time of writing)
```

**1.8 A fresh backup, with its name recorded.** `oci-up.sh` takes a backup only for `--resize`,
not for a plain deploy, so take one now and write the name down.

```bash
b=pg-before-quality-engine-$(date -u +%Y%m%dt%H%M%S); echo "$b"
kubectl -n larper apply -f - <<EOF
apiVersion: postgresql.cnpg.io/v1
kind: Backup
metadata: { name: $b }
spec: { cluster: { name: pg }, method: plugin, pluginConfiguration: { name: barman-cloud.cloudnative-pg.io } }
EOF
kubectl -n larper wait backup/$b --for=jsonpath='{.status.phase}'=completed --timeout=15m
```

Do not deploy until it says completed.

**1.9 Docker Desktop is running.** Without it the first image build fails, after `bootstrap.sh`
has already run on the VM.

```bash
docker info --format '{{.ServerVersion}}'   # prints a version, not an error
```

## 2. Deploy

From `C:\dev\larper`, detached at the commit as in step 1.1, with the tunnel from 1.3 closed.

**On Windows, run it in Git Bash.** A pasted line can pick up an invisible U+0083 or U+0096
character in front of it, and Bash then answers `command not found` for a command that looks
right. Type the command, or paste with Shift+Insert.

```bash
scripts/oci-up.sh
```

It prints a `==>` line per step and ends with `Up on <IP>`. Expect several minutes for the image
builds, and up to the 20 minute `--wait` for the chart.

**Rollout order.** The Job applies 0023-0026 first. After that, `helm upgrade` rolls the api
(rolling) and taste-worker (Recreate) in the same release, with no ordering between them.
The quality-engine plan asks for the taste-worker to roll before the API because of 0025: an old
taste-worker could consume a "worth it" event it doesn't know and commit past it. That is
acceptable **now**: prod has had five quests offered in its whole life, none accepted or
completed (measured 2026-12-02), so no one can answer "worth it?" during the window. Do not reuse
this reasoning on a later deploy with real traffic.

If the script stops, read its last `==>` line. A failed migration stops the upgrade before any pod
rolls (the Job is a pre-upgrade hook), so the running pods are still the old ones: go to Rollback,
"dirty migration".

## 3. Verify

Reopen a read-only tunnel (1.3) and set `KUBECONFIG` (the script rewrote the file; the tunnel port
is the same).

```bash
pod=$(kubectl -n larper get pods -l cnpg.io/cluster=pg,cnpg.io/instanceRole=primary -o name | head -n1)
psql_ro() { kubectl -n larper exec -i "$pod" -c postgres -- env PGOPTIONS='-c default_transaction_read_only=on' psql -U postgres -d larper -XAq "$@"; }

psql_ro -c "SELECT version, dirty FROM schema_migrations"          # expect: 26 | f
kubectl -n larper get deploy -o wide                                # api, outbox-relay, taste-worker,
                                                                    # reliability-worker, ingest-worker: all
                                                                    # larper-workers/api/ingest:<the new SHA>
kubectl -n larper get deploy,pods | grep -i reliability             # reliability-worker 1/1, pod Running
kubectl -n larper logs deploy/reliability-worker --tail=30          # no errors
kubectl -n larper logs deploy/api --tail=50                         # no errors
```

**`reliability-worker` can log in to Postgres.** On the first deploy its first sweep can fail with
`password authentication failed for user "larper_reliability"`: migration 0024 creates the role
`NOLOGIN` in the pre-upgrade hook, and CNPG makes it a login role with its password a moment
later. An error like that in the logs is not enough to act on. Check both:

```bash
kubectl -n larper get cluster pg -o jsonpath='{.status.managedRolesStatus}{"\n"}'
# larper_reliability is listed as reconciled and has a passwordStatus entry
psql_ro -c "SELECT usename, state, backend_start FROM pg_stat_activity WHERE usename = 'larper_reliability'"
# at least one row: the worker is connected
```

Restart the worker only if neither check passes. A restart is a change to the VM, so it needs the
owner's approval:

```bash
kubectl -n larper rollout restart deploy/reliability-worker
```

**Demo reports are gone (#153, migration 0026).** This counts the reports 0026 deletes; after the
deploy it must be 0:

```bash
psql_ro -c "SELECT count(*) FROM place_reports r WHERE r.user_id IS NOT NULL AND (r.quest_id IS NULL OR NOT EXISTS (SELECT FROM quests q WHERE q.id = r.quest_id) OR EXISTS (SELECT FROM quests q WHERE q.id = r.quest_id AND coalesce((q.reasons->>'simulated')::boolean, false)))"
```

Non-zero: stop and read the rows. It means a report whose quest is gone or simulated, which 0026
should have removed or the new API should not be writing.

**Signed-in smoke test (by the owner, in a browser).** Sign in on https://playlarper.com with a
real account, load the quest screen, open "Why this place" on the current quest, and accept or skip
one. Then check `kubectl -n larper logs deploy/api --tail=50` shows no 5xx. Do not use this to
test "worth it?" on someone else's data. Also check `curl -s https://<PUBLIC_HOST>/healthz`.

## 4. Rollback

**Application problem (a pod crash-loops, an endpoint errors).** Go back to the revision recorded
in 1.7:

```bash
helm -n larper history larper
helm -n larper rollback larper <revision-from-1.7> --wait --timeout 10m
```

Rolling back past a database password rotation can bring the old passwords back: see
[Rotate the database passwords](../../infra/oci-k3s/README.md#rotate-the-database-passwords).

This restores the old Deployments and removes `reliability-worker`. It does **not** roll the schema
back, and does not need to: 0023-0026 are written to keep the old pods working (add first, drop
later), and `delete_my_history` keeps its return value. Leave the schema at 26. Do not run the
`.down.sql` files on prod. The `1f31403` images must still be on the node: `oci-up.sh` and `bootstrap.sh` never remove
images (no pruning found in either), but k3s's own image garbage collection can under disk
pressure. Check with `sudo k3s ctr -n k8s.io images ls -q | grep 1f31403` on the VM before
relying on a rollback, and do not prune images until this deploy is settled.

**A dirty migration** (`schema_migrations` shows `dirty = t`, or the migrate Job failed).

Rehearsed on 2026-12-02 against a throwaway local Postgres (see "What the rehearsal showed"
below). In short: each migration file runs as one transaction, so a failed 0023-0026 leaves
**none** of its own objects, and the fix is to find the cause, set the version back one, and
rerun. Restoring from backup is the fallback only if the objects check below finds something
half-present.

The failed Job is a pre-upgrade hook, so no pod has rolled: the app is still the old release and
is up. Do not rerun `oci-up.sh` yet: `migrate up` on a dirty database refuses
(`Dirty database version 24. Fix and force version.`), so a rerun only fails again.

1. **Read the error.** The Job retries (`backoffLimit: 10`, `restartPolicy: OnFailure`), and the
   newest log is usually just `Dirty database version N`. The cause is in the first attempt. Try
   `kubectl -n larper logs job/migrate --previous` and `kubectl -n larper describe job/migrate`
   (the failed Job is kept: its hook delete policy only removes a succeeded one), and the
   Postgres log: `kubectl -n larper logs pg-1 -c postgres | grep -i -B2 -A6 ERROR`.
   (How the retries show in the logs was not rehearsed.)
2. **Note N** (the failed version) from `SELECT version, dirty FROM schema_migrations`. The
   previous version is N-1 (0024 failing leaves version 24, so go back to 23).
3. **Confirm the failed migration's objects are absent** (read-only; `psql_ro` as in section 3).
   Every query must say the object is missing:

   | Failed | Check (all must be absent or false) |
   |---|---|
   | 0023 | `SELECT to_regclass('place_facts')` |
   | 0024 | `SELECT to_regclass('place_reports'), to_regclass('place_reliability')` and `SELECT EXISTS (SELECT FROM pg_roles WHERE rolname = 'larper_reliability')`. Also that `delete_my_history` is unchanged: `SELECT pg_get_functiondef(oid) FROM pg_proc WHERE proname = 'delete_my_history'` must not mention `place_reports`. |
   | 0025 | `SELECT EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'quests' AND column_name = 'worth_it')` |
   | 0026 | nothing to check: it only changes data, and a failed file is rolled back whole. |

   Objects of the migrations *before* N exist and should (0023's `place_facts` is there when 0024
   fails).
   **If anything from the failed migration exists, stop: that is the half-present case.** Go to
   step 7.
4. **Fix the cause.** For the likeliest one, the owner lacking CREATEROLE (0024's
   `CREATE ROLE larper_reliability` fails with `permission denied to create role`), run
   `scripts/pg-owner-createrole.sh` (it runs `ALTER ROLE larper CREATEROLE`; a write, so with the
   owner's approval) and check 1.4 again. Anything else: fix the migration in a PR, never edit it
   on the VM.
5. **Set the version back to N-1** (a write to prod, with approval; the rehearsed command).
   Use the failed release's own migrate image and the `pg-app` URI, as the Job does:

   ```bash
   img=$(kubectl -n larper get job migrate -o jsonpath='{.spec.template.spec.containers[0].image}')
   kubectl -n larper run migrate-force --rm -i --restart=Never --image="$img" --overrides='{"spec":{"containers":[{"name":"migrate-force","image":"'"$img"'","imagePullPolicy":"IfNotPresent","args":["-path","/migrations","-database","$(DATABASE_URL)","force","23"],"env":[{"name":"DATABASE_URL","valueFrom":{"secretKeyRef":{"name":"pg-app","key":"uri"}}}]}]}}'
   ```

   Replace `23` with N-1. The image's entrypoint is `migrate`, so these are the arguments the
   Job uses with `force` in place of `up`. Rehearsed: the `migrate force` itself. Not
   rehearsed: this `kubectl run` wrapper (the local test had no k3d). Equivalent, and tested
   locally, from the Postgres pod: `UPDATE schema_migrations SET version = 23, dirty = false`
   (the table has one row), run in the Postgres pod without the read-only `PGOPTIONS`, since it writes.
   Confirm: `SELECT version, dirty FROM schema_migrations` shows `23 | f`.
6. **Redeploy** with `scripts/oci-up.sh` (images are already imported for that commit; the Job
   runs `up` and applies N onward). Then section 3.
7. **Fallback: half-present objects, or any state this does not explain.** Do not force the
   version. Restore from the backup named in 1.8. **Gap:** there is no written in-place restore.
   The documented paths are the restore drill (`infra/oci-k3s/README.md`, "Restore drill":
   recovers the backup into a separate cluster to read from) and the rebuild
   (`RESTORE_FROM=pg SERVER_NAME=pg-2 scripts/oci-up.sh` onto a new VM). Switching the live app to
   a restored cluster in place has not been rehearsed. Decide with the owner.

### What the rehearsal showed

Setup: a throwaway local Postgres from the stack's image (`larper-postgres:test`, with PostGIS
and pgvector), prepared as `db/test/before-migrate.sql` does for CI, brought to schema 22, then
the same `migrate/migrate:v4.19.0` image the Job uses, `-path /migrations -database <url> up`,
as the owner `larper`. No k3d and no Kubernetes: the behavior under test is golang-migrate and
Postgres, not the Job.

- The chart sets **no** `x-multi-statement` or other URL parameters (`migrate.yaml` passes
  `pg-app`'s `uri` as is). The Dockerfile is `FROM migrate/migrate:v4.19.0`; the driver is
  `postgres`/`postgresql` (lib/pq; errors read `pq: ...`). Each `.up.sql` is sent as one
  statement string, which Postgres runs as one implicit transaction.
- 0023-0026 contain no `BEGIN`/`COMMIT`, `CREATE INDEX CONCURRENTLY`, `ALTER TYPE ... ADD VALUE`
  or `VACUUM` (grep), so nothing in them escapes that transaction.
- **A. Deliberate failure** in a local copy of 0024, after `CREATE ROLE` and `CREATE TABLE
  place_reports` (never committed): left `schema_migrations` at **24, dirty**; `place_facts`
  (0023) **present**; `larper_reliability` **absent**; `place_reports` **absent**;
  `place_reliability` **absent**; `quests.worth_it` absent; `delete_my_history` byte-identical to
  version 22 (md5 equal). A second `migrate up` answered `Dirty database version 24. Fix and
  force version.` After `migrate force 23` (23, not dirty) and the real files, `up` ran 24, 25, 26:
  **26, not dirty**, all objects present.
- **B. The real hazard**, the owner without CREATEROLE and the four older roles present: the
  `wait-for-roles` query returned **true** for `larper`, so the Job's init container passes.
  `migrate up` then failed on 0024 with `pq: permission denied to create role`: **24, dirty**,
  same objects as A. After `ALTER ROLE larper CREATEROLE`, `force 23` and `up`: 26, not dirty.
  The `UPDATE schema_migrations` alternative was also tested: 23, not dirty, then `up` to 26.

## 5. Follow-up

- **`ADMIN_USER_IDS`** is empty, so the curation page (`/admin/places`) answers 404 to everyone.
  Name the admin **after the Clerk production cutover**
  ([clerk-production.md](clerk-production.md), "Name the admin"), because Clerk user ids belong
  to one Clerk instance. The id goes in `~/.oci/larper-public.env`, never in the repository.
- Turn `QUEST_GATE_CLOSED_ON_ARRIVAL` on only once the focus neighborhoods have hours on file
  (`closedOnArrival: "on"` in the values).
- #149 (Postgres image) and #158 (name-against-category, a deck-cache bump) are separate changes:
  roll them in their own deploys.
