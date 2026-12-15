import Link from "next/link";
import { copy } from "@/lib/copy";
import { analyze, type Answers } from "@/lib/model";
import { AiPlan } from "./AiPlan";
import { Foundations } from "./Foundations";
import { Hero } from "./Hero";
import { Simulator } from "./Simulator";

const R = copy.result;

export function ResultScreen({ answers }: { answers: Answers }) {
  const report = analyze(answers);
  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-9 px-4 py-8 lg:px-8 lg:py-12">
      <Hero report={report} />
      <div className="mb-3 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-stretch lg:gap-6">
        <div data-testid="main-column" className="flex min-w-0 flex-col">
          <Foundations leaks={report.leaks} />
        </div>
        <div data-testid="side-column" className="flex min-w-0 flex-col">
          <Simulator answers={answers} niche={report.niche} />
        </div>
      </div>
      <AiPlan answers={answers} total={report.total} />
      <section className="rounded-3xl border bg-card p-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold text-primary">
            {R.soon.badge}
          </span>
          <span className="text-sm text-muted-foreground">{R.soon.kicker}</span>
        </div>
        <p className="mt-3 text-xl font-medium text-foreground">{R.soon.title}</p>
        <p className="mt-2 text-muted-foreground">{R.soon.text}</p>
      </section>
      <footer className="flex flex-col items-center gap-4 text-center text-sm text-muted-foreground">
        <Link href="/" className="text-primary hover:underline">
          {R.restart}
        </Link>
        <p>{R.disclaimer}</p>
      </footer>
    </main>
  );
}
