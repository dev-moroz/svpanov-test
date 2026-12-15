import { describe, it, expect, vi } from "vitest";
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

// Everything at the niche benchmark: product, experience and referral leaks are 0.
const strong: Answers = { ...weak, repeat: 0.6, referral: 0.35, attach: 0.3, price: 0, care: 2 };

const R = copy.result;
const norm = (s: string | null) => (s ?? "").replace(/\s+/g, " ").trim();
const text = (el: HTMLElement) => norm(el.textContent);

const setup = (a: Answers = weak) => {
  render(<ResultScreen answers={a} />);
  return {
    report: analyze(a),
    main: screen.getByTestId("main-column"),
    side: screen.getByTestId("side-column"),
  };
};

const toggles = () =>
  screen.getAllByRole("button").filter((b) => b.hasAttribute("aria-expanded"));

const slider = (name: string) => screen.getByRole("slider", { name }) as HTMLInputElement;
const levers = () => ({
  repeat: slider(R.levers.repeat),
  referral: slider(R.levers.referral),
  attach: slider(R.levers.attach),
});
const setSlider = (el: HTMLInputElement, v: number) => fireEvent.change(el, { target: { value: String(v) } });

const visible = (t: string) => {
  const el = screen.queryByText(t);
  return el !== null && el.checkVisibility !== undefined ? el.checkVisibility() : el !== null;
};

describe("ResultScreen hero", () => {
  it("shows the lead, total, unit and the single h1", () => {
    const { report, main } = setup();
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(main).toContainElement(h1);
    expect(text(h1)).toContain(norm(R.heroLead));
    expect(text(h1)).toContain(norm(rub(report.total)));
    expect(text(h1)).toContain(norm(R.heroUnit));
  });

  it("shows the year and the share-of-revenue tiles", () => {
    const { report } = setup();
    const year = screen.getByText(R.yearLabel);
    expect(text(year.parentElement!)).toContain(norm(rubShort(report.total * 12)));
    const share = screen.getByText(R.shareLabel);
    expect(text(share.parentElement!)).toContain(`+${pct(report.total / report.revenue)}`);
  });

  it("shows the niche title", () => {
    setup();
    expect(screen.getAllByText(getNiche(weak.niche).title).length).toBeGreaterThan(0);
  });
});

describe("ResultScreen foundations", () => {
  it("renders the heading in the main column and five cards in leak order", () => {
    const { report, main } = setup();
    expect(within(main).getByRole("heading", { name: R.foundationsTitle })).toBeInTheDocument();
    const t = toggles();
    expect(t).toHaveLength(5);
    report.leaks.forEach((leak, i) => {
      expect(t[i]).toHaveTextContent(leak.title);
    });
  });

  it("marks only the first card as the main leak and expands it by default", () => {
    setup();
    expect(screen.getAllByText(R.mainLeak)).toHaveLength(1);
    const t = toggles();
    expect(t[0]).toHaveAttribute("aria-expanded", "true");
    t.slice(1).forEach((b) => expect(b).toHaveAttribute("aria-expanded", "false"));
  });

  it("shows title, diagnosis and the leak amount of every card", () => {
    const { report } = setup();
    for (const leak of report.leaks) {
      expect(screen.getAllByText(leak.title).length).toBeGreaterThan(0);
      expect(screen.getAllByText(leak.diagnosis).length).toBeGreaterThan(0);
      const amount = norm(`−${rubShort(leak.monthly)}`);
      expect(
        screen.getAllByText((_, el) => !!el && el.children.length === 0 && text(el as HTMLElement) === amount)
          .length,
      ).toBeGreaterThan(0);
    }
  });

  it("shows the week actions and the catalog link in the expanded card", () => {
    const { report } = setup();
    const top = report.leaks[0].id;
    expect(screen.getByText(R.weekActions)).toBeInTheDocument();
    TIPS[top].actions.forEach((a) => expect(screen.getByText(a)).toBeInTheDocument());
    const link = screen.getByRole("link", { name: R.solutionLink(TIPS[top].solution) });
    expect(link).toHaveAttribute("href", CATALOG_URL);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  });

  it("does not show the actions of collapsed cards", () => {
    const { report } = setup();
    report.leaks.slice(1).forEach((l) => {
      TIPS[l.id].actions.forEach((a) => expect(visible(a)).toBe(false));
    });
    expect(screen.getAllByText(R.weekActions).length).toBe(1);
  });

  it("expands another card without closing the first", async () => {
    const user = userEvent.setup();
    const { report } = setup();
    await user.click(toggles()[1]);
    const t = toggles();
    expect(t[0]).toHaveAttribute("aria-expanded", "true");
    expect(t[1]).toHaveAttribute("aria-expanded", "true");
    TIPS[report.leaks[1].id].actions.forEach((a) => expect(screen.getByText(a)).toBeInTheDocument());
    TIPS[report.leaks[0].id].actions.forEach((a) => expect(screen.getByText(a)).toBeInTheDocument());
  });

  it("collapses an open card on click and reopens it on a second click", async () => {
    const user = userEvent.setup();
    const { report } = setup();
    await user.click(toggles()[0]);
    expect(toggles()[0]).toHaveAttribute("aria-expanded", "false");
    expect(visible(TIPS[report.leaks[0].id].actions[0])).toBe(false);
    await user.click(toggles()[0]);
    expect(toggles()[0]).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(TIPS[report.leaks[0].id].actions[0])).toBeVisible();
  });

  it("shows the healthy label, no badge and no amount for a zero leak", () => {
    const { report } = setup(strong);
    const zero = report.leaks.filter((l) => l.monthly === 0);
    expect(zero.length).toBeGreaterThan(0);
    expect(screen.getAllByText(R.healthy)).toHaveLength(zero.length);
    expect(screen.getAllByText(R.mainLeak)).toHaveLength(1);
    expect(toggles()[0]).toHaveTextContent(report.leaks[0].title);
    expect(document.body.textContent).not.toContain(norm(`−${rubShort(0)}`));
  });
});

describe("ResultScreen simulator", () => {
  it("renders the heading in the side column, outside the main column", () => {
    const { main, side } = setup();
    expect(within(side).getByRole("heading", { name: R.simTitle })).toBeInTheDocument();
    expect(within(main).queryByRole("heading", { name: R.simTitle })).toBeNull();
    expect(within(side).getAllByRole("slider")).toHaveLength(3);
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

  it("keeps the footer blocks out of the two columns' simulator/hero split", () => {
    const { main, side } = setup();
    expect(within(main).queryByText(R.simTitle)).toBeNull();
    expect(within(side).queryByRole("heading", { level: 1 })).toBeNull();
    expect(within(main).getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });
});

describe("ResultScreen AI plan", () => {
  it("renders the AI plan block in the side column below the simulator", () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ freeLeft: 10 }), { status: 200, headers: { "content-type": "application/json" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    try {
      const { side } = setup();
      const ai = within(side).getByText(copy.plan.title);
      const sim = within(side).getByRole("heading", { name: R.simTitle });
      expect(within(screen.getByTestId("main-column")).queryByText(copy.plan.title)).toBeNull();
      expect(sim.compareDocumentPosition(ai) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
