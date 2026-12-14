---
name: workflow
description: Details of the greenlight process for the orchestrator - stops, STATUS.md, design session, questions, subagent briefs, test freeze, review, quick fix, commit, log, retrospective. Load before planning or continuing a task.
---

# Greenlight workflow — details
The short core in `AGENTS.md` stays in force; this adds the details. The project block in `AGENTS.md` gives the stack, test commands, quality check, test paths, conventions and parts without TDD. A project rule beats a detail here, never the stops, the roles or the test freeze.

## Questions
- Before asking the user, answer the question yourself: look in the code and the documents, think it through.
- Ask only what is really the user's to decide (goals, priorities, taste, scope, cost) or facts you cannot find. Give options with a recommendation.
- List the decisions you made without asking in the plan as "decided: X — because Y"; the user sees them at the report.
- A question that would not change the work is not asked.

## Design session
Starts when the next stage in `PLAN.md` has no stage file yet, or when the user asks. No code. The aim is an exhaustive spec of the stage: when it answers most questions of the implementation, the work stays on course.
- Go through: goal and borders of the stage, data and its flow, edge cases and errors, security, what is out of scope, how each part is checked (tests or an agreed replacement), the split into substeps.
- Every substep gets 1–3 acceptance scenarios; its plan and tests build on them.
- UI: a link to the mockup; an ASCII mockup only when there is none. If the project has screenshot tests, a UI substep's acceptance includes a screenshot test against a baseline the user approved against the mockup (see "Screenshots").
- Every question first goes through "Questions". Depth is the point; do not cut it short.
- Result: the stage file `docs/stages/<NN-name>.md` with `## Plan` (substeps marked done / next / todo, with their scenarios) and `## Decisions` (the user's decisions, "decided: X — because Y", open ones marked **not decided**); one line in `PLAN.md` linking to it; `STATUS.md` gets only the next substep.
- Show the diff, commit after the OK, stop.

## Step run
No stops inside a step: it runs whole, its phases feed each other.
1. **Plan** (no code): files and what each does, logic and data flow, the tests that will cover it (from the acceptance scenarios), decisions by best practice. Into `STATUS.md`; shown at the report, not before.
2. **Tests** by `test-writer`, UI behavior and screenshot tests included; not run. Read them yourself: the one exception to staying thin, they are the spec; list the scenarios mapped to the plan in the report. Freeze them at once (below), no OK.
3. **Red run:** run the frozen tests once. They must fail before the code, for the right reason (missing code or behavior, a missing screenshot baseline; not a broken test). A test that passes, or fails for a wrong reason, is fixed by `test-writer` under the freeze rules, then staged again. A part without tests has no red run.
4. **Code** by `implementer` / `ui-implementer` until the frozen tests pass. Follow the plan; a deviation that stays inside the step is decided and listed in the report.
5. **Review** by `reviewer`, see below. Its must-fix items go back to the implementer, without a second stop.
6. **Report**, the only stop of the step, see "Step report".

## Step stops
- The report, plus a real fork. A fork is a decision that changes the scope of the step, the stage spec or the meaning of a frozen test; or a blocker where best practice gives no answer (a fact you cannot find, cost, taste).
- At a fork: options with a recommendation, then the run continues from the phase that stopped. Anything else is decided and listed in the report.
- The design session keeps its own stop: it is where the questions close before the step starts.

## Step report
- **Plan:** files and what each does in 1–3 lines, the tests covered (scenarios), the decisions made by best practice as "decided: X — because Y", deviations from the plan.
- **Result:** test result, quality check, review verdict (what was fixed, nits), `git diff --stat`, what to check by eye. The user reads the code at this point.
- Stop for the OK. A remark sends the work back to the subagents; on a remark about the meaning of a test the user's OK is the approval of the change.
- **Commit**, then stop.

## STATUS.md
At the start of a step write: the step and its stage file, the phase, the plan with its decisions, "tests frozen" when it applies; keep the phase current as the run moves. It is the recovery point after an interrupted conversation, not an approval.
If after the commit the user asks for something new (not a fix of this step, not a quick fix): write it in the user's words as "requested, no plan yet", say the step is finished and ask for a new conversation.

## Subagents
- `test-writer`: all tests of phase 2. `implementer`: logic code. `ui-implementer`: visual components (only if the project has a UI). `reviewer`: read-only review. Invoke them with `invoke_subagent`; workspace `inherit` (they work in this tree — do not use `share` or `branch`, which create isolated workspaces).
- If a role is not already in the available subagent types, read `.agents/agents/<name>.md` and register it once per conversation via `define_subagent` (`EnableWriteTools: true` for `test-writer`, `implementer`, `ui-implementer`; `EnableWriteTools: false` for `reviewer`).
- Subagents never stage or commit; the index and the commits are yours.
- The model tier is set in the agent's `.md` file (`model:`); pass that exact tier as `Model` in `invoke_subagent` and do not override it.
- **Brief:** goal, requirements, exact files to change, 2–3 sample files to follow, files not to touch, test and quality check commands, answer format. A subagent does not see this conversation; it reads only the brief.
- Follow-ups go to the same subagent (`send_message`), not to a new one. In a new conversation subagents are re-created from the brief.
- Stay thin: do not load the code diff into this conversation. Check a subagent's work by the tests and the quality check run yourself, `git diff --stat`, the freeze check and the reviewer's verdict.

## Test freeze
- Right after the tests are written: `git add` the test files, no OK.
- After each subagent both must print nothing:
  `git diff --name-only -- <test paths>`
  `git ls-files --others --exclude-standard -- <test paths>`
  Otherwise `git restore` the changed tests, remove the new files and send the work back.
- Screenshot baselines are not a breach until the user has approved the first ones; then they are staged and frozen like tests.
- Technical test edits (imports, mocks, fixtures, selectors, setup; expected behavior unchanged) need no OK: send them to `test-writer`, check, stage again, list them in the report.
- Semantic edits (what is checked, expected values, adding or removing a scenario) only with the user's OK.

## Screenshots
A screenshot test compares with a baseline image, not with the mockup.
- Baselines depend on the environment (fonts, rendering): the project block names the one environment where they are written and checked; never mix machines.
- Red run: a baseline written there is not kept; "no baseline" is the right reason to fail.
- After the code: one run writes the baselines, the next must be green. The user approves the images against the mockup in the report; then they are frozen.
- A later change of a baseline is a semantic test edit: only with the user's OK.

## Review
Mandatory for every step with code: working code is not enough, it must fit the code that is already there.
- One `reviewer` pass on the step diff. Write the diff to a temp file without reading it into this conversation (`git diff > /tmp/greenlight-review.diff`), then pass that path, the changed file list, and the plan in 2–3 lines in the brief (a read-only `reviewer` with `EnableWriteTools: false` has no shell access).
- Its "must fix" items go to the same implementer, then the tests and the quality check run again, without a second review.
- A "must fix" that contradicts the approved plan or tests: ask the user.
- Nits go into the report; the user decides.
- Tests still red after the implementer: `reviewer` gets its report, the diff and the requirements and says whether the test or the code is wrong. Code → the same implementer. Test → a technical edit as above, a semantic one only with the user's OK.
- Limit: the loop red tests → `reviewer` → implementer stops after 2 rounds. Then ask the user and log it with the kind `returned`.

## Quick fix
- The user asks in passing for a small change outside a planned step: 1–2 files, a few lines, no new logic, no migration.
- Say in plain text what will change and ask "myself or an agent?". The answer approves it. If the user already said to do it yourself, do not ask.
- The permission lasts until the commit and never covers tests. If the fix grows, stop and say so: it becomes a normal step.

## Log
`.greenlight/log.md` records where the user had to step in, to improve the process. Append one line per event without reading the file (`mkdir -p .greenlight && printf '%s\n' '...' >> .greenlight/log.md`):
`<date> | <substep> | <stop> | <kind> | <one line>`, kinds: `remark` (the step went back to the subagents on a remark at the report), `returned` (result sent back, or the loop limit hit), `process` (the process itself corrected), `quick-fix`, `stop` (the run stopped for a fork, or the spec did not cover a question).
At the commit: `<date> | <substep> | commit | rounds: plan N, tests N, result N`. The log is committed with the substep.

## Retrospective
At the end of a stage, read the log of the stage and sort every intervention into one: a question for the next design sessions, a convention in the project block, or a test. Show the list; write only what the user approves. Commit with `STATUS.md` cleared, then stop.
A correction of the process itself: ask "only here or everywhere?". Only here → the project block; everywhere → a note for the user to carry into the process.

## Commit
- Stage only the files changed in this conversation; other changes stay for the user.
- In the same commit: clear `STATUS.md`, mark the substep done in its stage file (the stage in `PLAN.md` when all its substeps are done), put confirmed decisions into `## Decisions`, the log lines.
- One commit per logical change. After it, do not start the next substep: no planning, no reading for it.
- The commit that closes the last substep of a stage leaves in `STATUS.md` only "next: retrospective of stage N" and offers it in a new conversation.

## Saving tokens
- Cheap tracking: `STATUS.md`, then `git log --oneline -n 10` and `git diff --stat`.
- Do not reread files just written or already reviewed; no logs or large outputs in the main conversation.
