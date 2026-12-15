import { NextResponse } from "next/server";
import { buildFacts, planRequestSchema, planSchema, type PlanResponse } from "@/lib/plan";
import { copy } from "@/lib/copy";
import type { Answers } from "@/lib/model";

export const runtime = "nodejs";
export const maxDuration = 60;

const DEFAULT_BASE_URL = "https://api.deepseek.com";
const DEFAULT_MODEL = "deepseek-flash";
const DEFAULT_FREE_RUNS = 10;
const UPSTREAM_TIMEOUT_MS = 55_000;

// Shared run counter lives in process memory: exact on a long-lived server, resets on a cold start.
let freeUsed = 0;

const SYSTEM = `Ты — сильный маркетолог-практик студии роста прибыли «Бизнес пА-новому».
Студия помогает бизнесу в сфере услуг расти через пять основ: уникальность, продуктовая линейка, клиентский опыт, забота о клиенте, рекомендации и партнёрства.
Тебе дают цифры бизнеса и расчёт недополученной выручки. Дай план ровно из 3 действий по самым большим утечкам.
Требования:
- Конкретика под нишу: что именно сделать, кто делает, какими словами. Никаких общих фраз вроде «улучшите сервис».
- Каждое действие можно запустить за неделю без больших бюджетов.
- Эффект оценивай скромно и в рублях в месяц, опираясь на переданные цифры.
- Пиши по-русски, на «вы», живо и коротко.
Ответь строго JSON-объектом:
{"summary": "1–2 фразы — главный вывод", "actions": [{"foundation": "unique|product|experience|care|referral", "title": "до 7 слов", "how": "2–3 предложения, как сделать", "effect": "например: +40 000 ₽/мес"}], "message": "готовое сообщение клиентам для мессенджера, до 400 символов, по первому действию"}`;

const ERR = copy.plan.errors;

const reply = (body: PlanResponse, status = 200) => NextResponse.json(body, { status });

function freeRuns(): number {
  const raw = process.env.LLM_FREE_RUNS?.trim();
  const n = raw ? Number(raw) : NaN;
  return Number.isFinite(n) ? n : DEFAULT_FREE_RUNS;
}

const freeLeft = () => Math.max(0, freeRuns() - freeUsed);

const stripFences = (s: string) => s.replace(/^\s*```(?:json)?/i, "").replace(/```\s*$/, "").trim();

function parsePlan(raw: unknown) {
  if (typeof raw !== "string") return null;
  try {
    const parsed = planSchema.safeParse(JSON.parse(stripFences(raw)));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

async function askModel(answers: Answers, apiKey: string): Promise<Response> {
  const base = process.env.LLM_BASE_URL?.trim() || DEFAULT_BASE_URL;
  return fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: process.env.LLM_MODEL?.trim() || DEFAULT_MODEL,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: buildFacts(answers) },
      ],
      response_format: { type: "json_object" },
      temperature: 0.7,
      max_tokens: 2000,
      // DeepSeek spends the token budget on hidden reasoning by default and cuts the JSON off.
      ...(base === DEFAULT_BASE_URL ? { thinking: { type: "disabled" } } : {}),
    }),
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
}

export async function POST(req: Request) {
  const body = planRequestSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return reply({ error: ERR.badBody }, 400);
  const { answers } = body.data;

  const ownKey = body.data.ownKey?.trim();
  const apiKey = ownKey || process.env.LLM_API_KEY;
  if (!apiKey || (!ownKey && freeLeft() === 0)) return reply({ error: "no-key", freeLeft: 0 }, 402);

  if (!ownKey) freeUsed++;
  let success = false;
  try {
    const res = await askModel(answers, apiKey);
    if (!res.ok) {
      // The status and the upstream text are the only clue for a bad key balance or a wrong model id.
      const detail = await res.text().catch(() => "");
      console.error(`[api/plan] upstream ${res.status}: ${detail.slice(0, 500)}`);
      if (res.status === 401) return reply({ error: ERR.key }, 401);
      if (res.status === 402) return reply({ error: ERR.balance }, 502);
      return reply({ error: ERR.upstream }, 502);
    }
    const data = await res.json();
    const choice = data?.choices?.[0];
    const plan = parsePlan(choice?.message?.content);
    if (!plan) {
      console.error(`[api/plan] unusable answer, finish_reason=${choice?.finish_reason}`);
      return reply({ error: ERR.strange }, 502);
    }
    success = true;
    return reply({ plan, freeLeft: freeLeft() });
  } catch (e) {
    const name = e instanceof Error ? e.name : "";
    if (name === "TimeoutError" || name === "AbortError") return reply({ error: ERR.timeout }, 504);
    return reply({ error: ERR.upstream }, 502);
  } finally {
    if (!ownKey && !success) freeUsed--;
  }
}

export async function GET() {
  return reply({ freeLeft: process.env.LLM_API_KEY ? freeLeft() : 0 });
}
