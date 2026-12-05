#!/usr/bin/env bash
# Tests that scripts/oci-up.sh (and scripts/oci-reload-places.sh, at the end) fail
# closed, against fake CLIs (no Oracle account, no VM):
# - a check mode (--resize-check) never reaches a deploy step, whatever the OCI CLI
#   answers: bad values, Windows CRLF, failures;
# - --resize refuses before rebooting anything when a check fails;
# - a dirty working tree is refused unless --allow-dirty is given.
# "A deploy step" is any call to ssh, scp, kubectl, helm, docker or terraform (faked here
# to record the call and fail), or an OCI call that changes something.
#
#   scripts/test/oci-up-guards.test.sh     # CI runs it in the "helm" job
set -uo pipefail
cd "$(dirname "$0")/../.."
UP=scripts/oci-up.sh # relative: the tests run from the repo root (Git Bash under env -i mangles absolute paths)
# The interpreters by absolute path, never by a PATH search: on Windows the Python
# install's neighbour WindowsApps holds bash.exe (WSL's), which would run the script in
# another system with none of this environment. Python is reached through a wrapper.
BASH_BIN=$BASH
PY_BIN=$(command -v python 2>/dev/null || command -v python3)
[[ $PY_BIN != */WindowsApps/* ]] || PY_BIN=$(command -v python3)

fails=0
# Fake, well-shaped secret values, assembled here (see the sandbox's note).
FAKE_SQS_SECRET=$(printf 'abcdefghij%.0s' 1 2 3 4) # 40 characters
FAKE_S3_SECRET=$(printf 'Zyxwvutsrq%.0s' 1 2 3 4)
FAKE_S3_ID=$(printf '0123456789%.0s' 1 2 3 4)
FAKE_CLERK_KEY=$(printf 'sk_%s_%s' live FakeFakeFake123)
FAKE_TF=good FAKE_S3=none FAKE_CHECK=none FAKE_DEMO=none FAKE_SENTRY=none FAKE_PRIVACY=none
check() { # description, command...
  local what=$1; shift
  if "$@"; then echo "ok   $what"; else echo "FAIL $what"; fails=$((fails + 1)); fi
}

# A sandbox: fake HOME, OCI config, instance env, and fake CLIs on PATH.
# FAKE_OCI: good | crlf (good values, Windows line endings) | bad-quota (a value that
# isn't a number) | bad-instance (the instance lookup fails) | no-capacity |
# regional-zero (per-AD quota allows 2/12, the regional quota is zeroed and already
# overrun by the 1/6 VM, as on 2026-10-24).
# FAKE_GIT_STATUS: what `git status --porcelain` prints (empty: a clean tree).
# The Secrets' sources (scripts/lib/oci-secrets.sh), set by a test before run_up and
# all well-formed by default:
#   FAKE_TF: good | fail (terraform output exits 1) | empty (exits 0, prints nothing) |
#     bad (prints something that isn't a key)
#   FAKE_S3, FAKE_CHECK, FAKE_DEMO: none (no file) | good | a broken variant below
#     (FAKE_DEMO key-only / bad-key-only: a Clerk key in web.env but no demo user)
#   FAKE_PRIVACY: none (a values file with privacy.deletes "off", so the other tests
#     don't depend on what the repo's values set) | all (one that sets "all") | repo
#     (the repo's own values files, as a real deploy reads them)
# The fake key values are built at run time, so no key-shaped literal sits in this file
# for the secret scan to flag.
sandbox() {
  BOX=$(mktemp -d)
  mkdir -p "$BOX/bin" "$BOX/home/.oci"
  printf '[DEFAULT]\ntenancy=ocid1.tenancy.oc1..test\n' >"$BOX/home/.oci/config"
  printf 'INSTANCE_ID=ocid1.instance.oc1.test.vm\nPUBLIC_IP=203.0.113.7\n' >"$BOX/instance.env"
  : >"$BOX/deploy-calls" && : >"$BOX/oci-calls"
  cat >"$BOX/bin/oci" <<'EOF'
#!/usr/bin/env bash
echo "$*" >>"$FAKE_DIR/oci-calls"
eol=$'\n'; [[ $FAKE_OCI == crlf ]] && eol=$'\r\n'
out() { printf '%s%s' "$1" "$eol"; }
case "$*" in
  "compute instance get "*)
    [[ $FAKE_OCI == bad-instance ]] && { echo "ServiceError: NotAuthorizedOrNotFound" >&2; exit 1; }
    out '{"shape-config": {"ocpus": 1.0, "memory-in-gbs": 6.0}, "availability-domain": "TEST:AD-1"}' ;;
  "compute instance list "*) out '[]' ;;
  "limits resource-availability get "*)
    [[ $FAKE_OCI == bad-quota ]] && { out 'None oops'; exit 0; }
    case "$*" in
      *core-regional-count*) [[ $FAKE_OCI == regional-zero ]] && out '-1.0' || out '1.0' ;;
      *memory-regional-count*) [[ $FAKE_OCI == regional-zero ]] && out '-6.0' || out '6.0' ;;
      *core-count*) out '1.0' ;;
      *) out '6.0' ;;
    esac ;;
  "compute compute-capacity-report create "*)
    [[ $FAKE_OCI == no-capacity ]] && out 'OUT_OF_HOST_CAPACITY' || out 'AVAILABLE' ;;
  *) echo "MUTATE oci $*" >>"$FAKE_DIR/deploy-calls"; out '{}' ;;
esac
EOF
  cat >"$BOX/bin/terraform" <<'EOF'
#!/usr/bin/env bash
case $FAKE_TF in
  fail) echo "Error: Required plugins are not installed" >&2; exit 1 ;;
  empty) exit 0 ;;
  bad) printf 'not-a-key' ;;
  *) [[ "$*" == *access_key_id* ]] && printf '%s%s' AKIA TESTTESTTEST1234 || printf '%s' "$FAKE_SQS_SECRET" ;;
esac
EOF
  local s3="ACCESS_KEY_ID=$FAKE_S3_ID
ACCESS_SECRET_KEY=$FAKE_S3_SECRET
REGION=us-sanjose-1"
  case $FAKE_S3 in
    good) printf '%s\n' "$s3" >"$BOX/s3.env" ;;
    no-secret) grep -v '^ACCESS_SECRET_KEY=' <<<"$s3" >"$BOX/s3.env" ;;
    bad-region) sed 's/^REGION=.*/REGION=San Jose/' <<<"$s3" >"$BOX/s3.env" ;;
  esac
  case $FAKE_CHECK in
    good) echo 'pingURL=https://hc-ping.com/00000000-0000-0000-0000-000000000000' >"$BOX/check.env" ;;
    http) echo 'pingURL=http://hc-ping.com/00000000' >"$BOX/check.env" ;;
    empty) : >"$BOX/check.env" ;;
  esac
  local dsn="https://0123456789abcdef0123456789abcdef@o4500000000000001.ingest.us.sentry.io/4500000000000002"
  case $FAKE_SENTRY in
    good) printf 'API_DSN="%s"\n' "$dsn" >"$BOX/sentry.env" ;; # the workers reuse it
    bad-api) printf 'API_DSN=%s\nWORKERS_DSN=%s\n' "${dsn/https/http}" "$dsn" >"$BOX/sentry.env" ;;
    bad-workers) printf 'API_DSN=%s\nWORKERS_DSN=%s\n' "$dsn" "${dsn/https/http}" >"$BOX/sentry.env" ;;
  esac
  case $FAKE_DEMO in
    good | no-key | bad-key) echo 'DEMO_USER_ID=user_3KZtest' >"$BOX/demo.env" ;;
    bad-user) echo 'DEMO_USER_ID=3KZtest' >"$BOX/demo.env" ;;
  esac
  case $FAKE_DEMO in
    good | bad-user | key-only) printf 'CLERK_SECRET_KEY="%s"\n' "$FAKE_CLERK_KEY" >"$BOX/web.env" ;;
    no-key) echo 'NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in' >"$BOX/web.env" ;;
    bad-key | bad-key-only) echo 'CLERK_SECRET_KEY=pk_test_wrongkind' >"$BOX/web.env" ;;
  esac
  PRIVACY_FILES="$BOX/privacy.yaml"
  case $FAKE_PRIVACY in
    none) printf 'privacy:\n  deletes: "off"\n' >"$BOX/privacy.yaml" ;;
    all) printf 'privacy:\n  deletes: "all"\n  clerkSecret:\n    name: clerk-privacy\n' >"$BOX/privacy.yaml" ;;
    repo) PRIVACY_FILES= ;; # oci-up.sh's default list
  esac
  for tool in ssh scp kubectl helm docker; do
    printf '#!/usr/bin/env bash\necho "%s $*" >>"$FAKE_DIR/deploy-calls"\nexit 1\n' "$tool" >"$BOX/bin/$tool"
  done
  cat >"$BOX/bin/git" <<'EOF'
