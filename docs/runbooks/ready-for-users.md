# Ready for users: proposals and the restart investigation

Written 2026-11-30. **Nothing here has been run or changed.** Each proposal needs its own
approval ([CLAUDE.md](../../CLAUDE.md)); approving one approves nothing else. The commands
have not been tried.

## The Redis and Redpanda restarts

**Finding: the whole VM restarts. Redis and Redpanda are not failing on their own.**

Evidence, read-only (`kubectl get`, `describe`, `logs`) on 2026-11-30:

- Redis and Redpanda each show 5 restarts over 40 days, last state `Unknown`, exit 255, both
  finished 2026-11-25 04:31:57 UTC.
- Every other pod that existed then, in every namespace (Traefik, CoreDNS, cert-manager, CNPG,
  taste-worker), shows that same second. The API, relay, ingest worker and Postgres ended
  cleanly (`Completed`, exit 0) at 04:30:00.
- The run before it also began at 04:32 UTC (2026-11-14). Redis' log up to the cut is ordinary
  snapshots, with no error and no out-of-memory kill.
- `infra/oci-k3s/bootstrap.sh` sets `Unattended-Upgrade::Automatic-Reboot "true"` at `04:30`.
- No memory, disk or PID pressure on the node since it was created; 29% of memory in use.

The pods with higher counts are simply older: the rest were recreated by a later deploy.

**Not confirmed:** the VM's own reboot history, since that needs SSH. To confirm (read-only):

```bash
ssh -i ~/.ssh/larper_oci ubuntu@<VM address> 'last -x reboot | head; grep -h "reboot" /var/log/unattended-upgrades/*.log | tail'
```

What a reboot costs:

- A few minutes of downtime. 04:30 UTC is **11:30 pm in New York** in winter (12:30 am in summer).
- Redis has no persistent volume: cached decks and rate-limit counters reset. Both are rebuilt.
- Redpanda keeps its data on its volume; the outbox holds anything not yet published.

### Proposal 0 (optional): move the reboot to a quieter hour

- **Change:** the automatic reboot time from 04:30 UTC to 09:00 UTC (4 or 5 am New York).
- **Command** (first change `04:30` to `09:00` in `infra/oci-k3s/bootstrap.sh` by PR, so a
  rebuild keeps it):
  ```bash
  ssh -i ~/.ssh/larper_oci ubuntu@<VM address> "sudo sed -i 's/Automatic-Reboot-Time \"04:30\"/Automatic-Reboot-Time \"09:00\"/' /etc/apt/apt.conf.d/52larper-unattended"
  ```
- **Affects:** when the next reboot happens. No downtime from the change itself. 09:00 UTC is
  also when the demo reset runs (04:00 New York in winter), so a reboot then could skip it;
  09:30 avoids that.
- **Undo:** the same command with the times swapped.

## 1. A Cloudflare Tunnel in front of the API

Today `api.playlarper.com` resolves straight to the VM, with ports 80 and 443 open,
`CLIENT_IP_SOURCE=forwarded` and `TRUST_PROXY=1`
([ADR 0004](../decisions/0004-rate-limits.md)).

Do the steps **in order**, each approved on its own. The danger is step 4 while ports are
still open: with `TRUST_PROXY` set to the pod range, a request arriving directly through
Traefik also comes from a pod, so a client could forge `CF-Connecting-IP` and dodge the
per-IP limit.

The tunnel should point at the API service, not at Traefik: behind a tunnel, Traefik's
per-address limits would see every visitor as one client (20 requests a second and 30 in
flight, shared). This gives up the edge limits; the API's own limits stay, and Cloudflare can
add rules.

### 1.1 Create the tunnel and run it beside the current path

- **Change:** a tunnel `larper-api` in Cloudflare; a `cloudflared` Deployment and its token
  Secret in the `larper` namespace; a test hostname `api-tunnel.playlarper.com` to
  `http://api.larper.svc:80`.
- **Commands:** create the tunnel and its public hostname in the Cloudflare dashboard (Zero
  Trust, Networks, Tunnels), then, with the VM's kubeconfig:
  ```bash
  kubectl -n larper create secret generic cloudflared --from-literal=token="$TUNNEL_TOKEN"
  kubectl -n larper apply -f cloudflared.yaml
  ```
  `cloudflared.yaml` is one Deployment of `cloudflare/cloudflared` at a pinned version running
  `tunnel --no-autoupdate run`, with `TUNNEL_TOKEN` from that Secret and a 128Mi memory limit.
  It is not written yet; it should go into the chart by PR before this runs.
- **Affects:** no visitor. About 50-100 MB of memory on the VM. $0 on Cloudflare's free plan.
- **Undo:** `kubectl -n larper delete deploy/cloudflared secret/cloudflared`, then delete the
  tunnel and test hostname in Cloudflare.
