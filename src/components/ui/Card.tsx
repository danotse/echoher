import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Glow = "accent" | "purple" | "green" | "slate" | "honey";

const glowColor: Record<Glow, string> = {
  accent: "var(--color-accent-soft)",
  purple: "var(--color-purple-soft)",
  green: "var(--color-green-soft)",
  slate: "var(--color-slate-soft)",
  honey: "var(--color-honey)",
};

type Props = HTMLAttributes<HTMLElement> & {
  tone?: "hero" | "plain";
  /** Soft colored glow in the top-right corner, as on the designed cards. */
  glow?: Glow;
  as?: "section" | "div";
};

export function Card({ tone = "plain", glow, as: Tag = "section", className, children, ...rest }: Props) {
  return (
    <Tag
      className={cn(
        "relative overflow-hidden rounded-card p-5",
        tone === "hero" ? "bg-hero" : "bg-surface",
        className,
      )}
      {...rest}
    >
      {glow ? (
        <span
          aria-hidden
          className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full"
          style={{ background: `radial-gradient(circle, ${glowColor[glow]} 0%, transparent 70%)` }}
        />
      ) : null}
      <div className="relative">{children}</div>
    </Tag>
  );
}
