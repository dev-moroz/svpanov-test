import { describe, it, expect } from "vitest";
import { buildFacts, planRequestSchema, planSchema } from "./plan";
import { analyze, getNiche, type Answers } from "./model";
import { rub } from "./format";

const answers: Answers = {
  niche: "beauty",
  clients: 80,
  check: 3000,
  repeat: 0.3,
  referral: 0.1,
  attach: 0.1,
  price: 1,
  care: 0,
};

const action = (foundation = "product") => ({
  foundation,
  title: "Запустить напоминания",
  how: "Настройте рассылку за 3 дня до визита",
  effect: "+40 000 ₽ в месяц",
});

const plan = () => ({
  summary: "Главная утечка в повторных визитах",
  actions: [action("product"), action("care"), action("referral")],
});

describe("planRequestSchema", () => {
  it("accepts valid answers without ownKey", () => {
    expect(planRequestSchema.safeParse({ answers }).success).toBe(true);
  });

  it("accepts an ownKey string", () => {
    const r = planRequestSchema.safeParse({ answers, ownKey: "sk-test" });
    expect(r.success).toBe(true);
  });

  it("rejects missing answers and non-object bodies", () => {
    expect(planRequestSchema.safeParse({}).success).toBe(false);
    expect(planRequestSchema.safeParse(null).success).toBe(false);
    expect(planRequestSchema.safeParse("x").success).toBe(false);
  });

  it("rejects a non-string ownKey", () => {
    expect(planRequestSchema.safeParse({ answers, ownKey: 5 }).success).toBe(false);
  });

  it("rejects an unknown niche", () => {
    expect(planRequestSchema.safeParse({ answers: { ...answers, niche: "zoo" } }).success).toBe(false);
  });

  it.each([
    ["clients below 1", { clients: 0 }],
    ["clients above 100000", { clients: 100001 }],
    ["check below 50", { check: 49 }],
    ["check above 10_000_000", { check: 10_000_001 }],
    ["repeat below 0", { repeat: -0.1 }],
    ["repeat above 1", { repeat: 1.1 }],
    ["referral above 1", { referral: 2 }],
    ["attach below 0", { attach: -1 }],
    ["price outside 0..2", { price: 3 }],
    ["care outside 0..2", { care: -1 }],
    ["care not an integer level", { care: 1.5 }],
    ["clients as string", { clients: "80" }],
  ])("rejects %s", (_, patch) => {
    expect(planRequestSchema.safeParse({ answers: { ...answers, ...patch } }).success).toBe(false);
  });

  it("accepts the borders", () => {
    for (const patch of [
      { clients: 1, check: 50, repeat: 0, referral: 0, attach: 0, price: 0, care: 0 },
      { clients: 100000, check: 10_000_000, repeat: 1, referral: 1, attach: 1, price: 2, care: 2 },
    ]) {
      expect(planRequestSchema.safeParse({ answers: { ...answers, ...patch } }).success).toBe(true);
    }
  });

  it("rejects a missing answer field", () => {
    const { check: _check, ...rest } = answers;
    expect(planRequestSchema.safeParse({ answers: rest }).success).toBe(false);
  });
});

describe("planSchema", () => {
  it("accepts a valid plan without a message", () => {
    const r = planSchema.safeParse(plan());
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).not.toHaveProperty("message");
  });

  it("strips an extra message key", () => {
    const r = planSchema.safeParse({ ...plan(), message: "Скопируйте и отправьте клиентам" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).not.toHaveProperty("message");
  });

  it("strips an empty message instead of rejecting it", () => {
    const r = planSchema.safeParse({ ...plan(), message: "" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).not.toHaveProperty("message");
  });

  it("rejects fewer or more than 3 actions", () => {
    const p = plan();
    expect(planSchema.safeParse({ ...p, actions: p.actions.slice(0, 2) }).success).toBe(false);
    expect(planSchema.safeParse({ ...p, actions: [...p.actions, action()] }).success).toBe(false);
    expect(planSchema.safeParse({ ...p, actions: [] }).success).toBe(false);
  });

  it("rejects an unknown foundation", () => {
    const p = plan();
    p.actions[1] = action("magic");
    expect(planSchema.safeParse(p).success).toBe(false);
  });

  it.each(["unique", "product", "experience", "care", "referral"])("accepts foundation %s", (id) => {
    const p = plan();
    p.actions[0] = action(id);
    expect(planSchema.safeParse(p).success).toBe(true);
  });

  it.each(["summary"])("rejects an empty or missing %s", (key) => {
    expect(planSchema.safeParse({ ...plan(), [key]: "" }).success).toBe(false);
    const p: Record<string, unknown> = plan();
    delete p[key];
    expect(planSchema.safeParse(p).success).toBe(false);
  });

  it.each(["title", "how", "effect"])("rejects an action with an empty or missing %s", (key) => {
    const p = plan();
    p.actions[0] = { ...p.actions[0], [key]: "" };
    expect(planSchema.safeParse(p).success).toBe(false);
    const q = plan();
    delete (q.actions[0] as Record<string, unknown>)[key];
    expect(planSchema.safeParse(q).success).toBe(false);
  });

  it("rejects non-object input", () => {
    expect(planSchema.safeParse(null).success).toBe(false);
    expect(planSchema.safeParse("plan").success).toBe(false);
  });
});

describe("buildFacts", () => {
  it("contains the niche title and the number of clients", () => {
    const facts = buildFacts(answers);
    expect(facts).toContain(getNiche(answers.niche).title);
    expect(facts).toContain(String(answers.clients));
  });

  it("contains the monthly leak and the diagnosis of every foundation", () => {
    const facts = buildFacts(answers).replace(/\s+/g, " ");
    for (const leak of analyze(answers).leaks) {
      expect(facts).toContain(leak.title);
      expect(facts).toContain(rub(leak.monthly).replace(/\s+/g, " "));
      expect(facts).toContain(leak.diagnosis);
    }
  });

  it("reflects another niche", () => {
    const other: Answers = { ...answers, niche: "cafe", clients: 900, check: 650 };
    const facts = buildFacts(other);
    expect(facts).toContain(getNiche("cafe").title);
    expect(facts).not.toContain(getNiche("beauty").title);
  });
});

describe("planRequestSchema ownKey format", () => {
  it.each([
    ["an inner space", "sk abc"],
    ["a newline", "sk\nabc"],
    ["a non-ASCII char", "ключ"],
  ])("rejects an ownKey with %s", (_, ownKey) => {
    expect(planRequestSchema.safeParse({ answers, ownKey }).success).toBe(false);
  });

  it("trims leading and trailing whitespace and accepts the key", () => {
    const r = planRequestSchema.safeParse({ answers, ownKey: "  sk-test \n" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.ownKey).toBe("sk-test");
  });
});
