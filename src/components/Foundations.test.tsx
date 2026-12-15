import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { copy } from "@/lib/copy";
import { analyze, type Answers } from "@/lib/model";
import { rubShort } from "@/lib/format";
import { CATALOG_URL, TIPS } from "@/lib/tips";
import { Foundations } from "./Foundations";

const weak: Answers = {
  niche: "beauty",
  clients: 80,
  check: 3000,
  repeat: 0.3,
  referral: 0.1,
  attach: 0.1,
  price: 1,
  care: 0,
};

// Everything at the niche benchmark: product, experience and referral leaks are 0.
const strong: Answers = { ...weak, repeat: 0.6, referral: 0.35, attach: 0.3, price: 0, care: 2 };

const R = copy.result;
const norm = (s: string | null) => (s ?? "").replace(/\s+/g, " ").trim();
const text = (el: HTMLElement) => norm(el.textContent);
const amount = (v: number) => norm(`−${rubShort(v)}`);
const amountMatches = (v: number) =>
  screen.getAllByText((_, el) => !!el && el.children.length === 0 && text(el as HTMLElement) === amount(v));

const setup = (a: Answers = weak) => {
  const report = analyze(a);
  render(<Foundations leaks={report.leaks} />);
  return report;
};

const toggles = () => screen.getAllByRole("button").filter((b) => b.hasAttribute("aria-expanded"));
const expanded = () => toggles().filter((b) => b.getAttribute("aria-expanded") === "true");

/** True when a node with this text is rendered and visible; unmounted text counts as hidden. */
const anyShown = (t: string) =>
  screen.queryAllByText(t).some((el) => (el.checkVisibility ? el.checkVisibility() : true));

describe("Foundations default state", () => {
  it("renders five toggles in leak order and expands only the main leak", () => {
    const { leaks } = setup();
    const t = toggles();
    expect(t).toHaveLength(5);
    leaks.forEach((leak, i) => expect(t[i]).toHaveTextContent(leak.title));
    expect(t[0]).toHaveAttribute("aria-expanded", "true");
    t.slice(1).forEach((b) => expect(b).toHaveAttribute("aria-expanded", "false"));
    expect(expanded()).toHaveLength(1);
  });

  it("shows the main leak badge once, on the first card", () => {
    setup();
    expect(screen.getAllByText(R.mainLeak)).toHaveLength(1);
    expect(within(toggles()[0]).getByText(R.mainLeak)).toBeInTheDocument();
  });

  it("shows the diagnosis, both weekly actions and the catalog link of the open card", () => {
    const { leaks } = setup();
    const top = leaks[0];
    expect(screen.getByText(top.diagnosis)).toBeInTheDocument();
    expect(screen.getAllByText(R.weekActions)).toHaveLength(1);
    expect(screen.getByText(R.weekActions)).toBeVisible();
    TIPS[top.id].actions.forEach((a) => expect(screen.getByText(a)).toBeVisible());

    const link = screen.getByRole("link", { name: R.solutionLink(TIPS[top.id].solution) });
    expect(link).toHaveAttribute("href", CATALOG_URL);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  });

  it("shows title, amount and diagnosis of the four collapsed tiles without weekly actions", () => {
    const { leaks } = setup();
    leaks.slice(1).forEach((leak, i) => {
      const tile = toggles()[i + 1];
      expect(tile).toHaveAttribute("aria-expanded", "false");
      expect(text(tile)).toContain(norm(leak.title));
      expect(screen.getByText(leak.diagnosis)).toBeInTheDocument();
      expect(amountMatches(leak.monthly).length).toBeGreaterThan(0);
      expect(within(tile).queryByText(R.weekActions)).toBeNull();
      TIPS[leak.id].actions.forEach((a) => expect(anyShown(a)).toBe(false));
      expect(screen.queryByRole("link", { name: R.solutionLink(TIPS[leak.id].solution) })).toBeNull();
    });
  });
});

