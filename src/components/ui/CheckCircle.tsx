import { cn } from "@/lib/utils";

/** Filled orange check, or an empty ring (Duress "when the duress PIN is used" list). */
export function CheckCircle({ checked, className }: { checked: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-full text-sm",
        checked ? "bg-accent text-on-accent" : "border-2 border-border-soft",
        className,
      )}
    >
      {checked ? "✓" : null}
    </span>
  );
}
