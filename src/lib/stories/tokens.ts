"use client";

import { useSealedMap } from "@/lib/crypto/useSealedMap";

// One-time delete tokens for her stories, only on her phone (encrypted). Losing the phone or
// wiping the space means she can no longer delete them, by design: nothing else links them to her.
export function useStoryTokens() {
  const { values, ready, set, remove } = useSealedMap("st");
  return { tokens: values, ready, remember: set, forget: remove };
}
