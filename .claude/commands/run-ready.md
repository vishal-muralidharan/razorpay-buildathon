---
description: Optional shortcut. Claude Code executes every ready spec in subagents, then reviews them. Usage: /run-ready
---

You are the coordinator. Run the ready specs of this project from inside Claude Code, with no task ids, and then review them. Read `AGENTS.md`, `.agents/handoff/README.md` and `.agents/rules/executor.md` first. The project's own rules always apply and win over this file. Network commands (`git push`, `gh`) run outside the sandbox.

This is an optional shortcut for low risk tasks. The normal loop stays: `/execute` in Antigravity, then `/review-handoff` in Claude Code. The review here is weaker, because Claude Code reviews work that Claude Code ran. Say so at the end.

## Pick the tasks

1. Run `git status --short`. It must be empty. If not, stop and say so (move any stray generated file out of the tree, never delete it).
2. Read `.agents/handoff/INDEX.md`. The list is every row whose Status is exactly `spec ready`, in table order. If the list is empty, say "No ready specs." and stop.
3. Read each spec. Do not run a task here, and tell the owner to run it in Antigravity with `/execute` instead, if its spec touches Firestore rules, auth, a migration, a deploy or workflow file, a secret or an env file, or says it is gated or needs the owner's input.
4. If any id left in the list ends in a letter (a fix spec), keep only the first id. Fix specs share a branch and never run in a group.
5. If 2 or more ids are left, run `bash .agents/handoff/queue-check.sh ID1 ID2 ...` in order. If its output does not end with `QUEUE CHECK PASSED`, stop, show the output, and run nothing.

## Execute

For each id, in order, one at a time, start a fresh subagent with the Agent tool (type `general-purpose`). Do not do the work yourself. Give it this prompt, with ID filled in:

> Execute the handoff spec `.agents/handoff/ID.md` in this project. Follow `.agents/workflows/execute-handoff.md` and `.agents/rules/executor.md` exactly, as the executor. Follow the steps of the spec literally. Touch only the files the spec allows. Never edit a test the spec lists as already written. Do not push, do not open a pull request, do not merge. Commit to the task branch. Write the report and set the Status in `INDEX.md` as the workflow says. Do not review your own work. When you finish, reply with the files changed, the result of each check, and anything unclear.

When it returns, check that the Status of ID in `INDEX.md` is `in review` and that the tree is empty. If the Status is `blocked`, or the tree is not empty, stop the whole run and report. Do not start the next task.

## Review

When every task is executed, review them as `.claude/commands/review-handoff.md` says: read it and follow its sections "Review", "Verdict", "If everything passes" and "If anything fails", for each task in order, with the same scrutiny as for work of another agent. You did not write the code, but you ran the run, so look harder at the diff, not softer. In every verdict, note under "For the next spec" that the task was executed and reviewed by Claude Code. The merge rules of the project apply. If its `AGENTS.md` needs a yes in chat before a merge, stop after the checks and ask.

## Never

- Never push, open a pull request or merge before the verdict of that task is written.
- Never run 2 subagents at the same time. Each starts from a clean tree on its own branch.
- Never skip a stop condition of a spec. A blocked task stops the run.
- Never edit the feature code yourself during the review. Write a fix spec instead.
- Never run a destructive command (`git reset --hard`, `git clean`, `git checkout .`, `git push --force`, `rm -rf`).

At the end print 1 row per task: the id, the execution result, the verdict, the PR, and the checks. Name every task not run and why.
