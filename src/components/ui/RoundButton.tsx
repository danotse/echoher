import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** White circular icon button (back, calendar arrows, keypad keys). */
export function RoundButton({ className, type = "button", ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={cn(
        "flex size-11 items-center justify-center rounded-full bg-surface text-lg text-fg",
        className,
      )}
      {...rest}
    />
  );
}
