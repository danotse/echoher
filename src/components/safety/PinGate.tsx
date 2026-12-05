"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useSpace } from "@/lib/crypto";

export const SETUP_PATH = "/kitchen/setup";
export const UNLOCK_PATH = "/kitchen/unlock";
const OPEN_PATHS = [SETUP_PATH, UNLOCK_PATH];

/**
 * Her PIN opens the safe space. First visit → setup; locked → unlock;
 * opened with the duress PIN → back to the plain calendar, never real data.
 */
export function PinGate({ children }: { children: ReactNode }) {
  const { status } = useSpace();
  const pathname = usePathname();
  const router = useRouter();
  const isOpenPath = OPEN_PATHS.includes(pathname);

  useEffect(() => {
    if (isOpenPath) return;
    if (status === "new") router.replace(SETUP_PATH);
    else if (status === "locked") router.replace(UNLOCK_PATH);
    else if (status === "duress") router.replace("/");
  }, [status, isOpenPath, router]);

  if (isOpenPath || status === "open") return <>{children}</>;
  return <div className="flex-1 bg-bg" />;
}
