"use client";

import { useEffect, useState } from "react";
import { copy } from "@/lib/copy";
import { FOUNDATIONS, type Answers } from "@/lib/model";
import type { Plan, PlanResponse } from "@/lib/plan";
import { STUDIO_URL } from "@/lib/tips";
import { buttons } from "@/lib/ui";
import { ShareCard } from "./ShareCard";

const P = copy.plan;
const KEY_STORAGE = "profit-xray:ownKey";
const NO_KEY_STATUS = 402;

function readKey(): string {
  try {
    return localStorage.getItem(KEY_STORAGE) ?? "";
  } catch {
    return "";
  }
}

function saveKey(key: string) {
  try {
    localStorage.setItem(KEY_STORAGE, key);
  } catch {
    // storage unavailable: the key just is not remembered
  }
}

export function AiPlan({ answers, total }: { answers: Answers; total: number }) {
  const [ownKey, setOwnKey] = useState("");
  const [keyOpen, setKeyOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [noKey, setNoKey] = useState(false);

  useEffect(() => {
    setOwnKey(readKey());
  }, []);

  async function request() {
    setLoading(true);
    setError(null);
    setNoKey(false);
    setPlan(null);
    const key = ownKey.trim();
    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(key ? { answers, ownKey: key } : { answers }),
      });
      const data: PlanResponse = await res.json().catch(() => ({}));
      if (res.ok && data.plan) {
        if (key) saveKey(key);
        setPlan(data.plan);
      } else if (res.status === NO_KEY_STATUS) {
        setNoKey(true);
        setKeyOpen(true);
      } else {
        setError(data.error || P.errors.generic);
      }
    } catch {
      setError(P.errors.generic);
    } finally {
      setLoading(false);
    }
  }

  const blocked = (keyOpen || noKey) && !ownKey.trim();

  return (
    <section data-testid="plan-card" className="min-w-0 rounded-3xl border bg-card p-6 lg:p-8">
      <div className="flex flex-col gap-6">
        {plan ? (
          <>
            <div className="min-w-0">
              <p className="text-sm font-medium tracking-widest text-primary uppercase">{P.kicker}</p>
              <h2 className="mt-2 text-2xl font-bold text-foreground lg:text-3xl">{P.resultTitle}</h2>
            </div>
            <p className="break-words text-foreground">{plan.summary}</p>
            <ul className="grid gap-4 lg:grid-cols-3">
              {plan.actions.map((a, i) => (
                <li key={i} className="min-w-0 rounded-2xl border p-5">
                  <p className="text-xs font-semibold tracking-widest text-primary uppercase">
                    {FOUNDATIONS[a.foundation].title}
                  </p>
                  <h3 className="mt-2 font-semibold break-words text-foreground">{a.title}</h3>
                  <p className="mt-1 text-sm break-words text-muted-foreground">{a.how}</p>
                  <p className="mt-2 text-sm font-semibold break-words text-primary">{a.effect}</p>
                </li>
              ))}
            </ul>
            <div
              data-testid="plan-cta"
              className="flex flex-col gap-6 rounded-3xl border border-primary/35 bg-primary/10 p-6 lg:flex-row lg:items-center lg:justify-between lg:p-8"
            >
              <div className="max-w-[640px] lg:min-w-0">
                <p className="text-sm font-medium tracking-widest text-primary uppercase">{P.cta.kicker}</p>
                <h3 className="mt-2 text-2xl font-bold text-foreground lg:text-3xl">{P.cta.title}</h3>
                <p className="mt-2 text-muted-foreground">{P.cta.text}</p>
              </div>
              <a
                href={STUDIO_URL}
                target="_blank"
                rel="noopener"
                className={`${buttons.primary} ${buttons.large} inline-flex items-center justify-center w-full lg:w-auto lg:shrink-0`}
              >
                {P.cta.button}
              </a>
            </div>
          </>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[2fr_1fr] lg:items-stretch">
            <div data-testid="plan-pitch" className="flex min-w-0 flex-col gap-3 lg:justify-center">
              <p className="text-sm font-medium tracking-widest text-primary uppercase">{P.kicker}</p>
              <h2 className="text-2xl font-bold text-foreground lg:text-3xl">{P.teaserTitle}</h2>
              <p className="max-w-prose text-muted-foreground">{P.teaserLead}</p>
              <ul className="flex flex-wrap gap-2">
                {P.chips.map((chip) => (
                  <li key={chip} className="rounded-full border px-3 py-1 text-xs text-muted-foreground">
                    {chip}
                  </li>
                ))}
              </ul>
            </div>

            <div
              data-testid="plan-action"
              className="flex flex-col justify-center gap-4 rounded-2xl border border-primary/20 bg-primary/5 p-6"
            >
              <button
                type="button"
                onClick={request}
                disabled={loading || blocked}
                className={`${buttons.primary} ${buttons.large} w-full`}
              >
                {P.button}
              </button>
              {loading && (
                <p role="status" className="text-sm text-muted-foreground">
                  {P.loading}
                </p>
              )}

              <button
                type="button"
                onClick={() => setKeyOpen(true)}
                aria-controls="own-key-panel"
                className="self-center text-sm text-primary hover:underline"
              >
                {P.ownKeyToggle}
              </button>

              {keyOpen && (
                <div id="own-key-panel" className="flex flex-col gap-2">
                  <label htmlFor="own-key" className="text-sm text-foreground">
                    {P.ownKeyLabel}
                  </label>
                  <input
                    id="own-key"
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    autoCapitalize="off"
                    maxLength={512}
                    value={ownKey}
                    onChange={(e) => setOwnKey(e.target.value)}
                    className="w-full min-w-0 rounded-xl border bg-background px-3 py-2 text-foreground"
                  />
                  {!noKey && (
                    <button
                      type="button"
                      onClick={() => setKeyOpen(false)}
                      className="self-start text-sm text-muted-foreground hover:underline"
                    >
                      {P.ownKeyHide}
                    </button>
                  )}
                  <p className="text-xs break-words text-muted-foreground">{P.ownKeyNote}</p>
                  <p className="text-xs break-words text-muted-foreground">{P.ownKeyProvider}</p>
                </div>
              )}

              {noKey && <p className="text-sm break-words text-primary">{P.noKeyHint}</p>}

              {error && (
                <div role="alert" className="flex flex-col items-start gap-3">
                  <p className="break-words text-foreground">{error}</p>
                  <button type="button" onClick={request} disabled={loading} className={buttons.secondary}>
                    {P.retry}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
        <ShareCard total={total} />
      </div>
    </section>
  );
}
