#!/bin/bash
# queue-check.sh: check that several specs can run as one queue.
#
# Usage: bash .agents/handoff/queue-check.sh TASK-001 TASK-002 [TASK-003 ...]
# Run it from the project. Each argument is a task id or a spec path.
#
# A queue is for independent tasks. Every task has its own branch cut from the
# same base, and the files of the tasks must not overlap, so each pull request
# merges cleanly in any order. Branches are never stacked.
#
# Fails (exit 1) when:
#   - the working tree is not clean
#   - a spec cannot be read, or a task id is listed twice
#   - the specs have different Target repos or different bases
#   - 2 specs share a branch, or a branch does not exist
#   - 2 specs list the same file under "Files you may touch" or "Tests already written"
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

[ "$#" -ge 2 ] || die "usage: bash .agents/handoff/queue-check.sh TASK-001 TASK-002 [...]"

HERE="$(cd "$(dirname "$0")" && pwd)"

TMP="$(mktemp -d "${TMPDIR:-/tmp}/handoff-queue.XXXXXX")" || die "cannot make a temp folder"
trap 'rm -rf "$TMP"' EXIT

# Print the lines of one "## Heading" section of a spec.
section() {
    awk -v h="$2" '/^## / { want = ($0 == "## " h); next } want' "$1"
}

bullets() {
    sed -n 's/^- `\(.*\)`[[:space:]]*$/\1/p'
}

labeled() {
    section "$1" "$2" | sed -n "s/^- $3: \`\\(.*\\)\`[[:space:]]*\$/\\1/p" | head -n 1
}

ids=""
first_target=""
first_base=""
: >"$TMP/files"
: >"$TMP/branches"
target=""

for arg in "$@"; do
    case "$arg" in
        */*|*.md) spec="$arg" ;;
        *) spec="$HERE/$arg.md" ;;
    esac
    id="$(basename "$spec" .md)"
    [ -f "$spec" ] || die "spec not found: $spec"
    case " $ids " in
        *" $id "*) note_fail "task listed twice: $id"; continue ;;
    esac
    ids="$ids $id"

    t="$(section "$spec" "Target repo" | bullets | head -n 1)"
    b="$(labeled "$spec" "Branch" "Name")"
    base="$(labeled "$spec" "Branch" "Base")"
    [ -n "$t" ] || die "$id has no target repo"
    [ -n "$b" ] || die "$id has no branch name"
    [ -n "$base" ] || die "$id has no base branch"

    if [ -z "$first_target" ]; then
        first_target="$t"
        first_base="$base"
        target="$t"
        [ -d "$target" ] || die "target repo not found: $target"
    else
        [ "$t" = "$first_target" ] || note_fail "$id has another target repo: $t"
        [ "$base" = "$first_base" ] || note_fail "$id has base '$base', the first task has '$first_base'"
    fi

    if grep -Fxq -- "$b" "$TMP/branches"; then
        note_fail "$id shares the branch '$b' with an earlier task"
    fi
    printf '%s\n' "$b" >>"$TMP/branches"

    if ! git -C "$target" rev-parse --verify --quiet "refs/heads/$b" >/dev/null; then
        note_fail "$id: branch does not exist: $b"
    fi

    {
        section "$spec" "Files you may touch" | bullets
        section "$spec" "Tests already written" | bullets
    } | sort -u >"$TMP/this"
    while IFS= read -r f; do
        [ -n "$f" ] || continue
        owner="$(awk -F '\t' -v f="$f" '$2 == f { print $1; exit }' "$TMP/files")"
        if [ -n "$owner" ]; then
            note_fail "$id and $owner both list the file: $f"
        else
            printf '%s\t%s\n' "$id" "$f" >>"$TMP/files"
        fi
    done <"$TMP/this"
done

[ -n "$target" ] || die "no target repo found"
if [ -n "$(git -C "$target" status --short)" ]; then
    note_fail "the working tree is not clean in $target"
fi

printf 'Tasks:  %s\n' "$(printf '%s' "$ids" | sed 's/^ //')"
printf 'Target: %s\n' "$target"
printf 'Base:   %s\n\n' "$first_base"

if [ "$fail_count" -eq 0 ]; then
    printf 'QUEUE CHECK PASSED\n\n'
    printf 'In Antigravity, in Fast mode, paste: /execute-queue%s\n' "$ids"
    exit 0
fi
printf 'QUEUE CHECK FAILED (%s problem(s))\n' "$fail_count"
exit 1
