"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { quickExit } from "./quick-exit";

const TRIPLE_TAP_WINDOW_MS = 600;

// Triple-click selects text in fields, so taps inside editable elements don't count.
function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target.closest("input, textarea, select") !== null;
}

/**
 * Visible "Exit" pill + Esc key + triple tap anywhere. Render once per survivor layout.
 * Sits where the designs put Exit: top-right of the hero card. `pill={false}` keeps Esc and
 * triple tap for a screen that renders its own visible exit control (helper "End & wipe").
 */
export function QuickExit({ pill = true }: { pill?: boolean }) {
  const t = useTranslations("common");

  useEffect(() => {
    let taps: number[] = [];

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") quickExit();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (isEditable(event.target)) return;
      const now = event.timeStamp;
      taps = [...taps.filter((ts) => now - ts < TRIPLE_TAP_WINDOW_MS), now];
      if (taps.length >= 3) quickExit();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  if (!pill) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[var(--exit-top,40px)] z-50 mx-auto flex max-w-[430px] justify-end px-9 md:max-w-[720px] md:px-11 lg:max-w-[1040px]">
      <button
        type="button"
        onClick={quickExit}
        className="pointer-events-auto flex h-10 items-center rounded-full bg-surface px-4 text-base font-semibold text-accent-ink"
      >
        {t("exit")}
      </button>
    </div>
  );
}
