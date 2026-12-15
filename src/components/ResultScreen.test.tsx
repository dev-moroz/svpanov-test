import { describe, it, expect } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { copy } from "@/lib/copy";
import { analyze, getNiche, type Answers } from "@/lib/model";
import { pct, rub, rubShort } from "@/lib/format";
import { CATALOG_URL, TIPS } from "@/lib/tips";
import { monthlyGain } from "@/lib/gain";
import { ResultScreen } from "./ResultScreen";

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

const R = copy.result;
const norm = (s: string | null) => (s ?? "").replace(/\s+/g, " ").trim();
const text = (el: HTMLElement) => norm(el.textContent);
const amount = (v: number) => norm(`−${rubShort(v)}`);

const setup = (a: Answers = weak) => {
  render(<ResultScreen answers={a} />);
  return {
    report: analyze(a),
    hero: screen.getByTestId("hero"),
    main: screen.getByTestId("main-column"),
    side: screen.getByTestId("side-column"),
  };
};

const toggles = () => screen.getAllByRole("button").filter((b) => b.hasAttribute("aria-expanded"));
const expanded = () => toggles().filter((b) => b.getAttribute("aria-expanded") === "true");

/** True when a node with this text is rendered and visible; unmounted text counts as hidden. */
const anyShown = (t: string) =>
  screen.queryAllByText(t).some((el) => (el.checkVisibility ? el.checkVisibility() : true));

/** True when `first` comes before `second` in document order. */
const follows = (first: HTMLElement, second: HTMLElement) =>
  Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

const amountMatches = (v: number) =>
  screen.getAllByText((_, el) => !!el && el.children.length === 0 && text(el as HTMLElement) === amount(v));

const slider = (name: string) => screen.getByRole("slider", { name }) as HTMLInputElement;
const levers = () => ({
  repeat: slider(R.levers.repeat),
  referral: slider(R.levers.referral),
  attach: slider(R.levers.attach),
});
const setSlider = (el: HTMLInputElement, v: number) => fireEvent.change(el, { target: { value: String(v) } });

describe("ResultScreen hero", () => {
  it("shows the lead, total and unit in the only h1 of the hero panel", () => {
    const { report, hero } = setup();
    const h1 = screen.getAllByRole("heading", { level: 1 });
    expect(h1).toHaveLength(1);
    expect(hero).toContainElement(h1[0]);
    expect(text(h1[0])).toContain(norm(R.heroLead));
    expect(text(h1[0])).toContain(norm(rub(report.total)));
    expect(text(h1[0])).toContain(norm(R.heroUnit));
  });

  it("shows the niche title as the hero eyebrow", () => {
    const { hero } = setup();
    expect(within(hero).getByText(getNiche(weak.niche).title)).toBeInTheDocument();
  });

  it("keeps the hero panel outside both columns and above them", () => {
    const { hero, main, side } = setup();
    expect(main).not.toContainElement(hero);
    expect(side).not.toContainElement(hero);
    expect(follows(hero, main)).toBe(true);
    expect(follows(hero, side)).toBe(true);
  });

  it("shows the year figure as a label and value pair", () => {
    const { report } = setup();
    const label = screen.getByText(R.yearLabel);
    expect(text(label.parentElement!)).toContain(norm(rubShort(report.total * 12)));
  });

  it("shows the share of revenue as a label and value pair", () => {
    const { report } = setup();
    const label = screen.getByText(R.shareLabel);
    expect(text(label.parentElement!)).toContain(`+${pct(report.total / report.revenue)}`);
  });
});

