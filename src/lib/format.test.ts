import { describe, it, expect } from "vitest";
import { pct, rub, rubShort } from "./format";

const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");

describe("formatters", () => {
  it("pct rounds a share to whole percent", () => {
    expect(pct(0.3)).toBe("30%");
    expect(pct(0.126)).toBe("13%");
    expect(pct(0)).toBe("0%");
    expect(pct(1)).toBe("100%");
  });

  it("rub groups thousands the Russian way", () => {
    expect(plain(rub(1234567))).toBe("1 234 567 ₽");
    expect(plain(rub(500))).toBe("500 ₽");
    expect(plain(rub(0))).toBe("0 ₽");
  });

  it("rub rounds to whole rubles", () => {
    expect(plain(rub(999.6))).toBe("1 000 ₽");
  });

  it("rubShort abbreviates millions", () => {
    expect(rubShort(1_200_000)).toBe("1,2 млн ₽");
    expect(rubShort(3_000_000)).toBe("3 млн ₽");
    expect(rubShort(1_000_000)).toBe("1 млн ₽");
  });

  it("rubShort abbreviates thousands", () => {
    expect(rubShort(340_000)).toBe("340 тыс ₽");
    expect(rubShort(1000)).toBe("1 тыс ₽");
  });

  it("rubShort promotes a value rounding to 1000 тыс to millions", () => {
    expect(rubShort(999_500)).toBe("1 млн ₽");
    expect(rubShort(999_400)).toBe("999 тыс ₽");
  });

  it("rubShort falls back to rub below one thousand", () => {
    expect(rubShort(500)).toBe(rub(500));
  });
});
