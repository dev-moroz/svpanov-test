import { redirect } from "next/navigation";
import { ResultScreen } from "@/components/ResultScreen";
import { fromQuery } from "@/lib/query";

type SearchParams = Record<string, string | string[] | undefined>;

export default async function ResultPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string") params.set(key, value);
  }
  const answers = fromQuery(params);
  if (!answers) redirect("/");
  return <ResultScreen answers={answers} />;
}
