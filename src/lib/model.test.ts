import { describe, it, expect } from "vitest";
import {
  NICHES,
  FOUNDATIONS,
  analyze,
  getNiche,
  simulateRevenue,
  type Answers,
} from "./model";

const weakSalon: Answers = {
  niche: "beauty",
  clients: 80,
  check: 3000,
  repeat: 0.3,
  referral: 0.1,
  attach: 0.1,
  price: 1,
  care: 0,
};

const strongSalon: Answers = {
  ...weakSalon,
  repeat: 0.6,
  referral: 0.35,
  attach: 0.3,
  price: 0,
  care: 2,
};

describe("analyze", () => {
  it("returns five distinct foundations", () => {
    const ids = analyze(weakSalon).leaks.map((l) => l.id);
    expect(new Set(ids)).toEqual(
      new Set(["unique", "product", "experience", "care", "referral"]),
    );
    expect(ids).toHaveLength(5);
  });

  it("sorts leaks by monthly loss, descending", () => {
    const { leaks } = analyze(weakSalon);
    for (let i = 1; i < leaks.length; i++) {
      expect(leaks[i - 1].monthly).toBeGreaterThanOrEqual(leaks[i].monthly);
    }
  });

  it("rounds every leak to a multiple of 100", () => {
    for (const l of analyze(weakSalon).leaks) {
      expect(l.monthly % 100).toBe(0);
    }
  });

  it("total equals the sum of leaks", () => {
    const r = analyze(weakSalon);
    expect(r.total).toBe(r.leaks.reduce((s, l) => s + l.monthly, 0));
  });

  it("weak salon loses between 40% and 90% of revenue", () => {
    const r = analyze(weakSalon);
    expect(r.revenue).toBeGreaterThan(0);
    expect(r.total).toBeGreaterThan(r.revenue * 0.4);
    expect(r.total).toBeLessThan(r.revenue * 0.9);
  });

  it("strong business loses about 3% of revenue", () => {
    const r = analyze(strongSalon);
    expect(r.total).toBeGreaterThan(r.revenue * 0.02);
    expect(r.total).toBeLessThan(r.revenue * 0.04);
  });

  it("strong business has no loss in benchmark-driven foundations", () => {
    const byId = Object.fromEntries(
      analyze(strongSalon).leaks.map((l) => [l.id, l]),
    );
    expect(byId.product.monthly).toBe(0);
    expect(byId.experience.monthly).toBe(0);
    expect(byId.referral.monthly).toBe(0);
    expect(byId.product.health).toBe(100);
  });

  it("does not report negative loss when answers beat the benchmark", () => {
    const r = analyze({ ...strongSalon, repeat: 1, referral: 1, attach: 1 });
    for (const l of r.leaks) expect(l.monthly).toBeGreaterThanOrEqual(0);
    for (const l of r.leaks) expect(l.health).toBeLessThanOrEqual(100);
  });

  it("keeps health within 0..100", () => {
    for (const a of [weakSalon, strongSalon, { ...weakSalon, repeat: 0 }]) {
      for (const l of analyze(a).leaks) {
        expect(l.health).toBeGreaterThanOrEqual(0);
        expect(l.health).toBeLessThanOrEqual(100);
      }
    }
  });

  it("resolves the niche of the report", () => {
    expect(analyze(weakSalon).niche.id).toBe("beauty");
  });

  it("a more price-sensitive audience loses more in the unique foundation", () => {
    const unique = (price: 0 | 1 | 2) =>
      analyze({ ...weakSalon, price }).leaks.find((l) => l.id === "unique")!
        .monthly;
    expect(unique(2)).toBeGreaterThan(unique(1));
    expect(unique(1)).toBeGreaterThan(unique(0));
  });

  it("weaker reminders lose more in the care foundation", () => {
    const care = (c: 0 | 1 | 2) =>
      analyze({ ...weakSalon, care: c }).leaks.find((l) => l.id === "care")!
        .monthly;
    expect(care(0)).toBeGreaterThan(care(1));
    expect(care(1)).toBeGreaterThan(care(2));
  });
});

describe("simulateRevenue", () => {
  it("equals the analyzed revenue for unchanged answers", () => {
    expect(simulateRevenue(weakSalon, weakSalon)).toBeCloseTo(
      analyze(weakSalon).revenue,
      6,
    );
  });

  it.each(["repeat", "referral", "attach"] as const)(
    "raising %s alone raises revenue",
    (key) => {
      const base = simulateRevenue(weakSalon, weakSalon);
      const raised = simulateRevenue(weakSalon, {
        ...weakSalon,
        [key]: weakSalon[key] + 0.2,
      });
      expect(raised).toBeGreaterThan(base);
    },
  );

  it("lowering a lever lowers revenue", () => {
    const base = simulateRevenue(weakSalon, weakSalon);
    expect(
      simulateRevenue(weakSalon, { ...weakSalon, repeat: 0 }),
    ).toBeLessThan(base);
  });
});

describe("niches", () => {
  it("has 8 niches with unique ids", () => {
    expect(NICHES).toHaveLength(8);
    expect(new Set(NICHES.map((n) => n.id)).size).toBe(8);
  });

  it("getNiche finds a niche by id", () => {
    expect(getNiche("cafe").id).toBe("cafe");
  });

  it.each([null, undefined, "", "nope"])(
    "getNiche(%s) falls back to other",
    (id) => {
      expect(getNiche(id).id).toBe("other");
    },
  );

  it("describes the five foundations", () => {
    expect(Object.keys(FOUNDATIONS).sort()).toEqual(
      ["care", "experience", "product", "referral", "unique"],
    );
  });
});
