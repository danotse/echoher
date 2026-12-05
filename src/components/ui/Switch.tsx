import { cn } from "@/lib/utils";

/** On/off toggle from the referral card (Referral.dc.html): orange on, warm grey off. */
export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange?: (checked: boolean) => void;
  /** Accessible name; the visible label sits in the row next to it. */
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      // 44px tap target around the 48×28 track.
      className="-my-2 flex min-h-11 items-center disabled:cursor-not-allowed"
    >
      <span
        aria-hidden
        className={cn(
          "flex h-7 w-12 items-center rounded-full p-[3px] transition-colors",
          checked ? "bg-accent" : "bg-border-soft",
        )}
      >
        <span
          className={cn(
            "size-[22px] rounded-full bg-surface transition-transform",
            checked ? "translate-x-5" : "translate-x-0",
          )}
        />
      </span>
    </button>
  );
}
