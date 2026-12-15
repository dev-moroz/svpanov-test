import { describe, it, expect } from "vitest";
import { CATALOG_URL, TIPS } from "./tips";
import { FOUNDATIONS, type FoundationId } from "./model";

const ids = Object.keys(FOUNDATIONS) as FoundationId[];

describe("TIPS", () => {
  it("has an entry for every foundation and nothing else", () => {
    expect(Object.keys(TIPS).sort()).toEqual([...ids].sort());
  });

  it.each(ids)("%s has exactly two non-empty actions", (id) => {
    expect(TIPS[id].actions).toHaveLength(2);
    for (const a of TIPS[id].actions) expect(a.trim()).not.toBe("");
  });

  it.each(ids)("%s has a non-empty catalog solution", (id) => {
    expect(TIPS[id].solution.trim()).not.toBe("");
  });
});

describe("CATALOG_URL", () => {
  it("points to the studio catalog", () => {
    expect(CATALOG_URL).toBe("https://instrumenty.svpanov.ru");
  });
});
