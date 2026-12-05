import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "outline";
};

/** Full-width pill button: primary (orange gradient) or outline (orange border). */
export function Button({ variant = "primary", className, type = "button", ...rest }: Props) {
  return (
    <button
      type={type}
      className={cn(
        "flex min-h-[52px] w-full items-center justify-center rounded-full px-6 text-base font-semibold transition-opacity disabled:opacity-50",
        variant === "primary"
          ? "bg-accent-gradient text-on-accent"
          : "border-2 border-accent-ink bg-transparent text-accent-ink",
        className,
      )}
      {...rest}
    />
  );
}
