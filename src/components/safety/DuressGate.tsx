"use client";

import type { ReactNode } from "react";
import { useSpace } from "@/lib/crypto";

/**
 * After the duress PIN, only `decoy` renders (an empty calendar). The real space,
 * its data and its secret entry stay unreachable until the app is reloaded and
 * unlocked with her real PIN.
 */
export function DuressGate({ children, decoy }: { children: ReactNode; decoy: ReactNode }) {
  const { status } = useSpace();
  return <>{status === "duress" ? decoy : children}</>;
}
