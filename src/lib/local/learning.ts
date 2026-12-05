"use client";

import Dexie from "dexie";
import { z } from "zod";
import { situationSchema } from "@/content/schema";
import { privateDb } from "./private-db";
import { usePrivateValue, type Encryption } from "./private-value";

export { usePrivateValue } from "./private-value";

const progressSchema = z.record(z.string(), z.enum(["started", "done"]));
type Progress = z.infer<typeof progressSchema>;

const selectedSituationSchema = situationSchema.nullable();

export function useLearningSituation() {
  const { value, write } = usePrivateValue("a", selectedSituationSchema);
  return {
    situation: value ?? null,
    selectSituation: write,
  };
}

async function updateProgress(encryption: Encryption, id: string, status: Progress[string]) {
  await privateDb.transaction("rw", privateDb.state, async () => {
    const previous = await privateDb.state.get("b");
    const progress = previous
      ? progressSchema.parse(await Dexie.waitFor(encryption.open(previous)))
      : {};
    if (progress[id] === status || progress[id] === "done") return;
    const next = await Dexie.waitFor(encryption.seal({ ...progress, [id]: status }));
    await privateDb.state.put(next, "b");
  });
}

export function useLessonProgress() {
  const { encryption, value } = usePrivateValue("b", progressSchema);
  return { encryption, progress: value };
}

export { updateProgress };