describe("ResultScreen foundations", () => {
  it("renders the heading in the main column and five toggles in leak order", () => {
    const { report, main } = setup();
    expect(within(main).getByRole("heading", { name: R.foundationsTitle })).toBeInTheDocument();
    const t = toggles();
    expect(t).toHaveLength(5);
    report.leaks.forEach((leak, i) => expect(t[i]).toHaveTextContent(leak.title));
  });

  it("marks only the main leak with the badge and expands it by default", () => {
    setup();
    expect(screen.getAllByText(R.mainLeak)).toHaveLength(1);
    const t = toggles();
    expect(t[0]).toHaveAttribute("aria-expanded", "true");
    t.slice(1).forEach((b) => expect(b).toHaveAttribute("aria-expanded", "false"));
    expect(expanded()).toHaveLength(1);
  });

  it("shows title, diagnosis and the leak amount of every card", () => {
    const { report } = setup();
    for (const leak of report.leaks) {
      expect(screen.getAllByText(leak.title).length).toBeGreaterThan(0);
      expect(screen.getAllByText(leak.diagnosis).length).toBeGreaterThan(0);
      expect(amountMatches(leak.monthly).length).toBeGreaterThan(0);
    }
  });

  it("shows the week actions and the catalog link of the open card only", () => {
    const { report } = setup();
    const top = report.leaks[0];
    expect(screen.getAllByText(R.weekActions)).toHaveLength(1);
    TIPS[top.id].actions.forEach((a) => expect(screen.getByText(a)).toBeVisible());
    const link = screen.getByRole("link", { name: R.solutionLink(TIPS[top.id].solution) });
    expect(link).toHaveAttribute("href", CATALOG_URL);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
    report.leaks.slice(1).forEach((l) => {
      TIPS[l.id].actions.forEach((a) => expect(anyShown(a)).toBe(false));
      expect(screen.queryByRole("link", { name: R.solutionLink(TIPS[l.id].solution) })).toBeNull();
    });
  });

  it("opening another card closes the previous one", async () => {
    const user = userEvent.setup();
    const { report } = setup();
    const first = report.leaks[0];
    const second = report.leaks[1];

    await user.click(toggles()[1]);

    const t = toggles();
    expect(expanded()).toHaveLength(1);
    expect(t[0]).toHaveAttribute("aria-expanded", "false");
    expect(t[1]).toHaveAttribute("aria-expanded", "true");
    TIPS[first.id].actions.forEach((a) => expect(anyShown(a)).toBe(false));
    TIPS[second.id].actions.forEach((a) => expect(screen.getByText(a)).toBeVisible());
    expect(screen.getAllByText(R.weekActions)).toHaveLength(1);
    expect(screen.getByRole("link", { name: R.solutionLink(TIPS[second.id].solution) })).toHaveAttribute(
      "href",
      CATALOG_URL,
    );
    expect(screen.queryByRole("link", { name: R.solutionLink(TIPS[first.id].solution) })).toBeNull();
  });

  it("collapses the open card on click and reopens it on a second click", async () => {
    const user = userEvent.setup();
    const { report } = setup();
    const top = report.leaks[0];
    const card = toggles()[0];

    await user.click(card);

    expect(card).toHaveAttribute("aria-expanded", "false");
    expect(expanded()).toHaveLength(0);
    expect(anyShown(R.weekActions)).toBe(false);
    TIPS[top.id].actions.forEach((a) => expect(anyShown(a)).toBe(false));

    await user.click(card);

    expect(card).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(R.weekActions)).toBeVisible();
    TIPS[top.id].actions.forEach((a) => expect(screen.getByText(a)).toBeVisible());
  });
});

