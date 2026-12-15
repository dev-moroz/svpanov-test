import { copy } from "@/lib/copy";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col justify-center gap-4 bg-background px-6 py-16 sm:px-16">
      <p className="text-sm font-medium tracking-wide text-primary uppercase">
        {copy.home.eyebrow}
      </p>
      <h1 className="max-w-3xl text-4xl font-semibold text-foreground sm:text-6xl">
        {copy.home.title}
      </h1>
    </main>
  );
}
