#!/usr/bin/env bash
# scripts/check-overture-release.sh passes and fails when it should (a fake curl; no network).
set -euo pipefail
cd "$(dirname "$0")/../.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cat >"$tmp/curl" <<'SH'
#!/usr/bin/env bash
[[ $FAKE_COUNT == down ]] && exit 22
echo "<ListBucketResult><KeyCount>$FAKE_COUNT</KeyCount></ListBucketResult>"
SH
chmod +x "$tmp/curl"
printf 'ingest:\n  overtureRelease: "2026-12-16.0"\n' >"$tmp/values.yaml"

fails=0
expect() { # name, exit status, text in the output, TODAY, FAKE_COUNT, [values file]
  local out status=0
  out=$(PATH="$tmp:$PATH" VALUES_FILE="${6:-$tmp/values.yaml}" TODAY="$4" FAKE_COUNT="$5" \
    bash scripts/check-overture-release.sh 2>&1) || status=$?
  if [[ $status == "$2" && $out == *"$3"* ]]; then echo "ok   $1"; else echo "FAIL $1 (exit $status): $out"; fails=1; fi
}
expect "new release passes"            0 "(60 days)"  2026-12-16 1
expect "15 days left passes"           0 "(15 days)"  2027-01-30 1
expect "14 days left fails"            1 "(14 days)"  2027-01-31 1
expect "past expiry but listed fails"  1 "(-1 days)"  2027-02-15 1
expect "gone fails"                    1 "is gone"    2026-12-16 0
expect "unreachable bucket fails"      1 "unchecked"  2026-12-16 down
printf 'ingest: {}\n' >"$tmp/none.yaml"
expect "no pinned release fails"       1 "no single"  2026-12-16 1 "$tmp/none.yaml"
# The real values file must stay readable by the script.
expect "the chart's pin is found"      0 "is there"   2000-01-01 1 infra/helm/larper/values.yaml
exit $fails
