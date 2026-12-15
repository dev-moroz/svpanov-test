# Stage 02 — «План на неделю»: широкий блок и компактные основы

Goal: the result screen sells the plan. The five foundations become compact tiles (the main leak expanded by
default), the AI plan leaves the side column and becomes a wide block under them with a big request button, the
plan itself renders in large blocks, and a CTA to the studio sits under it.

## Mockups
- `02-desktop.png` (1440) — default: main leak expanded, plan not requested.
- `02-desktop-plan.png` (1440) — plan rendered, CTA under it.
- `02-mobile.png` (390) — default.
- `02-mobile-plan.png` (390) — plan rendered, CTA under it.
- Source: `02-result.html`, hash `#compact` collapses the main leak, `#plan` shows the rendered plan. It is a visual
  reference only: the real components come from the project code, not from this file.

## Layout
- Container: `max-w-[1440px]`, padding `px-4 lg:px-8` (was 1100px / `px-4`).
- The hero is a highlighted panel, full width: a soft orange gradient (`border-primary/25`, a radial
  `primary/[0.13]` to transparent), 24px padding. Left: the eyebrow, "Ваш бизнес недополучает" at 20px, the total at
  80px with "в месяц" on the same line. Right: the two figures as compact label + value pairs — "За год / 3,4 млн ₽"
  and "К текущей выручке / +55%" (26px values, never tiles).
- Below the hero, a grid `lg:grid-cols-[minmax(0,1fr)_340px] gap-8 lg:gap-6`:
  - left: the five foundations;
  - right: the calculator — **not sticky**, its heading sits on the same line as "Где утекают деньги" (top of the
    row), and the card stretches to the foundations' bottom so both columns end on the same line: the four tiles
    and the calculator's bottom border align. Its internals stay compact (16px padding, 14px gaps) so the card's
    natural height never pushes the row past the foundations; "Дополнительная выручка" is pinned to the card's
    bottom.
- Below the grid, full width: the AI plan block (which now carries the share buttons), then the "Скоро" card and
  the footer. The separate share card is gone from the page.
- Mobile (<1024): one column in the same DOM order — hero, foundations, calculator (its natural height), plan,
  "Скоро", footer.
- Dark theme and the studio tokens only; no horizontal scroll at 360–390px.

### Five foundations (compact)
- The tile grid follows its own column width (container query), not the viewport:
  - 4 columns while a foundation is open — the open card takes a full row and the four tiles fill the row up to
    the calculator;
  - 5 columns while all are collapsed;
  - 3 columns when the column is narrower than ~800px, 2 below ~560px.
- A collapsed tile: the leak `−N ₽` (`rubShort`, accent, ~20px), the foundation title, the diagnosis clamped to 2
  lines, a 4px health bar. The main leak tile carries the "главная утечка" badge and an accent border.
- The main leak is expanded by default. An expanded foundation is the same list item widened to the full row:
  title + badge, amount, health bar, diagnosis, "Что сделать на этой неделе" with the two built-in actions
  (2 columns on desktop, 1 on mobile) and the catalog link "Готовое решение студии: «…» ↗".
- Click a tile → it expands in place. Only one foundation is open at a time: opening another closes the previous.
  Clicking the open card collapses it, so the block becomes a row of five.
- Keep `aria-expanded` and `aria-controls` as today.

### AI plan block (wide)
- One card, full width, `rounded-3xl border bg-card p-6 lg:p-8`. Rows top to bottom: the head, the plan content
  (success only), the CTA (success only), the share strip (always).
- Idle head: a grid `lg:grid-cols-[2fr_1fr]`. Left, the pitch: kicker "ИИ-разбор", title "Персональный план на
  неделю", the lead, two chips. Right, the action panel: `rounded-2xl`, a weak primary tint and border
  (`border-primary/20`, `bg-primary/5`), `p-6`, stretched to the row height, its content centred vertically — the big
  primary button "Составить план" at full panel width and the own-key toggle centred under it. On mobile (<1024) the
  grid stacks: pitch, chips, panel with a full-width button.
- Share strip: the card's last row in both states (after the CTA in success), separated by a top divider. Left, the
  muted text "Поделитесь результатом с партнёром или коллегой"; right, two buttons side by side at auto width:
  "Отправить в Telegram" (outline: primary border and text, transparent background, so it does not compete with
  "Составить план") and "Поделиться результатом" (secondary). On mobile the text stacks above two full-width
  buttons.
- Loading: the button is disabled, a `role="status"` line "Составляем план под ваш бизнес…" sits under it in the
  action panel.
- Error: a `role="alert"` block in the action panel with the message and "Повторить".
- 402 (free runs exhausted): the own-key panel opens, the hint shows, the button stays disabled until a key is
  typed; after a 402 the panel cannot be collapsed (1.5.1 stays in force).
