import { copy } from "@/lib/copy";
import { pct, rub, rubShort } from "@/lib/format";
import type { Report } from "@/lib/model";

const R = copy.result;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-[22px] font-semibold text-foreground tabular-nums lg:text-[26px]">{value}</dd>
    </div>
  );
}

export function Hero({ report }: { report: Report }) {
  // Guard against division by zero for empty revenue
  const share = report.total / Math.max(report.revenue, 1);
  return (
    <section
      data-testid="hero"
      className="flex flex-col gap-6 rounded-3xl border border-primary/25 bg-[radial-gradient(130%_150%_at_0%_0%,color-mix(in_oklab,var(--primary)_13%,transparent),color-mix(in_oklab,var(--primary)_3%,transparent)_55%,transparent_80%)] p-6 lg:flex-row lg:items-center lg:justify-between lg:gap-12"
    >
      <div className="min-w-0">
        <p className="text-xs font-medium tracking-widest text-primary uppercase">
          <span aria-hidden="true">{report.niche.emoji}</span> <span>{report.niche.title}</span>
        </p>
        <h1 className="mt-2 flex flex-col">
          <span className="text-xl text-muted-foreground">{R.heroLead}</span>
          <span className="mt-0.5 flex flex-wrap items-baseline gap-x-3 text-[52px] leading-none font-bold break-words text-foreground tabular-nums lg:text-[80px]">
            {rub(report.total)}
            <span className="text-xl font-normal text-muted-foreground">{R.heroUnit}</span>
          </span>
        </h1>
      </div>
      <dl className="flex flex-wrap gap-x-10 gap-y-5">
        <Stat label={R.yearLabel} value={rubShort(report.total * 12)} />
        <Stat label={R.shareLabel} value={`+${pct(share)}`} />
      </dl>
    </section>
  );
}
