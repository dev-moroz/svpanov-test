"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Questionnaire } from "@/components/Questionnaire";
import { StartScreen } from "@/components/StartScreen";
import { copy } from "@/lib/copy";
import type { Answers } from "@/lib/model";
import { toQuery } from "@/lib/query";

const SCAN_MS = 1500;

type Phase = "intro" | "quiz" | "scanning";

export function XrayFlow() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("intro");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    router.prefetch("/r");
  }, [router]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const finish = (a: Answers) => {
    const url = "/r?" + toQuery(a);
    setPhase("scanning");
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      router.push(url);
      return;
    }
    timer.current = setTimeout(() => router.push(url), SCAN_MS);
  };

  if (phase === "intro") return <StartScreen onStart={() => setPhase("quiz")} />;
  if (phase === "quiz") return <Questionnaire onFinish={finish} />;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4">
      <span className="size-14 animate-pulse rounded-full border-4 border-primary motion-reduce:animate-none" aria-hidden="true" />
      <p aria-live="polite" className="text-lg text-foreground">
        {copy.quiz.scanning}
      </p>
    </main>
  );
}
