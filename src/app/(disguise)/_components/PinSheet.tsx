"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PinPad } from "@/components/ui";
import { useSpace } from "@/lib/crypto";

// The door: tapping today's date opens a plain PIN pad.
// Her PIN → home. Duress PIN → existing duress behavior (empty calendar + silent alert).
// Wrong PIN → the pad just closes; no error text.
// TODO(design): no frame for this sheet; built from PinPad in a bottom sheet.

// Silent brake on guesses: after 5 misses, entries are not tried for 30 s (doubling).
const FREE_TRIES = 5;
let misses = 0;
let waitUntil = 0;

export function PinSheet({ onClose }: { onClose: () => void }) {
  const t = useTranslations("disguise");
  const common = useTranslations("common");
  const { unlock } = useSpace();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  async function onPin(pin: string) {
    if (Date.now() < waitUntil) return onClose();
    setBusy(true);
    const result = await unlock(pin);
    setBusy(false);
    if (result === "open") {
      misses = 0;
      onClose();
      router.replace("/kitchen");
      return;
    }
    if (result === "wrong") {
      misses += 1;
      if (misses >= FREE_TRIES) waitUntil = Date.now() + 30_000 * 2 ** (misses - FREE_TRIES);
    }
    // Duress: the space switches to the empty calendar on its own. Wrong: just close.
    onClose();
  }

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label={t("pinLabel")}
      className="fixed inset-x-0 bottom-0 top-auto m-auto w-full max-w-[430px] rounded-t-card bg-surface px-5 pb-6 pt-8 text-fg backdrop:bg-fg/35"
    >
      <PinPad onComplete={onPin} disabled={busy} deleteLabel={common("deleteDigit")} dotsLabel={common("pinDots")} />
      <button type="button" disabled={busy} onClick={onClose} className="mx-auto mt-4 block min-h-11 px-4 text-base text-muted">
        {common("cancel")}
      </button>
    </dialog>
  );
}
