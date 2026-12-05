"use client";

import Dexie, { liveQuery } from "dexie";
import { useEffect, useRef, useState } from "react";
import type { z } from "zod";
import { registerSensitiveState } from "@/components/safety/quick-exit";
import { useEncryption } from "@/lib/crypto";
import { privateDb, type PrivateSlot } from "./private-db";

export type Encryption = NonNullable<ReturnType<typeof useEncryption>>;
export type Access = { encryption: Encryption; ensureOpen(): void };

export async function readValue<T>(slot: PrivateSlot, schema: z.ZodType<T>, access: Access) {
  access.ensureOpen();
  const record = await privateDb.state.get(slot);
  const value = record ? schema.parse(await Dexie.waitFor(access.encryption.open(record))) : undefined;
  access.ensureOpen();
  return value;
}

export async function saveValue<T>(slot: PrivateSlot, schema: z.ZodType<T>, access: Access, value: T) {
  access.ensureOpen();
  const record = await Dexie.waitFor(access.encryption.seal(schema.parse(value)));
  access.ensureOpen();
  await privateDb.state.put(record, slot);
}

export function usePrivateValue<T>(slot: PrivateSlot, schema: z.ZodType<T>) {
  const encryption = useEncryption();
  const access = useRef<Access | null>(null);
  const [snapshot, setSnapshot] = useState<{ key: CryptoKey; value?: T; failed?: true } | null>(null);

  useEffect(() => {
    if (!encryption) return;
    let active = true;
    let revision = 0;
    access.current = {
      encryption,
      ensureOpen() { if (!active) throw new Error("Space is locked"); },
    };

    const subscription = liveQuery(() => privateDb.state.get(slot)).subscribe({
      next: (record) => {
        const version = ++revision;
        if (!record) {
          if (active) setSnapshot({ key: encryption.key });
          return;
        }
        void encryption.open(record).then(
          (value) => {
            const parsed = schema.safeParse(value);
            if (active && version === revision) {
              setSnapshot(parsed.success ? { key: encryption.key, value: parsed.data } : { key: encryption.key, failed: true });
            }
          },
          () => { if (active && version === revision) setSnapshot({ key: encryption.key, failed: true }); },
        );
      },
      error: () => { if (active) setSnapshot({ key: encryption.key, failed: true }); },
    });
    const clear = () => {
      active = false;
      access.current = null;
    };
    const unregister = registerSensitiveState(() => {
      clear();
      subscription.unsubscribe();
      setSnapshot(null);
    });
    return () => {
      clear();
      subscription.unsubscribe();
      unregister();
    };
  }, [encryption, schema, slot]);

  function unlocked() {
    const current = access.current;
    if (!current || current.encryption !== encryption) throw new Error("Space is locked");
    current.ensureOpen();
    return current;
  }

  const visible = snapshot?.key === encryption?.key ? snapshot : null;
  return {
    encryption,
    ready: Boolean(visible && !visible.failed),
    failed: Boolean(visible?.failed),
    value: visible?.value,
    unlocked,
    async write(value: T) {
      const current = unlocked();
      await privateDb.transaction("rw", privateDb.state, () => saveValue(slot, schema, current, value));
    },
    async update(change: (previous: T | undefined) => T) {
      const current = unlocked();
      await privateDb.transaction("rw", privateDb.state, async () => {
        const previous = await readValue(slot, schema, current);
        await saveValue(slot, schema, current, change(previous));
      });
    },
  };
}
