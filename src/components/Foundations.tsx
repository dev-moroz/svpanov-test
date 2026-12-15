"use client";

import { useState } from "react";
import { copy } from "@/lib/copy";
import { rubShort } from "@/lib/format";
import { mainLeak, type Leak } from "@/lib/model";
import { CATALOG_URL, TIPS } from "@/lib/tips";
import { cn } from "@/lib/utils";

const R = copy.result;

function Badge() {
  return (
    <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
      {R.mainLeak}
    </span>
  );
}

function HealthBar({ health, thick }: { health: number; thick?: boolean }) {
  return (
    <span className={cn("block overflow-hidden rounded-full bg-muted", thick ? "h-1.5" : "h-1")}>
      <span
        className="block h-full rounded-full bg-primary transition-[width] duration-700 motion-reduce:transition-none"
        style={{ width: `${Math.min(100, Math.max(0, health))}%` }}
      />
    </span>
  );
}

function LeakCard({ leak, main, open, onToggle }: { leak: Leak; main: boolean; open: boolean; onToggle: () => void }) {
  const tips = TIPS[leak.id];
  const healthy = leak.monthly === 0;
  const amount = healthy ? R.healthy : `−${rubShort(leak.monthly)}`;
  const amountTone = healthy ? "text-muted-foreground" : "text-primary";
  const panelId = `leak-${leak.id}`;

  if (!open) {
    return (
      <li className={cn("min-w-0 rounded-[18px] border bg-card", main ? "border-primary/60" : "hover:border-primary/40")}>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={false}
          className="flex h-full w-full flex-col gap-2 p-3.5 text-left transition-colors"
        >
          {main && (
            <span className="flex">
              <Badge />
            </span>
          )}
          <span className={cn("text-xl font-semibold tabular-nums", amountTone)}>{amount}</span>
          <span className="text-[13px] leading-tight font-medium break-words text-foreground">{leak.title}</span>
          <span className="line-clamp-2 text-xs leading-snug break-words text-muted-foreground">{leak.diagnosis}</span>
          <span className="mt-auto block pt-1">
            <HealthBar health={leak.health} />
          </span>
        </button>
      </li>
    );
  }

  return (
    <li className="order-first col-span-full min-w-0 rounded-[20px] border border-primary/60 bg-card p-5">
      <button type="button" onClick={onToggle} aria-expanded={true} aria-controls={panelId} className="w-full text-left">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="flex min-w-0 flex-wrap items-center gap-2 text-lg font-semibold text-foreground">
            {main && <Badge />}
            <span className="break-words">{leak.title}</span>
          </span>
          <span className={cn("text-xl font-semibold tabular-nums", amountTone)}>{amount}</span>
        </span>
        <span className="mt-3 block">
          <HealthBar health={leak.health} thick />
        </span>
        <span className="mt-2.5 block break-words text-muted-foreground">{leak.diagnosis}</span>
      </button>
      <div id={panelId} className="mt-5">
        <p className="text-xs tracking-widest text-muted-foreground uppercase">{R.weekActions}</p>
        <ul className="mt-2 grid gap-2 @[560px]:grid-cols-2 @[560px]:gap-x-6">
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
    </li>
  );
}

export function Foundations({ leaks }: { leaks: Leak[] }) {
  const main = mainLeak({ leaks });
  const [openId, setOpenId] = useState<string | null>(() => mainLeak({ leaks })?.id ?? null);
  const toggle = (id: string) => setOpenId((prev) => (prev === id ? null : id));
  return (
    <section>
      <p className="text-sm font-medium tracking-widest text-primary uppercase">{R.foundationsKicker}</p>
      <h2 className="mt-2 text-2xl font-bold text-foreground lg:text-3xl">{R.foundationsTitle}</h2>
      <div className="@container mt-6">
        <ul
          className={cn(
            "grid grid-cols-2 gap-3 @[560px]:grid-cols-3",
            openId ? "@[800px]:grid-cols-4" : "@[800px]:grid-cols-5",
          )}
        >
          {leaks.map((l) => (
            <LeakCard
              key={l.id}
              leak={l}
              main={l.id === main?.id}
              open={openId === l.id}
              onToggle={() => toggle(l.id)}
            />
          ))}
        </ul>
      </div>
    </section>
  );
}
