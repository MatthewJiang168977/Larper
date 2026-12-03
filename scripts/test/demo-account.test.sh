#!/usr/bin/env bash
# scripts/demo-account.sh against fake curl and kubectl: no network, no cluster, no real
# key. It runs a copy in a temp tree with a temp HOME, so the real key files are never read.
#   scripts/test/demo-account.test.sh     # CI runs it in the "helm" job
set -uo pipefail
cd "$(dirname "$0")/../.."
REPO=$PWD
BASH_BIN=$BASH
NODE_DIR=$(dirname "$(command -v node)")
fails=0
check() { local what=$1; shift; if "$@"; then echo "ok   $what"; else echo "FAIL $what"; fails=$((fails + 1)); fi; }

# Built at run time, so no key-shaped literal sits here for the secret scan.
LIVE_KEY=$(printf 'sk_%s_%s' live FakeFakeFake123)
DEV_KEY=$(printf 'sk_%s_%s' test FakeFakeFake123)
PK=pk_test_$(printf 'clerk.larper.test$' | base64)

# prod|local: the key in HOME's prod file / the tree's apps/web/.env.local ("" = no file).
# FAKE_USER: the id Clerk has for the demo email ("" = none). FAKE_CLUSTER: the id in the
# cluster's clerk-demo Secret ("" = unreadable). SAVED: DEMO_USER_ID in DEMO_ENV.
PROD=$LIVE_KEY LOCAL=$DEV_KEY SAVED= FAKE_USER= FAKE_CLUSTER=
run() { # subcommand, VAR=value...
  local cmd=$1; shift
  BOX=$(mktemp -d)
  mkdir -p "$BOX/bin" "$BOX/home/.oci" "$BOX/tree/scripts" "$BOX/tree/apps/web"
  cp "$REPO/scripts/demo-account.sh" "$BOX/tree/scripts/"
  local pair
  for pair in "$BOX/home/.oci/larper-web-prod.env=$PROD" "$BOX/tree/apps/web/.env.local=$LOCAL"; do
    [[ -z ${pair##*=} ]] || printf 'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=%s\r\nCLERK_SECRET_KEY="%s"\r\n' "$PK" "${pair##*=}" >"${pair%=*}"
  done
  printf 'DEMO_EMAIL=demo@larper.test\n' >"$BOX/demo.env"
  [[ -z $SAVED ]] || printf 'DEMO_USER_ID=%s\n' "$SAVED" >>"$BOX/demo.env"
  : >"$BOX/argv"; : >"$BOX/stdin"; : >"$BOX/writes"
  cat >"$BOX/bin/curl" <<'FAKE'
#!/usr/bin/env bash
a=$*
printf '%s\n' "${a//$'\n'/ }" >>"$FAKE_DIR/argv"
case $a in */v1/environment*) echo '{"user_settings":{"sign_up":{"mode":"restricted"}}}'; exit ;; esac
cat >>"$FAKE_DIR/stdin"
case $a in
  *"-X GET "*"/users?email_address="*)
    if [[ -n $FAKE_USER ]]; then printf '[{"id":"%s"}]\n200' "$FAKE_USER"; else printf '[]\n200'; fi ;;
  *"-X GET "*"/users/user_gone "*) printf '{}
404' ;;
  *"-X GET "*"/users/user_"*) printf '{"id":"%s","email_addresses":[]}
200' "$FAKE_USER" ;;
  *"-X POST "*"/users "*) echo "create user" >>"$FAKE_DIR/writes"; printf '{"id":"user_new"}\n200' ;;
  *"-X PATCH "*) echo "patch user" >>"$FAKE_DIR/writes"; printf '{}\n200' ;;
  *) echo "unexpected $a" >>"$FAKE_DIR/writes"; printf '{}\n500' ;;
esac
FAKE
  cat >"$BOX/bin/kubectl" <<'FAKE'
#!/usr/bin/env bash
case "$*" in
  "config current-context") echo fake-context ;;
  *"get cronjob demo-reset") exit 0 ;;
  *"get cronjob demo-reset -o jsonpath"*) printf '%s' "${FAKE_JOB_EMAIL-demo@larper.test}" ;;
  *"get secret clerk-demo "*) [[ -n $FAKE_CLUSTER ]] || exit 1; printf '%s' "$FAKE_CLUSTER" | base64 ;;
  *"create job "*) echo "create job" >>"$FAKE_DIR/writes" ;;
  *" wait "* | *" logs "* | *"delete job "*) exit 0 ;;
  *) echo "unexpected kubectl $*" >>"$FAKE_DIR/writes"; exit 1 ;;