- Success: the pitch and the action panel are replaced by the static head "Ваш план на неделю" (one column), and
  below the head come the AI summary, three action cards in a grid (3 columns on desktop, 1 on mobile; foundation
  eyebrow, title, how, effect in ₽), then the CTA, then the share strip. There is no ready-message block and no
  "Скопировать": the model cannot fill a client name or a business name the questionnaire never asks for.
- After success there is no request button and no key toggle: the plan is not regenerated on the same screen.
- The plan is still requested only by the button (1.5 stays in force).

### CTA under the plan
- Inside the plan card, under the message and above the share strip; shown only in the success state (never idle, loading or error).
- A panel with a primary-tinted background (`border-primary/35`, `bg-primary/10`), left: kicker "Следующий шаг",
  title "План есть — поможем его внедрить", text "Студия «Бизнес пА-новому» собирает такие системы роста для
  бизнеса услуг. Разберём ваш план на бесплатной диагностике."; right: the big primary link
  "Обсудить план со студией ↗" → `https://svpanov.ru/`, new tab, `rel="noopener"`.
- On mobile the panel stacks: text, then a full-width link.

## Copy
New or changed strings, all in `src/lib/copy.ts`:
- Hero: `heroLead` / `heroUnit` stay; `yearLabel` ("За год") and `shareLabel` ("К текущей выручке") become the
  small labels of the two figures, the values come from the model. No new hero strings.
- `plan.kicker` "ИИ-разбор"; `plan.teaserTitle` "Персональный план на неделю"; `plan.teaserLead` "Нейросеть
  посмотрит на ваши цифры и нишу и предложит 3 конкретных действия с оценкой эффекта в рублях."; `plan.chips`
  ["3 шага под вашу нишу", "эффект в рублях"]; `plan.resultTitle` "Ваш план на неделю".
- `plan.cta` { `kicker` "Следующий шаг", `title` "План есть — поможем его внедрить", `text` as above,
  `button` "Обсудить план со студией ↗" }.
- `plan.shareHint` "Поделитесь результатом с партнёром или коллегой" (the share strip text).
- Removed: `plan.title` "План действий от ИИ", `plan.messageLabel`, `plan.copy`, `plan.copied`.
- `STUDIO_URL = "https://svpanov.ru/"` in `src/lib/tips.ts` next to `CATALOG_URL`.
- `buttons.large` (`px-8 py-4 text-base`) in `src/lib/ui.ts` for the plan button and the CTA link.

## Data and server
No changes to the model, `Answers`, the query, `/api/og`, the free-run counter or the own key. `/api/plan` loses
the ready-to-client message: the prompt asks for the summary and three actions only, `Plan` and `parsePlan` in
`src/lib/plan.ts` drop the field, the response carries no `message`; covered by `plan.test.ts` and
`api/plan/route.test.ts`. `AiPlan` gets one new prop, `total`, to pass to the share card it now renders;
`ResultScreen` no longer renders `ShareCard` on its own.

## Out of scope
- The questionnaire, the model, the plan API, the OG image, the share logic.
- Analytics or click counting on the CTA.
- The Vercel deploy and the public-URL smoke check (still on the user).
- Screenshot tests: the visuals are checked by eye against the mockups at the step reports.

## Plan
- [x] **2.1 Wide layout and compact foundations** — `ResultScreen.tsx`, `Hero.tsx`, `Foundations.tsx`,
  `Simulator.tsx`, tests `Foundations.test.tsx` (new), `ResultScreen.test.tsx`, `Hero` expectations inside them.
  Manual browser check at 1440, 1280 and 390 against the mockups.
  - Scenario: default — five foundations in model order, the main leak carries the badge and is expanded with the
    diagnosis, the two weekly actions and the catalog link; the plan block renders after the foundations and the
    calculator sits in the side column; the hero shows both figures; no separate share section is rendered.
  - Scenario: opening another foundation closes the previous one and shows its own actions; clicking the open
    foundation collapses it into a compact tile again; `aria-expanded` follows the state.
  - Scenario (manual): 1440, 1280 and 390 match `02-desktop*.png` / `02-mobile*.png`; the calculator starts level
    with the foundations heading and its bottom border lands on the line of the four tiles; no horizontal scroll.
- [x] **2.2 The plan block** — `AiPlan.tsx`, `ShareCard.tsx` (placement), `copy.ts`, `ui.ts`, `plan.ts`,
  `api/plan/route.ts`, tests `AiPlan.test.tsx`, `ShareCard.test.tsx`, `plan.test.ts`, `api/plan/route.test.ts`.
  - Scenario: idle — kicker, title, lead, two chips on the left; the big button and the key toggle in the action
    panel on the right; the share strip (hint and both buttons) renders in the same card; the button sends exactly
    one request; while loading the button is disabled and the status line is visible.
  - Scenario: success — the pitch and the action panel are gone; the static title and the share strip stay, the
    summary and three action cards with foundation, title, how and effect are visible; there is no ready-message
    block and no "Скопировать"; the request button and the key toggle are gone.
  - Scenario: the plan payload has no `message` — the prompt asks for the summary and three actions, `parsePlan`
    accepts a body without `message` and the route returns no `message` to the client.
  - Scenario: failure — the error message and "Повторить" appear and the retry sends a second request; a 402 opens
    the own-key panel, keeps the button disabled without a key and hides "Скрыть".
