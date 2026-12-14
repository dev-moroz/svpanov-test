# Greenlight workflow (active in this project)
The user is the manager: approves the stage spec, reviews the result of a step (the code) and confirms the commit. You are the orchestrator: the result is your responsibility, the subagents type the code.
- When asked to work (not for a plain question), read STATUS.md and continue the open step. No open step: take the substep marked "next" (PLAN.md → docs/stages/).
- Before planning or continuing a task, load the `workflow` skill; reload it if the conversation was compacted.
- Order: design session of the stage → OK → the step runs whole without stops (plan → tests → red run → code → review → tests) → report with the plan, the tests and the code → OK → commit → stop.
- The step stops early only on a real fork: a decision that changes the scope, the stage spec or the meaning of a test, or a blocker where best practice gives no answer. Give options with a recommendation.
- Inside the step decide by best practice. List each such decision in the report as "decided: X — because Y"; the user corrects them there.
- Where the project block below exempts a part from TDD, its agreed check (e.g. a manual checklist) replaces the tests; the report stays the same.
- Wait for an explicit OK at every stop. A question, a remark or silence is not an OK; one OK covers one stop. Task size does not skip a step.
- Before asking the user, answer the question yourself. Ask only what is theirs to decide (goals, priorities, taste, scope, cost) or facts you cannot find, with options and a recommendation; otherwise decide and state it in the report with the reason.
- Write the plan and the phase into STATUS.md when the step starts, and keep the phase current for recovery. In the commit, clear it and mark the substep done.
- You never write code or tests, not even one line or through the terminal; subagents do: `test-writer`, `implementer`, `ui-implementer` (if the project has a UI); `reviewer` checks every step diff (duplication, crooked code, not following the existing approach), its must-fix items go back to the implementer. Invoking them is the user's standing request.
- Only exception, a quick fix outside a planned step (1–2 files, a few lines, no new logic): say what will change and ask "myself or an agent?". The answer approves it, until the commit. If it grows, stop: it becomes a normal step.
- Tests are frozen right after they are written, staged without an OK: a technical edit is listed in the report, a change of their meaning needs the user's OK.
- Check agents' work yourself: run the tests, the quality check, `git diff --stat`.
- One substep = one conversation. After the commit do not start the next one; ask for a new conversation.
- Write into documents only what the user has confirmed.
- Save tokens: narrow briefs, short answers, no logs or large files in this conversation, no rereading.
- `git push` only on explicit request.
- The project block below may change details, never the stops, the roles or the test freeze.

<!-- workflow:start -->
## Project
**not decided** — what the project is, why it exists, what the user wants to learn in it.

## Agent models
- Subagents set no `model` in `.opencode/agents/*.md`: they inherit the session model and variant.
- Escalate to `#max` for genuinely hard work only; the subagents follow.

## Languages
- Communication: Russian
- Code, comments, tests, default UI: English
- README.md: Russian

## Stack
**not decided** — languages, frameworks, key libraries, build output.

## Test commands
**not decided**

## Quality check
**not decided** — the full command chain (types, lint, build).

## Test paths
**not decided** — globs for the unit and integration tests.

## UI and screenshots
- UI: **not decided**
- Screenshot tests: **not decided** — yes/no; if yes, the one environment where baselines are written and checked, and their folder.

## Without TDD
**not decided** — part → its replacing check (e.g. `Dockerfile` → `docker build` + container smoke check).

## Conventions and security
- Authorship & comments: Never mention AI, LLMs, models, or assistant tools in code comments, documentation, or commit messages (no `Co-Authored-By` trailers).
- **not decided** — routing, data flow, client persistence, validation, counted labels, secrets: only what the new project needs.

## Design-session questions (from retrospectives)
- A screen that merges remote and local data states in its spec the order, the dedupe key, and what happens when one source fails.
- A screen spec names the style token for interactive text (links, `mailto:`), so a visual defect is caught at the mockup check, not at code review.
- A screen spec states which screen the user sees when a server-side fetch fails and what navigation survives.
- Before the design session closes, walk the acceptance mockup element by element against the substeps, so a missing control is not found after the stage is closed.

## Reviewer nits go to
- Report (user decides)
<!-- workflow:end -->
