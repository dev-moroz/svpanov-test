import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { toQuery } from "@/lib/query";
import { analyze, type Answers } from "@/lib/model";
import { copy } from "@/lib/copy";
import { rubShort } from "@/lib/format";
import ResultPage, { generateMetadata } from "./page";

const redirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
vi.mock("next/navigation", () => ({
  redirect: (url: string) => redirect(url),
}));

vi.mock("@/components/ResultScreen", () => ({
  ResultScreen: ({ answers }: { answers: Answers }) => (
    <div data-testid="result-screen">{JSON.stringify(answers)}</div>
  ),
}));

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

type Params = Record<string, string | string[] | undefined>;
const run = (params: Params) => ResultPage({ searchParams: Promise.resolve(params) });
const meta = (params: Params) => generateMetadata({ searchParams: Promise.resolve(params) });
const fromString = (q: string): Params => Object.fromEntries(new URLSearchParams(q));
const shown = () => JSON.parse(screen.getByTestId("result-screen").textContent ?? "");

beforeEach(() => {
  redirect.mockClear();
});

describe("ResultPage", () => {
  it("redirects to / for an empty query", async () => {
    await expect(run({})).rejects.toThrow("NEXT_REDIRECT:/");
    expect(redirect).toHaveBeenCalledWith("/");
  });

  it("redirects to / when only n is given", async () => {
    await expect(run({ n: "beauty" })).rejects.toThrow("NEXT_REDIRECT:/");
    expect(redirect).toHaveBeenCalledWith("/");
  });

  it.each(["n", "c", "k"])("redirects when %s is missing", async (key) => {
    const params = fromString(toQuery(answers));
    delete params[key];
    await expect(run(params)).rejects.toThrow("NEXT_REDIRECT:/");
  });

  it("treats an array-valued required param as missing", async () => {
    const params: Params = { ...fromString(toQuery(answers)), n: ["beauty", "barber"] };
    await expect(run(params)).rejects.toThrow("NEXT_REDIRECT:/");
    expect(redirect).toHaveBeenCalledWith("/");
  });

  it("does not redirect for a valid query and renders the screen with parsed answers", async () => {
    const ui = await run(fromString(toQuery(answers)));
    expect(redirect).not.toHaveBeenCalled();
    render(ui);
    expect(shown()).toEqual(answers);
  });

  it("ignores an array-valued optional param and falls back to its default", async () => {
    const ui = await run({ ...fromString(toQuery({ ...answers, repeat: 0.5 })), r: ["90", "10"] });
    render(ui);
    expect(shown().repeat).toBe(0.3);
  });
});

describe("generateMetadata", () => {
  it("titles the shared result and points the og image at its query", async () => {
    const md = await meta(fromString(toQuery(answers)));
    expect(md.title).toBe(copy.meta.resultTitle(rubShort(analyze(answers).total)));
    expect(JSON.stringify(md.openGraph)).toContain(`/api/og?${toQuery(answers)}`);
  });

  it("falls back to the default title and no og image for an empty query", async () => {
    const md = await meta({});
    expect(md.title).toBe(copy.meta.title);
    expect(JSON.stringify(md)).not.toContain("/api/og");
  });

  it("resolves without throwing for an unparsable query", async () => {
    const md = await meta({ n: "nope", c: "0", k: "-5" });
    expect(md.title).toBeTruthy();
  });
});
