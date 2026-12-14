#!/usr/bin/env bash
# run-plan.sh — автономно выполняет подшаги из PLAN.md.
# Каждый подшаг — новая чистая сессия агента (OpenCode или Claude Code),
# между подшагами — жёсткие проверки, коммит и очистка STATUS.md.
#
# Формат подшагов в PLAN.md:  - [ ] 2.3 Название подшага
#
# Запуск из корня проекта:
#   ./run-plan.sh                                   # OpenCode + DeepSeek, до 3 подшагов
#   MAX_STEPS=5 TEST_CMD="pnpm test" ./run-plan.sh
#   AGENT=claude ./run-plan.sh                      # Claude Code + Opus
#   MODEL=opencode/<id> ./run-plan.sh               # другая модель (список: opencode models)

set -euo pipefail

AGENT="${AGENT:-opencode}"         # opencode | claude
MAX_STEPS="${MAX_STEPS:-3}"        # сколько подшагов подряд до контрольной точки
TEST_CMD="${TEST_CMD:-npm test}"   # независимая проверка тестов самим скриптом

case "$AGENT" in
  opencode) MODEL="${MODEL:-openrouter/deepseek/deepseek-v4.1-flash-1017}" ;;
  claude)   MODEL="${MODEL:-opus}" ;;
  *) echo "⛔ AGENT должен быть opencode или claude"; exit 1 ;;
esac

PLAN="PLAN.md"
AGENT_DIR=".agent"
RESULT="$AGENT_DIR/result"
LOG_DIR="$AGENT_DIR/logs"

die() { echo "⛔ $*"; exit 1; }

[[ -f "$PLAN" ]] || die "Не найден $PLAN — запускай из корня проекта"
command -v "$AGENT" >/dev/null || die "Не найден $AGENT CLI"

# Одна чистая неинтерактивная сессия агента
run_agent() {
  case "$AGENT" in
    opencode)
      # Правки файлов разрешены, вопросы к пользователю запрещены (иначе run зависнет).
      # Разрешения на команды терминала (тесты, git) — в opencode.json проекта.
      OPENCODE_CONFIG_CONTENT='{"permission":{"edit":"allow","question":"deny"},"tools":{"question":false}}' \
        opencode run --model "$MODEL" "$1"
      ;;
    claude)
      claude -p "$1" --model "$MODEL" --permission-mode acceptEdits
      ;;
  esac
}
mkdir -p "$LOG_DIR"

# Изменения в проекте, кроме служебной папки .agent
changes() { git status --porcelain -- . ":!$AGENT_DIR"; }

[[ -z "$(changes)" ]] || die "В рабочем дереве есть незакоммиченные изменения — закоммить или убери их"

# Первый невыполненный подшаг
next_step() {
  grep -m1 -E '^[[:space:]]*- \[ \] ' "$PLAN" | sed -E 's/^[[:space:]]*- \[ \] //' || true
}

# Отметить подшаг выполненным (работает и на macOS, и на Linux)
mark_done() {
  awk -v step="$1" '
    !done && index($0, "- [ ] " step) { sub(/- \[ \] /, "- [x] "); done = 1 }
    { print }
  ' "$PLAN" > "$PLAN.tmp" && mv "$PLAN.tmp" "$PLAN"
}

for ((i = 1; i <= MAX_STEPS; i++)); do
  step="$(next_step)"
  if [[ -z "$step" ]]; then
    echo "✅ Все подшаги в $PLAN выполнены"
    exit 0
  fi

  echo
  echo "▶️  [$i/$MAX_STEPS] $step"
  rm -f "$RESULT"
  log="$LOG_DIR/$(date +%Y%m%d-%H%M%S).log"

  prompt="Ты оркестратор. Выполни ровно один подшаг из PLAN.md: «$step».

Правила:
- Прочитай PLAN.md, спеку и STATUS.md. Работай только над этим подшагом.
- Если доступны субагенты, делегируй им реализацию: давай конкретные файлы,
  нужный кусок спеки и критерии готовности, требуй короткие отчёты:
  сделано / тесты / расхождения со спекой.
- TDD: сначала тесты по спеке, потом код. Отчёт о том, что проверяет каждый тест
  и где тесты и код расходятся со спекой, запиши в STATUS.md.
- Не отмечай подшаг в PLAN.md и не делай git commit — это сделает скрипт.
- В самом конце запиши в файл $RESULT ровно одну строку:
  DONE — если критерии готовности выполнены и тесты зелёные,
  иначе FAILED: <короткая причина>."

  if ! run_agent "$prompt" 2>&1 | tee "$log"; then
    die "Сессия $AGENT завершилась с ошибкой (лимиты, баланс или сеть). Лог: $log"
  fi

  # Проверка 1: оркестратор подтвердил выполнение
  if [[ ! -f "$RESULT" ]] || ! grep -q '^DONE' "$RESULT"; then
    echo "Результат оркестратора: $(cat "$RESULT" 2>/dev/null || echo 'файл не создан')"
    die "Подшаг не подтверждён. Разберись вручную. Лог: $log"
  fi

  # Проверка 2: тесты гоняет сам скрипт, а не верит агенту на слово
  echo "🧪 $TEST_CMD"
  if ! bash -c "$TEST_CMD" >>"$log" 2>&1; then
    die "Тесты не прошли. Лог: $log"
  fi

  # Проверка 3: подшаг действительно что-то изменил
  [[ -n "$(changes)" ]] || die "Подшаг не внёс изменений в код"

  mark_done "$step"
  : > STATUS.md
  git add -A -- . ":!$AGENT_DIR"
  git commit -q -m "$step"
  echo "✅ Закоммичено: $step"
done

echo
echo "⏸  Контрольная точка: выполнено $MAX_STEPS подшагов подряд."
echo "   Проверь git log и код, потом запусти скрипт снова."
