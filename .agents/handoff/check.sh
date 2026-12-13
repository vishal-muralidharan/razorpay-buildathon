#!/bin/bash
# check.sh: check an executor's work against its handoff spec.
#
# Usage: bash .agents/handoff/check.sh <spec path> [target repo path]
#
# Reads the spec format of TEMPLATE.md: sections start with "## Heading",
# and each path or command is a bullet with 1 backticked item: - `item`
# The target repo is the 2nd argument, else the "Target repo" of the spec,
# else the git repo that holds the spec.
#
# Fails (exit 1) when:
#   - a changed file is not in "Files you may touch" or "Tests already written"
#   - a file under "Tests already written" differs from the commit that added it
#   - the current branch is not the spec branch
#   - an "Acceptance checks" command exits nonzero
# Exit 2 means a usage or spec error. Bash 3.2 and BSD tools only.

set -u

fail_count=0
note_fail() {
    printf 'FAIL: %s\n' "$1"
    fail_count=$((fail_count + 1))
}

die() {
    printf 'Error: %s\n' "$1" >&2
    exit 2
}

if [ "$#" -lt 1 ] || [ "$#" -gt 2 ]; then
    die "usage: bash .agents/handoff/check.sh <spec path> [target repo path]"
fi

SPEC="$1"
[ -f "$SPEC" ] || die "spec not found: $SPEC"

# Print the lines of one "## Heading" section of the spec.
section() {
    awk -v h="$1" '/^## / { want = ($0 == "## " h); next } want' "$SPEC"
}

# Print the backticked item of each "- `item`" bullet on stdin.
bullets() {
    sed -n 's/^- `\(.*\)`[[:space:]]*$/\1/p'
}

# Print the backticked value of the "- Label: `value`" bullet in a section.
labeled() {
    section "$1" | sed -n "s/^- $2: \`\\(.*\\)\`[[:space:]]*\$/\\1/p" | head -n 1
}

TMP="$(mktemp -d "${TMPDIR:-/tmp}/handoff-check.XXXXXX")" || die "cannot make a temp folder"
trap 'rm -rf "$TMP"' EXIT

section "Files you may touch" | bullets >"$TMP/allow"
section "Tests already written" | bullets >"$TMP/tests"
section "Acceptance checks" | bullets >"$TMP/checks"

TARGET="${2:-}"
if [ -z "$TARGET" ]; then
    TARGET="$(section "Target repo" | bullets | head -n 1)"
fi
if [ -z "$TARGET" ]; then
    TARGET="$(git -C "$(dirname "$SPEC")" rev-parse --show-toplevel 2>/dev/null || true)"
fi
BRANCH="$(labeled "Branch" "Name")"
BASE="$(labeled "Branch" "Base")"

[ -n "$TARGET" ] || die "no target repo: add it to the spec or pass it as the 2nd argument"
[ -d "$TARGET" ] || die "target repo not found: $TARGET"
[ -n "$BRANCH" ] || die "the spec has no '- Name: \`branch\`' line under ## Branch"
[ -n "$BASE" ] || die "the spec has no '- Base: \`branch\`' line under ## Branch"
[ -s "$TMP/allow" ] || die "the spec has no paths under ## Files you may touch"
[ -s "$TMP/checks" ] || die "the spec has no commands under ## Acceptance checks"

cd "$TARGET" || die "cannot enter $TARGET"
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || die "not a git repository: $TARGET"

# The base ref: the local branch, or origin/<base> when there is no local one.
BASE_REF="$BASE"
if ! git rev-parse --verify --quiet "$BASE_REF^{commit}" >/dev/null; then
    BASE_REF="origin/$BASE"
    git rev-parse --verify --quiet "$BASE_REF^{commit}" >/dev/null || die "base branch not found: $BASE"
fi

printf 'Spec:   %s\n' "$SPEC"
printf 'Target: %s\n' "$TARGET"
printf 'Branch: %s (base %s)\n\n' "$BRANCH" "$BASE"

# 1. The branch.
CURRENT="$(git branch --show-current)"
if [ "$CURRENT" != "$BRANCH" ]; then
    note_fail "on branch '$CURRENT', the spec says '$BRANCH'"
fi

# 2. Changed files: committed since the base, uncommitted, and untracked.
{
    git -c core.quotepath=off diff --name-only "$BASE_REF...HEAD"
    git -c core.quotepath=off diff --name-only HEAD
    git -c core.quotepath=off ls-files --others --exclude-standard
} | sort -u | sed '/^$/d' >"$TMP/changed"

# Allowed in the diff: the allowlist, plus the tests (they are protected in step 3).
cat "$TMP/allow" "$TMP/tests" | sort -u >"$TMP/allowed"

outside=0
while IFS= read -r file; do
    if ! grep -Fxq -- "$file" "$TMP/allowed"; then
        note_fail "changed file is not in the allowlist: $file"
        outside=$((outside + 1))
    fi
done <"$TMP/changed"
[ "$outside" -eq 0 ] && printf 'ok: %s changed file(s), all in the allowlist\n' "$(wc -l <"$TMP/changed" | tr -d ' ')"

# 3. Protected tests: each must equal the commit that added it.
merge_base="$(git merge-base "$BASE_REF" HEAD 2>/dev/null || true)"
while IFS= read -r test_path; do
    [ -n "$test_path" ] || continue
    added="$(git log "$BASE_REF..HEAD" --diff-filter=A --reverse --format=%H -- "$test_path" 2>/dev/null | head -n 1)"
    [ -n "$added" ] || added="$merge_base"
    if [ -z "$added" ]; then
        note_fail "cannot find where the test was added: $test_path"
        continue
    fi
    if [ ! -e "$test_path" ]; then
        note_fail "protected test is missing: $test_path"
        continue
    fi
    if ! git cat-file -e "$added:$test_path" 2>/dev/null; then
        note_fail "protected test is not in the commit that should hold it: $test_path"
        continue
    fi
    if [ -n "$(git diff --name-only "$added" -- "$test_path")" ]; then
        note_fail "protected test changed after it was added: $test_path"
    else
        printf 'ok: protected test unchanged: %s\n' "$test_path"
    fi
done <"$TMP/tests"

# 4. Acceptance checks.
n=0
while IFS= read -r cmd; do
    [ -n "$cmd" ] || continue
    n=$((n + 1))
    printf '\n[check %s] %s\n' "$n" "$cmd"
    if bash -c "$cmd" </dev/null; then
        printf 'ok: check %s passed\n' "$n"
    else
        note_fail "check $n exited nonzero: $cmd"
    fi
done <"$TMP/checks"

printf '\n'
if [ "$fail_count" -eq 0 ]; then
    printf 'HANDOFF CHECK PASSED\n'
    exit 0
fi
printf 'HANDOFF CHECK FAILED (%s problem(s))\n' "$fail_count"
exit 1