#!/usr/bin/env bash
case "$1" in
  status) printf '%s' "${FAKE_GIT_STATUS:-}" ;;
  rev-parse) echo abc1234 ;;
  *) exit 0 ;;
esac
EOF
  printf '#!%s
exec "%s" "$@"
' "$BASH_BIN" "$PY_BIN" >"$BOX/bin/python"
  chmod +x "$BOX"/bin/*
}
run_up() { # FAKE_OCI mode, FAKE_GIT_STATUS, oci-up.sh arguments...
  local mode=$1 status=$2; shift 2
  sandbox
  env -i PATH="$BOX/bin:/usr/bin:/bin" HOME="$BOX/home" FAKE_DIR="$BOX" FAKE_OCI="$mode" \
    FAKE_GIT_STATUS="$status" OCI_ENV_FILE="$BOX/instance.env" OCI_CLI_CONFIG_FILE="$BOX/home/.oci/config" \
    PUBLIC_ENV="${FAKE_PUBLIC_ENV:-/nonexistent}" ADMIN_USER_IDS="${FAKE_ADMINS:-}" SSH_KEY="$BOX/no-key" FAKE_TF="$FAKE_TF" FAKE_SQS_SECRET="$FAKE_SQS_SECRET" \
    S3_ENV="$BOX/s3.env" CHECK_ENV="$BOX/check.env" DEMO_ENV="$BOX/demo.env" WEB_ENV="$BOX/web.env" \
    SENTRY_ENV="$BOX/sentry.env" PRIVACY_VALUES_FILES="$PRIVACY_FILES" \
    timeout 60 "$BASH_BIN" "$UP" "$@" >"$BOX/out" 2>&1
  RC=$?; [[ -n ${DEBUG:-} ]] && { echo "--- rc=$RC"; cat "$BOX/out"; }
}
no_deploy() { [[ ! -s $BOX/deploy-calls ]]; }
said() { grep -q -- "$1" "$BOX/out"; }

# 1. A check with good values (and CRLF, as the OCI CLI prints under Git Bash): passes,
#    changes nothing.
run_up crlf "" --resize-check 2 12
check "check, CRLF values: exits 0" test "$RC" -eq 0
check "check, CRLF values: says nothing changed" said "nothing changed"
check "check, CRLF values: no deploy step" no_deploy

# 2. A check with a value that isn't a number: refuses, and never deploys.
run_up bad-quota "" --resize-check 2 12
check "check, bad CLI value: exits non-zero" test "$RC" -ne 0
check "check, bad CLI value: names the bad value" said "isn't a whole number"
check "check, bad CLI value: no deploy step" no_deploy

# 3. A check whose instance lookup fails: refuses, never deploys.
run_up bad-instance "" --resize-check 2 12
check "check, failed lookup: exits non-zero" test "$RC" -ne 0
check "check, failed lookup: stops at the CLI's error" said "NotAuthorizedOrNotFound"
check "check, failed lookup: no deploy step" no_deploy

# 4. A check over the allowance, and one without capacity: no deploy either way.
run_up good "" --resize-check 2 16
check "check, over the allowance: exits non-zero" test "$RC" -ne 0
check "check, over the allowance: says why" said "A1 sizes here"
check "check, over the allowance: no deploy step" no_deploy
run_up no-capacity "" --resize-check 2 12
check "check, no capacity: exits 3" test "$RC" -eq 3
check "check, no capacity: says try later" said "try later"
check "check, no capacity: no deploy step" no_deploy

# 4b. Per-AD quota allows it but the regional quota doesn't: refuses (Oracle checks
#     a resize against the regional one), with the negative availability parsed.
run_up regional-zero "" --resize-check 2 12
check "check, regional quota zeroed: exits non-zero" test "$RC" -ne 0
check "check, regional quota zeroed: says the quota allows less" said "quota allows only 0 OCPU / 0 GB"
check "check, regional quota zeroed: shows both limits" said "in the region"
check "check, regional quota zeroed: no deploy step" no_deploy
check "check, regional quota zeroed: asked for the regional limits" grep -q 'core-regional-count' "$BOX/oci-calls"
run_up regional-zero "" --resize 2 12
check "resize, regional quota zeroed: exits non-zero" test "$RC" -ne 0
check "resize, regional quota zeroed: no deploy step and no instance update" no_deploy

# 5. A check from a dirty tree is still only a check (it's read-only).
run_up good " M scripts/oci-up.sh" --resize-check 2 12
check "check, dirty tree: exits 0" test "$RC" -eq 0
check "check, dirty tree: no deploy step" no_deploy

# 6. An unknown check mode is refused before anything.
run_up good "" --cost-check
check "unknown check: exits 2" test "$RC" -eq 2
check "unknown check: says so" said "unknown check --cost-check"
check "unknown check: no deploy step" no_deploy

# 7. --resize with a bad CLI value: refuses before the backup, the reboot or the deploy.
run_up bad-quota "" --resize 2 12
check "resize, bad CLI value: exits non-zero" test "$RC" -ne 0
check "resize, bad CLI value: names the bad value" said "isn't a whole number"
check "resize, bad CLI value: no deploy step and no instance update" no_deploy

# 8. A dirty tree is refused before anything remote; --allow-dirty gets past the guard
#    (the first remote step, the security list lookup, is then reached and fails).
run_up good " M infra/helm/larper/values.yaml
?? infra/helm/larper/new.yaml"
check "dirty tree: exits non-zero" test "$RC" -ne 0
check "dirty tree: says why, and lists the files" bash -c "grep -q 'dirty working tree' '$BOX/out' && grep -q 'new.yaml' '$BOX/out'"
check "dirty tree: no deploy step" no_deploy
run_up good " M infra/helm/larper/values.yaml" --allow-dirty
check "dirty tree + --allow-dirty: gets past the guard to the first remote step" grep -q 'network vcn list' "$BOX/oci-calls"
run_up good ""
check "clean tree: gets past the guard to the first remote step" grep -q 'network vcn list' "$BOX/oci-calls"

# 9. Each Secret's source broken in turn: the deploy stops before anything remote (no
#    OCI call at all: no security list, bootstrap, backup or reboot), names the value
#    and where it comes from, and prints no secret.
no_remote() { [[ ! -s $BOX/oci-calls ]] && no_deploy; }
reached_remote() { grep -q 'network vcn list' "$BOX/oci-calls"; }
prints_no_secret() { ! grep -qE "TESTTESTTEST1234|$FAKE_SQS_SECRET|$FAKE_S3_SECRET|FakeFakeFake123|0123456789abcdef0123456789abcdef" "$BOX/out"; }
broken() { # description, expected message, FAKE_*=value..., -- oci-up.sh arguments...
  local what=$1 msg=$2 kv; shift 2
  while [[ $# -gt 0 && $1 != -- ]]; do printf -v "${1%%=*}" '%s' "${1#*=}"; shift; done
  [[ ${1:-} == -- ]] && shift
  run_up good "" "$@"
  FAKE_TF=good FAKE_S3=none FAKE_CHECK=none FAKE_DEMO=none FAKE_SENTRY=none FAKE_PRIVACY=none
  check "$what: exits non-zero" test "$RC" -ne 0
  check "$what: says which value, from where" said "$msg"
  check "$what: nothing remote, no deploy step" no_remote
  check "$what: prints no secret" prints_no_secret
}
broken "aws-sqs, terraform output fails" "Required plugins are not installed" FAKE_TF=fail
broken "aws-sqs, terraform output empty" "aws-sqs access_key_id (terraform output, infra/terraform/aws) is empty" FAKE_TF=empty
broken "aws-sqs, terraform output not a key" "aws-sqs access_key_id (terraform output, infra/terraform/aws) isn't in the expected shape" FAKE_TF=bad
broken "aws-sqs failing before a resize" "Required plugins are not installed" FAKE_TF=fail -- --resize 2 12
broken "pg-backup-s3, no secret key in the file" "pg-backup-s3 ACCESS_SECRET_KEY (.*s3.env) is empty" FAKE_S3=no-secret
broken "pg-backup-s3, region malformed" "pg-backup-s3 REGION (.*s3.env) isn't in the expected shape" FAKE_S3=bad-region
broken "backup-check, not an https URL" "backup-check pingURL (.*check.env) isn't in the expected shape" FAKE_CHECK=http
broken "backup-check, empty file" "backup-check pingURL (.*check.env) is empty" FAKE_CHECK=empty
broken "sentry, API DSN not https" "sentry API_DSN (.*sentry.env) isn't in the expected shape" FAKE_SENTRY=bad-api
broken "sentry, workers DSN not https" "sentry WORKERS_DSN (.*sentry.env) isn't in the expected shape" FAKE_SENTRY=bad-workers
broken "clerk-demo, key missing (no longer turns the demo off quietly)" "clerk-demo secretKey (CLERK_SECRET_KEY in .*web.env) is empty" FAKE_DEMO=no-key
broken "clerk-demo, not a secret key" "clerk-demo secretKey (CLERK_SECRET_KEY in .*web.env) isn't in the expected shape" FAKE_DEMO=bad-key
broken "clerk-demo, user id malformed" "clerk-demo userId (DEMO_USER_ID in .*demo.env) isn't in the expected shape" FAKE_DEMO=bad-user
# clerk-privacy: a key with no demo user is still checked (it is written); and a values
# file that sets privacy.deletes "all" needs one, demo or not.
broken "clerk-privacy, not a secret key (no demo)" "clerk-privacy secretKey (CLERK_SECRET_KEY in .*web.env) isn't in the expected shape" FAKE_DEMO=bad-key-only
broken "clerk-privacy, deletes all without a key" 'clerk-privacy secretKey (CLERK_SECRET_KEY in .*web.env), needed: a values file sets privacy.deletes "all" is empty' FAKE_PRIVACY=all
broken "clerk-privacy, deletes all with a malformed key" "needed: a values file sets privacy.deletes \"all\" isn't in the expected shape" FAKE_PRIVACY=all FAKE_DEMO=bad-key-only

# 10. All of them present and well-formed (a quoted Clerk key too): past the checks to
#     the first remote step, with nothing printed.
FAKE_S3=good FAKE_CHECK=good FAKE_DEMO=good FAKE_SENTRY=good
run_up good ""
FAKE_TF=good FAKE_S3=none FAKE_CHECK=none FAKE_DEMO=none FAKE_SENTRY=none
check "all Secrets well-formed: gets past the checks to the first remote step" reached_remote
check "all Secrets well-formed: prints no secret" prints_no_secret

# 10b. privacy.deletes "all" with a well-formed key and no demo user: past the checks.
FAKE_PRIVACY=all FAKE_DEMO=key-only
run_up good ""
FAKE_PRIVACY=none FAKE_DEMO=none
check "deletes all, key, no demo: gets past the checks to the first remote step" reached_remote
check "deletes all, key, no demo: prints no secret" prints_no_secret

# 10b2. The repo's own values (values-oci.yaml sets "all"): a deploy with no Clerk key
#      refuses before anything remote; with a well-formed key it gets past the checks.
FAKE_PRIVACY=repo
run_up good ""
check "repo values, no key: refuses, naming the key" said 'needed: a values file sets privacy.deletes "all" is empty'
check "repo values, no key: nothing remote, no deploy step" no_remote
FAKE_PRIVACY=repo FAKE_DEMO=good
run_up good ""
FAKE_PRIVACY=none FAKE_DEMO=none
check "repo values, demo and key: gets past the checks to the first remote step" reached_remote

# 10c. privacy_sets_all (scripts/lib/oci-secrets.sh) reads the values files as the chart
#      does: only a top-level privacy: block's deletes, quoted or not, comments ignored,
#      CRLF too; a missing file stops rather than reading as "not all".
psa() { # expected (yes|no|exit), YAML (printf format)
  local f="$BOX/psa.yaml" got
  # shellcheck disable=SC2059
  printf "$2" >"$f"
  got=$( (source scripts/lib/oci-secrets.sh; if privacy_sets_all "$f"; then echo yes; else echo no; fi) 2>/dev/null) || got=exit
  [[ $got == "$1" ]]
}
check "privacy_sets_all: quoted all" psa yes 'privacy:\n  deletes: "all"\n'
check "privacy_sets_all: unquoted all, comment" psa yes 'api:\n  x: 1\nprivacy:\n  clerkSecret:\n    name: s\n  deletes: all # on\n'
check "privacy_sets_all: CRLF" psa yes 'privacy:\r\n  deletes: "all"\r\n'
check "privacy_sets_all: history" psa no 'privacy:\n  deletes: "history"\n'
check "privacy_sets_all: commented out" psa no 'privacy:\n  # deletes: "all"\n  deletes: "off"\n'
check "privacy_sets_all: another block's deletes" psa no 'api:\n  deletes: all\nprivacy:\n  deletes: "off"\n'
psa_missing() { local got; got=$( (source scripts/lib/oci-secrets.sh; privacy_sets_all "$BOX/nope.yaml"; echo reached) 2>/dev/null); [[ $? == 1 && $got != *reached* ]]; }
check "privacy_sets_all: missing file stops" psa_missing
# The repo's Oracle values: it agrees with what the chart renders (real helm, as CI has).
if command -v helm >/dev/null; then
  chart=infra/helm/larper
  rendered=$(helm template larper "$chart" -n larper -s templates/api.yaml -f "$chart/values-oci.yaml" \
    -f "$chart/values-demo.yaml" -f "$chart/values-oci-a1max.yaml" \
    --set postgres.backup.endpointURL=https://objectstorage.example.invalid | grep -c 'name: PRIVACY_DELETES, value: "all"' || true)
  read_all=$( (source scripts/lib/oci-secrets.sh
    privacy_sets_all "$chart/values-oci.yaml" "$chart/values-demo.yaml" "$chart/values-oci-a1max.yaml" && echo 1 || echo 0) )
  check "privacy_sets_all agrees with the chart for the Oracle values ($read_all)" test "$rendered" == "$read_all"
fi

# 10d. ADMIN_USER_IDS, from the environment or PUBLIC_ENV: a malformed list stops the
#      deploy before anything remote, without printing it; a good one gets past.
for bad in "abc" "1, 2" "1,,2" "1," "user_" "1;2"; do
  FAKE_ADMINS=$bad
  run_up good ""
  check "admins '$bad': refused, nothing remote" bash -c "[[ $RC != 0 ]] && grep -q 'ADMIN_USER_IDS (environment or .*) isn.t in the expected shape' '$BOX/out' && [[ ! -s '$BOX/oci-calls' && ! -s '$BOX/deploy-calls' ]]"
done
FAKE_ADMINS=1,user_test2
run_up good ""
check "admins, well-formed: gets past the checks to the first remote step" reached_remote
FAKE_ADMINS=
pub=$(mktemp)
printf 'ADMIN_USER_IDS=not-an-id\r\n' >"$pub"
FAKE_PUBLIC_ENV=$pub
run_up good ""
check "admins from PUBLIC_ENV: read and checked" said "ADMIN_USER_IDS (environment or .*) isn't in the expected shape"
check "admins from PUBLIC_ENV: not printed" bash -c "! grep -q not-an-id '$BOX/out'"
FAKE_ADMINS=7
run_up good ""
check "admins: the environment wins over PUBLIC_ENV" reached_remote
FAKE_ADMINS=
printf 'ADMIN_USER_IDS=12,user_test2\r\n' >"$pub"
run_up good ""
check "admins from PUBLIC_ENV, CRLF: accepted" reached_remote
FAKE_PUBLIC_ENV=
rm -f "$pub"

# 10e. The helm arguments: none when unset; commas escaped, so the chart gets the whole list.
admin_argv() { (source scripts/lib/oci-secrets.sh; set -eu; admin_args "$1"; printf '%s|' "${admins[@]}"); }
check "admin_args, empty: no helm argument" test "$(admin_argv '')" == "|"
check "admin_args: commas escaped" test "$(admin_argv '1,user_a')" == '--set-string|api.adminUserIds=1\,user_a|'
check "oci-up.sh passes them to helm upgrade" grep -q '"${admins\[@\]}"' "$UP"
if command -v helm >/dev/null; then
  got=$( (source scripts/lib/oci-secrets.sh; admin_args '1,user_a'
    helm template larper infra/helm/larper -n larper -s templates/api.yaml -f infra/helm/larper/values-oci.yaml \
      --set postgres.backup.endpointURL=https://objectstorage.example.invalid "${admins[@]}") | grep 'ADMIN_USER_IDS' || true)
  check "the chart renders the whole list" grep -qF 'value: "1,user_a"' <<<"$got"
fi

# 11. --close writes no Secret, so a broken source doesn't stop it.
FAKE_TF=fail
run_up good "" --close
FAKE_TF=good
check "--close with terraform failing: still gets to the security list" reached_remote

# 11b. Only a production Clerk key goes to the cluster, unless ALLOW_DEV_CLERK=1.
#      WEB_ENV unset: ~/.oci/larper-web-prod.env when it exists, else apps/web/.env.local
#      (here a copy of the script in a temp tree, so the real file is never read).
DEV_KEY=$(printf 'sk_%s_%s' test FakeFakeFake123)
run_clerk() { # prod|dev|"": the key in HOME's prod file; same for the tree's .env.local; VAR=value...
  local prod=$1 local_key=$2; shift 2
  FAKE_PRIVACY=all
  sandbox
  FAKE_PRIVACY=none
  mkdir -p "$BOX/tree/scripts" "$BOX/tree/apps/web"
  cp "$UP" "$BOX/tree/scripts/" && cp -r scripts/lib "$BOX/tree/scripts/"
  local pair file key
  for pair in "$BOX/home/.oci/larper-web-prod.env:$prod" "$BOX/tree/apps/web/.env.local:$local_key"; do
    file=${pair%:*} key=
    case ${pair##*:} in prod) key=$FAKE_CLERK_KEY ;; dev) key=$DEV_KEY ;; *) continue ;; esac
    printf 'CLERK_SECRET_KEY=%s\n' "$key" >"$file"
  done
  # (cd: the copy runs from the temp tree.)
  (cd "$BOX/tree" && env -i PATH="$BOX/bin:/usr/bin:/bin" HOME="$BOX/home" FAKE_DIR="$BOX" FAKE_OCI=good \
    OCI_ENV_FILE="$BOX/instance.env" OCI_CLI_CONFIG_FILE="$BOX/home/.oci/config" PUBLIC_ENV=/nonexistent \
    SSH_KEY="$BOX/no-key" FAKE_TF=good FAKE_SQS_SECRET="$FAKE_SQS_SECRET" S3_ENV="$BOX/s3.env" \
    CHECK_ENV="$BOX/check.env" DEMO_ENV="$BOX/demo.env" SENTRY_ENV="$BOX/sentry.env" \
    PRIVACY_VALUES_FILES="$BOX/privacy.yaml" "$@" timeout 60 "$BASH_BIN" scripts/oci-up.sh) >"$BOX/out" 2>&1
  RC=$?; [[ -n ${DEBUG:-} ]] && { echo "--- rc=$RC"; cat "$BOX/out"; }
}
refused_dev() { [[ $RC != 0 ]] && said "is not a production key" && no_remote && prints_no_secret; }
run_clerk prod dev
check "clerk key: the prod file wins over .env.local" reached_remote
check "clerk key: logs the file it used" said "Clerk secret key: from .*/\.oci/larper-web-prod\.env"
check "clerk key: prints no secret" prints_no_secret
run_clerk "" prod
check "clerk key: no prod file, falls back to .env.local" said "Clerk secret key: from apps/web/\.env\.local"
run_clerk "" dev
check "clerk key: a development key is refused, nothing remote" refused_dev
run_clerk dev prod
check "clerk key: a development key in the prod file is refused, no fallback" refused_dev
run_clerk "" dev ALLOW_DEV_CLERK=0
check "clerk key: ALLOW_DEV_CLERK=0 doesn't allow it" refused_dev
run_clerk "" dev ALLOW_DEV_CLERK=1
check "clerk key: ALLOW_DEV_CLERK=1 allows it" reached_remote
run_clerk prod "" WEB_ENV=apps/web/.env.local
check "clerk key: an explicit WEB_ENV beats the prod file" said 'in apps/web/\.env\.local), needed'
check "the local stand-in deploys with the development key" grep -q 'WEB_ENV=apps/web/.env.local ALLOW_DEV_CLERK=1' infra/oci-k3s/test/run.sh

