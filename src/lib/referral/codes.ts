"use client";

import { useSealedMap } from "@/lib/crypto/useSealedMap";

// Her referral codes, kept only on her phone and encrypted with her PIN-protected key
// (safety rule 2), so she can show a code to the service again. Never sent to the server.
export function useReferralCodes() {
  const { values, set } = useSealedMap("rc");
  return { codes: values, remember: set };
}