esac
FAKE
  chmod +x "$BOX"/bin/*
  env -i PATH="$BOX/bin:$NODE_DIR:/usr/bin:/bin" HOME="$BOX/home" FAKE_DIR="$BOX" FAKE_USER="$FAKE_USER" \
    FAKE_CLUSTER="$FAKE_CLUSTER" DEMO_ENV="$BOX/demo.env" SYSTEMROOT="${SYSTEMROOT:-}" "$@" \
    timeout 60 "$BASH_BIN" "$BOX/tree/scripts/demo-account.sh" "$cmd" >"$BOX/out" 2>&1
  RC=$?; [[ -n ${DEBUG:-} ]] && { echo "--- $cmd rc=$RC"; cat "$BOX/out"; }
}
said() { grep -qF -- "$1" "$BOX/out"; }
wrote() { [[ $(tr '\n' ',' <"$BOX/writes") == "$1" ]]; }
saved_is() { grep -qx "DEMO_USER_ID=$1" "$BOX/demo.env"; }
no_key() { ! grep -qF FakeFake "$BOX/out" "$BOX/argv"; }

# Which key file.
FAKE_USER=user_a SAVED=user_a
run check
check "check, prod file present: uses it" said "Clerk PRODUCTION instance (key from $BOX/home/.oci/larper-web-prod.env)"
check "check: exits 0, writes nothing" bash -c "[[ $RC == 0 && ! -s '$BOX/writes' ]]"
check "check: the live key goes on stdin" grep -qF "Authorization: Bearer $LIVE_KEY" "$BOX/stdin"
check "check: the key is not in argv or output" no_key
PROD=
run check
check "no prod file: falls back to .env.local" said "Clerk development instance (key from apps/web/.env.local)"
PROD=$LIVE_KEY
run check WEB_ENV=apps/web/.env.local
check "an explicit WEB_ENV beats the prod file" said "Clerk development instance"
PROD=pk_live_wrongkind
run check
check "not a secret key: refused, no call, no fallback" bash -c "[[ $RC != 0 && ! -s '$BOX/argv' ]]"
PROD=$LIVE_KEY

# create.
FAKE_USER= SAVED=
run create
check "create: makes the user, locks it down" wrote "create user,patch user,"
check "create: saves the id" saved_is user_new
check "create: the password is in the body on stdin" grep -q '^data-binary = .*password' "$BOX/stdin"
check "create: no password or key in argv or output" bash -c "! grep -qE 'password|FakeFake' '$BOX/argv' '$BOX/out'"
FAKE_USER=user_a SAVED=user_a
run create
check "create again, same user: only re-locks it" wrote "patch user,"
FAKE_USER= SAVED=user_old
run create
check "create, DEMO_USER_ID set but no such user: refused, no second account" bash -c "[[ $RC != 0 && ! -s '$BOX/writes' ]]"
check "create refused: the saved id is kept" saved_is user_old
FAKE_USER=user_other SAVED=user_old
run create
check "create, DEMO_USER_ID names another user: refused" bash -c "[[ $RC != 0 && ! -s '$BOX/writes' ]]"
FAKE_USER=user_a SAVED=
run create
check "create, unrecorded user in production: refused" bash -c "[[ $RC != 0 && ! -s '$BOX/writes' ]]"
check "and says how to adopt it" said "ADOPT_EXISTING=1"
run create ADOPT_EXISTING=1
check "ADOPT_EXISTING=1: locks it down" wrote "patch user,"
check "ADOPT_EXISTING=1: saves it" saved_is user_a
PROD=
run create
check "create, unrecorded user in development: adopted as before" wrote "patch user,"
PROD=$LIVE_KEY

# reset: the cluster, DEMO_ENV and Clerk must name one user.
FAKE_USER=user_a SAVED=user_a FAKE_CLUSTER=user_a
run reset
check "reset, all three agree: creates the Job" wrote "create job,"
check "reset: exits 0" test "$RC" -eq 0
refused() { [[ $RC != 0 && ! -s $BOX/writes ]]; }
SAVED=
run reset
check "reset, no DEMO_USER_ID: refused" refused
SAVED=user_a FAKE_USER=user_b
run reset
check "reset, the email's user is another one: refused" refused
FAKE_USER=
run reset
check "reset, no user for the email: refused" refused
check "and points at REPAIR_EMAIL" said "REPAIR_EMAIL=1"
run reset REPAIR_EMAIL=1
check "reset, email changed by a visitor, REPAIR_EMAIL=1: creates the Job" wrote "create job,"
FAKE_CLUSTER=user_b
run reset REPAIR_EMAIL=1
check "REPAIR_EMAIL=1, the cluster names another user: refused" refused
SAVED=user_gone FAKE_CLUSTER=user_gone
run reset REPAIR_EMAIL=1
check "REPAIR_EMAIL=1, no such user in this instance: refused" refused
SAVED=user_a FAKE_CLUSTER=user_a FAKE_USER=user_b
run reset REPAIR_EMAIL=1
check "REPAIR_EMAIL=1, another user has the email: refused" refused
FAKE_USER=user_a
run reset FAKE_JOB_EMAIL=other@larper.test
check "reset, the CronJob's email differs: refused" refused
FAKE_USER=user_a FAKE_CLUSTER=user_b
run reset
check "reset, the cluster names another user: refused" refused
FAKE_CLUSTER=
run reset
check "reset, the cluster's id can't be read: refused" refused

echo
if ((fails)); then echo "$fails failed"; exit 1; fi
echo "all passed"