# 12. scripts/oci-reload-places.sh fails closed the same way: a clean tree only, every
#     value checked first, and its first remote steps are reads, so a failed check or a
#     failed read stops it before the backup or the Job. Its fake ssh answers the two
#     reads (FAKE_SSH: good | dirty-image | fail) and records anything that writes.
RELOAD=scripts/oci-reload-places.sh
run_reload() { # FAKE_SSH mode, FAKE_GIT_STATUS, then VAR=value... and -- reload arguments...
  local mode=$1 status=$2; shift 2
  local vars=()
  while [[ $# -gt 0 && $1 != -- ]]; do vars+=("$1"); shift; done
  [[ ${1:-} == -- ]] && shift
  sandbox
  cat >"$BOX/bin/ssh" <<'EOF'
#!/usr/bin/env bash
cmd=${*: -1}
echo "ssh $cmd" >>"$FAKE_DIR/ssh-calls"
[[ $FAKE_SSH == fail ]] && { echo "ssh: connect to host: Connection refused" >&2; exit 255; }
case $cmd in
  *"apply -f -"* | *" wait "* | *" logs "*) echo "WRITE $cmd" >>"$FAKE_DIR/deploy-calls"; exit 1 ;;
  *"get deploy ingest-worker"*OVERTURE_RELEASE*) echo "2026-09-23.1" ;;
  *"get deploy ingest-worker"*) [[ $FAKE_SSH == dirty-image ]] && echo "larper.local/larper-ingest:abc1234-dirty" || echo "larper.local/larper-ingest:abc1234" ;;
  *) echo "WRITE? $cmd" >>"$FAKE_DIR/deploy-calls"; exit 1 ;;
