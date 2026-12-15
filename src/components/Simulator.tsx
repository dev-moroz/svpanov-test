"use client";

import { useState } from "react";
import { copy } from "@/lib/copy";
import { pct, rub, rubShort } from "@/lib/format";
import { monthlyGain } from "@/lib/gain";
import type { Answers, Niche, SimInput } from "@/lib/model";
import { cn } from "@/lib/utils";

const R = copy.result;
type Lever = keyof SimInput;
const SLIDER_MIN = 0;
const SLIDER_MAX = 100;
const SLIDER_STEP = 5;
const KEYS: Lever[] = ["repeat", "referral", "attach"];

export function Simulator({ answers, niche }: { answers: Answers; niche: Niche }) {
  const initial: SimInput = { repeat: answers.repeat, referral: answers.referral, attach: answers.attach };
  const [sim, setSim] = useState(initial);
  const gain = monthlyGain(answers, sim);
  const bench: Record<Lever, number> = {
    repeat: niche.repeatBench,
    referral: niche.referralBench,
    attach: niche.attachBench,
  };

  return (
    <section className="flex h-full flex-col">
      <p className="text-sm font-medium tracking-widest text-primary uppercase">{R.simKicker}</p>
      <h2 className="mt-2 text-2xl font-bold text-foreground lg:text-3xl">{R.simTitle}</h2>
      <div className="mt-6 flex flex-1 flex-col rounded-3xl border bg-card p-4">
        <div className="flex flex-col gap-3.5">
          {KEYS.map((k) => {
            const id = `lever-${k}`;
            return (
              <div key={k} className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor={id} className="min-w-0 text-foreground">
                    {R.levers[k]}
                  </label>
                  <span className="shrink-0 text-foreground tabular-nums">{pct(sim[k])}</span>
                </div>
                <input
                  id={id}
                  type="range"
                  min={SLIDER_MIN}
                  max={SLIDER_MAX}
                  step={SLIDER_STEP}
                  value={Math.round(sim[k] * 100)}
                  aria-valuetext={pct(sim[k])}
                  onChange={(e) => setSim((s) => ({ ...s, [k]: Number(e.target.value) / 100 }))}
                  className="w-full accent-primary"
                />
                <p className="text-xs text-muted-foreground">{R.benchmark(pct(bench[k]))}</p>
              </div>
            );
          })}
        </div>
        <div className="mt-auto flex items-end justify-between gap-4 border-t pt-3">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">{R.gainLabel}</p>
            <div aria-live="polite">
            <p
              className={cn(
                "text-3xl font-bold break-words tabular-nums",
                gain > 0 ? "text-primary" : "text-muted-foreground",
              )}
            >
              +{rub(gain)}
            </p>
            <p className="text-sm text-muted-foreground">
              {R.perMonth} · +{rubShort(gain * 12)} {R.perYear}
            </p>
            </div>
          </div>
          {gain > 0 && (
            <button
              type="button"
              onClick={() => setSim(initial)}
              className="shrink-0 text-sm text-primary hover:underline"
            >
              {R.reset}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
