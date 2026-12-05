"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { registerSensitiveState } from "@/components/safety/quick-exit";
import { useEncryption } from "./SpaceProvider";
import type { Sealed } from "./keys";
import { kvGet, kvSet } from "./store";

// A small id → secret map kept only on her phone, encrypted with her PIN-protected key
// (safety rule 2): referral codes, story delete tokens. Never sent to the server as a whole.

const mapSchema = z.record(z.string(), z.string());
type SealedMap = z.infer<typeof mapSchema>;

export function useSealedMap(key: string) {
  const encryption = useEncryption();
  const [values, setValues] = useState<SealedMap>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!encryption) return;
    let active = true;
    void kvGet<Sealed>(key)
      .then(async (sealed) => (sealed ? mapSchema.parse(await encryption.open(sealed)) : {}))
      .catch(() => ({}))
      .then((value) => {
        if (!active) return;
        setValues(value);
        setReady(true);
      });
    const unregister = registerSensitiveState(() => {
      active = false;
      setValues({});
    });
    return () => {
      active = false;
      unregister();
    };
  }, [encryption, key]);

  const update = useCallback(
    async (change: (current: SealedMap) => SealedMap) => {
      if (!encryption) return;
      const sealed = await kvGet<Sealed>(key);
      const current = sealed ? mapSchema.parse(await encryption.open(sealed)) : {};
      const next = change(current);
      await kvSet(key, await encryption.seal(next));
      setValues(next);
    },
    [encryption, key],
  );

  const set = useCallback((id: string, value: string) => update((c) => ({ ...c, [id]: value })), [update]);
  const remove = useCallback(
    (id: string) =>
      update((c) => Object.fromEntries(Object.entries(c).filter(([k]) => k !== id))),
    [update],
  );

  return { values, ready, set, remove };
}
