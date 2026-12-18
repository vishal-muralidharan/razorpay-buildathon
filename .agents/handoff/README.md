# Handoff

2 agents share every feature in this project. Claude Code plans and reviews. Antigravity executes. The project's own `AGENTS.md` and rules always apply and win over anything here.

## The loop

plan -> spec -> execute -> report -> review -> merge, or fix spec

1. Plan: Claude Code reads the project and designs a small change (`/handoff <feature>`).
2. Spec: it commits failing tests on a task branch, then writes `.agents/handoff/TASK-NNN.md` from `TEMPLATE.md`.
3. Execute: Antigravity, in Fast mode, runs `/execute-handoff TASK-NNN`. It follows the steps literally.
4. Report: Antigravity commits to the task branch and writes `TASK-NNN.report.md`.
5. Review: Claude Code runs `/review-handoff`. With no id it reviews every task in `INDEX.md` whose Status is `in review`, one after another, and stops at the first failure. `/review-handoff TASK-NNN` reviews that task only. For each task it writes a verdict (`ID.review.md`: why it is good, what it tried to break, tips) before it merges. It runs `check.sh` and reads the full diff.
6. Merge: on a pass it opens the pull request and merges, as far as the project's own rules allow. On a fail it writes a fix spec and the loop runs again.

## Names

- `TASK-NNN.md`: a spec. NNN is the next free number.
- `TASK-NNN.report.md`: the executor's report.
- `TASK-NNN.review.md`: the reviewer's verdict (why it is good, what was tried, tips). Written before any merge.
- `TASK-NNNb.md`: a fix spec on the same branch. A second fix is `TASK-NNNc.md`. After that, stop and ask the owner.

## Files

- `TEMPLATE.md`: the spec format. `check.sh` reads only this format.
- `check.sh`: `bash .agents/handoff/check.sh .agents/handoff/TASK-NNN.md`. It fails if a file outside the allowlist changed, if a protected test changed, or if an acceptance check exits nonzero.
- `queue-check.sh`: `bash .agents/handoff/queue-check.sh TASK-001 TASK-002`. It checks that specs can run as a queue (see Queue).
- `INDEX.md`: the ledger, 1 row per task. Statuses: spec ready, executing, in review, merged, blocked.
- Specs, reports and `INDEX.md` stay on this machine. `.gitignore` hides them. The record of a task is its pull request.

If `INDEX.md` is missing, create it with this header:

    | Task | Target | Status | Branch | PR |
    |---|---|---|---|---|

## Queue

A queue lets Antigravity run several ready specs in one go. Use it only for independent tasks, such as small removals or separate fixes. Do not queue tasks where 1 needs the code of another. Tasks that touch Firestore rules, auth, or data migrations may be queued only when they are independent of the others, and each needs a careful review.

1. Run `/handoff <feature>` once per task. Each task gets its own branch cut from the same Base, with its failing tests committed. Its row in `INDEX.md` has the Status `spec ready`.
2. Optional: run `bash .agents/handoff/queue-check.sh TASK-001 TASK-002 TASK-003`. It checks that the tree is clean, that every branch exists, that all specs have the same Base, and that no 2 specs share a file.
3. In Antigravity, in Fast mode, paste: `/execute`. It runs every task with the Status `spec ready`, in table order, and runs the queue check itself. With 1 ready task it runs just that one. A fix spec always runs alone. To run chosen tasks only, paste `/execute-queue TASK-001 TASK-002 TASK-003` instead. The queue stops at the first `blocked` task or failed check.
4. Run `/review-handoff` once. It reviews every task in review, in queue order, and stops at the first failure or conflict. After each merge, the next pull request must still merge cleanly. If it does not, stop and tell the owner.

Branches are never stacked. A fix spec (`TASK-NNNb`) is not queued: run it alone with `/execute-handoff`.

Optional shortcut: `/run-ready` in Claude Code executes every `spec ready` task in subagents and then reviews them, with no Antigravity. Each task is goal oriented: the coordinator writes a goal and 2 to 4 invariants to `TASK-NNN.goal.md`, the subagent makes at most 2 corrective rounds inside the allowlist until they hold, and the review checks each invariant itself. Use it only for low risk tasks. It refuses Firestore rules, auth, migrations, deploy files, secrets and gated tasks. The review is weaker, because Claude Code reviews work that it ran itself.

## From an audit or a plan

Whenever an audit, a plan item or a list of findings leads to work, write that work as handoff tasks, so that `/execute` and `/review-handoff` can run it. Do not hand the work to an agent in any other form.

1. 1 finding or plan step is 1 task, made with `/handoff`. A task has 1 concern and about 5 files or 8 steps at most.
2. Sort the tasks into waves. Wave 1 holds only tasks that are independent: the same Base, no shared file, none needs the code of another, and none needs a decision from the owner. Only wave 1 tasks get Status `spec ready`. Run `bash .agents/handoff/queue-check.sh ID1 ID2 ...` on them. It must end with `QUEUE CHECK PASSED`.
3. A task that needs the code of an earlier task, or a decision of the owner, is not written yet. List it in the audit report and in the plan as "after TASK-NNN" or "needs decision: ...". Write its spec only after the earlier task is merged, so that it starts from the merged base. Run `/handoff` again for each wave.
4. Every task has the failing tests committed first, a spec in the exact template format, acceptance commands that run from the repo root, and a row in `INDEX.md`. If the tests change an existing test file, a config or `package.json`, list that file under "Files you may touch" and say in the steps not to edit it, because the check script protects only files that the test commit added.
5. A task never leaves generated files in the tree (emulator logs, coverage, build output). Make sure they are git ignored, or the clean tree check of `/execute` fails.
6. Never make a task of a deploy, a production data change or a migration. Rules files and scripts may be tasks. Running them against production is a step for the owner. List it in the audit report.
7. Save the audit report before you write any spec. It holds the findings with their severity and evidence, the root causes, the decisions the owner must make, the waves, and the owner steps.
8. End with exactly 1 paste line for Antigravity, `/execute`, for wave 1. Then say that `/review-handoff` reviews them in order. After wave 1 is merged, write wave 2.
9. A tip from a review that is worth doing becomes a new task through `/handoff`. A review never edits the feature code.

## Rules

- A spec is small: about 5 files or 8 steps at most. Split anything bigger.
- Tests are written first and committed by Claude Code. The executor never edits them.
- The failing test commit at the start of a task is the one commit that may fail the checks. Every later commit passes.
- The executor touches only the files in the allowlist. It never pushes and never opens a pull request.
- Only the review step pushes and merges. Merges use a merge commit. Never squash, rebase, force push or use an admin override.
- Do not edit generated files (a file that starts with a `build-forge:generated` header) and do not edit `.agents/skills`.
