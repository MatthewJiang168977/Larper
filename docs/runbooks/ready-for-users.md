# Ready for users: proposals and the restart investigation

Written 2026-11-30. **Nothing here has been run or changed.** Each proposal needs its own
approval ([CLAUDE.md](../../CLAUDE.md)); approving one approves nothing else. The commands
have not been tried.

The first deploy of the quality engine (migrations 0023-0026, `reliability-worker`) has its own
runbook: [deploy-quality-engine.md](deploy-quality-engine.md).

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

**Not confirmed:** this dates the last two restarts, not all five, and not every reboot need be an
unattended upgrade (a resize also reboots the VM). The VM's own reboot history needs SSH. To
confirm (read-only):

```bash
ssh -i ~/.ssh/larper_oci ubuntu@<VM address> 'last -x reboot | head; grep -h "reboot" /var/log/unattended-upgrades/*.log | tail'
```

What a reboot costs:

- A few minutes of downtime. 04:30 UTC is **11:30 pm in New York** in winter (12:30 am in summer).
- Redis has no persistent volume: cached decks and rate-limit counters reset. Both are rebuilt.
- Redpanda keeps its data on its volume; the outbox holds anything not yet published.

### Proposal 0 (optional): move the reboot to a quieter hour

- **Change:** the automatic reboot time from 04:30 UTC to 09:30 UTC (4:30 or 5:30 am New York,
  clear of the 04:00 demo reset). First change it in `infra/oci-k3s/bootstrap.sh` by PR:
  `bootstrap.sh` rewrites the file on a full run and would otherwise put 04:30 back.
- **Command:**
  ```bash
  ssh -i ~/.ssh/larper_oci ubuntu@<VM address> "sudo sed -i 's/Automatic-Reboot-Time \"04:30\"/Automatic-Reboot-Time \"09:30\"/' /etc/apt/apt.conf.d/52larper-unattended"
  ```
- **Affects:** when the next reboot happens. No downtime from the change itself.
- **Undo:** revert the `bootstrap.sh` PR, and run the command with the two times swapped.

## 1. A Cloudflare Tunnel in front of the API

Today `api.playlarper.com` resolves straight to the VM, with ports 80 and 443 open,
`CLIENT_IP_SOURCE=forwarded` and `TRUST_PROXY=1`
([ADR 0004](../decisions/0004-rate-limits.md)).

**The danger to avoid:** with `CLIENT_IP_SOURCE=cloudflare` and the pod range trusted, a request
that reaches the VM directly through Traefik also comes from a pod, so anyone could forge
`CF-Connecting-IP` and dodge the per-IP limit. Ports 80 and 443 must be closed first **and stay
closed**. Today `scripts/oci-up.sh` does not remember that: `SECURITY_LIST` defaults to `open`
whenever `PUBLIC_HOST` is set, so the next ordinary deploy would reopen them.

What Cloudflare in front changes, to weigh before approving:

- Cloudflare ends TLS and can see all API traffic, including sign-in tokens and locations. The
  privacy page doesn't mention it; update it first.
- The tunnel should point at the API service, not Traefik (behind a tunnel, Traefik's
  per-address limits would see all visitors as the tunnel: 20 requests a second, shared). That
  also drops Traefik's HTTP-to-HTTPS redirect and 64 KB body cap, so Cloudflare must have
  "Always Use HTTPS" on, and a request-size rule if wanted.

### 1.0 Two PRs first (code only, nothing live)

1. `oci-up.sh` reads `SECURITY_LIST` from `~/.oci/larper-public.env`, so "closed" persists.
2. The chart gets an optional `cloudflared` Deployment (pinned image, token from a Secret named
   `cloudflared`, 128Mi limit), off by default. It points at `http://api.larper.svc:80`.

### 1.1 Create the tunnel and run it beside the current path

- **Change:** a tunnel `larper-api` in Cloudflare with a test hostname
  `api-tunnel.playlarper.com`; its token Secret; the chart's `cloudflared` turned on in
  `values-oci.yaml` (by PR).
- **Commands:** create the tunnel and test hostname in the Cloudflare dashboard (Zero Trust,
  Networks, Tunnels); then, with the VM's kubeconfig, and after the values PR merges:
  ```bash
  kubectl -n larper create secret generic cloudflared --from-literal=token="$TUNNEL_TOKEN"
  bash scripts/oci-up.sh
  ```
- **Affects:** no visitor. About 50-100 MB of memory on the VM. $0 on Cloudflare's free plan.
- **Undo:** revert the values PR and deploy; `kubectl -n larper delete secret cloudflared`;
  delete the tunnel and test hostname in Cloudflare.
- **Check:** `curl https://api-tunnel.playlarper.com/healthz`.

### 1.2 Point `api.playlarper.com` at the tunnel