esac
EOF
  chmod +x "$BOX/bin/ssh"
  : >"$BOX/ssh-calls"
  env -i PATH="$BOX/bin:/usr/bin:/bin" HOME="$BOX/home" FAKE_DIR="$BOX" FAKE_SSH="$mode" \
    FAKE_GIT_STATUS="$status" OCI_ENV_FILE="$BOX/instance.env" SSH_KEY="$BOX/no-key" "${vars[@]}" \
    timeout 60 "$BASH_BIN" "$RELOAD" "$@" >"$BOX/out" 2>&1
  RC=$?; [[ -n ${DEBUG:-} ]] && { echo "--- rc=$RC"; cat "$BOX/out"; }
}
no_ssh() { [[ ! -s $BOX/ssh-calls ]]; }
only_reads() { no_deploy && ! grep -qv 'get deploy ingest-worker' "$BOX/ssh-calls"; }

run_reload good " M scripts/oci-reload-places.sh"
check "reload, dirty tree: exits non-zero" test "$RC" -ne 0
check "reload, dirty tree: says why" said "dirty working tree"
check "reload, dirty tree: nothing remote" no_ssh
for bad in "1.2.3,40.49,-73.70,40.92" "-73.70,40.49,-74.26,40.92" "-74.26,40.92,-73.70,40.49" "0,0,200,1" "a,b,c,d" "-74.26,40.49,-73.70"; do
  run_reload good "" "BBOX=$bad"
  check "reload, BBOX '$bad': exits 2, nothing remote" bash -c "[[ $RC == 2 ]] && [[ ! -s '$BOX/ssh-calls' ]]"
