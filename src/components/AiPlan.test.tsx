import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { copy } from "@/lib/copy";
import { rubShort } from "@/lib/format";
import { FOUNDATIONS, type Answers } from "@/lib/model";
import type { Plan } from "@/lib/plan";
import { STUDIO_URL } from "@/lib/tips";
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

const TOTAL = 286_000;
const P = copy.plan;
const S = copy.share;
const KEY_STORAGE = "profit-xray:ownKey";
// Labels the copy module no longer provides: nothing may render them.
const REMOVED_COPY = "Скопировать";
const REMOVED_COPIED = "Скопировано";

const plan: Plan = {
  summary: "Главная утечка в повторных визитах",
  actions: [
    { foundation: "care", title: "Напоминания о визите", how: "Рассылка за три дня", effect: "+40 000 ₽ в месяц" },
    { foundation: "referral", title: "Приведи друга", how: "Скидка за рекомендацию", effect: "+20 000 ₽ в месяц" },
    { foundation: "product", title: "Допродажа на кассе", how: "Предложите услугу", effect: "+10 000 ₽ в месяц" },
  ],
};

const MESSAGE = "Здравствуйте! Ждём вас снова со скидкой";

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));

type Handler = (init: RequestInit) => Promise<Response>;
let postHandler: Handler;
const fetchMock = vi.fn();

const posts = () => fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === "POST");
const postBody = (i = 0) => JSON.parse((posts()[i][1] as RequestInit).body as string);

const ok = () => json(200, { plan, freeLeft: 9 });
const noKey = () => json(402, { error: "no-key", freeLeft: 0 });

const renderPlan = () => render(<AiPlan answers={answers} total={TOTAL} />);

const card = () => screen.getByTestId("plan-card");
const pitchPanel = () => screen.getByTestId("plan-pitch");
const actionPanel = () => screen.getByTestId("plan-action");
const button = () => screen.getByRole("button", { name: P.button });
const retry = () => screen.getByRole("button", { name: P.retry });
const toggle = () => screen.getByText(P.ownKeyToggle);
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
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("AiPlan idle card", () => {
  it("shows the pitch and the action panel in one card without a request", async () => {
    renderPlan();

    expect(card()).toContainElement(pitchPanel());
    expect(card()).toContainElement(actionPanel());

    const pitch = pitchPanel();
    expect(within(pitch).getByText(P.kicker)).toBeInTheDocument();
    expect(within(pitch).getByRole("heading", { name: P.teaserTitle })).toBeInTheDocument();
    expect(within(pitch).getByText(P.teaserLead)).toBeInTheDocument();
    expect(P.chips).toHaveLength(2);
    for (const chip of P.chips) expect(within(pitch).getByText(chip)).toBeInTheDocument();

    const action = actionPanel();
    expect(within(action).getByRole("button", { name: P.button })).toBeEnabled();
    expect(within(action).getByText(P.ownKeyToggle)).toBeInTheDocument();

    expect(screen.queryByText(P.resultTitle)).toBeNull();

    await act(async () => {});
    expect(posts()).toHaveLength(0);
    expect(screen.queryByText(plan.summary)).toBeNull();
  });

  it("renders the share strip inside the same card", () => {
    renderPlan();

    const strip = within(card()).getByTestId("share-strip");
    expect(within(strip).getByText(P.shareHint)).toBeInTheDocument();
    expect(within(strip).getByRole("link", { name: S.telegram })).toBeVisible();
    expect(within(strip).getByRole("button", { name: S.native })).toBeVisible();
  });

  it("passes the total to the share strip", () => {
    renderPlan();

    const link = within(card()).getByRole("link", { name: S.telegram });
    const url = new URL(link.getAttribute("href") ?? "", window.location.origin);
    expect(url.searchParams.get("text")).toBe(S.invite(rubShort(TOTAL)));
  });
});

