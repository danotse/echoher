import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A labelled row inside a card, separated by a hairline (Duress / Privacy rows). */
export function Row({
  label,
  sub,
  value,
  muted = false,
  className,
}: {
  label: ReactNode;
  sub?: ReactNode;
  value?: ReactNode;
  /** Muted label + strong value (Privacy) instead of strong label + muted sub (Duress). */
  muted?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex min-h-14 items-center justify-between gap-4 border-b border-line py-4 last:border-b-0", className)}>
      <div className="min-w-0">
        <p className={muted ? "text-[15px] text-muted" : "text-base font-semibold text-fg"}>{label}</p>
        {sub ? <p className="mt-0.5 text-[15px] text-muted">{sub}</p> : null}
      </div>
      {value !== undefined ? <div className="shrink-0 text-right text-[15px] font-semibold">{value}</div> : null}
    </div>
  );
}
