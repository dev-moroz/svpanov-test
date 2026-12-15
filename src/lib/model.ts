// Profit X-ray model: questionnaire answers -> revenue lost across the five foundations.
// All sums are monthly revenue in a steady state (a new client cohort arrives every month).

import { pct } from "./format";

export type NicheId = "beauty" | "barber" | "fitness" | "kids" | "clinic" | "cafe" | "auto" | "other";

export interface Niche {
  id: NicheId;
  title: string;
  emoji: string;
  /** Visits per year of a returning client */
  visitsPerYear: number;
  /** Benchmark: share of new clients who return */
  repeatBench: number;
  /** Benchmark: share of clients coming by referral */
  referralBench: number;
  /** Benchmark: share of visits with an add-on sale */
  attachBench: number;
  /** Add-on price relative to the average check */
  addonShare: number;
  defaults: { clients: number; check: number };
}

export const NICHES: Niche[] = [
  { id: "beauty", title: "Салон красоты", emoji: "💅", visitsPerYear: 8, repeatBench: 0.6, referralBench: 0.35, attachBench: 0.3, addonShare: 0.35, defaults: { clients: 80, check: 3000 } },
  { id: "barber", title: "Барбершоп", emoji: "💈", visitsPerYear: 10, repeatBench: 0.65, referralBench: 0.35, attachBench: 0.25, addonShare: 0.3, defaults: { clients: 100, check: 1800 } },
  { id: "fitness", title: "Фитнес / студия", emoji: "🧘", visitsPerYear: 6, repeatBench: 0.55, referralBench: 0.3, attachBench: 0.2, addonShare: 0.25, defaults: { clients: 50, check: 5000 } },
  { id: "kids", title: "Детский центр / школа", emoji: "🧸", visitsPerYear: 9, repeatBench: 0.6, referralBench: 0.4, attachBench: 0.2, addonShare: 0.3, defaults: { clients: 40, check: 6000 } },
  { id: "clinic", title: "Клиника / стоматология", emoji: "🦷", visitsPerYear: 3, repeatBench: 0.5, referralBench: 0.35, attachBench: 0.3, addonShare: 0.4, defaults: { clients: 120, check: 5500 } },
  { id: "cafe", title: "Кафе / кофейня", emoji: "☕", visitsPerYear: 18, repeatBench: 0.45, referralBench: 0.25, attachBench: 0.35, addonShare: 0.25, defaults: { clients: 900, check: 650 } },
  { id: "auto", title: "Автосервис", emoji: "🔧", visitsPerYear: 3, repeatBench: 0.55, referralBench: 0.35, attachBench: 0.3, addonShare: 0.3, defaults: { clients: 90, check: 7000 } },
  { id: "other", title: "Другая сфера услуг", emoji: "✨", visitsPerYear: 5, repeatBench: 0.5, referralBench: 0.3, attachBench: 0.25, addonShare: 0.3, defaults: { clients: 70, check: 4000 } },
];

const OTHER_NICHE = NICHES.find((n) => n.id === "other")!;

export const getNiche = (id: string | null | undefined): Niche =>
  NICHES.find((n) => n.id === id) ?? OTHER_NICHE;

export type Level = 0 | 1 | 2;

export interface Answers {
  niche: NicheId;
  /** New clients per month */
  clients: number;
  /** Average check, RUB */
  check: number;
  /** Share of new clients who return, 0..1 */
  repeat: number;
  /** Share of clients by referral, 0..1 */
  referral: number;
  /** Share of visits with an add-on, 0..1 */
  attach: number;
  /** How often clients compare prices with competitors: 0 rarely, 1 sometimes, 2 often */
  price: Level;
  /** Next-visit reminders: 0 none, 1 sometimes, 2 systematic */
  care: Level;
}

export type FoundationId = "unique" | "product" | "experience" | "care" | "referral";

export interface Leak {
  id: FoundationId;
  title: string;
  /** Short note on what is being lost */
  diagnosis: string;
  /** Lost monthly revenue, RUB */
  monthly: number;
  /** Foundation health 0..100 */
  health: number;
}

export const FOUNDATIONS: Record<FoundationId, { title: string; tagline: string }> = {
  unique: { title: "Уникальность", tagline: "Причина выбрать именно вас" },
  product: { title: "Продуктовая линейка", tagline: "Предложения, которые помогают покупать больше" },
  experience: { title: "Клиентский опыт", tagline: "Впечатления, ради которых возвращаются" },
  care: { title: "Забота о клиенте", tagline: "Внимание до, во время и после покупки" },
  referral: { title: "Рекомендации и партнёрства", tagline: "Новые клиенты через тех, кто доверяет" },
};

