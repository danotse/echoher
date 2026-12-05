import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones = {
  accent: "text-accent-eyebrow",
  purple: "text-purple",
  green: "text-green",
  slate: "text-slate",
  muted: "text-muted",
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
