import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { copy } from "@/lib/copy";
import type { Answers } from "@/lib/model";
import { AiPlan } from "./AiPlan";

const answers: Answers = {
  niche: "beauty",
  clients: 80,
  check: 3000,
  repeat: 0.3,
  referral: 0.1,
  attach: 0.1,
  price: 1,
  care: 0,
};

const P = copy.plan;
const KEY_STORAGE = "profit-xray:ownKey";

const plan = {
  summary: "Главная утечка в повторных визитах",
  actions: [
    { foundation: "care", title: "Напоминания о визите", how: "Рассылка за три дня", effect: "+40 000 ₽ в месяц" },
    { foundation: "referral", title: "Приведи друга", how: "Скидка за рекомендацию", effect: "+20 000 ₽ в месяц" },
    { foundation: "product", title: "Допродажа на кассе", how: "Предложите услугу", effect: "+10 000 ₽ в месяц" },
  ],
  message: "Здравствуйте! Ждём вас снова со скидкой",
};

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));

type Handler = (init: RequestInit) => Promise<Response>;
let postHandler: Handler;
const fetchMock = vi.fn();

const posts = () => fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === "POST");
const postBody = (i = 0) => JSON.parse((posts()[i][1] as RequestInit).body as string);

const ok = () => json(200, { plan, freeLeft: 9 });

const button = () => screen.getByRole("button", { name: P.button });
const keyInput = () => screen.queryByLabelText(P.ownKeyLabel) as HTMLInputElement | null;

beforeEach(() => {
  localStorage.clear();
  fetchMock.mockReset();
  postHandler = () => ok();
  fetchMock.mockImplementation((_url: string, init?: RequestInit) => {
    if (init?.method === "POST") return postHandler(init);
    return json(200, { freeLeft: 10 });
  });
  vi.stubGlobal("fetch", fetchMock);
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
    configurable: true,
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("AiPlan initial state", () => {
  it("shows the title and the button, and makes no POST without a click", async () => {
    render(<AiPlan answers={answers} />);
    expect(screen.getByText(P.title)).toBeInTheDocument();
    expect(button()).toBeEnabled();
    await act(async () => {});
    expect(posts()).toHaveLength(0);
    expect(screen.queryByText(plan.summary)).toBeNull();
  });

  it("hides the own-key input until the toggle is clicked", async () => {
    const user = userEvent.setup();
    render(<AiPlan answers={answers} />);
    expect(keyInput()).toBeNull();
    await user.click(screen.getByText(P.ownKeyToggle));
    expect(keyInput()).toBeInTheDocument();
    expect(screen.getByText(P.ownKeyNote)).toBeInTheDocument();
  });

  it("uses a password input for the key", async () => {
    const user = userEvent.setup();
    render(<AiPlan answers={answers} />);
    await user.click(screen.getByText(P.ownKeyToggle));
    expect(keyInput()).toHaveAttribute("type", "password");
  });
});

describe("AiPlan request and result", () => {
  it("POSTs the answers without ownKey and renders the plan", async () => {
    const user = userEvent.setup();
    render(<AiPlan answers={answers} />);
    await user.click(button());
    expect(await screen.findByText(plan.summary)).toBeInTheDocument();
    expect(posts()).toHaveLength(1);
    expect(posts()[0][0]).toBe("/api/plan");
    expect(postBody()).toEqual({ answers });
    for (const a of plan.actions) {
      expect(screen.getByText(a.title)).toBeInTheDocument();
      expect(screen.getByText(a.how)).toBeInTheDocument();
      expect(screen.getByText(a.effect)).toBeInTheDocument();
    }
    expect(screen.getByText(plan.message)).toBeInTheDocument();
  });

  it("disables the button and shows loading text while pending", async () => {
    let release!: () => void;
    postHandler = () =>
      new Promise<Response>((res) => {
        release = () => res(new Response(JSON.stringify({ plan, freeLeft: 9 }), { status: 200 }));
      });
    const user = userEvent.setup();
    render(<AiPlan answers={answers} />);
    await user.click(button());
    expect(screen.getByText(P.loading)).toBeInTheDocument();
    const btns = screen.getAllByRole("button").filter((b) => b.hasAttribute("disabled"));
    expect(btns.length).toBeGreaterThan(0);
    expect(posts()).toHaveLength(1);
    await act(async () => release());
    expect(await screen.findByText(plan.summary)).toBeInTheDocument();
    expect(screen.queryByText(P.loading)).toBeNull();
  });
});

describe("AiPlan copy message", () => {
  it("copies the message and toggles the label for 2 seconds", async () => {
    render(<AiPlan answers={answers} />);
    fireEvent.click(button());
    await screen.findByText(plan.message);
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: P.copy }));
    await act(async () => {});
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(plan.message);
    expect(screen.getByRole("button", { name: P.copied })).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(1900);
    });
    expect(screen.getByRole("button", { name: P.copied })).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.getByRole("button", { name: P.copy })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: P.copied })).toBeNull();
  });
});

