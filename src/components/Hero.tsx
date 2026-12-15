import { copy } from "@/lib/copy";
import { pct, rub, rubShort } from "@/lib/format";
import type { Report } from "@/lib/model";

const R = copy.result;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-2xl border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-medium text-foreground tabular-nums">{value}</p>
    </div>
  );
}

export function Hero({ report }: { report: Report }) {
  // Guard against division by zero for empty revenue
  const share = report.total / Math.max(report.revenue, 1);
  return (
    <section className="flex flex-col">
      <p className="text-sm font-medium tracking-widest text-primary uppercase">
        <span aria-hidden="true">{report.niche.emoji}</span> <span>{report.niche.title}</span>
      </p>
      <h1 className="mt-4 flex flex-col">
        <span className="text-lg text-muted-foreground">{R.heroLead}</span>
        <span className="mt-1 text-5xl font-bold break-words text-foreground tabular-nums lg:text-6xl">
          {rub(report.total)}
        </span>
        <span className="mt-1 text-lg text-muted-foreground">{R.heroUnit}</span>
      </h1>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <Stat label={R.yearLabel} value={rubShort(report.total * 12)} />
        <Stat label={R.shareLabel} value={`+${pct(share)}`} />
      </div>
    </section>
  );
}
