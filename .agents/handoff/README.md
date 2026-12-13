# Handoff

2 agents share every feature in this project. Claude Code plans and reviews. Antigravity executes. The project's own `AGENTS.md` and rules always apply and win over anything here.

## The loop

plan -> spec -> execute -> report -> review -> merge, or fix spec

1. Plan: Claude Code reads the project and designs a small change (`/handoff <feature>`).
2. Spec: it commits failing tests on a task branch, then writes `.agents/handoff/TASK-NNN.md` from `TEMPLATE.md`.
3. Execute: Antigravity, in Fast mode, runs `/execute-handoff TASK-NNN`. It follows the steps literally.
4. Report: Antigravity commits to the task branch and writes `TASK-NNN.report.md`.
5. Review: Claude Code runs `/review-handoff TASK-NNN`. It runs `check.sh` and reads the full diff.
6. Merge: on a pass it opens the pull request and merges, as far as the project's own rules allow. On a fail it writes a fix spec and the loop runs again.

## Names

- `TASK-NNN.md`: a spec. NNN is the next free number.
- `TASK-NNN.report.md`: the executor's report.
- `TASK-NNNb.md`: a fix spec on the same branch. A second fix is `TASK-NNNc.md`. After that, stop and ask the owner.

## Files

- `TEMPLATE.md`: the spec format. `check.sh` reads only this format.
- `check.sh`: `bash .agents/handoff/check.sh .agents/handoff/TASK-NNN.md`. It fails if a file outside the allowlist changed, if a protected test changed, or if an acceptance check exits nonzero.
- `INDEX.md`: the ledger, 1 row per task. Statuses: spec ready, executing, in review, merged, blocked.
- Specs, reports and `INDEX.md` stay on this machine. `.gitignore` hides them. The record of a task is its pull request.

If `INDEX.md` is missing, create it with this header:

    | Task | Target | Status | Branch | PR |
    |---|---|---|---|---|

## Rules

- A spec is small: about 5 files or 8 steps at most. Split anything bigger.
- Tests are written first and committed by Claude Code. The executor never edits them.
- The failing test commit at the start of a task is the one commit that may fail the checks. Every later commit passes.
- The executor touches only the files in the allowlist. It never pushes and never opens a pull request.
- Only the review step pushes and merges. Merges use a merge commit. Never squash, rebase, force push or use an admin override.
- Do not edit generated files (a file that starts with a `build-forge:generated` header) and do not edit `.agents/skills`.
