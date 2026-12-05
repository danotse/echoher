"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { PIN_LENGTH, PinDots } from "./PinDots";

// TODO(design): no frame for the PIN pad; built from RoundButton + PinDots.
type Props = {
  onComplete: (pin: string) => void;
  /** Accessible labels for the delete key and the dots. */
  deleteLabel: string;
  dotsLabel: string;
  tone?: "ink" | "accent";
  disabled?: boolean;
  /** Change this value to clear the entered digits (e.g. after a wrong PIN). */
  resetKey?: number;
};

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"] as const;

export function PinPad({ onComplete, deleteLabel, dotsLabel, tone = "ink", disabled = false, resetKey = 0 }: Props) {
  const [digits, setDigits] = useState("");

  // eslint-disable-next-line react-hooks/set-state-in-effect -- clearing input on an external reset signal
  useEffect(() => setDigits(""), [resetKey]);

  function press(key: string) {
    if (disabled) return;
    if (key === "del") {
      setDigits((d) => d.slice(0, -1));
      return;
    }
    if (digits.length >= PIN_LENGTH) return;
    const next = digits + key;
    setDigits(next);
    if (next.length === PIN_LENGTH) onComplete(next);
  }

  return (
    <div className="flex flex-col items-center gap-8">
      <div role="status" aria-label={`${dotsLabel} ${digits.length}/${PIN_LENGTH}`}>
        <PinDots filled={digits.length} tone={tone} className="gap-3 [&>span]:size-3.5" />
      </div>
      <div className="grid grid-cols-3 gap-4">
        {KEYS.map((key, i) =>
          key === "" ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              type="button"
              disabled={disabled}
              onClick={() => press(key)}
              aria-label={key === "del" ? deleteLabel : key}
              className={cn(
                "flex size-[72px] items-center justify-center rounded-full text-2xl text-fg disabled:opacity-50",
                key === "del" ? "bg-transparent" : "bg-surface",
              )}
            >
              {key === "del" ? <span aria-hidden>⌫</span> : key}
            </button>
          ),
        )}
      </div>
    </div>
  );
}
