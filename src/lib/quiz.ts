export const STEPS = ["niche", "clients", "check", "repeat", "referral", "attach", "price", "care"] as const;
export type StepId = (typeof STEPS)[number];
export const STEP_COUNT = STEPS.length;
/** Fraction questions are asked "out of N" and stored as a share of 1 */
export const FRACTION_SCALE = 10;
export const FRACTION_CHIPS = [1, 3, 5, 7];

const CHIP_FACTORS = [0.5, 1, 2, 4];

export function scaleChips(base: number, roundTo: number): number[] {
  return CHIP_FACTORS.map((f) => Math.max(roundTo, Math.round((base * f) / roundTo) * roundTo));
}
