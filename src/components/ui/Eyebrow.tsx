import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones = {
  accent: "text-accent-eyebrow",
  purple: "text-purple",
  green: "text-green",
  slate: "text-slate",
  muted: "text-muted",
  honey: "text-honey-ink",
  "accent-ink": "text-accent-ink",
  "on-ink": "text-on-ink-eyebrow",
  "on-accent": "text-on-accent",
} as const;

export function Eyebrow({
  tone = "accent",
  className,
  children,
}: {
  tone?: keyof typeof tones;
  className?: string;
  children: ReactNode;
}) {
  return (
    <p className={cn("text-xs font-semibold uppercase tracking-[0.14em]", tones[tone], className)}>
      {children}
    </p>
  );
}