describe("AiPlan request and result", () => {
  it("POSTs the answers once and renders the plan", async () => {
    const user = userEvent.setup();
    renderPlan();

    await user.click(button());

    expect(await screen.findByText(plan.summary)).toBeInTheDocument();
    expect(posts()).toHaveLength(1);
    expect(posts()[0][0]).toBe("/api/plan");
    expect(postBody()).toEqual({ answers });
    for (const a of plan.actions) {
      expect(screen.getByText(FOUNDATIONS[a.foundation].title)).toBeInTheDocument();
      expect(screen.getByText(a.title)).toBeInTheDocument();
      expect(screen.getByText(a.how)).toBeInTheDocument();
      expect(screen.getByText(a.effect)).toBeInTheDocument();
    }
  });

  it("disables the button and shows the loading line while pending", async () => {
    let release!: () => void;
    postHandler = () =>
      new Promise<Response>((res) => {
        release = () => res(new Response(JSON.stringify({ plan, freeLeft: 9 }), { status: 200 }));
      });
    const user = userEvent.setup();
    renderPlan();

    await user.click(button());

    expect(button()).toBeDisabled();
    expect(screen.getByText(P.loading)).toBeVisible();
    expect(within(actionPanel()).getByText(P.loading)).toBeInTheDocument();
    expect(posts()).toHaveLength(1);

    await act(async () => release());
    expect(await screen.findByText(plan.summary)).toBeInTheDocument();
    expect(screen.queryByText(P.loading)).toBeNull();
  });
});

describe("AiPlan success layout", () => {
  const success = async () => {
    const user = userEvent.setup();
    renderPlan();
    await user.click(button());
    await screen.findByText(plan.summary);
  };

  it("replaces the pitch and the action panel with the result head, summary and three actions", async () => {
    await success();

    expect(screen.queryByTestId("plan-pitch")).toBeNull();
    expect(screen.queryByTestId("plan-action")).toBeNull();
    expect(screen.queryByText(P.teaserTitle)).toBeNull();
    expect(screen.queryByText(P.teaserLead)).toBeNull();
    for (const chip of P.chips) expect(screen.queryByText(chip)).toBeNull();
    expect(screen.queryByRole("button", { name: P.button })).toBeNull();
    expect(screen.queryByText(P.ownKeyToggle)).toBeNull();

    expect(within(card()).getByText(P.kicker)).toBeInTheDocument();
    expect(within(card()).getByRole("heading", { name: P.resultTitle })).toBeInTheDocument();
    expect(within(card()).getByText(plan.summary)).toBeInTheDocument();

    expect(plan.actions).toHaveLength(3);
    for (const a of plan.actions) {
      expect(within(card()).getByText(FOUNDATIONS[a.foundation].title)).toBeVisible();
      expect(within(card()).getByText(a.title)).toBeVisible();
      expect(within(card()).getByText(a.how)).toBeVisible();
      expect(within(card()).getByText(a.effect)).toBeVisible();
    }

    expect(screen.queryByText(REMOVED_COPY)).toBeNull();
    expect(screen.queryByText(REMOVED_COPIED)).toBeNull();
    expect(screen.queryByRole("button", { name: REMOVED_COPY })).toBeNull();
    expect(within(card()).getByTestId("share-strip")).toBeInTheDocument();
  });

  it("drops a message that the payload still carries", async () => {
    postHandler = () => json(200, { plan: { ...plan, message: MESSAGE }, freeLeft: 9 });
    const user = userEvent.setup();
    renderPlan();

    await user.click(button());

    expect(await screen.findByText(plan.summary)).toBeInTheDocument();
    expect(screen.queryByText(MESSAGE)).toBeNull();
    expect(screen.queryByRole("button", { name: REMOVED_COPY })).toBeNull();
  });
});

