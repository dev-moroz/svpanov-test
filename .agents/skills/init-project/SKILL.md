---
name: init-project
description: Turn on the greenlight process in this project or update its settings - the project block in AGENTS.md, STATUS.md, PLAN.md, docs/stages/. Run only when the user asks for it.
---

# Init project
Only documents change here, never code or tests. One stop: nothing is written before the user's OK on the diff.

## 1. Look first
Ask nothing yet. Read what is there: git (repository, branch, clean tree); `AGENTS.md` and its block between `<!-- workflow:start -->` and `<!-- workflow:end -->`; `STATUS.md`, `PLAN.md`, `docs/stages/`; manifests, test runner configs, existing tests, lint and format configs, UI code. Work out the stack, the test commands, the quality check, the test paths, whether there is a UI. No whole-tree reads.

## 2. Git
No git: offer `git init` and say why: the test freeze relies on the index. Without the user's yes, note in the block that the freeze is not available.

## 3. Questions
All questions in one message. Skip any the files already answer; show those answers for the user to correct.
Required: what the project is and why; what the user wants to learn in it; communication language.
Proposed with options and a recommendation: language of files and comments (recommend English); stack; test commands and the quality check; test paths (globs); UI yes/no, with UI: screenshot tests or not, the one environment for baselines and their folder; parts without TDD and their replacing check; conventions and security rules; where reviewer nits go.
"Don't know yet" is written as **not decided**, never guessed.

## 4. What is written
- `AGENTS.md`: fill the block between the markers with short sections, only what applies: Project; Languages; Stack; Test commands; Quality check; Test paths; UI and screenshots; Without TDD (part → check); Conventions and security; Reviewer nits go to. Open items marked **not decided**.
- Old rules elsewhere (`GEMINI.md`, `.agents/rules/`) that contradict the process: list them, the user decides.
- `STATUS.md`: `No step is open. Next: design session of the next stage without a stage file.`
- `PLAN.md`: a short index with status marks (done / next / todo) and no stages yet.
- `docs/stages/` with `.gitkeep`.
Existing `STATUS.md`, `PLAN.md`, `docs/stages/` are not overwritten; a different format is shown to the user.

## 5. The stop
Show every file to be created in full and every change as a diff. Stop for the OK. After it write the files and commit only them (`git add` by name), message `chore: greenlight init-project`. Then stop and offer the design session in a new conversation.

## Repeated run
The block is filled already: show its values, ask only about **not decided** items and what the user wants to change. Same stop.
