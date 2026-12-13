---
description: Run several ready handoff specs in order. Usage: /execute-queue TASK-001 TASK-002 TASK-003
---

# Execute queue

Run the specs I typed after the command, one after another, in the order I typed them. Follow `.agents/rules/executor.md`. This workflow is the one case where you may go on to the next task after finishing one.

## Before you start

1. Read `.agents/handoff/README.md` and every spec in the list in full.
2. Run `git status --short`. It must be empty. If not, stop and say so.
3. Go to the Target repo from the specs. Quote the path, it can contain spaces. All specs must name the same Base. If not, stop.

## For each task, in order

1. Run `git status --short`. It must be empty. Then `git switch BASE`. Then check out the branch named in this spec. Do not create a branch. Stop the queue if the branch does not exist.
2. In `.agents/handoff/INDEX.md`, set the Status of this task to `executing`.
3. Follow the Steps literally and in order. Touch only the files under "Files you may touch". Never edit a test under "Tests already written".
4. Run every command under "Acceptance checks". Then run `bash .agents/handoff/check.sh .agents/handoff/TASK-NNN.md`. It must end with `HANDOFF CHECK PASSED`.
5. Commit your work to the task branch. Do not push. Do not open a pull request.
6. Write `.agents/handoff/TASK-NNN.report.md` with the files changed, the result of each check, and anything unclear.
7. Set the Status of this task to `in review`.
8. Only if every check passed and the report says nothing is unclear, go on to the next task in the list.

## Stop the whole queue

Stop at once, and do not start any later task, if any of these happens:

- A stop condition of the current spec happens. Set its Status to `blocked`, write its report, and stop.
- An acceptance check or `check.sh` fails after 1 fix attempt. Same: `blocked`, report, stop.
- The report has an "unclear" item. Leave the Status at `in review`, and stop.
- The working tree is not empty between 2 tasks.

Tasks not started keep the Status `spec ready`.

## At the end

Do not push. Do not open a pull request. Print a table with 1 row per task: the id, its branch, its Status, and the result of its checks. Say which task stopped the queue, if one did. Then stop.
