import { ArrowRight } from "lucide-react";
import { copy } from "@/lib/copy";
import { FOUNDATIONS, type FoundationId } from "@/lib/model";

const PREVIEW_WIDTHS: Record<FoundationId, string> = {
  unique: "88%",
  product: "64%",
  experience: "47%",
  care: "33%",
  referral: "21%",
};

export function StartScreen({ onStart }: { onStart: () => void }) {
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-6xl items-center gap-12 px-4 py-10 lg:grid-cols-2 lg:px-8">
      <div aria-hidden="true" className="hidden flex-col gap-5 rounded-3xl border bg-card p-8 lg:order-last lg:flex">
        <p className="text-4xl font-bold text-primary tabular-nums">{copy.start.previewTotal}</p>
        <p className="text-sm text-muted-foreground">{copy.start.previewCaption}</p>
        <ul className="flex flex-col gap-4">
          {(Object.keys(FOUNDATIONS) as FoundationId[]).map((id) => (
            <li key={id} className="flex flex-col gap-1.5">
              <span className="text-sm text-foreground">{FOUNDATIONS[id].title}</span>
              <span className="h-2 rounded-full bg-muted">
                <span className="block h-full rounded-full bg-primary" style={{ width: PREVIEW_WIDTHS[id] }} />
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-6">
        <p className="text-sm font-medium tracking-widest text-primary uppercase">{copy.start.eyebrow}</p>
        <h1 className="text-4xl leading-tight font-bold text-foreground lg:text-6xl">{copy.start.title}</h1>
        <p className="text-base text-muted-foreground lg:text-lg">{copy.start.subline}</p>
        <button
          type="button"
          onClick={onStart}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-4 text-lg font-semibold text-primary-foreground transition hover:brightness-110 active:scale-[0.99] lg:w-fit"
        >
          {copy.start.cta}
          <ArrowRight className="size-5" aria-hidden="true" />
        </button>
      </div>

    </main>
  );
}
