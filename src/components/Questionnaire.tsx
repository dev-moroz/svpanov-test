"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { copy } from "@/lib/copy";
import { getNiche, NICHES, type Answers, type Level, type NicheId } from "@/lib/model";
import { CHECK_RANGE, CLIENTS_RANGE } from "@/lib/query";
import { FRACTION_CHIPS, FRACTION_SCALE, scaleChips, STEP_COUNT, STEPS, type StepId } from "@/lib/quiz";

type FieldId = "clients" | "check" | "repeat" | "referral" | "attach";
type Drafts = Record<FieldId, string>;

const FRACTION_RANGE = [0, FRACTION_SCALE] as const;
const FRACTION_DEFAULTS = { repeat: "3", referral: "1", attach: "1" };
const LEVELS: Level[] = [0, 1, 2];

const isValid = (raw: string, [lo, hi]: readonly [number, number]) =>
  /^\d+$/.test(raw) && Number(raw) >= lo && Number(raw) <= hi;

const RANGES: Record<FieldId, readonly [number, number]> = {
  clients: CLIENTS_RANGE,
  check: CHECK_RANGE,
  repeat: FRACTION_RANGE,
  referral: FRACTION_RANGE,
  attach: FRACTION_RANGE,
};

const btn = "rounded-2xl border px-4 py-3 lg:px-5 lg:py-4 lg:text-lg text-left transition hover:border-primary";

const stepCopy: Record<StepId, { title: string; hint?: string }> = copy.quiz.steps;

function Title({ id, title, hint }: { id: string; title: string; hint?: string }) {
  return (
    <div className="flex flex-col gap-2">
      <h2 id={id} className="text-2xl lg:text-3xl font-semibold text-foreground">{title}</h2>
      {hint && <p className="text-sm lg:text-base text-muted-foreground">{hint}</p>}
    </div>
  );
}

function NumberStep({
  value,
  onChange,
  chips,
  suffix,
  valid,
  labelledBy,
}: {
  value: string;
  onChange: (v: string) => void;
  chips: number[];
  suffix?: string;
  valid: boolean;
  labelledBy: string;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <input
          type="text"
          inputMode="numeric"
          aria-labelledby={labelledBy}
          autoFocus
          value={value}
          onChange={(e) => onChange(e.target.value.trim())}
          aria-invalid={!valid}
          className="min-w-0 flex-1 rounded-2xl border bg-card px-4 py-3 text-2xl lg:py-4 lg:text-3xl font-semibold text-foreground tabular-nums outline-none focus:border-primary aria-invalid:border-destructive"
        />
        {suffix && <span className="text-muted-foreground">{suffix}</span>}
      </div>
      <div className="flex flex-wrap gap-2">
        {chips.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onChange(String(c))}
            className={`rounded-full border px-4 py-2 text-sm lg:px-5 lg:py-2.5 lg:text-base tabular-nums transition hover:border-primary ${
              Number(value) === c && value !== "" ? "border-primary text-primary" : "text-foreground"
            }`}
          >
            {c.toLocaleString("ru-RU")}
          </button>
        ))}
      </div>
    </div>
  );
}

function Options({
  options,
  selected,
  onPick,
}: {
  options: readonly string[];
  selected?: Level;
  onPick: (level: Level) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {LEVELS.map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={selected === l}
          onClick={() => onPick(l)}
          className={`${btn} bg-card text-foreground ${selected === l ? "border-primary" : ""}`}
        >
          {options[l]}
        </button>
      ))}
    </div>
  );
}

export function Questionnaire({ onFinish }: { onFinish: (a: Answers) => void }) {
  const [step, setStep] = useState(0);
  const [niche, setNiche] = useState<NicheId | null>(null);
  const [drafts, setDrafts] = useState<Drafts>({
    clients: "",
    check: "",
    ...FRACTION_DEFAULTS,
  });
  const [price, setPrice] = useState<Level | undefined>();
  const [care, setCare] = useState<Level | undefined>();

  const pickNiche = (id: NicheId) => {
    if (id !== niche) {
      const { clients, check } = getNiche(id).defaults;
      setNiche(id);
      setDrafts((d) => ({ ...d, clients: String(clients), check: String(check) }));
    }
    setStep(1);
  };

  const finish = (careLevel: Level) => {
    setCare(careLevel);
    const frac = (f: FieldId) => Number(drafts[f]) / FRACTION_SCALE;
    onFinish({
      niche: niche ?? "other",
      clients: Number(drafts.clients),
      check: Number(drafts.check),
      repeat: frac("repeat"),
      referral: frac("referral"),
      attach: frac("attach"),
      price: price ?? 1,
      care: careLevel,
    });
  };

  const key = STEPS[step];
  const fieldId = key in RANGES ? (key as FieldId) : null;
  const valid = fieldId ? isValid(drafts[fieldId], RANGES[fieldId]) : false;
  const { title, hint } = stepCopy[key];
  const defaults = niche ? getNiche(niche).defaults : null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (valid) setStep(step + 1);
  };

  let body: ReactNode;
  if (fieldId) {
    const isMoney = fieldId === "check";
    const isCount = fieldId === "clients";
    body = (
      <NumberStep
        value={drafts[fieldId]}
        onChange={(v) => setDrafts((d) => ({ ...d, [fieldId]: v }))}
        chips={isCount ? scaleChips(defaults?.clients ?? 1, 1) : isMoney ? scaleChips(defaults?.check ?? 50, 50) : FRACTION_CHIPS}
        suffix={isMoney ? copy.quiz.currency : isCount ? undefined : copy.quiz.outOf}
        valid={valid || drafts[fieldId] === ""}
        labelledBy={`step-${key}`}
      />
    );
  } else if (key === "niche") {
    body = (
      <div className="grid grid-cols-2 gap-3">
        {NICHES.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => pickNiche(n.id)}
            className={`${btn} flex flex-col gap-2 text-foreground ${n.id === niche ? "border-primary" : ""}`}
          >
            <span className="text-2xl" aria-hidden="true">
              {n.emoji}
            </span>
            <span className="text-sm lg:text-base leading-tight font-medium">{n.title}</span>
          </button>
        ))}
      </div>
    );
  } else if (key === "price") {
    body = (
      <Options
        options={copy.quiz.price.options}
        selected={price}
        onPick={(l) => {
          setPrice(l);
          setStep(step + 1);
        }}
      />
    );
  } else {
    body = <Options options={copy.quiz.care.options} selected={care} onPick={finish} />;
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[720px] lg:gap-10 lg:py-10 flex-col gap-8 px-4 py-6">
      <div className="flex items-center gap-3">
        {step > 0 ? (
          <button
            type="button"
            onClick={() => setStep(step - 1)}
            className="flex items-center gap-1 rounded-full py-2 pr-3 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {copy.quiz.back}
          </button>
        ) : null}
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${((step + 1) / STEP_COUNT) * 100}%` }} />
        </div>
        <span className="text-sm text-muted-foreground tabular-nums">{copy.quiz.progress(step + 1, STEP_COUNT)}</span>
      </div>

      <form className="flex flex-1 flex-col gap-8" onSubmit={submit}>
        <section className="flex flex-1 flex-col gap-6">
          <Title id={`step-${key}`} title={title} hint={hint} />
          {body}
        </section>

      {fieldId && (
        <button
          type="submit"
          disabled={!valid}
          className="w-full rounded-2xl bg-primary py-4 text-lg font-semibold text-primary-foreground transition hover:brightness-110 disabled:opacity-40"
        >
          {copy.quiz.next}
        </button>
      )}
      </form>
    </main>
  );
}