- **Check:** `curl https://api-tunnel.playlarper.com/healthz`.

### 1.2 Point `api.playlarper.com` at the tunnel

- **Change:** replace the `A` record with the tunnel's proxied `CNAME`.
- **Command:** in the Cloudflare dashboard, add `api.playlarper.com` as a public hostname of
  the tunnel (it replaces the record). Note the old record's address first.
- **Affects:** all visitors, who now reach the API through Cloudflare. Expect seconds to
  minutes of mixed paths. Until 1.4, the per-IP limit sees every tunnel visitor as **one
  address** (600 requests a minute for everyone together). Do 1.3 and 1.4 soon after.
- **Undo:** remove the hostname from the tunnel and recreate the `A` record.

### 1.3 Close ports 80 and 443

- **Change:** the Oracle security list goes back to SSH only.
- **Command:** a deploy of the commit already running, with the list closed:
  ```bash
  SECURITY_LIST=closed bash scripts/oci-up.sh
  ```
  Check first that `~/.oci/larper-public.env` still sets `PUBLIC_HOST`, and read the script's
  handling of `SECURITY_LIST` at that commit.
- **Affects:** direct access to the VM stops. Let's Encrypt renewal by HTTP-01 stops working;
  Cloudflare serves the certificate visitors see, so only cert-manager's own errors result.
- **Undo:** `SECURITY_LIST=open bash scripts/oci-up.sh`.

### 1.4 The trusted-proxy setting (ADR 0004)

- **Change:** `api.rateLimit.clientIp: cloudflare` and
  `api.rateLimit.trustProxy: "10.42.0.0/16"` (the cluster's pod range) in `values-oci.yaml`,
  by PR.
- **Command:** after that PR merges, `bash scripts/oci-up.sh`.
- **Affects:** the per-IP limit counts each visitor again. API pods restart one at a time. Any
  pod in the cluster could now set the header; all of them are ours.
- **Undo:** revert the PR and deploy again.
- **Check:** `kubectl -n larper logs` shows no errors, and a burst from one network gets 429
  while another network does not.

## 2. An outside uptime check

- **Change:** an account on an outside monitor (UptimeRobot's free plan is enough) with two
  checks every 5 minutes, alerting by email: `https://api.playlarper.com/healthz` (expect 200)
  and `https://playlarper.com` (expect 200).
- **Command:** none; you create the account and the two monitors in its dashboard.
- **Affects:** two requests every 5 minutes. No downtime, no data, $0. `/healthz` is exempt
  from the per-IP limit.
- **Undo:** delete the monitors.
- **Limit:** `/healthz` and `/readyz` are static, so a dead database still looks healthy. A
  `/readyz` that checks Postgres and Redis is a worthwhile follow-up PR.

## 3. Alerts on backup failures

**Already in place** (read-only check): the hourly `backup-check` CronJob has a ping URL in
its Secret, and its latest run reported fine (last WAL archived 0.3 h earlier, last base
backup 44 h). The last three weekly backups completed; the first one, on 2026-10-21, failed.
A stale backup pings `/fail`, and a stopped job stops pinging.

**Not checked:** whether the monitor on the other end tells anyone.

- **Change:** in the healthchecks.io check for this URL, confirm period 1 hour, grace about
  1 hour, and an email integration enabled; add that if missing.
- **Command:** none; dashboard only. Use its "send test notification" button.
- **Affects:** one test email. No downtime or cost.
- **Undo:** restore the previous settings.

## 4. A stable preview domain allowed by CORS

- **Change:** `preview.playlarper.com`, serving the `preview` branch on Vercel, allowed by the
  API's CORS list and Clerk's authorized parties.
- **Needs a PR first:** `scripts/oci-up.sh` sets both from the single `WEB_ORIGIN`
  (`--set "api.cors.origins={$WEB_ORIGIN}"`), so a second origin added by hand is lost on the
  next deploy. The PR would add an optional `EXTRA_WEB_ORIGINS`.
- **Commands,** after that PR:
  1. Vercel: add the domain to the project and assign it to the `preview` branch, with
     `NEXT_PUBLIC_API_URL=https://api.playlarper.com` for that branch.
  2. Cloudflare: the `CNAME` record Vercel shows for `preview`.
  3. Add `EXTRA_WEB_ORIGINS=https://preview.playlarper.com` to `~/.oci/larper-public.env`
     (the PR must read it from there), then `bash scripts/oci-up.sh`.
  4. Clerk: confirm the production instance accepts the subdomain.
- **Affects:** **the preview uses production data and production sign-in.** Anything done
  there is real. Unreleased web code would run against the live API. Keep it for people you
  trust, or protect it with Vercel's deployment protection. API pods restart one at a time.
- **Undo:** remove `EXTRA_WEB_ORIGINS` and deploy; delete the domain in Vercel and the record
  in Cloudflare.
