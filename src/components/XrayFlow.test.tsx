import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { copy } from "@/lib/copy";
import { toQuery } from "@/lib/query";
import { getNiche, type Answers } from "@/lib/model";
import { XrayFlow } from "./XrayFlow";

const push = vi.fn();
const prefetch = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, prefetch }),
}));

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const mockMatchMedia = (reduce: boolean) => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: reduce && query.includes("prefers-reduced-motion"),
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
};

type User = ReturnType<typeof userEvent.setup>;
const next = (user: User) => user.click(screen.getByRole("button", { name: copy.quiz.next }));

// Walks the whole questionnaire up to and including the last option.
const walk = async (user: User) => {
  await user.click(screen.getByRole("button", { name: copy.start.cta }));
  await user.click(screen.getByRole("button", { name: new RegExp(esc(getNiche("beauty").title)) }));
  await next(user); // clients 80 (default)
  await next(user); // check 3000 (default)
  await next(user); // repeat 3
  await next(user); // referral 1
  await next(user); // attach 1
  await user.click(screen.getByRole("button", { name: copy.quiz.price.options[1] }));
  await user.click(screen.getByRole("button", { name: copy.quiz.care.options[0] }));
};

const expected: Answers = {
  niche: "beauty",
  clients: 80,
  check: 3000,
  repeat: 0.3,
  referral: 0.1,
  attach: 0.1,
  price: 1,
  care: 0,
};

beforeEach(() => {
  push.mockClear();
  prefetch.mockClear();
  mockMatchMedia(false);
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

const setup = () => {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const utils = render(<XrayFlow />);
  return { user, ...utils };
};

describe("XrayFlow: start screen", () => {
  it("renders the title and the start button", () => {
    setup();
    expect(screen.getByRole("heading", { name: copy.start.title })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: copy.start.cta })).toBeInTheDocument();
  });

  it("contains a decorative aria-hidden preview card", () => {
    const { container } = setup();
    const hidden = container.querySelector('[aria-hidden="true"]');
    expect(hidden).not.toBeNull();
    expect(hidden).toHaveTextContent(copy.start.previewTotal);
  });

  it("the start click opens questionnaire step 1", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: copy.start.cta }));
    expect(screen.getByText(copy.quiz.progress(1, 8))).toBeInTheDocument();
    expect(screen.getByText(copy.quiz.steps.niche.title)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: copy.start.title })).not.toBeInTheDocument();
  });
});

describe("XrayFlow: finishing", () => {
  it("shows scanning, then pushes /r with the query after 1500ms", async () => {
    const { user } = setup();
    await walk(user);
    expect(screen.getByText(copy.quiz.scanning)).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1499);
    });
    expect(push).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith("/r?" + toQuery(expected));

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(push).toHaveBeenCalledTimes(1);
  });

  it("pushes immediately under prefers-reduced-motion", async () => {
    mockMatchMedia(true);
    const { user } = setup();
    await walk(user);
    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith("/r?" + toQuery(expected));
  });
});
