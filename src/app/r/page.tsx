import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ResultScreen } from "@/components/ResultScreen";
import { copy } from "@/lib/copy";
import { rubShort } from "@/lib/format";
import { analyze, mainLeak } from "@/lib/model";
import { fromQuery, toQuery } from "@/lib/query";

type SearchParams = Record<string, string | string[] | undefined>;

// Only string values reach the parser; an array-valued param counts as missing.
const answersOf = (raw: SearchParams) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string") params.set(key, value);
  }
  return fromQuery(params);
};

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}): Promise<Metadata> {
  const answers = answersOf(await searchParams);
  if (!answers) return { title: copy.meta.title };

  const report = analyze(answers);
  const leak = mainLeak(report);
  const title = copy.meta.resultTitle(rubShort(report.total));
  const description = leak ? copy.meta.resultDescription(leak.title) : copy.meta.resultDescriptionHealthy;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [{ url: `/api/og?${toQuery(answers)}`, width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function ResultPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const answers = answersOf(await searchParams);
  if (!answers) redirect("/");
  return <ResultScreen answers={answers} />;
}
