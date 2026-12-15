import { simulateRevenue, type Answers, type SimInput } from "./model";

export function monthlyGain(
  base: Answers,
  sim: SimInput,
): number {
  const gain = Math.round(simulateRevenue(base, sim) - simulateRevenue(base, base));
  return Math.max(0, gain);
}
