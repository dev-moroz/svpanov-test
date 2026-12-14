# Greenlight — переносимая надстройка над агентами

Это архив процесса, а не проект: правила, роли субагентов, скиллы и стартовые документы. Кода, зависимостей
и проектных настроек в нём нет. Распакованный в пустую папку, он даёт новый проект с тем же циклом работы.

## Как начать новый проект

1. Распаковать архив в пустую папку проекта.
2. `git init` и первый коммит — заморозка тестов и `git diff` опираются на индекс.
3. Открыть OpenCode в этой папке и попросить `init-project`: он задаст вопросы о проекте и заполнит блок
   `<!-- workflow:start --> … <!-- workflow:end -->` в `AGENTS.md` (пока он помечен **not decided**).
4. Следующий разговор — design session первой стадии; дальше цикл: спека → OK → подшаг целиком → отчёт → OK →
   коммит → новый разговор.

## Состав

| Путь | Что это |
| --- | --- |
| `AGENTS.md` | Короткое ядро процесса + проектный блок, который заполняет `init-project`. |
| `STATUS.md` | Точка восстановления: открытый шаг и его фаза. |
| `PLAN.md` | Индекс стадий (done / next / todo) со ссылками на `docs/stages/`. |
| `docs/stages/` | Спеки стадий после design session. |
| `.greenlight/` | Журнал вмешательств пользователя (пишется по ходу, коммитится с подшагом). |
| `.opencode/agents/*.md` | Роли субагентов для OpenCode: `test-writer`, `implementer`, `ui-implementer`, `reviewer`. |
| `.agents/agents/*.md` | Те же роли в переносимом формате (для регистрации через `define_subagent` в другом харнессе). |
| `.agents/skills/workflow/` | Детали процесса: остановки, дизайн-сессия, брифы, заморозка тестов, ревью, коммит, ретро. |
| `.agents/skills/init-project/` | Разовая настройка проектного блока и стартовых документов. |
| `run-plan.sh` | Необязательный автономный прогон подшагов из `PLAN.md` (OpenCode или Claude Code). |

## Заполняет `init-project`

Проект и его цель; язык общения и файлов; стек; команды тестов и quality check; пути тестов; UI и скриншот-тесты
(одно окружение для базлайнов); части без TDD и их проверка; конвенции и безопасность; куда идут замечания ревьюера.
Пункты «пока не знаю» остаются **not decided**, а не угадываются.

## run-plan.sh (по желанию)

Прогоняет подшаги `- [ ] 2.3 Название` из `PLAN.md` в чистых неинтерактивных сессиях, между ними сам гоняет тесты,
коммитит и очищает `STATUS.md`.

```bash
./run-plan.sh                                   # OpenCode + DeepSeek, до 3 подшагов
MAX_STEPS=5 TEST_CMD="pnpm test" ./run-plan.sh
AGENT=claude ./run-plan.sh                      # Claude Code + Opus
MODEL=opencode/<id> ./run-plan.sh               # другая модель (список: opencode models)
```

Служебная папка `.agent/` (результат и логи прогона) не коммитится — добавьте в `.gitignore`:

```gitignore
.agent/
```

## Пример заполненного блока (текущий проект)

Ориентир, как выглядит блок после `init-project`; для нового проекта его переписывает скилл, а не копирует.

```markdown
## Project
Test assignment: Next.js (App Router, TypeScript) blog viewer & comments app powered by JSONPlaceholder
with non-standard routing (`/`, `/post-{id}`, `/post-{id}-comments`), EN/RU i18n, and Docker support.

## Agent models
- Subagents set no `model` in `.opencode/agents/*.md`: they inherit the session model and variant.
- The orchestrator runs `openrouter/deepseek/deepseek-v4.1-flash-1017#high`, so `implementer`, `test-writer`,
  `ui-implementer` and `reviewer` run at High as well.
- Escalate to `#max` for genuinely hard work only; the subagents follow.

## Languages
- Communication: Russian
- Code, comments, tests, default UI: English (with Russian i18n dictionary)
- README.md: Russian

## Stack
- Next.js (latest, App Router, `output: 'standalone'`), React 19, TypeScript (strict)
- Tailwind CSS, shadcn/ui, Lucide icons, next-themes, Sonner
- React Hook Form + Zod
- Cookie-based i18n (EN/RU, no URL locale prefixes)
- Vitest + React Testing Library
- Docker (multi-stage build, non-root runtime)

## Test commands
- `npm test` (Vitest)

## Quality check
- `npx tsc --noEmit && npm run lint && npm run build`

## Test paths
- `src/**/*.test.ts`
- `src/**/*.test.tsx`
- `tests/**`
- Labels come from the dictionary object (`en`, `ru`, `getDictionary`), never literals; a query that can match
  twice is scoped with `within(...)` or a role. Tests import the real dictionaries instead of a hand-built fixture:
  a missing key fails `tsc`.

## UI and screenshots
- UI: Yes (`shadcn/ui` + Tailwind CSS)
- Screenshot tests: No (verified via Vitest/RTL component tests and manual browser check)
- Interactive text links, `mailto:` included, use `text-primary` with `hover:underline underline-offset-4`;
  the manual browser check covers their contrast in light and dark.

## Without TDD
- `Dockerfile`, `.dockerignore` → verified via `docker build` and container smoke check
- Initial Next.js/shadcn scaffold and config boilerplate → verified via `npx tsc --noEmit && npm run lint && npm run build`
- `README.md` → verified by review

## Conventions and security
- Routing: Middleware rewrites `/post-{id}` and `/post-{id}-comments` (positive integer IDs `^[1-9]\d*$`) to internal
  App Router routes; direct requests to internal paths return 404. The id pattern lives once in `POST_ID_PATTERN`
  (`src/lib/routing.ts`); the proxy and the pages import it, never inline the regex.
- Data flow: SSR (Server Components) for initial render; direct client `fetch` for pagination and comment creation.
  A resource needed by both `generateMetadata` and the page body goes through one loader function, no copy per caller.
- Client persistence: Persist user-submitted comments locally (`localStorage`/`sessionStorage` keyed by `postId`)
  with unique client IDs.
- Counted labels: one `{one,few,many,other}` dictionary object picked with `Intl.PluralRules`; a new counted label
  reuses it instead of adding a second set of forms.
- Validation & Docker: Validate comment inputs with Zod; run Docker container as non-root user; never commit
  secrets or `.env*` files.
- Authorship & comments: Never mention AI, LLMs, models, or assistant tools in code comments, documentation,
  or commit messages (no `Co-Authored-By` trailers).
```

## После настройки

Когда `init-project` закрыл блок, этот файл можно удалить: дальше процесс живёт в `AGENTS.md` и скиллах.
