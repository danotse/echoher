"use client";

import Dexie, { liveQuery, type Table } from "dexie";
import { useEffect, useState } from "react";
import { z } from "zod";
import { registerSensitiveState } from "@/components/safety/quick-exit";
import { situationSchema, type Situation } from "@/content/schema";
import { useEncryption, type Sealed } from "@/lib/crypto";

type Encryption = NonNullable<ReturnType<typeof useEncryption>>;
type Slot = "a" | "b";
const db = new Dexie("ken-local") as Dexie & { state: Table<Sealed, Slot> };
db.version(1).stores({ state: "" });

const progressSchema = z.record(z.string(), z.enum(["started", "done"]));
type Progress = z.infer<typeof progressSchema>;

function usePrivateValue<T>(slot: Slot, schema: z.ZodType<T>) {
  const encryption = useEncryption();
  const [snapshot, setSnapshot] = useState<{ key: CryptoKey; value: T } | null>(null);

  useEffect(() => {
    if (!encryption) return;
    let active = true;
    let revision = 0;
    const subscription = liveQuery(() => db.state.get(slot)).subscribe({
      next: (record) => {
        const version = ++revision;
        if (!record) {
          if (active) setSnapshot(null);
          return;
        }
        void encryption.open(record).then(
          (value) => {
            const result = schema.safeParse(value);
            if (active && version === revision) {
              setSnapshot(result.success ? { key: encryption.key, value: result.data } : null);
            }
          },
          () => { if (active && version === revision) setSnapshot(null); },
        );
      },
      error: () => { if (active) setSnapshot(null); },
    });
    const unregister = registerSensitiveState(() => {
      active = false;
      setSnapshot(null);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
      unregister();
    };
  }, [encryption, schema, slot]);

  return {
    encryption,
    value: snapshot && snapshot.key === encryption?.key ? snapshot.value : undefined,
  };
}

const selectedSituationSchema = situationSchema.nullable();

export function useLearningSituation() {
  const { encryption, value } = usePrivateValue("a", selectedSituationSchema);
  return {
    situation: value ?? null,
    async selectSituation(situation: Situation | null) {
      if (!encryption) throw new Error("Space is locked");
      await db.state.put(await encryption.seal(selectedSituationSchema.parse(situation)), "a");
    },
  };
}

async function updateProgress(encryption: Encryption, id: string, status: Progress[string]) {
  await db.transaction("rw", db.state, async () => {
    const previous = await db.state.get("b");
    const progress = previous
      ? progressSchema.parse(await Dexie.waitFor(encryption.open(previous)))
      : {};
    if (progress[id] === status || progress[id] === "done") return;
    const next = await Dexie.waitFor(encryption.seal({ ...progress, [id]: status }));
    await db.state.put(next, "b");
  });
}

export function useLessonProgress() {
  const { encryption, value } = usePrivateValue("b", progressSchema);
  return { encryption, progress: value };
}

export { updateProgress };
