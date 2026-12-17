---
description: Plan a feature in this project, commit failing tests, and write a spec for Antigravity to execute
argument-hint: <feature description>
---

You are the architect. Plan the feature below for this project, write the tests first, and write an exact spec for Antigravity to execute. Do not build the feature yourself.

Feature: $ARGUMENTS. If it is empty, stop and ask.

Read `AGENTS.md`, `.agents/handoff/README.md` and `.agents/handoff/TEMPLATE.md` first. The project's own rules always apply and win over this file. Write every file with your editor tools, and never read or print a `.env` file.

## Steps

1. Read the project's commands and rules: the commands and verification sections of `.agents/project-profile.yaml` (if it exists), the `AGENTS.md` rules, and `package.json` or the equivalent. Note the install, lint, test and build commands, the commit format and scopes, and whether commits must be a single line.
2. Check the tree: `git status --short` must be empty, or stop and tell the owner. Find the default branch: `git symbolic-ref --short refs/remotes/origin/HEAD` (strip `origin/`), or the branch the project rules name.
3. Explore the code. Design the smallest change that gives the feature.
4. Keep tasks small. If the change needs more than about 5 files or 8 steps, split it into several specs. Write only the first now, and list the others in your answer, each as a separate `/handoff` line. Each later task starts after the earlier one is merged. If the feature comes from an audit, a plan item or a list of findings, follow the section "From an audit or a plan" of the README instead: write every independent task of wave 1 now, 1 per run of this routine, and hold back the rest.
5. Make the task branch from an up to date default branch: `git switch BASE`, `git pull --ff-only`, then `git switch -c feat/SLUG`. SLUG is lowercase words with hyphens, 40 characters or fewer. Follow the branch naming of the project if it has one. Network commands run outside the sandbox.
6. Write the tests first, using the test setup of the project. They must fail now for the right reason (the feature is missing), not from a syntax or import error. Run them and confirm.
7. Commit the failing tests alone, in the commit format of the project, for example `test(scope): add failing tests for X`. This commit is allowed to fail the checks. It is the one on purpose exception to "every commit passes". Stage named paths, never `git add .`. If the project commits are single line, add no trailer.
8. Pick the next free number NNN: the highest `TASK-NNN` in `.agents/handoff/` and in `INDEX.md`, plus 1, starting at 001. Write `.agents/handoff/TASK-NNN.md` from `TEMPLATE.md`:
   - Target repo: the absolute path of this project (`pwd`).
   - Branch: the name from step 5, and the base from step 2.
   - Files you may touch: exact repo-relative paths, 1 per bullet, the fewest possible. The test files are not here.
   - Steps: numbered and exact. Name the file, the function and the change. No design choices left to the executor.
   - Tests already written: the test paths from step 7.
   - Acceptance checks: exact commands from step 1 (test, lint, build, and any check the project requires before finishing) and the new tests, 1 per bullet.
   - Keep the section names and the bullet format of the template. The check script reads only that.
9. Check the spec: `bash .agents/handoff/check.sh .agents/handoff/TASK-NNN.md`. It must fail on the acceptance checks only (the tests are red). Exit 2 means the spec is malformed: fix it.
10. Add a row to `.agents/handoff/INDEX.md` (create it with the header from the README if it is missing): task, this project, Status `spec ready`, branch, PR empty.
11. Print exactly this for the owner, and stop:

    In Antigravity, in Fast mode, paste: /execute

    Then run `/review-handoff` here when Antigravity is done. It reviews every task in review, one after another. Add a task id only to review a specific task.

    `/execute` runs every task whose Status is `spec ready`, in order. If the owner asked for several independent tasks, run this command once per task. Each starts from the base branch, so the tree is clean between runs. Then run `bash .agents/handoff/queue-check.sh TASK-001 TASK-002 ...` to check them, and print `/execute` again as the line to paste. Only leave tasks at `spec ready` that may run together. Never leave 2 tasks that depend on each other, or that share a file, at `spec ready` at the same time.

## Never

- Never write the feature code. Never edit files other than the tests, the spec and `INDEX.md`.
- Never edit generated files (a `build-forge:generated` header) or `.agents/skills`.
- Never push, open a pull request or merge in this command.
- Stop after 2 failures in a row and report.