describe("AiPlan own key", () => {
  it("opens the key field with the hint inside the action panel on 402", async () => {
    postHandler = () => noKey();
    const user = userEvent.setup();
    renderPlan();

    await user.click(button());

    expect(await screen.findByText(P.noKeyHint)).toBeInTheDocument();
    expect(within(actionPanel()).getByText(P.noKeyHint)).toBeInTheDocument();
    expect(within(actionPanel()).getByLabelText(P.ownKeyLabel)).toBeInTheDocument();
    expect(keyInput()).toHaveAttribute("type", "password");
    expect(button()).toBeDisabled();
    expect(screen.queryByText(plan.summary)).toBeNull();
  });

  it("sends the entered key, saves it and shows the plan", async () => {
    postHandler = (init) => {
      const body = JSON.parse(init.body as string);
      return body.ownKey ? ok() : noKey();
    };
    const user = userEvent.setup();
    renderPlan();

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
    renderPlan();

    await user.click(button());

    expect(await screen.findByText(plan.summary)).toBeInTheDocument();
    expect(postBody()).toEqual({ answers, ownKey: "sk-saved" });
    expect(keyInput()).toBeNull();
  });

  it("prefills the saved key when the field is opened by the toggle", async () => {
    localStorage.setItem(KEY_STORAGE, "sk-saved");
    const user = userEvent.setup();
    renderPlan();

    await user.click(toggle());

    expect(keyInput()).toHaveValue("sk-saved");
  });

  it("cannot be collapsed after a 402 and takes the plan when the key is typed", async () => {
    postHandler = (init) => {
      const body = JSON.parse(init.body as string);
      return body.ownKey ? ok() : noKey();
    };
    const user = userEvent.setup();
    renderPlan();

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
    expect(keyInput()).toBeNull();
    expect(screen.queryByRole("button", { name: P.ownKeyHide })).toBeNull();
    expect(screen.queryByText(P.ownKeyToggle)).toBeNull();
  });

  it("stays disabled after a 402 panel with a whitespace-only key", async () => {
    postHandler = () => noKey();
    const user = userEvent.setup();
    renderPlan();

    await user.click(button());
    await screen.findByText(P.noKeyHint);
    await user.type(keyInput()!, "   ");

    expect(button()).toBeDisabled();
    expect(posts()).toHaveLength(1);
  });

  it("keeps the plan button enabled when a saved key exists and the panel is closed", () => {
    localStorage.setItem(KEY_STORAGE, "sk-saved");
    renderPlan();

    expect(keyInput()).toBeNull();
    expect(button()).toBeEnabled();
  });

  it("never renders the key as text outside the input", async () => {
    localStorage.setItem(KEY_STORAGE, "sk-saved-visible-check");
    const user = userEvent.setup();
    const { container } = renderPlan();

    await user.click(toggle());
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
  ])("shows the server error for %i inside the action panel and retries to a plan", async (status, message) => {
    let n = 0;
    postHandler = () => (n++ === 0 ? json(status, { error: message }) : ok());
    const user = userEvent.setup();
    renderPlan();

    await user.click(button());

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(message);
    expect(actionPanel()).toContainElement(alert);
    expect(actionPanel()).toContainElement(retry());
    expect(screen.queryByText(plan.summary)).toBeNull();

    await user.click(retry());

    expect(await screen.findByText(plan.summary)).toBeInTheDocument();
    expect(posts()).toHaveLength(2);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("button", { name: P.retry })).toBeNull();
  });

  it("falls back to the generic message when the error has no text", async () => {
    postHandler = () => json(502, {});
    const user = userEvent.setup();
    renderPlan();

    await user.click(button());

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(P.errors.generic);
    expect(actionPanel()).toContainElement(alert);
    expect(actionPanel()).toContainElement(retry());
    expect(button()).toBeEnabled();
  });

  it("falls back to the generic message on a non-JSON error body", async () => {
    postHandler = () => Promise.resolve(new Response("<html>", { status: 502 }));
    const user = userEvent.setup();
    renderPlan();

    await user.click(button());

    expect(await screen.findByRole("alert")).toHaveTextContent(P.errors.generic);
  });

  it("shows the generic message when fetch rejects, and retry works", async () => {
    let n = 0;
    postHandler = () => (n++ === 0 ? Promise.reject(new TypeError("network")) : ok());
    const user = userEvent.setup();
    renderPlan();

    await user.click(button());

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(P.errors.generic);
    await user.click(retry());
    await waitFor(() => expect(screen.getByText(plan.summary)).toBeInTheDocument());
    expect(posts()).toHaveLength(2);
  });
});

describe("AiPlan key field controls", () => {
  it("shows a hide button that closes the field and re-enables the plan button", async () => {
    const user = userEvent.setup();
    renderPlan();

    await user.click(toggle());
    expect(keyInput()).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: P.ownKeyHide }));

    expect(keyInput()).toBeNull();
    expect(button()).toBeEnabled();
  });

  it("disables the plan button for an empty panel and after clearing the typed key", async () => {
    const user = userEvent.setup();
    renderPlan();

    expect(button()).toBeEnabled();

    await user.click(toggle());
    expect(button()).toBeDisabled();

    await user.type(keyInput()!, "sk-typed");
    expect(button()).toBeEnabled();

    await user.clear(keyInput()!);
    expect(button()).toBeDisabled();
    expect(posts()).toHaveLength(0);
  });

  it("keeps the plan button disabled for a whitespace-only key", async () => {
    const user = userEvent.setup();
    renderPlan();

    await user.click(toggle());
    await user.type(keyInput()!, "   ");

    expect(button()).toBeDisabled();
  });

  it("keeps the field open and the value when the toggle is clicked again", async () => {
    const user = userEvent.setup();
    renderPlan();

    await user.click(toggle());
    await user.type(keyInput()!, "sk-typed");
    await user.click(toggle());

    expect(keyInput()).toBeInTheDocument();
    expect(keyInput()).toHaveValue("sk-typed");
  });

  it("shows the provider note only while the field is open", async () => {
    const user = userEvent.setup();
    renderPlan();

    expect(screen.queryByText(P.ownKeyProvider)).toBeNull();

    await user.click(toggle());
    expect(screen.getByText(P.ownKeyProvider)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: P.ownKeyHide }));
    expect(screen.queryByText(P.ownKeyProvider)).toBeNull();
  });
});

