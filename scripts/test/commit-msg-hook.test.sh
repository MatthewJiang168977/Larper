#!/usr/bin/env bash
# .githooks/commit-msg: deletes Claude co-author lines from a commit message and leaves
# every other line alone, human co-authors included.
set -euo pipefail
here=$(cd "$(dirname "$0")/../.." && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
fail() { echo "FAIL: $*" >&2; exit 1; }

# Git silently skips a hook that isn't executable, so check the mode git has stored.
[[ $(git -C "$here" ls-files -s .githooks/commit-msg) == 100755* ]] || fail ".githooks/commit-msg isn't executable in git"

cd "$tmp"
git init -q .
git config user.email test@example.com && git config user.name test
mkdir .githooks
cp "$here/.githooks/commit-msg" .githooks/
git config core.hooksPath .githooks

# commit_gives MESSAGE EXPECTED: commits MESSAGE and compares what git stored.
commit_gives() {
  local got
  printf '%s\n' "$1" | git commit -q --allow-empty -F - || fail "the commit was blocked"
  got=$(git log -1 --format=%B)
  [[ $got == "$2" ]] || fail "$(printf 'expected:\n%s\ngot:\n%s' "$2" "$got")"
}

commit_gives 'feat: a change

The body mentions Claude and Co-Authored-By: Claude mid-line.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
Co-Authored-By: Ada Lovelace <ada@example.com>
co-authored-by: claude <noreply@anthropic.com>
Co-authored-by: Claudette Colvin <claudette@example.com>
Signed-off-by: test <test@example.com>' 'feat: a change

The body mentions Claude and Co-Authored-By: Claude mid-line.

Co-Authored-By: Ada Lovelace <ada@example.com>
Co-authored-by: Claudette Colvin <claudette@example.com>
Signed-off-by: test <test@example.com>'

plain='fix: no trailers

Just a body.'
commit_gives "$plain" "$plain"

echo "commit-msg hook: ok"
