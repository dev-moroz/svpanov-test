import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

afterEach(() => {
  cleanup();
});

// Lets Testing Library's async helpers advance Vitest fake timers (globals are off).
Object.assign(globalThis, { jest: { advanceTimersByTime: vi.advanceTimersByTime } });
