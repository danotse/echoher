"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { readDisguise, subscribeDisguise, type DisguiseId } from "@/components/safety/disguise";
import { exitedToCalendar } from "@/components/safety/quick-exit";
import { useSpace } from "@/lib/crypto";
import { ethiopianDayOf } from "@/lib/ethiopian-date";
import { KenCalendar } from "./KenCalendar";
import { RecipesHome } from "./RecipesHome";
import { CalendarNote } from "./CalendarNote";
import { Welcome } from "./Welcome";

// The disguise lives only on her phone, so the server renders nothing until we know it:
// a recipes user never sees a flash of the calendar (or the other way round).
const getServerSnapshot = (): DisguiseId | null => null;

export function DisguiseHome() {
  const disguise = useSyncExternalStore(subscribeDisguise, readDisguise, getServerSnapshot);
  const { status } = useSpace();
  const router = useRouter();
  const [noteDate, setNoteDate] = useState<ReturnType<typeof ethiopianDayOf> | null>(null);
  if (!disguise || status === "loading") return <div className="flex-1 bg-bg" />;
  if (status === "new" && !exitedToCalendar()) return <Welcome />;

  // Read today from the device so an offline page never uses the build date.
  const today = ethiopianDayOf(new Date());
  if (status === "duress") return <KenCalendar today={today} empty />;
  if (status === "new") {
    return <KenCalendar today={today} onToday={() => router.replace("/kitchen/setup")} />;
  }
  // Devices that already chose Recipes keep it, with the same door (today → note sheet).
  return (
    <>
      {disguise === "recipes"
        ? <RecipesHome today={today} onToday={() => setNoteDate(today)} />
        : <KenCalendar today={today} onToday={() => setNoteDate(today)} />}
      {noteDate && <CalendarNote date={noteDate} onClose={() => setNoteDate(null)} />}
    </>
  );
}