describe("ResultScreen simulator", () => {
  it("renders the heading and three sliders in the side column, not in the main column", () => {
    const { main, side } = setup();
    expect(within(side).getByRole("heading", { name: R.simTitle })).toBeInTheDocument();
    expect(within(main).queryByRole("heading", { name: R.simTitle })).toBeNull();
    expect(within(side).getAllByRole("slider")).toHaveLength(3);
    expect(within(main).queryAllByRole("slider")).toHaveLength(0);
  });

  it("starts the sliders at the answers with 0..100 range and step 5", () => {
    setup();
    const s = levers();
    expect(s.repeat.value).toBe(String(Math.round(weak.repeat * 100)));
    expect(s.referral.value).toBe(String(Math.round(weak.referral * 100)));
    expect(s.attach.value).toBe(String(Math.round(weak.attach * 100)));
    Object.values(s).forEach((el) => {
      expect(el).toHaveAttribute("type", "range");
      expect(el).toHaveAttribute("min", "0");
      expect(el).toHaveAttribute("max", "100");
      expect(el).toHaveAttribute("step", "5");
    });
  });

  it("shows the niche benchmark under each slider", () => {
    const { side } = setup();
    const n = getNiche(weak.niche);
    for (const b of [n.repeatBench, n.referralBench, n.attachBench]) {
      expect(text(side)).toContain(norm(R.benchmark(pct(b))));
    }
  });

  it("starts with +0 ₽ per month and per year", () => {
    const { side } = setup();
    expect(within(side).getByText(R.gainLabel)).toBeInTheDocument();
    expect(text(side)).toContain(norm(`+${rub(0)}`));
    expect(text(side)).toContain(norm(`+${rubShort(0)}`));
    expect(text(side)).toContain(R.perMonth);
    expect(text(side)).toContain(R.perYear);
    expect(screen.queryByRole("button", { name: R.reset })).toBeNull();
  });

  it("recalculates the gain immediately on a slider change", () => {
    const { side } = setup();
    setSlider(levers().repeat, 60);
    const gain = monthlyGain(weak, { repeat: 0.6, referral: weak.referral, attach: weak.attach });
    expect(gain).toBeGreaterThan(0);
    expect(text(side)).toContain(norm(`+${rub(gain)}`));
    expect(text(side)).toContain(norm(`+${rubShort(gain * 12)}`));
  });

  it("accumulates changes of several sliders", () => {
    const { side } = setup();
    setSlider(levers().repeat, 60);
    setSlider(levers().attach, 30);
    setSlider(levers().referral, 35);
    const gain = monthlyGain(weak, { repeat: 0.6, referral: 0.35, attach: 0.3 });
    expect(text(side)).toContain(norm(`+${rub(gain)}`));
    expect(text(side)).toContain(norm(`+${rubShort(gain * 12)}`));
  });

  it("returns to +0 ₽ without a minus when a slider goes back to the answer", () => {
    const { side } = setup();
    setSlider(levers().repeat, 60);
    setSlider(levers().repeat, 30);
    expect(text(side)).toContain(norm(`+${rub(0)}`));
    expect(text(side)).not.toMatch(/[−-]\s?\d/);
    expect(screen.queryByRole("button", { name: R.reset })).toBeNull();
  });

  it("shows +0 ₽ and never a minus when a slider goes below the answer", () => {
    const { side } = setup();
    setSlider(levers().repeat, 0);
    setSlider(levers().attach, 0);
    expect(text(side)).toContain(norm(`+${rub(0)}`));
    expect(text(side)).not.toMatch(/[−-]\s?\d/);
    expect(screen.queryByRole("button", { name: R.reset })).toBeNull();
  });

  it("offers reset only while the gain is positive and restores the answers", async () => {
    const user = userEvent.setup();
    const { side } = setup();
    setSlider(levers().referral, 50);
    setSlider(levers().attach, 40);
    await user.click(screen.getByRole("button", { name: R.reset }));
    const s = levers();
    expect(s.repeat.value).toBe("30");
    expect(s.referral.value).toBe("10");
    expect(s.attach.value).toBe("10");
    expect(text(side)).toContain(norm(`+${rub(0)}`));
    expect(screen.queryByRole("button", { name: R.reset })).toBeNull();
  });
});

describe("ResultScreen plan block", () => {
  it("renders the plan block outside both columns and after the foundations heading", () => {
    const { main, side } = setup();
    const plan = screen.getByText(copy.plan.teaserTitle);
    expect(main).not.toContainElement(plan);
    expect(side).not.toContainElement(plan);
    const heading = within(main).getByRole("heading", { name: R.foundationsTitle });
    expect(follows(heading, plan)).toBe(true);
  });

  it("keeps the only share controls inside the plan card", () => {
    setup();
    const card = screen.getByTestId("plan-card");
    const links = screen.getAllByRole("link", { name: copy.share.telegram });
    const buttons = screen.getAllByRole("button", { name: copy.share.native });

    expect(links).toHaveLength(1);
    expect(buttons).toHaveLength(1);
    expect(card).toContainElement(links[0]);
    expect(card).toContainElement(buttons[0]);
    expect(within(card).getByTestId("share-strip")).toContainElement(links[0]);
    expect(within(card).getByTestId("share-strip")).toContainElement(buttons[0]);
  });
});

describe("ResultScreen footer", () => {
  it("shows the Soon card without any control inside", () => {
    setup();
    const badge = screen.getByText(R.soon.badge);
    const title = screen.getByText(R.soon.title);
    let card: HTMLElement | null = badge.parentElement;
    while (card && !card.contains(title)) card = card.parentElement;
    expect(card).not.toBeNull();
    expect(within(card!).queryByRole("button")).toBeNull();
    expect(within(card!).queryByRole("link")).toBeNull();
  });

  it("has a restart link to / and the disclaimer", () => {
    setup();
    expect(screen.getByRole("link", { name: R.restart })).toHaveAttribute("href", "/");
    expect(screen.getByText(R.disclaimer)).toBeInTheDocument();
  });

  it("keeps the hero and the footer blocks out of the two columns", () => {
    const { main, side } = setup();
    for (const column of [main, side]) {
      expect(within(column).queryByRole("heading", { level: 1 })).toBeNull();
      expect(within(column).queryByText(R.soon.title)).toBeNull();
      expect(within(column).queryByText(R.disclaimer)).toBeNull();
      expect(within(column).queryByRole("link", { name: R.restart })).toBeNull();
    }
  });
});
