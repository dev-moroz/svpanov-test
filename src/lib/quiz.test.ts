import { describe, it, expect } from "vitest";
import { FRACTION_CHIPS, STEP_COUNT, scaleChips } from "./quiz";

describe("scaleChips", () => {
  it("scales a client count by 0.5, 1, 2, 4", () => {
    expect(scaleChips(80, 1)).toEqual([40, 80, 160, 320]);
  });

  it("rounds checks to a multiple of 50", () => {
    expect(scaleChips(3000, 50)).toEqual([1500, 3000, 6000, 12000]);
    expect(scaleChips(650, 50)).toEqual([350, 650, 1300, 2600]);
  });

  it("returns multiples of roundTo for every niche-like base", () => {
    for (const base of [1800, 5500, 6000, 7000, 4000, 5000]) {
      for (const v of scaleChips(base, 50)) expect(v % 50).toBe(0);
    }
  });

  it("clamps tiny values to roundTo", () => {
    expect(scaleChips(10, 50).every((v) => v >= 50)).toBe(true);
    expect(scaleChips(10, 50)[0]).toBe(50);
    expect(scaleChips(1, 1)[0]).toBe(1);
  });

  it("returns four ascending-or-equal values", () => {
    const chips = scaleChips(900, 1);
    expect(chips).toHaveLength(4);
    expect([...chips].sort((a, b) => a - b)).toEqual(chips);
  });
});

describe("constants", () => {
  it("exposes the fraction chips and the step count", () => {
    expect(FRACTION_CHIPS).toEqual([1, 3, 5, 7]);
    expect(STEP_COUNT).toBe(8);
  });
});