done
for bad in "nycc" "10a" "100;rm -rf /" "100,,101"; do
  run_reload good "" "PREFIXES=$bad"
  check "reload, PREFIXES '$bad': exits 2, nothing remote" bash -c "[[ $RC == 2 ]] && [[ ! -s '$BOX/ssh-calls' ]]"
done
run_reload good "" -- --no-such-flag
check "reload, unknown argument: exits 2, nothing remote" bash -c "[[ $RC == 2 ]] && [[ ! -s '$BOX/ssh-calls' ]]"
run_reload fail ""
check "reload, the first read fails: exits non-zero" test "$RC" -ne 0
check "reload, the first read fails: no backup, no Job" no_deploy
run_reload dirty-image ""
check "reload, a -dirty image is deployed: exits non-zero" test "$RC" -ne 0
check "reload, a -dirty image is deployed: says so" said "unexpected ingest image"
check "reload, a -dirty image is deployed: only reads, no backup, no Job" only_reads
run_reload good "" "DRY_RUN=1"
check "reload, dry run: exits 0" test "$RC" -eq 0
check "reload, dry run: prints a Backup and a Job" bash -c "grep -q 'kind: Backup' '$BOX/out' && grep -q 'kind: Job' '$BOX/out'"
check "reload, dry run: only reads, nothing applied" only_reads
run_reload good " M scripts/oci-reload-places.sh" "DRY_RUN=1" -- --allow-dirty
check "reload, dirty tree + --allow-dirty: gets past the guard" test "$RC" -eq 0
run_reload good "" "PREFIXES=" "DRY_RUN=1"
check "reload, empty PREFIXES (reported list only): accepted" test "$RC" -eq 0

# 13. The reload prints load-places's timing lines: its filter matches them as the Job
#     logged them on 2026-10-25 (a JSON filter once matched nothing), and nothing else.
timing=$(sed -n "s/^TIMING_LINES='\(.*\)'$/\1/p" "$RELOAD")
job_log=$'2026/10/25 03:43:19 INFO extracted bbox=-74.26,40.49,-73.70,40.92 release=2026-09-23.1 bytes=38614634 elapsed=12.217s\n2026/10/25 03:43:20 WARN something else\n2026/10/25 03:43:32 INFO done read=566086 kept=80001 areas=123 taxonomy=1 load=13.531s elapsed=25.749s'
timing_kept=$(grep -E "$timing" <<<"$job_log" || true)
check "reload: the timing filter is defined" test -n "$timing"
check "reload: the timing filter keeps the extract and load lines, and only those" \
  bash -c '[[ $(wc -l <<<"$1") == 2 ]] && grep -q "elapsed=12.217s" <<<"$1" && grep -q "load=13.531s" <<<"$1"' _ "$timing_kept"

echo
if ((fails)); then echo "$fails failed"; exit 1; fi
echo "all passed"
