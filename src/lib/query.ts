import { z } from "zod";
import { getNiche, type Answers, type Level } from "./model";

export const CLIENTS_RANGE = [1, 100_000] as const;
export const CHECK_RANGE = [50, 10_000_000] as const;
const PERCENT_RANGE = [0, 100] as const;
const LEVEL_RANGE = [0, 2] as const;

const DEFAULT_REPEAT_PCT = 30;
const DEFAULT_REFERRAL_PCT = 10;
const DEFAULT_ATTACH_PCT = 10;
const DEFAULT_LEVEL = 1;

const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v));
const toPercent = (share: number) => Math.round(share * 100);
const fromPercent = (percent: number) => percent / 100;

const filled = (v: string | null | undefined) => (v?.trim() ? v : null);

// Garbage or empty input falls back; numbers are rounded and clamped into range.
const param = (fallback: number, range: readonly [number, number]) =>
  z
    .string()
    .nullish()
    .transform((v) => {
      const x = filled(v) ? Number(v) : NaN;
      return Number.isFinite(x) ? clamp(Math.round(x), range) : fallback;
    });

const level = param(DEFAULT_LEVEL, LEVEL_RANGE).transform((v) => v as Level);

export function toQuery(a: Answers): string {
  return new URLSearchParams({
    n: a.niche,
    c: String(a.clients),
    k: String(a.check),
    r: String(toPercent(a.repeat)),
    f: String(toPercent(a.referral)),
    u: String(toPercent(a.attach)),
    p: String(a.price),
    m: String(a.care),
  }).toString();
}

export function fromQuery(q: { get(key: string): string | null }): Answers | null {
  if (!filled(q.get("n")) || !filled(q.get("c")) || !filled(q.get("k"))) return null;
  const n = getNiche(q.get("n"));
  const schema = z.object({
    clients: param(n.defaults.clients, CLIENTS_RANGE),
    check: param(n.defaults.check, CHECK_RANGE),
    repeat: param(DEFAULT_REPEAT_PCT, PERCENT_RANGE),
    referral: param(DEFAULT_REFERRAL_PCT, PERCENT_RANGE),
    attach: param(DEFAULT_ATTACH_PCT, PERCENT_RANGE),
    price: level,
    care: level,
  });
  const v = schema.parse({
    clients: q.get("c"),
    check: q.get("k"),
    repeat: q.get("r"),
    referral: q.get("f"),
    attach: q.get("u"),
    price: q.get("p"),
    care: q.get("m"),
  });
  return {
    niche: n.id,
    ...v,
    repeat: fromPercent(v.repeat),
    referral: fromPercent(v.referral),
    attach: fromPercent(v.attach),
  };
}
