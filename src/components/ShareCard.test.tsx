import { describe, it, expect, vi, afterEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { copy } from "@/lib/copy";
import { rubShort } from "@/lib/format";
import { ShareCard } from "./ShareCard";

const S = copy.share;
const TOTAL = 286_000;
const RESULT_PATH = "/r?n=beauty&c=80&k=3000&r=30&f=10&u=10&p=1&m=0";

const setUrl = (path: string) => window.history.replaceState(null, "", path);

const stubShare = (value: unknown) =>
  Object.defineProperty(navigator, "share", { value, configurable: true, writable: true });

const stubClipboard = (writeText: unknown) =>
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true, writable: true });

const telegram = () => screen.getByRole("link", { name: S.telegram });
const button = () => screen.getByRole("button", { name: S.native });

const href = () => new URL(telegram().getAttribute("href") ?? "", window.location.origin);

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "share");
  Reflect.deleteProperty(navigator, "clipboard");
  setUrl("/");
});

describe("ShareCard strip", () => {
  it("renders the hint and both controls inside the strip without a heading of its own", () => {
    render(<ShareCard total={TOTAL} />);
    const strip = screen.getByTestId("share-strip");

    expect(within(strip).getByText(copy.plan.shareHint)).toBeInTheDocument();
    expect(within(strip).getByRole("link", { name: S.telegram })).toBeVisible();
    expect(within(strip).getByRole("button", { name: S.native })).toBeVisible();

    expect(within(strip).queryAllByRole("heading")).toHaveLength(0);
  });
});

describe("ShareCard Telegram link", () => {
  it("points to the share endpoint with the site root and the invite text", () => {
    setUrl(RESULT_PATH);
    render(<ShareCard total={TOTAL} />);
    const u = href();
    expect(u.origin + u.pathname).toBe("https://t.me/share/url");
    expect(u.searchParams.get("url")).toBe(`${window.location.origin}/`);
    expect(u.searchParams.get("text")).toBe(S.invite(rubShort(TOTAL)));
  });

  it("opens in a new tab without leaking the opener", () => {
    render(<ShareCard total={TOTAL} />);
    expect(telegram()).toHaveAttribute("target", "_blank");
    expect(telegram().getAttribute("rel") ?? "").toContain("noopener");
  });

  it("uses the short money format for a million-scale total", () => {
    render(<ShareCard total={1_200_000} />);
    expect(href().searchParams.get("text")).toBe(S.invite(rubShort(1_200_000)));
    expect(href().searchParams.get("text")).toContain("млн");
  });

  it("uses the short money format for a zero total", () => {
    render(<ShareCard total={0} />);
    expect(href().searchParams.get("text")).toBe(S.invite(rubShort(0)));
  });
});

describe("ShareCard Web Share API", () => {
  it("shares title, invite text and the page URL, and does not touch the clipboard", async () => {
    setUrl(RESULT_PATH);
    const share = vi.fn().mockResolvedValue(undefined);
    stubShare(share);
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard(writeText);
    const user = userEvent.setup();
    render(<ShareCard total={TOTAL} />);

    await user.click(button());

    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith({
      title: copy.meta.title,
      text: S.invite(rubShort(TOTAL)),
      url: window.location.href,
    });
    expect(writeText).not.toHaveBeenCalled();
    expect(button()).toBeInTheDocument();
  });
});

describe("ShareCard clipboard fallback", () => {
  it("copies the page URL without the Web Share API and restores the label after 2 seconds", async () => {
    setUrl(RESULT_PATH);
    stubShare(undefined);
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard(writeText);
    vi.useFakeTimers();
    render(<ShareCard total={TOTAL} />);

    fireEvent.click(button());
    await act(async () => {});

    expect(writeText).toHaveBeenCalledWith(window.location.href);
    expect(screen.getByRole("button", { name: S.copied })).toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(1900);
    });
    expect(screen.getByRole("button", { name: S.copied })).toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    expect(button()).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: S.copied })).toBeNull();
  });

  it("falls back to the clipboard when navigator.share is not a function", async () => {
    stubShare(null);
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard(writeText);
    render(<ShareCard total={TOTAL} />);

    await act(async () => {
      fireEvent.click(button());
    });

    expect(writeText).toHaveBeenCalledWith(window.location.href);
    expect(screen.getByRole("button", { name: S.copied })).toBeInTheDocument();
  });

  it("keeps the label when the clipboard write is rejected", async () => {
    setUrl(RESULT_PATH);
    stubShare(undefined);
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    stubClipboard(writeText);
    render(<ShareCard total={TOTAL} />);

    await act(async () => {
      fireEvent.click(button());
    });

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(button()).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: S.copied })).toBeNull();
  });
});
