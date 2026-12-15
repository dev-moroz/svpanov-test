import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Questionnaire } from "./Questionnaire";
import { copy } from "@/lib/copy";
import { NICHES, getNiche, type Answers } from "@/lib/model";
import { scaleChips } from "@/lib/quiz";

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const strip = (s: string) => s.replace(/[\s₽]/g, "");

const setup = () => {
  const onFinish = vi.fn();
  const user = userEvent.setup();
  const utils = render(<Questionnaire onFinish={onFinish} />);
  return { onFinish, user, ...utils };
};

const progress = (n: number) => screen.getByText(copy.quiz.progress(n, 8));
const nextBtn = () => screen.getByRole("button", { name: copy.quiz.next });
const backBtn = () => screen.getByRole("button", { name: new RegExp(esc(copy.quiz.back), "i") });
const queryBack = () => screen.queryByRole("button", { name: new RegExp(esc(copy.quiz.back), "i") });
const field = () => screen.getByRole("textbox") as HTMLInputElement;
const fieldValue = () => strip(field().value);
const chips = () =>
  screen.getAllByRole("button").filter((b) => /^\d+$/.test(strip(b.textContent ?? "")));
const chipValues = () => chips().map((b) => Number(strip(b.textContent ?? "")));
const chip = (n: number) => {
  const c = chips().find((b) => strip(b.textContent ?? "") === String(n));
  if (!c) throw new Error(`chip ${n} not found`);
  return c;
};
const pickNiche = (user: ReturnType<typeof userEvent.setup>, id: string) => {
  const n = getNiche(id);
  return user.click(screen.getByRole("button", { name: new RegExp(esc(n.title)) }));
};
const typeValue = async (user: ReturnType<typeof userEvent.setup>, v: string) => {
  await user.clear(field());
  if (v) await user.type(field(), v);
};

describe("Questionnaire: step 1 (niche)", () => {
  it("starts at step 1 with the niche title and 8 niche cards", () => {
    setup();
    expect(progress(1)).toBeInTheDocument();
    expect(screen.getByText(copy.quiz.steps.niche.title)).toBeInTheDocument();
    for (const n of NICHES) {
      expect(screen.getByRole("button", { name: new RegExp(esc(n.title)) })).toBeInTheDocument();
    }
  });

  it("has no back button on step 1 and has one afterwards", async () => {
    const { user } = setup();
    expect(queryBack()).not.toBeInTheDocument();
    await pickNiche(user, "beauty");
    expect(backBtn()).toBeInTheDocument();
  });

  it("selecting a niche moves to step 2 prefilled with its defaults and chips", async () => {
    const { user } = setup();
    await pickNiche(user, "cafe");
    expect(progress(2)).toBeInTheDocument();
    expect(screen.getByText(copy.quiz.steps.clients.title)).toBeInTheDocument();
    expect(fieldValue()).toBe("900");
    expect(chipValues()).toEqual(scaleChips(900, 1));
  });

  it("step 3 is prefilled with the niche check and chips rounded to 50", async () => {
    const { user } = setup();
    await pickNiche(user, "cafe");
    await user.click(nextBtn());
    expect(progress(3)).toBeInTheDocument();
    expect(screen.getByText(copy.quiz.steps.check.title)).toBeInTheDocument();
    expect(fieldValue()).toBe("650");
    expect(chipValues()).toEqual(scaleChips(650, 50));
  });
});

describe("Questionnaire: steps 2 and 3 (numbers)", () => {
  it("a chip fills the field", async () => {
    const { user } = setup();
    await pickNiche(user, "beauty");
    await user.click(chip(160));
    expect(fieldValue()).toBe("160");
    expect(nextBtn()).toBeEnabled();
  });

  it.each([
    ["empty", ""],
    ["zero", "0"],
    ["above the range", "100001"],
  ])("clients: Далее is disabled for %s", async (_n, v) => {
    const { user } = setup();
    await pickNiche(user, "beauty");
    await typeValue(user, v);
    expect(nextBtn()).toBeDisabled();
  });

  it.each(["1", "100000"])("clients: %s is accepted (border)", async (v) => {
    const { user } = setup();
    await pickNiche(user, "beauty");
    await typeValue(user, v);
    expect(nextBtn()).toBeEnabled();
  });

  it("clients: a non-integer is rejected or sanitized to an integer", async () => {
    const { user } = setup();
    await pickNiche(user, "beauty");
    await typeValue(user, "2.5");
    if (!(nextBtn() as HTMLButtonElement).disabled) {
      expect(fieldValue()).toMatch(/^\d+$/);
    }
  });

  it.each([
    ["empty", ""],
    ["below the range", "49"],
    ["above the range", "10000001"],
  ])("check: Далее is disabled for %s", async (_n, v) => {
    const { user } = setup();
    await pickNiche(user, "beauty");
    await user.click(nextBtn());
    await typeValue(user, v);
    expect(nextBtn()).toBeDisabled();
  });

  it.each(["50", "10000000"])("check: %s is accepted (border)", async (v) => {
    const { user } = setup();
    await pickNiche(user, "beauty");
    await user.click(nextBtn());
    await typeValue(user, v);
    expect(nextBtn()).toBeEnabled();
  });

  it("a check chip fills the field", async () => {
    const { user } = setup();
    await pickNiche(user, "beauty");
    await user.click(nextBtn());
    await user.click(chip(6000));
    expect(fieldValue()).toBe("6000");
  });
});

