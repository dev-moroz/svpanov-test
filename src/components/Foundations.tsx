"use client";

import { useState } from "react";
import { copy } from "@/lib/copy";
import { rubShort } from "@/lib/format";
import { mainLeak, type Leak } from "@/lib/model";
import { CATALOG_URL, TIPS } from "@/lib/tips";
import { cn } from "@/lib/utils";

const R = copy.result;

function LeakCard({ leak, main, open, onToggle }: { leak: Leak; main: boolean; open: boolean; onToggle: () => void }) {
  const tips = TIPS[leak.id];
  const healthy = leak.monthly === 0;
  const panelId = `leak-${leak.id}`;
  return (
    <li className={cn("overflow-hidden rounded-2xl border bg-card transition-colors", open && "border-primary/60")}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className="w-full min-w-0 p-4 text-left"
      >
        <span className="flex items-baseline justify-between gap-3">
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-medium text-foreground">
            {main && (
              <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                {R.mainLeak}
              </span>
            )}
            <span>{leak.title}</span>
          </span>
          <span className={cn("shrink-0 tabular-nums", healthy ? "text-muted-foreground" : "text-primary")}>
            {healthy ? R.healthy : `−${rubShort(leak.monthly)}`}
          </span>
        </span>
        <span className="mt-3 block h-2 overflow-hidden rounded-full bg-muted">
          <span
            className="block h-full rounded-full bg-primary transition-[width] duration-700 motion-reduce:transition-none"
            style={{ width: `${Math.min(100, Math.max(0, leak.health))}%` }}
          />
        </span>
        <span className="mt-2 block text-sm break-words text-muted-foreground">{leak.diagnosis}</span>
      </button>
      {open && (
        <div id={panelId} className="border-t px-4 pt-3 pb-4">
          <p className="text-sm tracking-wide text-muted-foreground uppercase">{R.weekActions}</p>
          <ul className="mt-2 flex flex-col gap-2">
            {tips.actions.map((a) => (
              <li key={a} className="flex gap-2 text-foreground">
                <span aria-hidden="true" className="text-primary">
                  →
                </span>
                <span className="min-w-0">{a}</span>
              </li>
            ))}
          </ul>
          <a
            href={CATALOG_URL}
            target="_blank"
            rel="noopener"
            className="mt-4 inline-block text-sm break-words text-primary hover:underline"
          >
            {R.solutionLink(tips.solution)}
          </a>
        </div>
      )}
    </li>
  );
}

export function Foundations({ leaks }: { leaks: Leak[] }) {
  const main = mainLeak({ leaks });
  const [open, setOpen] = useState<Set<string>>(() => new Set(leaks[0] ? [leaks[0].id] : []));
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  return (
    <section>
      <p className="text-sm font-medium tracking-widest text-primary uppercase">{R.foundationsKicker}</p>
      <h2 className="mt-2 text-2xl font-bold text-foreground lg:text-3xl">{R.foundationsTitle}</h2>
      <ul className="mt-6 flex flex-col gap-3">
        {leaks.map((l) => (
          <LeakCard key={l.id} leak={l} main={l.id === main?.id} open={open.has(l.id)} onToggle={() => toggle(l.id)} />
        ))}
      </ul>
    </section>
  );
}
