"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Share2 } from "lucide-react";
import { copy } from "@/lib/copy";
import { rubShort } from "@/lib/format";
import { buttons } from "@/lib/ui";

const S = copy.share;
const COPIED_MS = 2000;

export function ShareCard({ total }: { total: number }) {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const invite = S.invite(rubShort(total));
  const params = new URLSearchParams({ url: `${origin}/`, text: invite });
  const telegramHref = `https://t.me/share/url?${params.toString()}`;

  async function handleShare() {
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({
          title: copy.meta.title,
          text: invite,
          url: window.location.href,
        });
        return;
      }
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      return;
    }
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), COPIED_MS);
  }

  return (
    <section className="min-w-0 rounded-3xl border bg-card p-6">
      <div className="flex flex-wrap gap-3">
        <a
          href={telegramHref}
          target="_blank"
          rel="noopener noreferrer"
          className={`${buttons.icon} ${buttons.primary}`}
        >
          <Send aria-hidden className="size-4" />
          {S.telegram}
        </a>
        <button type="button" onClick={handleShare} className={`${buttons.icon} ${buttons.secondary}`}>
          <Share2 aria-hidden className="size-4" />
          {copied ? S.copied : S.native}
        </button>
      </div>
    </section>
  );
}
