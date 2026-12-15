"use client";

import { useEffect, useRef, useState } from "react";
import { copy } from "@/lib/copy";
import { FOUNDATIONS, type Answers } from "@/lib/model";
import type { Plan, PlanResponse } from "@/lib/plan";

const P = copy.plan;
const KEY_STORAGE = "profit-xray:ownKey";
const COPIED_MS = 2000;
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

const primaryButton =
  "rounded-2xl bg-primary px-6 py-3 font-semibold text-primary-foreground transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60 disabled:hover:brightness-100";
const secondaryButton =
  "rounded-xl border px-4 py-2 text-sm font-medium text-foreground transition hover:border-primary/60";

export function AiPlan({ answers }: { answers: Answers }) {
  const [ownKey, setOwnKey] = useState("");
  const [keyOpen, setKeyOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [noKey, setNoKey] = useState(false);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setOwnKey(readKey());
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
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

  async function copyMessage(text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return;
    }
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), COPIED_MS);
  }

  return (
    <section className="min-w-0 rounded-3xl border bg-card p-6">
      <h2 className="text-xl font-bold text-foreground">{P.title}</h2>
      <button type="button" onClick={request}
        disabled={loading || ((keyOpen || noKey) && !ownKey.trim())}
        className={`${primaryButton} mt-4 w-full`}>
        {P.button}
      </button>
      {loading && <p role="status" className="mt-3 text-sm text-muted-foreground">{P.loading}</p>}

      <div className="mt-4">
        <button
          type="button"
          onClick={() => setKeyOpen(true)}
          aria-controls="own-key-panel"
          className="text-sm text-primary hover:underline"
        >
          {P.ownKeyToggle}
        </button>
        {keyOpen && (
          <div id="own-key-panel" className="mt-3 flex flex-col gap-2">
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
        {noKey && <p className="mt-3 text-sm break-words text-primary">{P.noKeyHint}</p>}
      </div>

      {error && (
        <div role="alert" className="mt-4 flex flex-col items-start gap-3">
          <p className="break-words text-foreground">{error}</p>
          <button type="button" onClick={request} disabled={loading} className={secondaryButton}>
            {P.retry}
          </button>
        </div>
      )}

      {plan && (
        <div className="mt-6 flex min-w-0 flex-col gap-4">
          <p className="break-words text-foreground">{plan.summary}</p>
          <ul className="flex flex-col gap-3">
            {plan.actions.map((a, i) => (
              <li key={i} className="min-w-0 rounded-2xl border p-4">
                <p className="text-xs font-semibold tracking-widest text-primary uppercase">
                  {FOUNDATIONS[a.foundation].title}
                </p>
                <p className="mt-1 font-medium break-words text-foreground">{a.title}</p>
                <p className="mt-1 text-sm break-words text-muted-foreground">{a.how}</p>
                <p className="mt-2 text-sm font-medium break-words text-primary">{a.effect}</p>
              </li>
            ))}
          </ul>
          <div className="min-w-0 rounded-2xl bg-muted p-4">
            <p className="break-words whitespace-pre-line text-foreground">{plan.message}</p>
            <button type="button" onClick={() => copyMessage(plan.message)} className={`${secondaryButton} mt-3`}>
              {copied ? P.copied : P.copy}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
