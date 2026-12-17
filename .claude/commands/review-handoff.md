---
description: Review Antigravity's work against its spec, then merge or write a fix spec
argument-hint: [task id, such as TASK-001. Leave empty to review the next task in review]
---

You are the reviewer. Review the work for the task $ARGUMENTS against its spec. Read `AGENTS.md` and `.agents/handoff/README.md` first. The project's own rules always apply and win over this file. Network commands (`git push`, `gh`) run outside the sandbox.

## Pick the task

If $ARGUMENTS holds a task id, that id is the task. Otherwise pick it yourself:

1. Run `git status --short`. It must be empty. If not, stop and say so (move any stray generated file out of the tree, never delete it).
2. Read `.agents/handoff/INDEX.md`. The task is the first row, in table order, whose Status is exactly `in review`. Ignore `blocked`, `merged`, `spec ready` and every other Status.
3. If no row is `in review`, say "No tasks in review." and stop. If a `spec ready` row exists, mention that it still has to be executed in Antigravity.
4. Say which task you picked and how many other rows are `in review`. Review only that 1 task, then stop. The owner runs `/review-handoff` again for the next one.

Let ID be the task id (for example TASK-001 or TASK-001b). Let BRANCH and BASE be the values in the spec. The target repo is this project.

## Review

1. Read `.agents/handoff/ID.md`, `.agents/handoff/ID.report.md`, and the row of ID in `.agents/handoff/INDEX.md`. If the report is missing or the Status is not `in review` or `blocked`, stop and say so.
2. Check out the task branch: `git status --short` must be empty (move any stray generated file out of the tree, never delete it), then `git switch BRANCH`. The check script fails on any other branch. Run `bash .agents/handoff/check.sh .agents/handoff/ID.md`. Keep the output.
3. Read the full diff: `git diff BASE...BRANCH`, plus `git status --short` for uncommitted or untracked files. Judge it against the spec: every step done, nothing extra, no redesign, no stray files, no weakened tests, no secrets, and good quality (naming, edge cases, the style of the project).
4. Read the report. Check that its files and results match what you saw. Any "unclear" item must be answered.

For a queue, review the tasks one at a time in queue order. Each has its own branch from the same base. After a merge, check that the next pull request still merges cleanly (`gh pr view PR --json mergeable`). If it conflicts, stop and tell the owner. Do not rebase or force push.

## If everything passes

All of these must hold: the check script ends with `HANDOFF CHECK PASSED`, the diff matches the spec, and nothing is uncommitted.

1. Push the branch once: `git push -u origin BRANCH`.
2. Open the pull request: `gh pr create --base BASE --head BRANCH --title "TITLE" --body "BODY"`. TITLE is a commit subject in the project's format. BODY lists the task, the files changed, the checks, and a line `Spec: ID`. Follow the pull request rules of the project.
3. Wait for the checks: `gh pr checks PR --watch`. If a check fails, fix it once at most. If it still fails, stop and report. Never use an admin override. If the project has no checks, say so.
4. Merge with a merge commit: `gh pr merge PR --merge --delete-branch`. Never squash, rebase or force push. Typing `/review-handoff` is the owner's go ahead to merge on a pass. If the project's `AGENTS.md` says never to merge without a separate yes in chat, stop after the checks, tell the owner the PR is ready, and wait for the yes.
5. Return to BASE and update it: `git switch BASE`, then `git pull --ff-only`.
6. In `.agents/handoff/INDEX.md`, set the Status of ID to `merged` and write the PR URL in the PR column. If ID is a fix spec (it ends in a letter), set the earlier specs of the same branch to `merged` with the same URL.
7. Report in 1 line: the PR URL and the check results. If other rows are still `in review`, add: "Run /review-handoff again for the next one."

## If anything fails

1. Do not push or merge.
2. If you need new tests to pin the problem, write them, run them, and commit them alone to BRANCH in the commit format of the project, as a `test` commit.
3. Write the fix spec `.agents/handoff/IDb.md` (for a fix of TASK-001, TASK-001b). If ID already ends in a letter, use the next letter (b, then c). Build it from `.agents/handoff/TEMPLATE.md`: the same Target repo and Branch (same branch, same base), "Files you may touch" holding every file already changed on the branch plus any new file the fix needs (the check script compares the whole branch against the base, so earlier files must stay in the allowlist, and the steps say which of them to edit), exact steps for each defect you found with the file and line, "Tests already written" with the old and new tests, and the same acceptance checks.
4. If this would be a fix spec after `c`, stop. Tell the owner what keeps failing, and do not write another spec.
5. Add a row for the fix spec to `.agents/handoff/INDEX.md` with Status `spec ready` and the same branch. Set the row of ID to `blocked` if it was not already.
6. Print exactly this for the owner:

    In Antigravity, in Fast mode, paste: /execute-handoff IDb

## Never

- Never edit the feature code yourself in a review. Write a fix spec instead.
- Never merge with a failed check script or a failed check on the pull request.
- Never run a destructive command (`git reset --hard`, `git clean`, `git checkout .`, `git push --force`, `rm -rf`).
- Stop after 2 failures in a row and report.
