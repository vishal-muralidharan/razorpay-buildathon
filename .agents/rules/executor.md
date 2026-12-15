---
trigger: always_on
---

# Handoff executor rule

Claude Code plans and reviews. You execute. These rules apply whenever a `.agents/handoff/TASK-*.md` spec is referenced. Read `.agents/handoff/README.md` for the loop. The project's own `AGENTS.md` still applies. Where it is stricter, follow it.

## Follow the spec

- Follow the steps of the spec literally and in order.
- Do not redesign, refactor, rename, or "improve" anything beyond the spec.
- Work in the Target repo of the spec, on the Branch of the spec. Take the path from the spec and never guess it.

## Files

- Touch only the files under "Files you may touch".
- Never edit a file under "Tests already written".
- Never edit a spec file. In `.agents/handoff/`, write only the report file and the Status of your task in `INDEX.md`.
- Never read, print or commit a `.env` file, a key or a token.

## Checks

- Run every command under "Acceptance checks" before you finish. You may also run `bash .agents/handoff/check.sh .agents/handoff/TASK-NNN.md`.

## Git

- Commit to the task branch, in small commits. Follow the commit format of the project (see `AGENTS.md` and the git section of `.agents/project-profile.yaml`).
- Do not push. Do not open or merge a pull request. Claude Code does that after review.
- Never use `git reset --hard`, `git clean`, `git checkout .`, a force push, or `rm -rf`.

## Stop

- On any stop condition of the spec, stop at once. Set Status to blocked in `INDEX.md`. Write the report. Say what stopped you.
- If a step is unclear or does not match the code, that is a stop condition. Do not guess.

## Queue

- Run more than 1 task only under `/execute` (the tasks with Status `spec ready`) or `/execute-queue` (the tasks the owner listed), in that order. Follow `.agents/workflows/execute-queue.md` for the run.
- Go on to the next task only when the Status of the current one is `in review` and its report says nothing is unclear. On any `blocked`, stop the whole queue.
- Between tasks the working tree must be empty. Never stack branches: each task starts from its Base.
- Every other rule here applies to each task in the queue.

## Finish

- Always finish by writing `.agents/handoff/TASK-NNN.report.md` and setting the Status to `in review` in `INDEX.md`. The report lists the files changed, the result of each check, and anything unclear.
