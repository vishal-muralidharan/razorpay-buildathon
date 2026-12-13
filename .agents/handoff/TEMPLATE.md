# TASK-NNN: short title

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

## Target repo

- `/absolute/path/to/this/project`

## Branch

- Name: `feat/short-slug`
- Base: `main`

## Context

2 to 4 lines. What the feature is, and why. No design debate.

## Files you may touch

- `src/example/file.js`

## Steps

1. Exact step. Name the file, the function and the change.
2. Exact step.

## Tests already written

Written first and committed on the branch. Do not edit them.

- `src/example/file.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `npm test`

## Stop conditions

Stop at once, set Status to blocked, and write the report if any of these happens:

- A step needs a file that is not in the allowlist.
- A test already written cannot pass without editing it.
- A check fails after 1 fix attempt.
- A step is unclear or the code does not match the spec.

## Do not

- Do not redesign, refactor, rename or improve anything beyond the steps.
- Do not edit the tests, the spec, or any file outside the allowlist.
- Do not push, open a pull request, or merge.
- Do not read, print or commit a `.env` file, a key or a token.

## Report

Write `.agents/handoff/TASK-NNN.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
