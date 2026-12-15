import { describe, it, expect } from "vitest";
import { monthlyGain } from "./gain";
import { simulateRevenue, type Answers } from "./model";

const base: Answers = {
  niche: "beauty",
  clients: 80,
  check: 3000,
  repeat: 0.3,
  referral: 0.1,
  attach: 0.1,
  price: 1,
  care: 0,
};

const same = { repeat: base.repeat, referral: base.referral, attach: base.attach };

describe("monthlyGain", () => {
  it("is exactly 0 when the simulation equals the answers", () => {
    expect(monthlyGain(base, same)).toBe(0);
  });

  it.each(["repeat", "referral", "attach"] as const)("is positive when only %s is raised", (key) => {
    expect(monthlyGain(base, { ...same, [key]: base[key] + 0.2 })).toBeGreaterThan(0);
  });

  it.each(["repeat", "referral", "attach"] as const)("is 0, not negative, when only %s is lowered", (key) => {
    expect(monthlyGain(base, { ...same, [key]: 0 })).toBe(0);
  });

  it("is 0 when every lever is lowered", () => {
    expect(monthlyGain(base, { repeat: 0, referral: 0, attach: 0 })).toBe(0);
  });

  it("equals the rounded revenue difference", () => {
    const sim = { repeat: 0.6, referral: 0.35, attach: 0.3 };
    const expected = Math.round(simulateRevenue(base, sim) - simulateRevenue(base, base));
    expect(expected).toBeGreaterThan(0);
    expect(monthlyGain(base, sim)).toBe(expected);
  });

  it("returns a whole number", () => {
    expect(Number.isInteger(monthlyGain(base, { repeat: 0.37, referral: 0.12, attach: 0.19 }))).toBe(true);
  });

  it("accumulates: raising two levers gains more than either alone", () => {
    const a = monthlyGain(base, { ...same, repeat: 0.6 });
    const b = monthlyGain(base, { ...same, attach: 0.4 });
    expect(monthlyGain(base, { ...same, repeat: 0.6, attach: 0.4 })).toBeGreaterThan(Math.max(a, b));
  });
});