describe("Foundations interaction", () => {
  it("opens one foundation at a time, closing the previous one", async () => {
    const user = userEvent.setup();
    const { leaks } = setup();
    const first = leaks[0];
    const second = leaks[1];

    await user.click(toggles()[1]);

    const t = toggles();
    expect(expanded()).toHaveLength(1);
    expect(t[0]).toHaveAttribute("aria-expanded", "false");
    expect(t[1]).toHaveAttribute("aria-expanded", "true");
    TIPS[first.id].actions.forEach((a) => expect(anyShown(a)).toBe(false));
    TIPS[second.id].actions.forEach((a) => expect(screen.getByText(a)).toBeVisible());
    expect(screen.getAllByText(R.weekActions)).toHaveLength(1);
    expect(screen.queryByRole("link", { name: R.solutionLink(TIPS[first.id].solution) })).toBeNull();
    expect(screen.getByRole("link", { name: R.solutionLink(TIPS[second.id].solution) })).toHaveAttribute(
      "href",
      CATALOG_URL,
    );
  });

  it("collapses the open foundation and reopens it on a second click", async () => {
    const user = userEvent.setup();
    const { leaks } = setup();
    const top = leaks[0];
    const card = toggles()[0];

    await user.click(card);

    expect(card).toHaveAttribute("aria-expanded", "false");
    expect(expanded()).toHaveLength(0);
    expect(anyShown(R.weekActions)).toBe(false);
    TIPS[top.id].actions.forEach((a) => expect(anyShown(a)).toBe(false));

    await user.click(card);

    expect(card).toHaveAttribute("aria-expanded", "true");
    expect(expanded()).toHaveLength(1);
    expect(screen.getByText(R.weekActions)).toBeVisible();
    TIPS[top.id].actions.forEach((a) => expect(screen.getByText(a)).toBeVisible());
  });

  it("points aria-controls to the panel with the weekly actions, only while expanded", async () => {
    const user = userEvent.setup();
    const { leaks } = setup();
    const top = leaks[0];
    const [open, ...rest] = toggles();

    const panel = document.getElementById(open.getAttribute("aria-controls") ?? "");
    expect(panel).not.toBeNull();
    expect(panel!).toContainElement(screen.getByText(R.weekActions));
    TIPS[top.id].actions.forEach((a) => expect(panel!).toContainElement(screen.getByText(a)));
    rest.forEach((b) => expect(b).not.toHaveAttribute("aria-controls"));

    await user.click(open);
    expect(open).not.toHaveAttribute("aria-controls");
  });
});

describe("Foundations edge cases", () => {
  it("shows the healthy label instead of an amount for zero leaks", () => {
    const { leaks } = setup(strong);
    const zero = leaks.filter((l) => l.monthly === 0);
    expect(zero.length).toBeGreaterThan(0);
    expect(screen.getAllByText(R.healthy)).toHaveLength(zero.length);
    expect(screen.getAllByText(R.mainLeak)).toHaveLength(1);
    expect(document.body.textContent).not.toContain(amount(0));
    expect(document.body.textContent).not.toMatch(/−\s*0\s*₽/);
  });

  it("keeps a single leak expanded and badged", () => {
    const [only] = analyze(weak).leaks;
    render(<Foundations leaks={[only]} />);
    const t = toggles();
    expect(t).toHaveLength(1);
    expect(t[0]).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByText(R.mainLeak)).toHaveLength(1);
    expect(screen.getByText(R.weekActions)).toBeVisible();
  });

  it("renders no toggle and no badge without leaks", () => {
    render(<Foundations leaks={[]} />);
    const noToggles = screen.queryAllByRole("button").filter((b) => b.hasAttribute("aria-expanded"));
    expect(noToggles).toHaveLength(0);
    expect(screen.queryByText(R.mainLeak)).toBeNull();
    expect(screen.queryByText(R.weekActions)).toBeNull();
  });
});
