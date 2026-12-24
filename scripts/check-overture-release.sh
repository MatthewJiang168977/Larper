#!/usr/bin/env bash
# Is the Overture release we pin still downloadable, and for how long? Overture deletes a
# release from its public bucket about 60 days after publishing it, and then loading a new
# area or reloading a region fails. Fails when the pinned release (Helm ingest.overtureRelease)
# is gone, or has 14 days or fewer left. Reads only; needs no credentials.
# .github/workflows/overture-release.yml runs it weekly.
set -euo pipefail
cd "$(dirname "$0")/.."

VALUES_FILE=${VALUES_FILE:-infra/helm/larper/values.yaml}
TODAY=${TODAY:-$(date -u +%F)}
KEEP_DAYS=60
WARN_DAYS=14

release=$(sed -nE 's/^[[:space:]]*overtureRelease:[[:space:]]*"?([^"[:space:]#]*)"?.*/\1/p' "$VALUES_FILE")
[[ $release =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}\.[0-9]+$ ]] \
  || { echo "no single ingest.overtureRelease in $VALUES_FILE, got '$release'" >&2; exit 1; }

# One object is enough to know the release is still there. A failed request is not "gone".
listing=$(curl -fsS --retry 3 --max-time 30 \
  "https://overturemaps-us-west-2.s3.amazonaws.com/?list-type=2&max-keys=1&prefix=release/$release/theme=places/type=place/") \
  || { echo "couldn't list Overture's bucket, so release $release is unchecked" >&2; exit 1; }
count=$(sed -nE 's/.*<KeyCount>([0-9]+)<\/KeyCount>.*/\1/p' <<<"$listing")
[[ -n $count ]] || { echo "unexpected answer from Overture's bucket, so release $release is unchecked" >&2; exit 1; }

# The release is named for the day it was published.
expires=$(date -u -d "${release%.*} + $KEEP_DAYS days" +%F)
left=$((($(date -u -d "$expires" +%s) - $(date -u -d "$TODAY" +%s)) / 86400))
fix="move to a newer release (docs.overturemaps.org/release), deploy, then scripts/oci-reload-places.sh"

if ((count == 0)); then
  echo "Overture release $release is gone: $fix" >&2
  exit 1
fi
if ((left <= WARN_DAYS)); then
  echo "Overture release $release expires about $expires ($left days): $fix" >&2
  exit 1
fi
echo "Overture release $release is there; expires about $expires ($left days)"
