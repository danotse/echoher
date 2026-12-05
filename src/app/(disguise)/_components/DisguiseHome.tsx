"use client";

import { useSyncExternalStore } from "react";
import { readDisguise, subscribeDisguise, type DisguiseId } from "@/components/safety/disguise";
import { DuressGate } from "@/components/safety";
import { ethiopianDayOf } from "@/lib/ethiopian-date";
import { KenCalendar } from "./KenCalendar";
import { RecipesHome } from "./RecipesHome";

// The disguise lives only on her phone, so the server renders nothing until we know it:
// a recipes user never sees a flash of the calendar (or the other way round).
const getServerSnapshot = (): DisguiseId | null => null;

export function DisguiseHome() {
  const disguise = useSyncExternalStore(subscribeDisguise, readDisguise, getServerSnapshot);
  if (!disguise) return <div className="flex-1 bg-bg" />;
  // Her phone's clock, read in Addis Ababa time, so a cached page never shows a stale "today".
  const today = ethiopianDayOf(new Date());
  const Home = disguise === "recipes" ? RecipesHome : KenCalendar;
  return (
    <DuressGate decoy={<Home today={today} empty />}>
      <Home today={today} />
    </DuressGate>
  );
}
