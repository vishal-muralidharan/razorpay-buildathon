---
description: Run a handoff spec literally. Usage: /execute-handoff TASK-NNN
---

# Execute handoff

Run the spec `.agents/handoff/TASK-NNN.md`, where TASK-NNN is the id I typed after the command. Follow `.agents/rules/executor.md`.

1. Read `.agents/handoff/TASK-NNN.md` in full. Read `.agents/handoff/README.md` if you have not.
2. Go to the Target repo from the spec. Quote the path, it can contain spaces.
3. Check out the task branch named in the spec. Do not create a new branch. Stop if the branch does not exist.
4. In `.agents/handoff/INDEX.md`, set the Status of TASK-NNN to `executing`.
5. Follow the Steps literally and in order. Touch only the files under "Files you may touch". Never edit a test under "Tests already written".
6. Run every command under "Acceptance checks".
7. Commit your work to the task branch. Do not push. Do not open a pull request.
8. Write `.agents/handoff/TASK-NNN.report.md` with the files changed, the result of each check, and anything unclear.
9. In `.agents/handoff/INDEX.md`, set the Status of TASK-NNN to `in review`.
10. Stop. Do not start another task (only `/execute-queue` runs several). If a stop condition of the spec happens at any point, set Status to `blocked`, write the report, and stop.
