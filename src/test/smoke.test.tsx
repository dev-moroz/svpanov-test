import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";

describe("test toolchain", () => {
  it("renders JSX and supports jest-dom matchers", () => {
    render(<h1>Smoke test</h1>);
    expect(
      screen.getByRole("heading", { name: "Smoke test" }),
    ).toBeInTheDocument();
  });

  it("runs in a jsdom environment", () => {
    expect(typeof window).toBe("object");
    expect(document.documentElement).toBeInstanceOf(HTMLElement);
  });
});