const PRICE_PREMIUM: Record<Level, number> = { 0: 0.02, 1: 0.05, 2: 0.1 };
const PRICE_HEALTH: Record<Level, number> = { 0: 95, 1: 60, 2: 25 };
const CARE_HEALTH: Record<Level, number> = { 0: 20, 1: 55, 2: 90 };
/** Floor for a benchmark in health ratios, avoids division by zero */
const MIN_BENCH = 0.01;
const CARE_UPLIFT: Record<Level, number> = { 0: 0.15, 1: 0.08, 2: 0.02 };
/** Conservative: only half of the gap to the niche benchmark is counted */
const REACH = 0.5;
/** Returning clients drop off over time, so they do not make every visit of the year */
const RETENTION = 0.6;

const roundLeak = (x: number) => Math.round(x / 100) * 100;
const gap = (bench: number, actual: number) => Math.max(0, bench - actual) * REACH;
const healthOf = (actual: number, bench: number) =>
  Math.round(Math.min(1, actual / Math.max(bench, MIN_BENCH)) * 100);

export interface Report {
  niche: Niche;
  /** Current monthly revenue, RUB */
  revenue: number;
  leaks: Leak[];
  /** Total monthly leaks, RUB */
  total: number;
}

export function analyze(a: Answers): Report {
  const n = getNiche(a.niche);
  const extraVisits = (n.visitsPerYear - 1) * RETENTION;
  const repeatVisits = a.clients * a.repeat * extraVisits;
  const visits = a.clients + repeatVisits;
  const revenue = visits * a.check * (1 + a.attach * n.addonShare);

  const leaks: Leak[] = [
    {
      id: "unique",
      title: FOUNDATIONS.unique.title,
      diagnosis:
        a.price === 2
          ? "Клиенты выбирают по цене — вы не можете поднять чек"
          : a.price === 1
            ? "Ценность видна не всем — часть клиентов торгуется"
            : "Вас выбирают за ценность — так держать",
      monthly: roundLeak(visits * a.check * PRICE_PREMIUM[a.price]),
      health: PRICE_HEALTH[a.price],
    },
    {
      id: "product",
      title: FOUNDATIONS.product.title,
      diagnosis: `Допродажа в ${pct(a.attach)} визитов, ориентир ниши — ${pct(n.attachBench)}`,
      monthly: roundLeak(visits * gap(n.attachBench, a.attach) * a.check * n.addonShare),
      health: healthOf(a.attach, n.attachBench),
    },
    {
      id: "experience",
      title: FOUNDATIONS.experience.title,
      diagnosis: `Возвращается ${pct(a.repeat)} новых клиентов, ориентир — ${pct(n.repeatBench)}`,
      monthly: roundLeak(a.clients * gap(n.repeatBench, a.repeat) * extraVisits * a.check),
      health: healthOf(a.repeat, n.repeatBench),
    },
    {
      id: "care",
      title: FOUNDATIONS.care.title,
      diagnosis:
        a.care === 0
          ? "Клиенту никто не напоминает о следующем визите"
          : a.care === 1
            ? "Напоминания бывают, но не системно"
            : "Напоминания работают системно",
      monthly: roundLeak(repeatVisits * a.check * CARE_UPLIFT[a.care]),
      health: CARE_HEALTH[a.care],
    },
    {
      id: "referral",
      title: FOUNDATIONS.referral.title,
      diagnosis: `По рекомендации приходит ${pct(a.referral)}, ориентир — ${pct(n.referralBench)}`,
      monthly: roundLeak(
        a.clients * gap(n.referralBench, a.referral) * a.check * (1 + a.repeat * extraVisits),
      ),
      health: healthOf(a.referral, n.referralBench),
    },
  ];

  leaks.sort((x, y) => y.monthly - x.monthly);
  return { niche: n, revenue, leaks, total: leaks.reduce((s, l) => s + l.monthly, 0) };
}

/** The leak that costs the most, or null when the business leaks nothing */
export function mainLeak(report: Pick<Report, "leaks">): Leak | null {
  return report.leaks.find((l) => l.monthly > 0) ?? null;
}

/** The three levers the what-if simulator changes */
export type SimInput = Pick<Answers, "repeat" | "referral" | "attach">;

/**
 * Monthly revenue for the what-if simulator. Higher referrals add new clients
 * relative to the base answers `base`.
 */
export function simulateRevenue(base: Answers, sim: SimInput): number {
  const n = getNiche(base.niche);
  const clients = base.clients * (1 + Math.max(-1, sim.referral - base.referral));
  const visits = clients * (1 + sim.repeat * (n.visitsPerYear - 1) * RETENTION);
  return visits * base.check * (1 + sim.attach * n.addonShare);
}
