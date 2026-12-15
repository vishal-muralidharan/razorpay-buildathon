---
description: Run every ready handoff spec of this project, no arguments. Usage: /execute
---

# Execute

Run the ready specs of this project. I type no task ids. Follow `.agents/rules/executor.md`.

1. Read `.agents/handoff/README.md`. Run `git status --short`. It must be empty. If not, stop and say so.
2. Read `.agents/handoff/INDEX.md`. List the task ids whose Status is exactly `spec ready`, in the order of the table. Ignore every other Status. If the list is empty, say "No ready specs." and stop.
3. If the list has exactly 1 id, run that task as `.agents/workflows/execute-handoff.md` says. Then stop.
4. If any id in the list ends in a letter (a fix spec, such as TASK-001b), run only the first id of the list as in step 3, then stop. Fix specs share a branch with an earlier task and are never queued.
5. If the list has 2 or more ids, run `bash .agents/handoff/queue-check.sh ID1 ID2 ...` with the ids in order. If its output does not end with `QUEUE CHECK PASSED`, stop, show the output, and run nothing. Otherwise run the ids as `.agents/workflows/execute-queue.md` says.
6. Do not push. Do not open a pull request. At the end print 1 row per task: the id, its branch, its Status, and the result of its checks. Then stop.