- [x] **2.3 CTA under the plan** — `AiPlan.tsx`, `copy.ts`, `tips.ts`, tests `AiPlan.test.tsx`.
  - Scenario: no CTA in the idle, loading or error state.
  - Scenario: after success the CTA renders the kicker, title, text and the link to `https://svpanov.ru/` with
    `target="_blank"` and `rel="noopener"`; it is the last block of the plan card before the share strip.

## Decisions
- decided: the container widens to 1440px — the plan block and the five tiles need the room (mockup, user).
- decided: "За год" and "К текущей выручке" collapse into one inline line under the total — two large tiles pushed
  the plan too far down (user).
- decided: the calculator is not sticky and stretches to the foundations' bottom, its bottom border on the same
  line as the four tiles, the gain pinned to its bottom — the right column then reads as one panel and the plan
  comes higher (user).
- decided: the hero is scaled up, not centred — "Ваш бизнес недополучает" 20px, the total 72px, the stat line 18px;
  the page keeps its left-aligned rhythm (user offered bigger, wider or centred; bigger and wider was chosen).
- decided: the foundations block and the calculator start on the same line — the calculator heading aligns with
  "Где утекают деньги" (user).
- decided: the five foundations are compact tiles, the main leak expanded by default, one open at a time (user).
- decided: four columns while a foundation is open, five while all are collapsed — the four tiles must fill the
  row up to the calculator, there can be no empty fifth cell (user).
- decided: opening a foundation closes the previous one — two full-width cards make the compact grid unreadable.
- decided: the plan button sits in an action panel on the right of the pitch, with the own-key toggle under it — the
  key field opens right where the button is (user, 2026-12-15; replaces "under the chips").
- decided: the two share buttons move into a strip at the bottom of the plan card, in both states, and the separate
  share card leaves the page — in the right column they read as detached from the result (user, 2026-12-15).
- decided: Telegram in the share strip is an outline button — it must not compete with the filled "Составить план"
  (mockup, user).
- decided: the price is framed in a highlighted panel with a soft orange gradient — at the top it read as plain
  text, the panel makes it the screen's first anchor (user).
- decided: the plan is not regenerated on the same screen — a repeat spends a free run or the user's key.
- decided: the CTA links to `https://svpanov.ru/` in a new tab — the studio site has no direct Telegram contact,
  its request form opens there (checked 2026-12-15).
- decided: the CTA copy is static — the AI answer must not promise the studio's terms.
- decided: the CTA appears only after a successful plan — it is the next step for someone who already has a plan.
- decided: the mobile order equals the desktop DOM order — one markup, no duplicated layouts.
- decided: `STUDIO_URL` lives in `src/lib/tips.ts` next to `CATALOG_URL` — both are outbound studio links.
- decided: the ready-to-client message leaves the plan (2026-12-15) — the model invented a client name and a
  business name the questionnaire never collects, so the block read as unfinished; the summary and three actions
  stay, and `/api/plan` no longer returns the field (user).
- decided: two chips instead of three (2026-12-15) — the third chip described the removed message; no replacement
  claim is invented (follows from the removal).
- decided: default open = `mainLeak` id, none when every leak is zero — the spec says "the main leak is expanded by
  default".
- decided: the expanded card's head is a button, clicking it collapses the card — the same pattern as a tile.
- decided: the open card stands above the tile row (`order-first`, DOM order kept) — in DOM order it split the four
  tiles into two rows with empty cells (review, 2026-12-15).
- decided: `AiPlan` keeps its stage 01 markup in 2.1 and only moves full width — its rework is 2.2, a smaller diff
  per step. `ShareCard` leaves the page in 2.1; the component and its tests stay until 2.2 puts the share strip into
  the plan card.
- decided: the hero total is 80px on desktop and 52px on mobile, the lead and the unit 20px — the accepted mockup;
  the earlier decision line still said 72px.
- decided: the success head keeps the "ИИ-разбор" kicker — it labels the block in both states (mockup).
- decided: an extra `message` in the model answer is stripped by the schema, not rejected — an unknown field must not
  lose a valid plan, and the route never returns it.
- decided: the outline Telegram class lives in `ShareCard`, `ui.ts` holds only `buttons.large` — the outline is used
  once, `ui.ts` keeps class strings shared by several components.
- decided: the kicker paragraph stays duplicated (idle pitch and success head) — the frozen test finds it inside
  `plan-pitch`, and the success head needs it in one column.
- decided: the CTA title is an `h3`, not the mockup's `h2` — the card keeps one `h2` (the plan title), and the CTA
  reads as a sub-block; the mockup's semantic level is not part of the spec.
- decided: the CTA panel is filled flat with `bg-primary/10` as the spec names it, not with the mockup's gradient —
  the gradient would need arbitrary values the project does not use.
