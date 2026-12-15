import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { toQuery } from "@/lib/query";
import type { Answers } from "@/lib/model";
import ResultPage from "./page";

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