describe("AiPlan own key", () => {
  it("opens the key field with the hint on 402", async () => {
    postHandler = () => json(402, { error: "no-key", freeLeft: 0 });
    const user = userEvent.setup();
    render(<AiPlan answers={answers} />);
    await user.click(button());
    expect(await screen.findByText(P.noKeyHint)).toBeInTheDocument();
    expect(keyInput()).toBeInTheDocument();
    expect(screen.queryByText(plan.summary)).toBeNull();
  });

  it("sends the entered key, saves it and shows the plan", async () => {
    postHandler = (init) => {
      const body = JSON.parse(init.body as string);
      return body.ownKey ? ok() : json(402, { error: "no-key", freeLeft: 0 });
    };
    const user = userEvent.setup();
    render(<AiPlan answers={answers} />);
    await user.click(button());
    await screen.findByText(P.noKeyHint);
    await user.type(keyInput()!, "sk-mine");
    await user.click(button());
    expect(await screen.findByText(plan.summary)).toBeInTheDocument();
    expect(postBody(1)).toEqual({ answers, ownKey: "sk-mine" });
    expect(localStorage.getItem(KEY_STORAGE)).toBe("sk-mine");
  });

  it("prefills the saved key and sends it without opening the field", async () => {
    localStorage.setItem(KEY_STORAGE, "sk-saved");
    const user = userEvent.setup();
    render(<AiPlan answers={answers} />);
    await user.click(button());
    expect(await screen.findByText(plan.summary)).toBeInTheDocument();
    expect(postBody()).toEqual({ answers, ownKey: "sk-saved" });
    expect(keyInput()).toBeNull();
  });

  it("prefills the saved key when the field is opened by the toggle", async () => {
    localStorage.setItem(KEY_STORAGE, "sk-saved");
    const user = userEvent.setup();
    render(<AiPlan answers={answers} />);
    await user.click(screen.getByText(P.ownKeyToggle));
    expect(keyInput()).toHaveValue("sk-saved");
  });

  it("cannot be collapsed on 402, stays disabled, and shows the hide control again with the plan", async () => {
    postHandler = (init) => {
      const body = JSON.parse(init.body as string);
      return body.ownKey ? ok() : json(402, { error: "no-key", freeLeft: 0 });
    };
    const user = userEvent.setup();
    render(<AiPlan answers={answers} />);
    await user.click(button());
    await screen.findByText(P.noKeyHint);
    expect(keyInput()).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: P.ownKeyHide })).toBeNull();
    expect(button()).toBeDisabled();
    expect(posts()).toHaveLength(1);

    await user.type(keyInput()!, "sk-mine");
    expect(button()).toBeEnabled();
    await user.click(button());
    expect(await screen.findByText(plan.summary)).toBeInTheDocument();
    expect(postBody(1)).toEqual({ answers, ownKey: "sk-mine" });
    expect(screen.queryByText(P.noKeyHint)).toBeNull();
    expect(screen.getByRole("button", { name: P.ownKeyHide })).toBeInTheDocument();
  });

  it("stays disabled after a 402 panel with a whitespace-only key", async () => {
    postHandler = () => json(402, { error: "no-key", freeLeft: 0 });
    const user = userEvent.setup();
    render(<AiPlan answers={answers} />);
    await user.click(button());
    await screen.findByText(P.noKeyHint);
    await user.type(keyInput()!, "   ");
    expect(button()).toBeDisabled();
    expect(posts()).toHaveLength(1);
  });

  it("renders the hide control in a panel opened by the toggle without a 402", async () => {
    const user = userEvent.setup();
    render(<AiPlan answers={answers} />);
    await user.click(screen.getByText(P.ownKeyToggle));
    expect(screen.getByRole("button", { name: P.ownKeyHide })).toBeInTheDocument();
  });

  it("disables the plan button for an empty panel and after clearing the typed key", async () => {
    const user = userEvent.setup();
    render(<AiPlan answers={answers} />);
    expect(button()).toBeEnabled();
    await user.click(screen.getByText(P.ownKeyToggle));
    expect(button()).toBeDisabled();
    await user.type(keyInput()!, "sk-typed");
    expect(button()).toBeEnabled();
    await user.clear(keyInput()!);
    expect(button()).toBeDisabled();
    expect(posts()).toHaveLength(0);
  });

  it("keeps the plan button enabled when a saved key exists and the panel is closed", () => {
    localStorage.setItem(KEY_STORAGE, "sk-saved");
    render(<AiPlan answers={answers} />);
    expect(keyInput()).toBeNull();
    expect(button()).toBeEnabled();
  });

  it("never renders the key as text outside the input", async () => {
    localStorage.setItem(KEY_STORAGE, "sk-saved-visible-check");
    const user = userEvent.setup();
    const { container } = render(<AiPlan answers={answers} />);
    await user.click(screen.getByText(P.ownKeyToggle));
    expect(keyInput()).toHaveAttribute("type", "password");
    expect(container.textContent).not.toContain("sk-saved-visible-check");
    await user.click(button());
    await screen.findByText(plan.summary);
    expect(container.textContent).not.toContain("sk-saved-visible-check");
  });
});

