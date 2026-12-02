# Deploy: the quality engine (migrations 0023-0026, reliability-worker)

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

**1.1 Choose the commit and a clean place to deploy from.** `oci-up.sh` deploys the checkout it
lives in (`cd "$(dirname "$0")/.."`), tagged with `git rev-parse --short HEAD`. `C:\dev\larper`
may be on a feature branch; use a clean worktree of the commit to deploy instead, and do not
switch branches or edit anything in it while the script runs.

```bash
git fetch origin
git worktree add ../larper-deploy <commit-to-deploy>   # not a branch with unreviewed work
cd ../larper-deploy && git status --porcelain && git rev-parse --short HEAD   # empty, then the tag
```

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
fails halfway and leaves golang-migrate **dirty**. Check:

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

## 2. Deploy

From the clean worktree of step 1.1, with the tunnel from 1.3 closed:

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

This restores the old Deployments and removes `reliability-worker`. It does **not** roll the schema
back, and does not need to: 0023-0026 are written to keep the old pods working (add first, drop
later), and `delete_my_history` keeps its return value. Leave the schema at 26. Do not run the
`.down.sql` files on prod. The `1f31403` images must still be on the node: `oci-up.sh` and `bootstrap.sh` never remove
images (no pruning found in either), but k3s's own image garbage collection can under disk
pressure. Check with `sudo k3s ctr -n k8s.io images ls -q | grep 1f31403` on the VM before
relying on a rollback, and do not prune images until this deploy is settled.

**A dirty migration** (`schema_migrations` shows `dirty = t`, or the migrate Job failed halfway).
Stop. Do not `migrate force`, and do not rerun the deploy to see if it clears: forcing the
version records a state the schema may not be in.

1. Read the Job's error: `kubectl -n larper logs job/migrate` and
   `kubectl -n larper describe job/migrate`.
2. The running pods are still the old release (the hook failed before any pod rolled), so the app
   is up.
3. Restore from the backup named in 1.8. **Gap:** there is no written in-place restore. The
   documented paths are the restore drill (`infra/oci-k3s/README.md`, "Restore drill": recovers
   the backup into a separate cluster to read from) and the rebuild (`RESTORE_FROM=pg
   SERVER_NAME=pg-2 scripts/oci-up.sh` onto a new VM). Switching the live app to a restored
   cluster in place has not been rehearsed. Decide with the owner; if this ever matters, rehearse it
   first.

## 5. Follow-up

- **`ADMIN_USER_IDS`** is empty, so the curation page (`/admin/places`) answers 404 to everyone.
  Set `api.adminUserIds` in `infra/helm/larper/values-oci.yaml` (a comma-separated list of Larper
  user ids or Clerk `user_...` ids) **after the Clerk production cutover**
  (`docs/runbooks/clerk-production.md`), because Clerk user ids belong to one Clerk instance and
  a user's id does not transfer to the production instance. That is a chart values change, so it goes through its own PR and its own
  `scripts/oci-up.sh` deploy, with its own approval.
- Turn `QUEST_GATE_CLOSED_ON_ARRIVAL` on only once the focus neighborhoods have hours on file
  (`closedOnArrival: "on"` in the values).
- #149 (Postgres image) and #158 (name-against-category, a deck-cache bump) are separate changes:
  roll them in their own deploys.
