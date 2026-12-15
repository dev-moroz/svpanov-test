import { describe, it, expect } from "vitest";
import { fromQuery, toQuery } from "./query";
import { NICHES, getNiche, type Answers } from "./model";

const parse = (qs: string) => fromQuery(new URLSearchParams(qs));

const salon: Answers = {
  niche: "beauty",
  clients: 80,
  check: 3000,
  repeat: 0.3,
  referral: 0.1,
  attach: 0.1,
  price: 1,
  care: 0,
};

describe("toQuery", () => {
  it("uses the agreed param names and percent integers", () => {
    const p = new URLSearchParams(toQuery(salon));
    expect(p.get("n")).toBe("beauty");
    expect(p.get("c")).toBe("80");
    expect(p.get("k")).toBe("3000");
    expect(p.get("r")).toBe("30");
    expect(p.get("f")).toBe("10");
    expect(p.get("u")).toBe("10");
    expect(p.get("p")).toBe("1");
    expect(p.get("m")).toBe("0");
  });

  it("is stable for the same answers", () => {
    expect(toQuery({ ...salon })).toBe(toQuery({ ...salon }));
  });
});

describe("round trip", () => {
  it.each(NICHES.map((n) => n.id))("restores answers for niche %s", (id) => {
    const a: Answers = {
      niche: id,
      clients: getNiche(id).defaults.clients,
      check: getNiche(id).defaults.check,
      repeat: 0.5,
      referral: 0.2,
      attach: 0.4,
      price: 2,
      care: 1,
    };
    expect(parse(toQuery(a))).toEqual(a);
  });

  it("restores border values", () => {
    const a: Answers = {
      ...salon,
      clients: 1,
      check: 50,
      repeat: 0,
      referral: 1,
      attach: 0,
      price: 0,
      care: 2,
    };
    expect(parse(toQuery(a))).toEqual(a);
  });

  it("restores multiples of 0.1", () => {
    const a: Answers = { ...salon, repeat: 0.7, referral: 0.3, attach: 0.9 };
    expect(parse(toQuery(a))).toEqual(a);
  });

  it("produces the same query after a second round", () => {
    const q = toQuery(salon);
    expect(toQuery(parse(q)!)).toBe(q);
  });
});

describe("fromQuery required params", () => {
  it("returns null for an empty query", () => {
    expect(parse("")).toBeNull();
  });

  it.each(["n", "c", "k"])("returns null when %s is missing", (key) => {
    const p = new URLSearchParams(toQuery(salon));
    p.delete(key);
    expect(fromQuery(p)).toBeNull();
  });

  it.each(["n", "c", "k"])("returns null when %s is empty", (key) => {
    const p = new URLSearchParams(toQuery(salon));
    p.set(key, "");
    expect(fromQuery(p)).toBeNull();
  });

  it("accepts any object with get()", () => {
    const map = new Map(Object.entries({ n: "cafe", c: "10", k: "500" }));
    const a = fromQuery({ get: (k) => map.get(k) ?? null });
    expect(a?.niche).toBe("cafe");
  });
});

describe("fromQuery normalisation", () => {
  it("maps an unknown niche to other", () => {
    expect(parse("n=zzz&c=10&k=500")?.niche).toBe("other");
  });

  it("falls back to niche defaults for garbage clients and check", () => {
    const a = parse("n=cafe&c=abc&k=xyz")!;
    expect(a.clients).toBe(getNiche("cafe").defaults.clients);
    expect(a.check).toBe(getNiche("cafe").defaults.check);
  });

  it("applies defaults for missing optional params", () => {
    const a = parse("n=beauty&c=80&k=3000")!;
    expect(a.repeat).toBe(0.3);
    expect(a.referral).toBe(0.1);
    expect(a.attach).toBe(0.1);
    expect(a.price).toBe(1);
    expect(a.care).toBe(1);
  });

  it("applies defaults for garbage and empty optional params", () => {
    const a = parse("n=beauty&c=80&k=3000&r=abc&f=&u=x&p=q&m=")!;
    expect(a.repeat).toBe(0.3);
    expect(a.referral).toBe(0.1);
    expect(a.attach).toBe(0.1);
    expect(a.price).toBe(1);
    expect(a.care).toBe(1);
  });

  it("clamps clients and check into range", () => {
    expect(parse("n=beauty&c=-5&k=-1")).toMatchObject({ clients: 1, check: 50 });
    expect(parse("n=beauty&c=0&k=0")).toMatchObject({ clients: 1, check: 50 });
    expect(parse("n=beauty&c=1e9&k=1e9")).toMatchObject({
      clients: 100_000,
      check: 10_000_000,
    });
  });

  it("clamps percents into 0..100", () => {
    const hi = parse("n=beauty&c=80&k=3000&r=500&f=101&u=1e9")!;
    expect([hi.repeat, hi.referral, hi.attach]).toEqual([1, 1, 1]);
    const lo = parse("n=beauty&c=80&k=3000&r=-10&f=-1&u=-100")!;
    expect([lo.repeat, lo.referral, lo.attach]).toEqual([0, 0, 0]);
  });

  it("clamps levels into 0..2", () => {
    const hi = parse("n=beauty&c=80&k=3000&p=7&m=99")!;
    expect([hi.price, hi.care]).toEqual([2, 2]);
    const lo = parse("n=beauty&c=80&k=3000&p=-3&m=-1")!;
    expect([lo.price, lo.care]).toEqual([0, 0]);
  });

  it("keeps in-range values untouched", () => {
    const a = parse("n=fitness&c=42&k=5100&r=55&f=25&u=15&p=2&m=0")!;
    expect(a).toEqual({
      niche: "fitness",
      clients: 42,
      check: 5100,
      repeat: 0.55,
      referral: 0.25,
      attach: 0.15,
      price: 2,
      care: 0,
    });
  });
});