describe("AiPlan errors", () => {
  it.each([
    [401, "Ключ не подошёл"],
    [502, "Сервис плана недоступен"],
    [504, "Модель отвечает слишком долго"],
  ])("shows the server error for %i and a retry that succeeds", async (status, message) => {
    let n = 0;
    postHandler = () => (n++ === 0 ? json(status, { error: message }) : ok());
    const user = userEvent.setup();
    render(<AiPlan answers={answers} />);
    await user.click(button());
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByText(plan.summary)).toBeNull();
    await user.click(screen.getByRole("button", { name: P.retry }));
    expect(await screen.findByText(plan.summary)).toBeInTheDocument();
    expect(posts()).toHaveLength(2);
    expect(screen.queryByText(message)).toBeNull();
    expect(screen.queryByRole("button", { name: P.retry })).toBeNull();
  });

  it("falls back to the generic message when the error has no text", async () => {
    postHandler = () => json(502, {});
    const user = userEvent.setup();
    render(<AiPlan answers={answers} />);
    await user.click(button());
    expect(await screen.findByText(P.errors.generic)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: P.retry })).toBeInTheDocument();
  });

  it("falls back to the generic message on a non-JSON error body", async () => {
    postHandler = () => Promise.resolve(new Response("<html>", { status: 502 }));
    const user = userEvent.setup();
    render(<AiPlan answers={answers} />);
    await user.click(button());
    expect(await screen.findByText(P.errors.generic)).toBeInTheDocument();
  });

  it("shows the generic message when fetch rejects, and retry works", async () => {
    let n = 0;
    postHandler = () => (n++ === 0 ? Promise.reject(new TypeError("network")) : ok());
    const user = userEvent.setup();
    render(<AiPlan answers={answers} />);
    await user.click(button());
    expect(await screen.findByText(P.errors.generic)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: P.retry }));
    await waitFor(() => expect(screen.getByText(plan.summary)).toBeInTheDocument());
  });
});

describe("AiPlan key field controls", () => {
  it("shows a hide button that closes the field and re-enables the plan button", async () => {
    const user = userEvent.setup();
    render(<AiPlan answers={answers} />);
    await user.click(screen.getByText(P.ownKeyToggle));
    expect(keyInput()).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: P.ownKeyHide }));
    expect(keyInput()).toBeNull();
    expect(button()).toBeEnabled();
  });

  it("disables the plan button while the open field is empty or whitespace-only", async () => {
    const user = userEvent.setup();
    render(<AiPlan answers={answers} />);
    await user.click(screen.getByText(P.ownKeyToggle));
    expect(button()).toBeDisabled();
    await user.type(keyInput()!, "   ");
    expect(button()).toBeDisabled();
    await user.type(keyInput()!, "sk-x");
    expect(button()).toBeEnabled();
  });

  it("keeps the field open and the value when the toggle is clicked again", async () => {
    const user = userEvent.setup();
    render(<AiPlan answers={answers} />);
    await user.click(screen.getByText(P.ownKeyToggle));
    await user.type(keyInput()!, "sk-typed");
    await user.click(screen.getByText(P.ownKeyToggle));
    expect(keyInput()).toBeInTheDocument();
    expect(keyInput()).toHaveValue("sk-typed");
  });

  it("shows the provider note only while the field is open", async () => {
    const user = userEvent.setup();
    render(<AiPlan answers={answers} />);
    expect(screen.queryByText(P.ownKeyProvider)).toBeNull();
    await user.click(screen.getByText(P.ownKeyToggle));
    expect(screen.getByText(P.ownKeyProvider)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: P.ownKeyHide }));
    expect(screen.queryByText(P.ownKeyProvider)).toBeNull();
  });
});