describe("AiPlan CTA", () => {
  const cta = () => screen.getByTestId("plan-cta");
  const ctaLink = () => within(cta()).getByRole("link", { name: P.cta.button });
  const success = async () => {
    const user = userEvent.setup();
    renderPlan();
    await user.click(button());
    await screen.findByText(plan.summary);
  };

  it("does not render the CTA before a plan is requested", async () => {
    renderPlan();

    expect(screen.queryByTestId("plan-cta")).toBeNull();
    expect(screen.queryByRole("link", { name: P.cta.button })).toBeNull();
    expect(screen.queryByText(P.cta.title)).toBeNull();

    await act(async () => {});
    expect(screen.queryByTestId("plan-cta")).toBeNull();
    expect(screen.queryByRole("link", { name: P.cta.button })).toBeNull();
  });

  it("does not render the CTA while the request is pending, and renders it once the plan arrives", async () => {
    let release!: () => void;
    postHandler = () =>
      new Promise<Response>((res) => {
        release = () => res(new Response(JSON.stringify({ plan, freeLeft: 9 }), { status: 200 }));
      });
    const user = userEvent.setup();
    renderPlan();

    await user.click(button());

    expect(screen.getByText(P.loading)).toBeVisible();
    expect(screen.queryByTestId("plan-cta")).toBeNull();
    expect(screen.queryByRole("link", { name: P.cta.button })).toBeNull();

    await act(async () => release());
    expect(await screen.findByText(plan.summary)).toBeInTheDocument();
    expect(cta()).toBeInTheDocument();
  });

  it("does not render the CTA after an error response", async () => {
    postHandler = () => json(502, { error: P.errors.upstream });
    const user = userEvent.setup();
    renderPlan();

    await user.click(button());

    expect(await screen.findByRole("alert")).toHaveTextContent(P.errors.upstream);
    expect(screen.queryByTestId("plan-cta")).toBeNull();
    expect(screen.queryByRole("link", { name: P.cta.button })).toBeNull();
    expect(screen.queryByText(P.cta.text)).toBeNull();
  });

  it("renders the CTA inside the card after a plan, with kicker, heading and text", async () => {
    await success();

    const panel = cta();
    expect(card()).toContainElement(panel);
    expect(screen.getAllByTestId("plan-cta")).toHaveLength(1);
    expect(within(panel).getByText(P.cta.kicker)).toBeVisible();
    expect(within(panel).getByRole("heading", { name: P.cta.title })).toBeVisible();
    expect(within(panel).getByText(P.cta.text)).toBeVisible();
  });

  it("links the CTA to the studio site in a new tab with noopener, named by the button label", async () => {
    await success();

    const link = ctaLink();
    expect(link).toBeVisible();
    expect(link).toHaveAttribute("href", STUDIO_URL);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel") ?? "").toContain("noopener");
    expect(within(cta()).getAllByRole("link")).toHaveLength(1);
  });

  it("places the CTA after every action card title and before the share strip", async () => {
    await success();

    const panel = cta();
    for (const a of plan.actions) {
      const title = within(card()).getByText(a.title);
      expect(title.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }

    const strip = within(card()).getByTestId("share-strip");
    expect(panel.compareDocumentPosition(strip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("renders the CTA after retrying from an error", async () => {
    let n = 0;
    postHandler = () => (n++ === 0 ? json(502, { error: P.errors.upstream }) : ok());
    const user = userEvent.setup();
    renderPlan();

    await user.click(button());
    await screen.findByRole("alert");
    expect(screen.queryByTestId("plan-cta")).toBeNull();

    await user.click(retry());

    expect(await screen.findByText(plan.summary)).toBeInTheDocument();
    expect(cta()).toBeInTheDocument();
    expect(ctaLink()).toHaveAttribute("href", STUDIO_URL);
  });
});
