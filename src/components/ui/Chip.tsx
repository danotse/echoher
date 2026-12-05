import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean };

/** Choice chip, as in "What's happening?" on the home screen. */
export function Chip({ selected = false, className, type = "button", ...rest }: Props) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cn(
        "min-h-11 rounded-full border px-4 text-base",
        selected ? "border-accent bg-accent text-on-accent" : "border-border bg-surface text-fg",
        className,
      )}
      {...rest}
    />
  );
}
