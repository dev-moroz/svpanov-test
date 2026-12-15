import { z } from "zod";
import { analyze, NICHES, type Answers, type FoundationId, type Level, type NicheId } from "./model";
import { CHECK_RANGE, CLIENTS_RANGE } from "./query";
import { pct, rub } from "./format";

const FOUNDATION_IDS = ["unique", "product", "experience", "care", "referral"] as const satisfies readonly FoundationId[];

const share = z.number().min(0).max(1);
const level = z.number().int().min(0).max(2).transform((v) => v as Level);
const nonEmpty = z.string().min(1);

const answersSchema = z.object({
  niche: z.enum(NICHES.map((n) => n.id) as [NicheId, ...NicheId[]]),
  clients: z.number().min(CLIENTS_RANGE[0]).max(CLIENTS_RANGE[1]),
  check: z.number().min(CHECK_RANGE[0]).max(CHECK_RANGE[1]),
  repeat: share,
  referral: share,
  attach: share,
  price: level,
  care: level,
});

export const planRequestSchema = z.object({
  answers: answersSchema,
  ownKey: z
    .string()
    .trim()
    .max(512)
    .regex(/^[\x21-\x7E]*$/)
    .optional(),
});

export const planSchema = z.object({
  summary: nonEmpty,
  actions: z
    .array(
      z.object({
        foundation: z.enum(FOUNDATION_IDS),
        title: nonEmpty,
        how: nonEmpty,
        effect: nonEmpty,
      }),
    )
    .length(3),
  message: nonEmpty,
});

export type Plan = z.infer<typeof planSchema>;

export interface PlanResponse {
  plan?: Plan;
  error?: string;
  /** Free runs left on the shared key */
  freeLeft?: number;
}

const PRICE_LABELS = ["редко", "иногда", "часто"];
const CARE_LABELS = ["нет", "иногда", "системно"];

export function buildFacts(a: Answers): string {
  const r = analyze(a);
  return [
    `Ниша: ${r.niche.title}`,
    `Новых клиентов в месяц: ${a.clients}`,
    `Средний чек: ${rub(a.check)}`,
    `Возвращаются после первого визита: ${pct(a.repeat)} (ориентир ниши ${pct(r.niche.repeatBench)})`,
    `Приходят по рекомендации: ${pct(a.referral)} (ориентир ${pct(r.niche.referralBench)})`,
    `Визитов с допродажей: ${pct(a.attach)} (ориентир ${pct(r.niche.attachBench)})`,
    `Клиенты сравнивают по цене: ${PRICE_LABELS[a.price]}`,
    `Напоминания о следующем визите: ${CARE_LABELS[a.care]}`,
    `Текущая выручка (оценка): ${rub(r.revenue)}/мес`,
    `Недополученная выручка по основам:`,
    ...r.leaks.map((l) => `- ${l.title} (${l.id}): ${rub(l.monthly)}/мес — ${l.diagnosis}`),
  ].join("\n");
}
