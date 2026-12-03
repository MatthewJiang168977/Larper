#!/usr/bin/env bash
# scripts/invite.sh against a fake curl: no network, no real key.
#   scripts/test/invite.test.sh
set -uo pipefail
cd "$(dirname "$0")/../.."
fails=0
check() { local what=$1; shift; if "$@"; then echo "ok   $what"; else echo "FAIL $what"; fails=$((fails + 1)); fi; }

BOX=$(mktemp -d)
mkdir "$BOX/bin"
KEY="sk_""live_FakeFakeFake123" # built at run time, for the secret scan
printf 'CLERK_SECRET_KEY="%s"\r\n' "$KEY" >"$BOX/live.env"
printf 'CLERK_SECRET_KEY=%s\n' "sk_""test_FakeFakeFake123" >"$BOX/test.env"
# The fake answers by the address in the body, and records argv and stdin.
cat >"$BOX/bin/curl" <<'FAKE'
#!/usr/bin/env bash
a=$*
printf '%s\n' "${a//$'\n'/ }" >>"$FAKE_DIR/argv" # one line per call
cat >>"$FAKE_DIR/stdin"
err() { printf '{"errors":[{"code":"%s","message":"short","long_message":"%s"}]}\n%s' "$1" "$2" "$3"; }
case "$*" in
  *dup@*) err duplicate_record "pending already" 400 ;;
  *user@*) err form_identifier_exists "taken" 422 ;;
  *bad@*) err form_param_format_invalid "email_address is invalid" 422 ;;
  *down@*) echo "curl: (28) timed out" >&2; exit 28 ;;
  *limit@*) err too_many_requests "Too many requests" 429 ;;
  *html@*) printf '<html>oops</html>\n502' ;;
  *) printf '{"id":"inv_1","status":"pending"}\n200' ;;
esac
FAKE
chmod +x "$BOX/bin/curl"

run() { # env file, args...
  local env=$1; shift
  : >"$BOX/argv"; : >"$BOX/stdin"
  PATH="$BOX/bin:$PATH" FAKE_DIR="$BOX" WEB_ENV="$env" bash scripts/invite.sh "$@" >"$BOX/out" 2>&1
  RC=$?; [[ -n ${DEBUG:-} ]] && { echo "--- rc=$RC"; cat "$BOX/out"; }
}
said() { grep -qF -- "$1" "$BOX/out"; }
calls() { wc -l <"$BOX/argv" | tr -d ' '; }
no_key() { ! grep -qF "$KEY" "$BOX/out" "$BOX/argv"; }

run "$BOX/live.env" ok@example.com
check "invited: exit 0" test "$RC" -eq 0
check "invited: says so" said "ok@example.com: invited"
check "key on stdin" grep -qF "Authorization: Bearer $KEY" "$BOX/stdin"
check "key not in argv or output" no_key
check "body: redirect, 30 days, no ignore_existing" grep -qF '{"email_address":"ok@example.com","redirect_url":"https://playlarper.com/sign-up","expires_in_days":30,"ignore_existing":false}' "$BOX/argv"
check "no retry flags" bash -c "! grep -q -- --retry '$BOX/argv'"

run "$BOX/live.env" dup@example.com user@example.com
check "already invited / already a user: exit 0" test "$RC" -eq 0
check "already invited" said "dup@example.com: already invited"
check "already a user" said "user@example.com: already a user"

run "$BOX/live.env" bad@example.com down@example.com html@example.com ok@example.com
check "errors: exit 1" test "$RC" -eq 1
check "Clerk's message" said "bad@example.com: error: email_address is invalid (HTTP 422"
check "no response: may have been sent" said "down@example.com: error: no response from Clerk; it may or may not"
check "non-JSON error" said "html@example.com: error: no message from Clerk (HTTP 502)"
check "carries on after errors" said "ok@example.com: invited"
check "one call each, no retry" test "$(calls)" -eq 4

run "$BOX/live.env" limit@example.com ok@example.com
check "429: exit 1" test "$RC" -eq 1
check "429: the rest are not sent" said "ok@example.com: error: not sent (rate limited"
check "429: one call" test "$(calls)" -eq 1

printf '\xef\xbb\xbf# pilot\r\n a@example.com \r\n\r\nA@example.com\r\nnot-an-email\r\nx"y@example.com\r\nb@example.com # friend' >"$BOX/list.txt"
run "$BOX/live.env" --file "$BOX/list.txt" --expires-days 7
check "file: bad lines fail the run" test "$RC" -eq 1
check "file: two sends (comments, blanks, repeat, bad lines skipped)" test "$(calls)" -eq 2
check "file: last line without newline" said "b@example.com: invited"
check "file: quote rejected" said 'x"y@example.com: error: not an email address'
check "expires-days" grep -qF '"expires_in_days":7' "$BOX/argv"

run "$BOX/missing.env" --dry-run ok@example.com
check "dry run: exit 0 without a key file" test "$RC" -eq 0
check "dry run: shows the request" said "would POST https://api.clerk.com/v1/invitations"
check "dry run: no call" test "$(calls)" -eq 0

for env in test.env missing.env; do
  run "$BOX/$env" ok@example.com
  check "$env: refused" test "$RC" -eq 1
  check "$env: no call" test "$(calls)" -eq 0
  check "$env: no key printed" bash -c "! grep -q FakeFake '$BOX/out'"
done

: >"$BOX/argv"
PATH="$BOX/bin:$PATH" FAKE_DIR="$BOX" WEB_ENV="$BOX/live.env" bash -x scripts/invite.sh ok@example.com >"$BOX/out" 2>&1
check "bash -x: key not traced" no_key

for args in "" "--expires-days 0 ok@example.com" "--nope ok@example.com" "--file $BOX/list.txt ok@example.com"; do
  # shellcheck disable=SC2086
  run "$BOX/live.env" $args
  check "usage '${args%% *}': exit 2, no call" test "$RC:$(calls)" == "2:0"
done

echo
if ((fails)); then echo "$fails failed"; exit 1; fi
echo "all passed"
