import { cn } from "@/lib/utils";

export const PIN_LENGTH = 4;

/** Four PIN dots: dark for her PIN, orange for the duress PIN. */
export function PinDots({
  filled = PIN_LENGTH,
  tone = "ink",
  className,
}: {
  filled?: number;
  tone?: "ink" | "accent";
  className?: string;
}) {
  return (
    <span aria-hidden className={cn("flex gap-1.5", className)}>
      {Array.from({ length: PIN_LENGTH }, (_, i) => (
        <span
          key={i}
          className={cn(
            "size-2.5 rounded-full",
            i < filled ? (tone === "ink" ? "bg-fg" : "bg-accent") : "border border-border-soft",
          )}
        />
      ))}
    </span>
  );
}
