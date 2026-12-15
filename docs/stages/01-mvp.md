# Stage 01 — MVP "Рентген прибыли"

Goal: a public, working tool by 2026-12-15. An entrepreneur answers 8 questions, sees the monthly revenue lost across
the studio's five foundations, plays with a what-if simulator, gets an AI plan on request and shares the result.
Product and model background: `docs/BRIEF.md`. Reference code: branch `prototype` (`git show prototype:<path>`), read
for specs only, never copied outside a planned step.

## Mockups
- `docs/stages/mockups/start-mobile.png`, `result-mobile.png`: the prototype at 390px, accepted as the visual
  reference for mobile (colors, typography, block order, copy). Known defects in them that are **not** part of the
  reference: the page overflows horizontally at 390px; the simulator total stays `+0 ₽`.
- `result-desktop-before.png`: the prototype on desktop, a stretched mobile layout. **Anti-reference.**
- Desktop (≥1024px) is not drawn; it is checked live in the browser at the reports of 1.3 and 1.4 against the layout
  described below.

## Screens and flow
- `/` — start screen, then the questionnaire in place (client state, no URL per question). After the last answer:
  scanning animation ~1.5s (skipped under `prefers-reduced-motion`), then `router.push('/r?<query>')`.
- `/r?n=&c=&k=&r=&f=&u=&p=&m=` — result screen, rendered from the URL only. Anyone with the link sees the same result.
- Invalid or incomplete `/r` params → redirect to `/` (no error page). Unknown niche → `other`. Out-of-range numbers
  are clamped (ranges as in the prototype's `fromQuery`).
- `/api/plan` failure never breaks `/r`: the built-in tips stay visible, the AI block shows an error with "retry".

### Start (`/`)
- Mobile: as `start-mobile.png`.
- Desktop: two columns. Left: eyebrow "Рентген прибыли", headline "Сколько денег ваш бизнес теряет каждый месяц?",
  subline, button "Начать рентген". Right: a static preview card of a sample result (big "−286 тыс ₽ / мес", five
  foundation bars), decorative, `aria-hidden`.

### Questionnaire (8 steps)
One question per screen, progress bar "N / 8", "назад" (hidden on step 1), "Далее" (disabled while the value is
invalid). Desktop: a centered card (max ~720px).
1. Niche — 8 cards (emoji + title); a click selects and moves on; it also sets the defaults of steps 2–3.
2. New clients per month — number field + quick chips derived from the niche default (×0.5, ×1, ×2, ×4, rounded).
3. Average check, ₽ — number field + quick chips, same rule.
4. "Из 10 новых клиентов сколько возвращаются снова?" — number field 0–10 with suffix "из 10" + chips **1 · 3 · 5 · 7**.
5. "Из 10 клиентов сколько пришли по рекомендации?" — same control.
6. "Из 10 клиентов сколько покупают что-то ещё?" — same control.
   (Steps 4–6 replace the prototype's 10-icon pictogram, decided by the user.)
7. Price comparison — 3 options: редко / иногда / часто.
8. Reminders about the next visit — 3 options: нет / иногда / системно. Picking an option finishes the questionnaire.
Hints under each title as in the prototype.

### Result (`/r`)
Blocks, mobile order (as `result-mobile.png`):
1. Hero: "Ваш бизнес недополучает **N ₽** в месяц", tiles "За год" (rubShort) and "К текущей выручке" (+X%).
2. "Пять основ роста прибыли": five cards sorted by monthly leak desc; the first is marked "главная утечка" and is
   expanded by default. Card: title, health bar, diagnosis, leak amount. Expanded: "Что сделать на этой неделе" —
   2 built-in actions, and a link "Готовое решение студии: «…» ↗" to the catalog (`https://instrumenty.svpanov.ru`,
   new tab, `rel="noopener"`). Link style: accent `#ff7900` text, underline on hover.
3. "А что, если…": three sliders (возврат, рекомендации, допродажи), start at the user's answers, show the niche
   benchmark under each; below "+N ₽ в месяц" and "N ₽ в год" **recalculated on every slider change**
   (`simulateRevenue(sim) − simulateRevenue(base)`, never negative-displayed as "−0").
4. AI plan: button "Получить персональный план" (the plan is requested **only by the button**), collapsible
   "Использовать свой ключ DeepSeek" field, note on key storage. Result: summary, 3 actions (foundation, title, how,
   effect), the ready message with "Скопировать" (clipboard; button text changes to "Скопировано" for 2s).
5. Share card: "Отправить в Telegram" and "Поделиться результатом" (see 1.6).
6. "Скоро: Найти партнёра для коллаборации" — a static card, no behavior.
7. "Пройти заново" (→ `/`), disclaimer "Расчёт ориентировочный…".

Desktop (≥1024px): two columns. Left (~2/3): hero + five foundations. Right (~1/3, `position: sticky`): simulator,
then the AI plan. Below, full width: share, "Скоро", restart + disclaimer.

All screens: no horizontal scroll at 360–390px; dark theme only; tokens `#151210` bg, `#ff7900` accent, `#f7f4f0`
text, `#bfb0a3` muted, `#3a302a` rule; Inter.

## Data
- `Answers` (niche, clients, check, repeat, referral, attach as 0..1, price 0|1|2, care 0|1|2) — the single input of
  the model. Steps 4–6 store `k/10`.
- URL ⇄ `Answers`: `n` niche id, `c` clients, `k` check, `r/f/u` percent integers, `p/m` levels. Parsing with Zod
  (coerce + clamp + defaults), serialization stable (same answers → same query).
- Model (`src/lib/model.ts`): niches table, constants `REACH = 0.5`, `RETENTION = 0.6`, price premium 2/5/10%, care
  uplift 15/8/2%, formulas exactly as in `prototype:src/lib/model.ts` `analyze` and `simulateRevenue`. Leaks rounded
  to 100 ₽, sorted desc, `total` = sum. Formatters `rub`, `rubShort`, `pct`.
- Tips (`src/lib/tips.ts`): 2 actions + catalog solution per foundation, from the prototype.
- UI copy: all Russian strings in `src/lib/copy.ts` (or `src/copy/ru.ts`), tests import the same module.

## AI plan — `/api/plan`
- `POST { answers, ownKey? }`, body validated by Zod; invalid → 400.
- Key: `ownKey` if given, else `LLM_API_KEY`. No key at all, or free runs exhausted without `ownKey` → 402
  `{ error: "no-key", freeLeft: 0 }`; the UI then opens the own-key field.
- Free runs: in-memory counter, `LLM_FREE_RUNS` (default 10); it resets on a cold start — accepted, the real spending
  cap is the $2 limit on the key. Only successful runs on our key count.
- DeepSeek via OpenAI-compatible `POST {LLM_BASE_URL}/chat/completions`, `LLM_MODEL` (default
  `deepseek-flash`), `response_format: json_object`, `thinking: disabled` for the default provider (its thinking mode
  eats the token budget and cuts the JSON off), timeout 55s, `export const maxDuration = 60`.
- The prompt gets the niche, the numbers and the computed leaks; it asks for JSON `{ summary, actions[3], message }`
  in Russian. Response validated by Zod; invalid → 502 "попробуйте ещё раз".
- Upstream 401 → 401 "Ключ не подошёл"; other upstream errors → 502; timeout → 504.
- `GET` → `{ freeLeft }` for the UI.
- Security: `ownKey` is never logged, never stored, never echoed in a response; `LLM_API_KEY` never reaches the
  client. The own key lives in `localStorage` only.

## Share and OG
- "Отправить в Telegram": `https://t.me/share/url?url=<origin>/&text=<invite with the user's total>` — invites to take
  the X-ray (not the user's own numbers in the link).
- "Поделиться результатом": Web Share API with the `/r?...` URL where available, else copy the URL to the clipboard
  with "Ссылка скопирована".
- `/r` metadata: title with the total, `og:image` = `/api/og?<same query>`.
- `/api/og`: 1200×630 PNG with the total and the main leak; fonts embedded as subsets with different family names
  (otherwise satori loses Cyrillic and `₽`) — as in `prototype:src/app/api/og/route.tsx`.

## Out of scope
- Second tool (partner search) — only the "Скоро" card.
- Database, accounts, analytics, persistent rate limit, i18n, light theme, screenshot tests.

## Plan
- [x] **1.1 Scaffold** — done. Vitest + RTL (jsdom), `npm test`; shadcn/ui init; Tailwind tokens and Inter;
  `lang="ru"`, metadata; empty copy module; `.env.example` (`LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`,
  `LLM_FREE_RUNS`). Without TDD → quality check.
  - Scenario: `npm test` runs (a placeholder test passes); `npx tsc --noEmit && npm run lint && npm run build` green.
  - Scenario: `/` renders on the dark background with the studio tokens.
- [x] **1.2 Model and URL** — done. `src/lib/model.ts`, `src/lib/query.ts` (Zod), `src/lib/tips.ts`. Unit tests.
  - Scenario: weak beauty salon (`c=80 k=3000 r=30 f=10 u=10 p=1 m=0`) → five leaks sorted desc, each a multiple of
    100, total = sum, total between 40% and 90% of revenue; a strong business (all at benchmark, p=0, m=2) → total
    about 3% of revenue.
  - Scenario: `toQuery` → `fromQuery` round-trips any valid answers; missing `n/c/k` → null; garbage and
    out-of-range values → clamped defaults; unknown niche → `other`.
  - Scenario: `simulateRevenue(base, base)` = revenue; raising any slider raises revenue.
- [x] **1.3 Start and questionnaire** — done. `/` page, questionnaire component. RTL tests + manual browser check
  (mobile 390px, desktop 1440px).
  - Scenario: start → 8 steps → navigation to `/r?` with the query built from the answers (router mocked).
  - Scenario: picking a niche sets clients/check defaults; chips fill the field; steps 4–6 accept 0–10 only, "Далее"
    disabled otherwise; "назад" keeps the earlier answers.
  - Scenario: progress shows "N / 8"; no horizontal scroll at 390px; desktop start is two columns (manual).
- [x] **1.4 Result screen** — done. `/r` page, hero, foundations, simulator, "Скоро" card, restart, disclaimer. RTL tests
  + manual browser check.
  - Scenario: given a query, the hero total, the year and the % match the model; foundations are in model order,
    the first is "главная утечка" and expanded with 2 actions and the catalog link.
  - Scenario: moving a slider changes "+N ₽ в месяц" and "в год" immediately; back at the initial values → "+0 ₽".
  - Scenario: an invalid query redirects to `/`; desktop is two columns with a sticky right column (manual).
- [x] **1.5 AI plan** — done. `/api/plan` route + AI block on `/r`. Route tests with mocked `fetch`, component tests.
  - Scenario: success → 200 with a validated plan and `freeLeft` decreased; the block shows summary, 3 actions,
    the message and "Скопировать" copies it.
  - Scenario: free runs exhausted and no own key → 402 → the own-key field opens; with `ownKey` the request goes
    through with that key and the counter does not change; the key never appears in the response or logs.
  - Scenario: upstream 401 / 5xx / timeout / invalid JSON → 401 / 502 / 504 / 502 with a message; the block shows
    the error and "Повторить", the built-in tips stay.
- [x] **1.5.1 Own-key gate** — done (requested after 1.5). `src/components/AiPlan.tsx`, component tests.
  - Scenario: after a 402 the own-key panel opens and cannot be collapsed ("Скрыть" is not rendered), the hint stays
    and the plan button is disabled; typing a key enables it and the plan loads, then "Скрыть" comes back.
  - Scenario: a whitespace-only key keeps the button disabled after a 402 and sends no request; an empty panel opened
    by the toggle disables the button and clearing the key disables it again; a saved key keeps it enabled.
- [x] **1.6 Share, OG, deploy, README** — done. Share buttons (RTL tests), `/r` metadata and `/api/og` (manual: renders,
  Cyrillic and `₽` visible), Vercel deploy (manual smoke of the public URL), `README.md` in Russian (review).
  - Scenario: "Отправить в Telegram" opens the `t.me/share/url` link with the invite; "Поделиться результатом" uses
    Web Share or copies the `/r` URL.
  - Scenario: the public URL passes start → questionnaire → result → AI plan → share; a Telegram preview of a `/r`
    link shows the OG image.

## Decisions
- decided: one stage with 6 substeps — the deadline is 2026-12-15, a second stage would only add a retrospective
  and a design session (user).
- decided: the prototype running at 390px is the mobile visual reference; desktop has its own two-column layouts
  described above, checked live at the 1.3/1.4 reports instead of a separate mockup (user).
- decided: steps 4–6 use a number field "из 10" with chips 1 · 3 · 5 · 7 instead of the 10-icon pictogram (user).
- decided: the simulator totals must update on every slider change — the prototype's defect (user).
- decided: the AI plan is requested only by a button — 10 free runs must not be spent by every visitor of a shared
  link (user).
- decided: the free-run counter lives in process memory and may reset on a cold start; the $2 limit on the key is the
  real cap (user).
- decided: UI Russian, hosting Vercel Hobby — `AGENTS.md`.
- decided: an invalid `/r` redirects to `/` — the result is fully derived from the URL, there is nothing else to show.
- decided: after a 402 the own-key panel cannot be collapsed — "Скрыть" is not rendered until a key is entered and the
  plan loads, otherwise the user is left with a disabled button whose only way in is the toggle (user).
- decided: the plan button stays disabled without a key after a 402 even if the panel is somehow closed — `noKey` is a
  second condition next to `keyOpen`, a guard rather than the main rule (1.5.1).
- decided: the Telegram invite links to `/`, not to the user's result — the friend should take their own X-ray;
  the own result is shared by the second button.
- decided: the model formulas and constants are taken from the prototype unchanged — the brief marks them as checked
  on all niches.
- decided: shadcn style `base-nova` (`@base-ui/react`, `cn` package) — what shadcn init generates today (1.1).
- decided: code uses only shadcn color names; studio colors live once in `--studio-*` in `:root`; `accent` is the
  neutral hover surface `#3a302a`, orange is `primary`/`ring`; `<html class="dark">` so `dark:` variants apply (1.1).
- decided: UI copy module is `src/lib/copy.ts` (1.1).
- decided: the questionnaire card is max ~720px on desktop, not ~560px — 560 looked too narrow in the browser check (user, 1.3).
- decided: the start screen has no bullet list from the prototype and keeps the preview caption "Пример результата для салона красоты" — copy not requested (1.3).
- decided: re-picking a different niche resets clients/check to its defaults, the same niche keeps edits; steps 4–6 start at 3/1/1 (1.3).
- decided: simulator sliders are native `<input type="range">` 0–100, step 5; foundation cards toggle independently, the first is open by default; no count-up animation (1.4).
- decided: the "сбросить" button shows only while the gain is above 0 (frozen test); not decided: show it whenever sliders differ from the answers (1.4).
- decided: the own-key toggle only opens the field; a «Скрыть» button under the field closes it; the plan button is disabled while the open field is empty; no key-length check (upstream 401 covers a wrong key); a note says only DeepSeek keys are supported for now (1.5, user).
- decided: `ownKey` is trimmed, max 512, printable ASCII without spaces, otherwise 400 — it goes into the Authorization header (1.5).
- decided: a free-run slot is reserved before the upstream call and released on any failure, so concurrent requests cannot overspend (1.5).
- not decided: upstream 401 on the shared key is shown as «Ключ не подошёл» (spec); 502 for the shared key was proposed (1.5).
- decided: the model id is `deepseek-flash` (the official name; the earlier `deepseek-v4.1-flash` does not exist and
  answered 400) and thinking mode is turned off for the default provider — it burned 1228 of 1500 tokens and truncated
  the JSON; a custom `LLM_BASE_URL` gets no `thinking` field (1.6, live check).
- decided: an upstream 402 is shown as "Закончился баланс ключа DeepSeek…" — a zero-balance key is the second most
  likely failure after a wrong key, and both used to read as a generic 502 (1.6).
- decided: upstream status and error text (plus `finish_reason` for an unusable answer) go to the server log — a 502
  with no trace was undiagnosable; the user's key is never logged (1.6).

## Requested, no plan yet
- The AI plan becomes a central block, not a small thing in the side column: after "Пять основ роста прибыли" a wide
  block with a big "Составить план" button; the plan itself renders in the centre with large blocks instead of narrow
  cards on the right, and a CTA under it — "so it sells". It moves the AI block out of the result screen's screen spec
  (block 4 and the desktop right column), so the next design session closes: the mobile order, what stays in the
  sticky column, how the loading/error/own-key states look in a wide block, and whether the share card moves up with
  it (requested 2026-12-15, after the live AI check).
