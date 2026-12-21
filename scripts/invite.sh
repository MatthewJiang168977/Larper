#!/usr/bin/env bash
# Invite people to Larper's Clerk production instance, so the email's link lands on
# Larper's own sign-up page (an invitation made in the Clerk dashboard goes to Clerk's
# Account Portal instead). docs/runbooks/clerk-production.md, "Inviting pilot users".
#
#   scripts/invite.sh [--expires-days N] [--dry-run] email [email...]
#   scripts/invite.sh [--expires-days N] [--dry-run] --file list.txt   # one per line; # comments
#
# Reads CLERK_SECRET_KEY (sk_live_ only) from WEB_ENV, default ~/.oci/larper-web-prod.env.
# The key goes to curl on stdin: never in argv, never printed. --dry-run reads no key and
# sends nothing. One line per email: invited | already invited | already a user |
# error: ...; exit 1 if any errored, 2 for bad usage. Nothing is retried. Running the same
# list again is safe: Clerk refuses a second invitation (ignore_existing is false).
{ set +x; } 2>/dev/null # a traced run would print the key
set -uo pipefail
# shellcheck source=lib/oci-secrets.sh
source "$(dirname "$0")/lib/oci-secrets.sh" # env_value

URL=https://api.clerk.com/v1/invitations
REDIRECT=https://playlarper.com/sign-up
WEB_ENV=${WEB_ENV:-$HOME/.oci/larper-web-prod.env}
EMAIL_RE='^[^][:space:][:cntrl:]@",\\<>[]+@[^][:space:][:cntrl:]@",\\<>[]+\.[^][:space:][:cntrl:]@",\\<>[]+$'

usage() {
  echo "usage: $0 [--expires-days N] [--dry-run] email [email...] | --file list.txt" >&2
  exit 2
}

days=30 dry=0 file= emails=()
while (($#)); do
  case $1 in
    --expires-days) (($# > 1)) || usage; days=$2; shift ;;
    --file) (($# > 1)) && [[ -z $file ]] || usage; file=$2; shift ;;
    --dry-run) dry=1 ;;
    -*) usage ;;
    *) emails+=("$1") ;;
  esac
  shift
done
[[ $days =~ ^[1-9][0-9]{0,2}$ ]] || { echo "--expires-days needs a whole number from 1 to 999" >&2; exit 2; }
if [[ -n $file ]]; then
  ((${#emails[@]} == 0)) || usage
  [[ -f $file && -r $file ]] || { echo "can't read $file" >&2; exit 2; }
  while IFS= read -r line || [[ -n $line ]]; do
    line=${line#$'\xef\xbb\xbf'} # a byte-order mark, as Windows editors write
    line=${line%%#*}
    line=${line#"${line%%[![:space:]]*}"}
    line=${line%"${line##*[![:space:]]}"}
    [[ -z $line ]] || emails+=("$line")
  done <"$file"
fi
((${#emails[@]})) || usage

KEY=
if ((!dry)); then
  [[ -f $WEB_ENV ]] || { echo "no $WEB_ENV (set WEB_ENV to the file with the production CLERK_SECRET_KEY)" >&2; exit 1; }
  KEY=$(env_value "$WEB_ENV" CLERK_SECRET_KEY)
  [[ $KEY =~ ^sk_live_[A-Za-z0-9]+$ ]] || { echo "CLERK_SECRET_KEY in $WEB_ENV is not a production key (sk_live_...); refusing" >&2; exit 1; }
fi

# Clerk's response body on stdin -> its first error's code, then its message, a line each.
clerk_error() {
  node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{let e={};try{e=JSON.parse(d).errors[0]||{}}catch{}
    const clean=s=>String(s||"").replace(/[\x00-\x1f\x7f]+/g," ");
    console.log(clean(e.code));console.log(clean(e.long_message||e.message))})'
}

failed=0 stop= seen=$'\n'
say() { printf '%s: %s\n' "$email" "$1"; }
fail() { say "error: $1"; failed=1; }

for email in "${emails[@]}"; do
  [[ $email =~ $EMAIL_RE ]] || { fail "not an email address; not sent"; continue; }
  lower=${email,,}
  [[ $seen != *$'\n'"$lower"$'\n'* ]] || continue # listed twice: send once
  seen+=$lower$'\n'
  body=$(printf '{"email_address":"%s","redirect_url":"%s","expires_in_days":%d,"ignore_existing":false}' "$email" "$REDIRECT" "$days")
  if ((dry)); then say "would POST $URL $body"; continue; fi
  [[ -z $stop ]] || { fail "not sent ($stop)"; continue; }
  # -q: no ~/.curlrc, which could add retries or tracing. printf is a builtin.
  if ! out=$(printf 'Authorization: Bearer %s\n' "$KEY" |
    curl -q -sS --max-time 30 -X POST "$URL" -H @- -H 'Content-Type: application/json' \
      --data-binary "$body" -w $'\n%{http_code}'); then
    fail "no response from Clerk; it may or may not have been sent (check the dashboard's invitations)"
    continue
  fi
  status=${out##*$'\n'}
  if [[ $status == 2?? ]]; then say invited; continue; fi
  { IFS= read -r code; IFS= read -r message; } < <(clerk_error <<<"${out%$'\n'*}")
  code=${code%$'\r'} message=${message%$'\r'}
  case $code in
    duplicate_record) say "already invited" ;;
    form_identifier_exists) say "already a user" ;;
    *) fail "${message:-no message from Clerk} (HTTP $status${code:+, $code})" ;;
  esac
  # These would fail every remaining address too.
  case $status in
    401 | 403) stop="Clerk refused the key" ;;
    429) stop="rate limited; run the rest again later" ;;
  esac
done
exit "$failed"
