// Class strings shared by the action buttons of the cards (AiPlan, ShareCard).
export const buttons = {
  primary:
    "rounded-2xl bg-primary px-6 py-3 font-semibold text-primary-foreground transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60 disabled:hover:brightness-100",
  secondary: "rounded-xl border px-4 py-2 text-sm font-medium text-foreground transition hover:border-primary/60",
  large: "px-8 py-4 text-base",
  /** Layout for a button whose label sits next to an icon */
  icon: "inline-flex items-center gap-2",
} as const;
