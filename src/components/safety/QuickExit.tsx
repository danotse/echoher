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

/** Visible exit control + Esc key + triple tap anywhere. Render once per survivor layout. */
export function QuickExit() {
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

  // TODO(design): match the exit control from the survivor screens in docs/design/.
  return (
    <button
      type="button"
      onClick={quickExit}
      className="fixed right-4 top-4 z-50 min-h-11 min-w-11 rounded-full border border-border bg-surface px-4 text-fg"
    >
      {t("exit")}
    </button>
  );
}