describe("Questionnaire: steps 4-6 (fractions of 10)", () => {
  const toStep4 = async (user: ReturnType<typeof userEvent.setup>) => {
    await pickNiche(user, "beauty");
    await user.click(nextBtn());
    await user.click(nextBtn());
  };

  it.each([
    [4, "repeat", "3"],
    [5, "referral", "1"],
    [6, "attach", "1"],
  ] as const)("step %i (%s) shows suffix, default %s and chips 1 3 5 7", async (n, id, def) => {
    const { user } = setup();
    await toStep4(user);
    for (let s = 4; s < n; s++) await user.click(nextBtn());
    expect(progress(n)).toBeInTheDocument();
    expect(screen.getByText(copy.quiz.steps[id].title)).toBeInTheDocument();
    expect(screen.getByText(copy.quiz.outOf)).toBeInTheDocument();
    expect(fieldValue()).toBe(def);
    expect(chipValues()).toEqual([1, 3, 5, 7]);
  });

  it("a chip fills the field", async () => {
    const { user } = setup();
    await toStep4(user);
    await user.click(chip(7));
    expect(fieldValue()).toBe("7");
  });

  it.each(["11", "-1", "", "100"])("Далее is disabled for %j", async (v) => {
    const { user } = setup();
    await toStep4(user);
    await typeValue(user, v);
    expect(nextBtn()).toBeDisabled();
  });

  it.each(["0", "10"])("%s is accepted (border)", async (v) => {
    const { user } = setup();
    await toStep4(user);
    await typeValue(user, v);
    expect(nextBtn()).toBeEnabled();
  });
});

describe("Questionnaire: back and re-picking", () => {
  it("going back keeps earlier answers", async () => {
    const { user } = setup();
    await pickNiche(user, "beauty");
    await user.click(nextBtn());
    await typeValue(user, "2500");
    await user.click(nextBtn());
    await user.click(backBtn());
    expect(progress(3)).toBeInTheDocument();
    expect(fieldValue()).toBe("2500");
    await user.click(backBtn());
    await user.click(nextBtn());
    expect(progress(3)).toBeInTheDocument();
    expect(fieldValue()).toBe("2500");
  });

  it("back from step 2 returns to step 1", async () => {
    const { user } = setup();
    await pickNiche(user, "beauty");
    await user.click(backBtn());
    expect(progress(1)).toBeInTheDocument();
    expect(queryBack()).not.toBeInTheDocument();
  });

  it("re-picking a different niche resets clients and check to its defaults", async () => {
    const { user } = setup();
    await pickNiche(user, "beauty");
    await typeValue(user, "33");
    await user.click(nextBtn());
    await typeValue(user, "2500");
    await user.click(backBtn());
    await user.click(backBtn());
    await pickNiche(user, "barber");
    expect(fieldValue()).toBe("100");
    await user.click(nextBtn());
    expect(fieldValue()).toBe("1800");
  });

  it("re-picking the same niche keeps edited values", async () => {
    const { user } = setup();
    await pickNiche(user, "beauty");
    await typeValue(user, "33");
    await user.click(nextBtn());
    await typeValue(user, "2500");
    await user.click(backBtn());
    await user.click(backBtn());
    await pickNiche(user, "beauty");
    expect(fieldValue()).toBe("33");
    await user.click(nextBtn());
    expect(fieldValue()).toBe("2500");
  });
});

describe("Questionnaire: steps 7-8 and finish", () => {
  const toStep7 = async (user: ReturnType<typeof userEvent.setup>) => {
    await pickNiche(user, "beauty");
    await user.click(nextBtn()); // clients 80
    await typeValue(user, "2500");
    await user.click(nextBtn()); // check
    await typeValue(user, "4");
    await user.click(nextBtn()); // repeat
    await typeValue(user, "2");
    await user.click(nextBtn()); // referral
    await typeValue(user, "6");
    await user.click(nextBtn()); // attach
  };

  it("price options move on to step 8 without calling onFinish", async () => {
    const { user, onFinish } = setup();
    await toStep7(user);
    expect(progress(7)).toBeInTheDocument();
    expect(screen.getByText(copy.quiz.steps.price.title)).toBeInTheDocument();
    for (const o of copy.quiz.price.options) {
      expect(screen.getByRole("button", { name: o })).toBeInTheDocument();
    }
    await user.click(screen.getByRole("button", { name: copy.quiz.price.options[2] }));
    expect(progress(8)).toBeInTheDocument();
    expect(screen.getByText(copy.quiz.steps.care.title)).toBeInTheDocument();
    expect(onFinish).not.toHaveBeenCalled();
  });

  it("the care option calls onFinish once with the full answers", async () => {
    const { user, onFinish } = setup();
    await toStep7(user);
    await user.click(screen.getByRole("button", { name: copy.quiz.price.options[2] }));
    await user.click(screen.getByRole("button", { name: copy.quiz.care.options[1] }));
    expect(onFinish).toHaveBeenCalledTimes(1);
    const expected: Answers = {
      niche: "beauty",
      clients: 80,
      check: 2500,
      repeat: 0.4,
      referral: 0.2,
      attach: 0.6,
      price: 2,
      care: 1,
    };
    expect(onFinish).toHaveBeenCalledWith(expected);
  });

  it.each([0, 1, 2] as const)("maps price option %i and care option %i to levels", async (lvl) => {
    const { user, onFinish } = setup();
    await toStep7(user);
    await user.click(screen.getByRole("button", { name: copy.quiz.price.options[lvl] }));
    await user.click(screen.getByRole("button", { name: copy.quiz.care.options[lvl] }));
    const a = onFinish.mock.calls[0][0] as Answers;
    expect(a.price).toBe(lvl);
    expect(a.care).toBe(lvl);
  });

  it("back from step 8 returns to step 7", async () => {
    const { user } = setup();
    await toStep7(user);
    await user.click(screen.getByRole("button", { name: copy.quiz.price.options[0] }));
    await user.click(backBtn());
    expect(progress(7)).toBeInTheDocument();
  });
});
