"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { useEncryption, type Sealed } from "@/lib/crypto";
import { kvGet, kvSet } from "@/lib/crypto/store";
import { registerSensitiveState } from "@/components/safety/quick-exit";

// Her referral codes, kept only on her phone and encrypted with her PIN-protected key
// (safety rule 2), so she can show a code to the service again. Never sent to the server.

const KEY = "rc";
const codesSchema = z.record(z.string(), z.string());
type Codes = z.infer<typeof codesSchema>;

export function useReferralCodes() {
  const encryption = useEncryption();
  const [codes, setCodes] = useState<Codes>({});

  useEffect(() => {
    if (!encryption) return;
    let active = true;
    void kvGet<Sealed>(KEY)
      .then(async (sealed) => (sealed ? codesSchema.parse(await encryption.open(sealed)) : {}))
      .then((value) => active && setCodes(value))
      .catch(() => active && setCodes({}));
    const unregister = registerSensitiveState(() => {
      active = false;
      setCodes({});
    });
    return () => {
      active = false;
      unregister();
    };
  }, [encryption]);

  const remember = useCallback(
    async (referralId: string, code: string) => {
      if (!encryption) return;
      const sealed = await kvGet<Sealed>(KEY);
      const current = sealed ? codesSchema.parse(await encryption.open(sealed)) : {};
      const next = { ...current, [referralId]: code };
      await kvSet(KEY, await encryption.seal(next));
      setCodes(next);
    },
    [encryption],
  );

  return { codes, remember };
}
