// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { copy } from "@/lib/copy";
import type { Answers } from "@/lib/model";
import { buildFacts } from "@/lib/plan";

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

const SERVER_KEY = "server-secret-key-111";
const OWN_KEY = "own-secret-key-222";

const validPlan = {
  summary: "Главная утечка в повторных визитах",
  actions: [
    { foundation: "care", title: "Напоминания", how: "Рассылка за 3 дня", effect: "+40 000 ₽" },
    { foundation: "referral", title: "Приведи друга", how: "Скидка за друга", effect: "+20 000 ₽" },
    { foundation: "product", title: "Допродажа", how: "Предложение на кассе", effect: "+10 000 ₽" },
  ],
};

const MESSAGE = "Здравствуйте! Ждём вас снова";

const upstreamOk = (content: string = JSON.stringify(validPlan)) =>
  new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });

const upstreamStatus = (status: number) => new Response(JSON.stringify({ error: { message: "x" } }), { status });

const post = (body: unknown) =>
  new Request("http://localhost/api/plan", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const fetchMock = vi.fn();

async function load(env: Record<string, string | undefined> = {}) {
  vi.resetModules();
  const base: Record<string, string | undefined> = {
    LLM_API_KEY: SERVER_KEY,
    LLM_BASE_URL: undefined,
    LLM_MODEL: undefined,
    LLM_FREE_RUNS: undefined,
    ...env,
  };
  for (const [k, v] of Object.entries(base)) {
    if (v === undefined) vi.stubEnv(k, "");
    else vi.stubEnv(k, v);
  }
  // Empty string is treated as unset for the defaults
  for (const [k, v] of Object.entries(base)) if (v === undefined) delete process.env[k];
  return await import("./route");
}

const bodyOf = async (res: Response) => (await res.text()) as string;

let logs: ReturnType<typeof vi.spyOn>[];

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  logs = (["log", "info", "warn", "error"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("route config", () => {
  it("exports maxDuration 60", async () => {
    const route = await load();
    expect(route.maxDuration).toBe(60);
  });
});

describe("POST validation", () => {
  it("returns 400 for invalid JSON", async () => {
    const { POST } = await load();
    const res = await POST(post("{not json"));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 400 when the body fails the schema", async () => {
    const { POST } = await load();
    for (const body of [{}, { answers: { ...answers, clients: 0 } }, { answers: { ...answers, niche: "zoo" } }, []]) {
      const res = await POST(post(body));
      expect(res.status).toBe(400);
      expect((await res.json()).error).toBeTruthy();
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("POST success", () => {
  it("calls the upstream once with URL, auth, model, json mode, messages and a signal", async () => {
    fetchMock.mockResolvedValue(upstreamOk());
    const { POST } = await load();
    const res = await POST(post({ answers }));
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.deepseek.com/chat/completions");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("authorization")).toBe(`Bearer ${SERVER_KEY}`);
    expect(init.signal).toBeInstanceOf(AbortSignal);
    const sent = JSON.parse(init.body);
    expect(sent.model).toBe("deepseek-flash");
    expect(sent.response_format).toEqual({ type: "json_object" });
    expect(sent.messages[0].role).toBe("system");
    expect(sent.messages.at(-1).role).toBe("user");
    expect(sent.messages.at(-1).content).toContain(buildFacts(answers));
  });

  it("returns exactly the plan and freeLeft", async () => {
    fetchMock.mockResolvedValue(upstreamOk());
    const { POST } = await load();
    const res = await POST(post({ answers }));
    const body = await res.json();
    expect(body).toEqual({ plan: validPlan, freeLeft: 9 });
    expect(Object.keys(body).sort()).toEqual(["freeLeft", "plan"]);
    expect(body.plan).not.toHaveProperty("message");
  });

  it("asks the model for a summary and three actions and never for a client message", async () => {
    fetchMock.mockResolvedValue(upstreamOk());
    const { POST } = await load();
    await POST(post({ answers }));
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    const system = sent.messages[0];
    expect(system.role).toBe("system");
    expect(system.content).toContain("summary");
    expect(system.content).toContain("actions");
    expect(system.content).not.toMatch(/сообщени/i);
  });

  it("drops a message that the upstream answer still carries", async () => {
    fetchMock.mockResolvedValue(upstreamOk(JSON.stringify({ ...validPlan, message: MESSAGE })));
    const { POST } = await load();
    const res = await POST(post({ answers }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.plan).toEqual(validPlan);
    expect(body.plan).not.toHaveProperty("message");
  });

  it("honours LLM_BASE_URL and LLM_MODEL", async () => {
    fetchMock.mockResolvedValue(upstreamOk());
    const { POST } = await load({ LLM_BASE_URL: "https://llm.example.com/v1", LLM_MODEL: "my-model" });
    await POST(post({ answers }));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://llm.example.com/v1/chat/completions");
    expect(JSON.parse(init.body).model).toBe("my-model");
  });

  it("disables thinking mode only for the default provider", async () => {
    fetchMock.mockResolvedValue(upstreamOk());
    const { POST } = await load();
    await POST(post({ answers }));
    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.parse(init.body).thinking).toEqual({ type: "disabled" });

    fetchMock.mockReset();
    fetchMock.mockResolvedValue(upstreamOk());
    const custom = await load({ LLM_BASE_URL: "https://llm.example.com/v1" });
    await custom.POST(post({ answers }));
    const [, customInit] = fetchMock.mock.calls[0];
    expect(JSON.parse(customInit.body).thinking).toBeUndefined();
  });

  it("decrements freeLeft on every successful run", async () => {
    fetchMock.mockImplementation(async () => upstreamOk());
    const { POST } = await load({ LLM_FREE_RUNS: "3" });
    expect((await (await POST(post({ answers }))).json()).freeLeft).toBe(2);
    expect((await (await POST(post({ answers }))).json()).freeLeft).toBe(1);
  });

  it("accepts content wrapped in json fences", async () => {
    fetchMock.mockResolvedValue(upstreamOk("```json\n" + JSON.stringify(validPlan) + "\n```"));
    const { POST } = await load();
    const res = await POST(post({ answers }));
    expect(res.status).toBe(200);
    expect((await res.json()).plan).toEqual(validPlan);
  });
});

describe("GET", () => {
  it("returns LLM_FREE_RUNS when unused", async () => {
    const { GET } = await load({ LLM_FREE_RUNS: "7" });
    expect(await (await GET()).json()).toEqual({ freeLeft: 7 });
  });

  it("defaults to 10 free runs", async () => {
    const { GET } = await load();
    expect(await (await GET()).json()).toEqual({ freeLeft: 10 });
  });

  it("returns 0 when LLM_API_KEY is not set", async () => {
    const { GET } = await load({ LLM_API_KEY: undefined });
    expect(await (await GET()).json()).toEqual({ freeLeft: 0 });
  });

  it("reflects used runs", async () => {
    fetchMock.mockResolvedValue(upstreamOk());
    const { GET, POST } = await load({ LLM_FREE_RUNS: "3" });
    await POST(post({ answers }));
    expect((await (await GET()).json()).freeLeft).toBe(2);
  });
});

describe("no key / exhausted free runs", () => {
  it("returns 402 no-key without LLM_API_KEY and ownKey, no upstream call", async () => {
    const { POST } = await load({ LLM_API_KEY: undefined });
    const res = await POST(post({ answers }));
    expect(res.status).toBe(402);
    expect(await res.json()).toEqual({ error: "no-key", freeLeft: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 402 no-key when the free runs are exhausted", async () => {
    fetchMock.mockImplementation(async () => upstreamOk());
    const { POST } = await load({ LLM_FREE_RUNS: "1" });
    expect((await POST(post({ answers }))).status).toBe(200);
    const res = await POST(post({ answers }));
    expect(res.status).toBe(402);
    expect(await res.json()).toEqual({ error: "no-key", freeLeft: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns 402 when LLM_FREE_RUNS is 0", async () => {
    const { POST } = await load({ LLM_FREE_RUNS: "0" });
    const res = await POST(post({ answers }));
    expect(res.status).toBe(402);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("own key", () => {
  it("uses the own key as the bearer and leaves the counter unchanged", async () => {
    fetchMock.mockImplementation(async () => upstreamOk());
    const { POST, GET } = await load({ LLM_FREE_RUNS: "3" });
    const before = (await (await GET()).json()).freeLeft;
    const res = await POST(post({ answers, ownKey: OWN_KEY }));
    expect(res.status).toBe(200);
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get("authorization")).toBe(`Bearer ${OWN_KEY}`);
    expect((await (await GET()).json()).freeLeft).toBe(before);
  });

  it("works when the free runs are exhausted", async () => {
    fetchMock.mockImplementation(async () => upstreamOk());
    const { POST } = await load({ LLM_FREE_RUNS: "1" });
    await POST(post({ answers }));
    const res = await POST(post({ answers, ownKey: OWN_KEY }));
    expect(res.status).toBe(200);
    expect(new Headers(fetchMock.mock.calls[1][1].headers).get("authorization")).toBe(`Bearer ${OWN_KEY}`);
  });

  it("works when LLM_API_KEY is not set", async () => {
    fetchMock.mockResolvedValue(upstreamOk());
    const { POST } = await load({ LLM_API_KEY: undefined });
    const res = await POST(post({ answers, ownKey: OWN_KEY }));
    expect(res.status).toBe(200);
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get("authorization")).toBe(`Bearer ${OWN_KEY}`);
  });

  it("never echoes the own key in the body or the console", async () => {
    fetchMock.mockResolvedValue(upstreamOk());
    const { POST } = await load();
    const ok = await POST(post({ answers, ownKey: OWN_KEY }));
    expect(await bodyOf(ok)).not.toContain(OWN_KEY);

    fetchMock.mockResolvedValue(upstreamStatus(401));
    const bad = await POST(post({ answers, ownKey: OWN_KEY }));
    expect(await bodyOf(bad)).not.toContain(OWN_KEY);

    fetchMock.mockRejectedValue(new Error(`boom ${OWN_KEY}`));
    const err = await POST(post({ answers, ownKey: OWN_KEY }));
    expect(await bodyOf(err)).not.toContain(OWN_KEY);

    for (const spy of logs) {
      expect(JSON.stringify(spy.mock.calls)).not.toContain(OWN_KEY);
    }
  });
});

describe("upstream failures", () => {
  it("does not consume the free counter on a failed run", async () => {
    fetchMock.mockResolvedValue(upstreamStatus(500));
    const { POST, GET } = await load({ LLM_FREE_RUNS: "3" });
    await POST(post({ answers }));
    expect((await (await GET()).json()).freeLeft).toBe(3);
  });

  it("does not consume the counter on invalid plan content or timeout either", async () => {
    const { POST, GET } = await load({ LLM_FREE_RUNS: "3" });
    fetchMock.mockResolvedValueOnce(upstreamOk("not json"));
    await POST(post({ answers }));
    fetchMock.mockRejectedValueOnce(new DOMException("t", "TimeoutError"));
    await POST(post({ answers }));
    expect((await (await GET()).json()).freeLeft).toBe(3);
  });

  it("maps upstream 401 to 401 with the key message", async () => {
    fetchMock.mockResolvedValue(upstreamStatus(401));
    const { POST } = await load();
    const res = await POST(post({ answers, ownKey: OWN_KEY }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Ключ не подошёл" });
  });

  it("maps upstream 402 to 502 with the balance message", async () => {
    fetchMock.mockResolvedValue(upstreamStatus(402));
    const { POST } = await load();
    const res = await POST(post({ answers }));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBe(copy.plan.errors.balance);
  });

  it.each([500, 429, 503])("maps upstream %i to 502 with a message", async (status) => {
    fetchMock.mockResolvedValue(upstreamStatus(status));
    const { POST } = await load();
    const res = await POST(post({ answers }));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBeTruthy();
  });

  it.each(["TimeoutError", "AbortError"])("maps a %s rejection to 504", async (name) => {
    fetchMock.mockRejectedValue(new DOMException("timed out", name));
    const { POST } = await load();
    const res = await POST(post({ answers }));
    expect(res.status).toBe(504);
    expect((await res.json()).error).toBeTruthy();
  });

  it("maps a generic fetch error to 502", async () => {
    fetchMock.mockRejectedValue(new Error("network down"));
    const { POST } = await load();
    const res = await POST(post({ answers }));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBeTruthy();
  });

  it("maps a non-JSON upstream body to 502", async () => {
    fetchMock.mockResolvedValue(new Response("<html>oops</html>", { status: 200 }));
    const { POST } = await load();
    expect((await POST(post({ answers }))).status).toBe(502);
  });

  it("maps an upstream body without choices to 502", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ choices: [] }), { status: 200 }));
    const { POST } = await load();
    expect((await POST(post({ answers }))).status).toBe(502);
  });

  it("maps content that is not JSON to 502", async () => {
    fetchMock.mockResolvedValue(upstreamOk("Вот ваш план: ..."));
    const { POST } = await load();
    expect((await POST(post({ answers }))).status).toBe(502);
  });

  it("maps JSON failing the plan schema to 502", async () => {
    const { POST } = await load();
    const twoActions = { ...validPlan, actions: validPlan.actions.slice(0, 2) };
    const unknown = { ...validPlan, actions: [{ ...validPlan.actions[0], foundation: "magic" }, ...validPlan.actions.slice(1)] };
    for (const p of [twoActions, unknown]) {
      fetchMock.mockResolvedValueOnce(upstreamOk(JSON.stringify(p)));
      const res = await POST(post({ answers }));
      expect(res.status).toBe(502);
      expect((await res.json()).error).toBeTruthy();
    }
  });
});

describe("server key secrecy", () => {
  it("never appears in any response body", async () => {
    const { POST, GET } = await load();
    const bodies: string[] = [await bodyOf(await GET())];
    const cases: Array<() => void> = [
      () => fetchMock.mockResolvedValueOnce(upstreamOk()),
      () => fetchMock.mockResolvedValueOnce(upstreamStatus(401)),
      () => fetchMock.mockResolvedValueOnce(upstreamStatus(500)),
      () => fetchMock.mockRejectedValueOnce(new Error(`fail ${SERVER_KEY}`)),
      () => fetchMock.mockRejectedValueOnce(new DOMException("t", "TimeoutError")),
      () => fetchMock.mockResolvedValueOnce(upstreamOk("junk")),
    ];
    for (const arm of cases) {
      arm();
      bodies.push(await bodyOf(await POST(post({ answers }))));
    }
    bodies.push(await bodyOf(await POST(post("{bad"))));
    for (const b of bodies) expect(b).not.toContain(SERVER_KEY);
  });
});

describe("POST ownKey format", () => {
  it.each([
    ["an inner space", "sk abc"],
    ["a newline", "sk\nabc"],
    ["a non-ASCII char", "ключ"],
  ])("returns 400 for an ownKey with %s and does not call upstream", async (_, ownKey) => {
    const { POST } = await load();
    const res = await POST(post({ answers, ownKey }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses the trimmed key as the bearer", async () => {
    fetchMock.mockResolvedValue(upstreamOk());
    const { POST } = await load();
    const res = await POST(post({ answers, ownKey: `  ${OWN_KEY} ` }));
    expect(res.status).toBe(200);
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get("authorization")).toBe(`Bearer ${OWN_KEY}`);
  });
});
