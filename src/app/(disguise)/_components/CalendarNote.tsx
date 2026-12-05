"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { Button } from "@/components/ui";
import { registerSensitiveState } from "@/components/safety/quick-exit";
import { useSpace } from "@/lib/crypto";
import { open, seal, type Sealed } from "@/lib/crypto/keys";
import { randomBytes } from "@/lib/crypto/encoding";
import { kvGet, kvSet } from "@/lib/crypto/store";
import type { EthiopianDate } from "@/lib/ethiopian-date";

const noteText = z.string().max(500);

// Disguise notes can be read while locked. They use a separate, nonextractable
// device key and never use the keys or storage slots for her private space.
type LocalNote = { key: CryptoKey; sealed: Sealed };

async function saveNote(id: string, text: string) {
  const key = await crypto.subtle.importKey("raw", randomBytes(32), "AES-GCM", false, ["encrypt", "decrypt"]);
  await kvSet(id, { key, sealed: await seal(key, text) } satisfies LocalNote);
}

// Silent brake on PIN guesses through the note sheet: after 5 misses, 4-digit entries are not
// tried for 30 s (doubling each time). Nothing on screen changes; it just closes like a note.
const FREE_TRIES = 5;
let misses = 0;
let waitUntil = 0;

// TODO(design): no frame for this screen.
export function CalendarNote({ date, onClose }: { date: EthiopianDate; onClose: () => void }) {
  const t = useTranslations("disguise");
  const common = useTranslations("common");
  const months = common.raw("calendar.months") as string[];
  const { unlock } = useSpace();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const edited = useRef(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const id = `cal.${date.year}.${date.month}.${date.day}`;

  useEffect(() => {
    dialog.current?.showModal();
    return registerSensitiveState(() => setText(""));
  }, []);

  useEffect(() => {
    let active = true;
    void kvGet<LocalNote>(id).then(async (record) => {
      if (!record) return;
      const value = noteText.parse(await open(record.key, record.sealed));
      if (active && !edited.current) setText(value);
    }).catch(() => {});
    return () => { active = false; };
  }, [id]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = noteText.safeParse(text);
    if (busy || !value.success) return;
    setBusy(true);
    try {
      if (/^\d{4}$/.test(value.data)) {
        if (Date.now() >= waitUntil) {
          const result = await unlock(value.data);
          if (result !== "wrong") {
            misses = 0;
            onClose();
            if (result === "open") router.replace("/kitchen");
            return;
          }
          misses += 1;
          if (misses >= FREE_TRIES) waitUntil = Date.now() + 30_000 * 2 ** (misses - FREE_TRIES);
        }
        // A wrong 4-digit entry is never saved: a near-miss of her PIN must not sit in a note.
        onClose();
        return;
      }
      await saveNote(id, value.data);
      onClose();
    } catch {
      // Leave the entry available for a retry if local storage is unavailable.
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} onClose={onClose}
      onCancel={(event) => { if (busy) event.preventDefault(); }}
      aria-labelledby="calendar-note-title"
      className="fixed inset-x-0 bottom-0 top-auto m-auto w-full max-w-[430px] rounded-t-card bg-surface p-5 text-fg backdrop:bg-fg/35">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <h2 id="calendar-note-title" className="font-serif text-2xl">
          {t("note.title", { month: months[date.month - 1], day: date.day, year: date.year })}
        </h2>
        <input type="text" aria-label={t("note.input")} value={text} onChange={(event) => { edited.current = true; setText(event.target.value); }}
          disabled={busy} maxLength={500} autoComplete="off" autoCapitalize="off" spellCheck={false}
          className="min-h-12 rounded-xl bg-sunken px-4 text-base" />
        <div className="flex items-center justify-between gap-3">
          <button type="button" disabled={busy} onClick={onClose} className="min-h-11 px-2 text-sm text-muted">
            {common("cancel")}
          </button>
          <Button type="submit" disabled={busy} className="w-auto bg-fg bg-none text-surface">{t("note.save")}</Button>
        </div>
      </form>
    </dialog>
  );
}
