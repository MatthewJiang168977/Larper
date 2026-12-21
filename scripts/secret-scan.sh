#!/usr/bin/env bash
# The secret scan CI runs (job "secrets"), for before a commit:
#   - gitleaks with .gitleaks.toml: the staged changes (default), or the whole history
#   - loadtest/redact.js --check: no Clerk session IDs, tokens or k6 setup_data in results
#
#   scripts/secret-scan.sh            # staged changes
#   scripts/secret-scan.sh --history  # every commit (what CI scans)
#
# Unstaged and untracked files are not scanned. Works in a normal checkout and in a git
# worktree. Exit status: 0 clean, 1 findings, 2 the scan didn't complete (or bad usage).
#
# Runs gitleaks from its Docker image, pinned to the same digest as CI.
set -euo pipefail
cd "$(dirname "$0")/.."

IMAGE=zricethezav/gitleaks:v8.21.2@sha256:0e99e8821643ea5b235718642b93bb32486af9c8162c8b8731f7cbdc951a7f46
mode=${1:-staged}
opts='--source /repo --config /repo/.gitleaks.toml --redact --no-banner --no-color --exit-code 3 -v'
case $mode in
  # git runs first by itself: gitleaks can report "no leaks" when its git command failed.
  staged) scan="git diff --staged --stat >/dev/null && gitleaks protect --staged $opts" ;;
  --history) scan="git rev-list --all --count >/dev/null && gitleaks detect $opts" ;;
  *) echo "usage: $0 [--history]" >&2; exit 2 ;;
esac

incomplete() { echo "secret scan: INCOMPLETE, nothing is verified ($*)" >&2; exit 2; }

# In a worktree .git is a file naming a directory on the host, which the container can't
# follow. So mount the shared git directory and say where this checkout's part of it is.
common=$(git rev-parse --path-format=absolute --git-common-dir) || incomplete "not a git checkout"
gitdir=$(git rev-parse --path-format=absolute --git-dir) || incomplete "not a git checkout"
[[ $gitdir == "$common"* ]] || incomplete "git dir $gitdir is outside $common"
inside=/gitdir${gitdir#"$common"}

export MSYS_NO_PATHCONV=1 # Git Bash: leave the container paths alone
repo=$(pwd -W 2>/dev/null || pwd) # a Windows path for Docker Desktop under Git Bash
status=0
# The checkout belongs to another user than the container's: tell git it's fine.
out=$(docker run --rm -v "$repo:/repo:ro" -v "$common:/gitdir:ro" \
  -e GIT_DIR="$inside" -e GIT_COMMON_DIR=/gitdir -e GIT_WORK_TREE=/repo \
  --entrypoint sh "$IMAGE" \
  -c "git config --global --add safe.directory /repo && $scan" 2>&1) || status=$?

# 0 is clean and 3 is findings; anything else, or a git error gitleaks carried on past,
# means not everything was scanned. Don't pass its "no leaks found" on then.
if [[ $status != 0 && $status != 3 ]] || grep -qE 'partial scan|ERR .*\[git\]' <<<"$out"; then
  grep -v 'no leaks found' <<<"$out" >&2 || true
  incomplete "gitleaks or git failed, status $status"
fi
printf '%s\n' "$out"
[[ $status == 0 ]] || { echo "secret scan: FOUND a secret (above)" >&2; exit 1; }

node loadtest/redact.js --check loadtest/results
echo "secret scan: clean"