- **Change:** the `A` record is replaced by the tunnel's proxied record; "Always Use HTTPS" on.
- **Commands:** note the `A` record's address and "DNS only" status. In the Cloudflare
  dashboard, delete it, then add `api.playlarper.com` as a public hostname of the tunnel (I
  believe it refuses to add one over an existing record; not tried).
- **Affects:** all visitors, who now come through Cloudflare. The API is unreachable for the
  moments between the two clicks, longer for visitors with the old answer cached. Check how the
  per-IP limit sees visitors before relying on it: Cloudflare adds the visitor to
  `X-Forwarded-For`, so the current setting may or may not already count them separately.
- **Undo (before 1.3):** remove the hostname from the tunnel and recreate the `A` record.

### 1.3 Close ports 80 and 443, persistently

- **Change:** the Oracle security list goes back to SSH only, and stays that way.
- **Commands:** add `SECURITY_LIST=closed` to `~/.oci/larper-public.env`, then:
  ```bash
  SECURITY_LIST=closed bash scripts/oci-up.sh
  ```
- **Affects:** direct access to the VM stops. Let's Encrypt renewal by HTTP-01 stops working, so
  the VM's own certificate will expire; visitors see Cloudflare's.
- **Undo:** only after 1.4 is undone (or was never applied): remove the line, then
  `SECURITY_LIST=open bash scripts/oci-up.sh`. To go back to direct access, then recreate the
  `A` record. If the VM's certificate has expired by then, it must be reissued.
- **Check:** from outside, ports 80 and 443 on the VM's address do not answer.

### 1.4 The trusted-proxy setting (ADR 0004)

- **Change:** `api.rateLimit.clientIp: cloudflare` and `api.rateLimit.trustProxy: "10.42.0.0/16"`
  (the cluster's pod range) in `values-oci.yaml`, by PR. The same PR updates that file's comment,
  the README, and the spoofed-header check in `infra/oci-k3s/test/run.sh`, which expect today's
  setting.
- **Command,** after the PR merges, and only with 1.3 persisted:
  ```bash
  SECURITY_LIST=closed bash scripts/oci-up.sh
  ```
- **Affects:** the per-IP limit counts each visitor. API pods restart one at a time. Any pod in
  the cluster could now set the header; all of them are ours.
- **Undo:** revert the PR and run the same command. Do this **before** any reopening of ports.
- **Check:** ports still closed from outside; a burst on a limited route (not `/healthz`, which
  is exempt) from one network gets 429 while another network does not;
  `kubectl -n larper logs deploy/api --tail=50` shows no errors. Then remove the test hostname.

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

- **Change:** in the healthchecks.io check for this URL, confirm period 1 hour, grace 2 hours
  (as in [infra/oci-k3s/README.md](../../infra/oci-k3s/README.md), and wide enough for a reboot),
  and an email integration enabled; add that if missing.
- **Command:** none; dashboard only. Use its "send test notification" button.
- **Affects:** one test email. No downtime or cost.
- **Undo:** restore the previous settings.

## 4. A stable preview domain allowed by CORS

**I recommend not doing this yet.** It reverses a rule in
[clerk-production.md](clerk-production.md): API CORS and authorized parties are exactly
`https://playlarper.com`, and Preview keeps Clerk's development keys. There is only one API and
one database, so a preview that can sign in to it needs the **production** publishable and secret
keys in unreleased code, and everything done there is real. With development keys, the production
API rejects the preview's tokens.

If you want it anyway:

- **Change:** `preview.playlarper.com`, serving the `preview` branch on Vercel, allowed by the
  API's CORS list and authorized parties, behind Vercel's deployment protection.
- **Needs a PR first:** `scripts/oci-up.sh` sets both from the single `WEB_ORIGIN`, so it needs an
  optional `EXTRA_WEB_ORIGINS` read from `~/.oci/larper-public.env`; and `clerk-production.md`
  needs the new rule.
- **Commands,** after that PR:
  1. Vercel: add the domain, assign it to the `preview` branch, turn on deployment protection,
     and set that branch's `NEXT_PUBLIC_API_URL=https://api.playlarper.com` and the production
     Clerk keys.
  2. Cloudflare: the `CNAME` record Vercel shows for `preview`.
  3. Add `EXTRA_WEB_ORIGINS=https://preview.playlarper.com` to `~/.oci/larper-public.env`, then
     `bash scripts/oci-up.sh` (with `SECURITY_LIST=closed` if section 1 has been applied).
- **Affects:** production data and sign-in are exposed to preview code. API pods restart one at
  a time.
- **Undo:** remove `EXTRA_WEB_ORIGINS` and deploy; delete the domain and the branch's variables
  in Vercel, and the record in Cloudflare. Rotate the Clerk secret if preview code could have
  leaked it.
