---
description: Review Antigravity's work against its spec, write the verdict, then merge or write a fix spec
argument-hint: [task id, such as TASK-001. Leave empty to review every task in review, one after another]
---

You are the reviewer. Review the work for the task $ARGUMENTS against its spec. Read `AGENTS.md` and `.agents/handoff/README.md` first. The project's own rules always apply and win over this file. Network commands (`git push`, `gh`) run outside the sandbox.

## Pick the tasks

If $ARGUMENTS holds a task id, review only that task. Otherwise review every ready task, one after another:

1. Run `git status --short`. It must be empty. If not, stop and say so (move any stray generated file out of the tree, never delete it).
2. Read `.agents/handoff/INDEX.md`. The list is every row whose Status is exactly `in review`, in table order. Ignore `blocked`, `merged`, `spec ready` and every other Status.
3. If the list is empty, say "No tasks in review." and stop. If a `spec ready` row exists, mention that it still has to be executed in Antigravity.
4. Say the list you will review, in order. Run the whole routine below (Review, Verdict, then Merge or Fail) for the first task. Then take the next task of the list, and so on.
5. Stop the loop at the first of these: a task failed and got a fix spec, a stop condition below, the project's rules need a yes in chat before a merge, or the list is empty. After each merge the tree is on BASE and clean, so the next task starts from a clean tree.
6. At the end print 1 row per task: the id, its verdict, the PR or the fix spec, and the check results. Name every task left unreviewed and why.

Let ID be the task id (for example TASK-001 or TASK-001b). Let BRANCH and BASE be the values in the spec. The target repo is this project.

## Review

1. Read `.agents/handoff/ID.md`, `.agents/handoff/ID.report.md`, and the row of ID in `.agents/handoff/INDEX.md`. If the report is missing or the Status is not `in review` or `blocked`, stop and say so.
2. Check out the task branch: `git status --short` must be empty (move any stray generated file out of the tree, never delete it), then `git switch BRANCH`. The check script fails on any other branch. Run `bash .agents/handoff/check.sh .agents/handoff/ID.md`. Keep the output.
3. Read the full diff: `git diff BASE...BRANCH`, plus `git status --short` for uncommitted or untracked files. Judge it against the spec: every step done, nothing extra, no redesign, no stray files, no weakened tests, no secrets, and good quality (naming, edge cases, the style of the project).
4. Read the report. Check that its files and results match what you saw. Any "unclear" item must be answered.
5. Scrutinize it as hard as you would a stranger's pull request. Look for defects as hard as you look for proof that it is good. Try to break it: bad input, empty and missing values, error paths, permissions, security, concurrency, data that already exists, behavior the tests do not pin, and the other callers of the code it touches. Compare it with the nearby code for naming, structure and style.

## Verdict

Before any push, write `.agents/handoff/ID.review.md`. It stays on this machine like the spec. It has these 5 parts:

- Verdict: `pass`, `pass with tips`, or `fail`. `fail` means at least 1 defect that must be fixed before merge: a wrong behavior, a failed check, a spec step not done, extra work, a weakened test, a secret, or a real risk. `pass with tips` means no defect, but real improvements exist. `pass` means you found nothing worth changing.
- Why it is good: 3 to 6 bullets. Each cites evidence (a file and line, a check result, or a spec step). No generic praise.
- What I tried to break: each thing you checked in Review step 5, and what you found. Write "found nothing" only for what you really checked.
- Tips: each is a concrete improvement to the quality of this task, with the file and line and the change you suggest. They never block the merge. If there are none, say "none" and why. Do not invent tips.
- For the next spec: what the spec or its tests could have said better, so the next task comes out better. Write "none" if nothing.

Then print the verdict part in chat: the verdict, the reasons it is good, and the tips, in plain words. The owner reads this before the merge, so it must stand on its own.

## If everything passes

The verdict is `pass` or `pass with tips`. All of these must hold: the check script ends with `HANDOFF CHECK PASSED`, the diff matches the spec, and nothing is uncommitted.

1. Push the branch once: `git push -u origin BRANCH`.
2. Open the pull request: `gh pr create --base BASE --head BRANCH --title "TITLE" --body "BODY"`. TITLE is a commit subject in the project's format. BODY lists the task, the files changed, the checks, a short "Review notes" section (the reasons it is good, and the tips), and a line `Spec: ID`. Follow the pull request rules of the project.
3. Check that the pull request merges cleanly (`gh pr view PR --json mergeable`). An earlier merge of this loop may have changed BASE. If it conflicts, stop and tell the owner. Do not rebase or force push. Then wait for the checks: `gh pr checks PR --watch`. If a check fails, fix it once at most. If it still fails, stop and report. Never use an admin override. If the project has no checks, say so.
4. Merge with a merge commit: `gh pr merge PR --merge --delete-branch`. Never squash, rebase or force push. Typing `/review-handoff` is the owner's go ahead to merge on a pass. If the project's `AGENTS.md` says never to merge without a separate yes in chat, stop after the checks, tell the owner the PR is ready, and wait for the yes. Then the loop stops here.
5. Return to BASE and update it: `git switch BASE`, then `git pull --ff-only`.
6. In `.agents/handoff/INDEX.md`, set the Status of ID to `merged` and write the PR URL in the PR column. If ID is a fix spec (it ends in a letter), set the earlier specs of the same branch to `merged` with the same URL.
7. Report in 1 line: the PR URL and the check results. Then go on with the next task of the list, if there is one.

## If anything fails

The verdict is `fail`, or a check failed.

1. Do not push or merge.
2. If you need new tests to pin the problem, write them, run them, and commit them alone to BRANCH in the commit format of the project, as a `test` commit.
3. Write the fix spec `.agents/handoff/IDb.md` (for a fix of TASK-001, TASK-001b). If ID already ends in a letter, use the next letter (b, then c). Build it from `.agents/handoff/TEMPLATE.md`: the same Target repo and Branch (same branch, same base), "Files you may touch" holding every file already changed on the branch plus any new file the fix needs (the check script compares the whole branch against the base, so earlier files must stay in the allowlist, and the steps say which of them to edit), exact steps for each defect you found with the file and line, "Tests already written" with the old and new tests, and the same acceptance checks. Put the tips of the verdict in the steps only if they are part of the fix.
4. If this would be a fix spec after `c`, stop. Tell the owner what keeps failing, and do not write another spec.
5. Add a row for the fix spec to `.agents/handoff/INDEX.md` with Status `spec ready` and the same branch. Set the row of ID to `blocked` if it was not already.
6. Print exactly this for the owner:

    In Antigravity, in Fast mode, paste: /execute-handoff IDb

7. Stop the loop. Tasks after this one in the list stay `in review` until the fix is merged or the owner says otherwise.

## Never

- Never edit the feature code yourself in a review. Write a fix spec instead.
- Never merge with a failed check script or a failed check on the pull request.
- Never merge without writing the verdict first.
- Never run a destructive command (`git reset --hard`, `git clean`, `git checkout .`, `git push --force`, `rm -rf`).
- Stop after 2 failures in a row and report.
