"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { startSpace } from "@/lib/auth-space";
import { useSpace } from "@/lib/crypto";

export const SETUP_PATH = "/kitchen/setup";
export const UNLOCK_PATH = "/kitchen/unlock";
const OPEN_PATHS = [SETUP_PATH, UNLOCK_PATH];

/**
 * Her PIN opens the safe space. First visit → setup; locked → unlock;
 * opened with the duress PIN → back to the plain calendar, never real data.
 */
export function PinGate({ children }: { children: ReactNode }) {
  const { status, settings } = useSpace();
  const pathname = usePathname();
  const router = useRouter();
  const isOpenPath = OPEN_PATHS.includes(pathname);

  useEffect(() => {
    if (isOpenPath) return;
    if (status === "new") router.replace(SETUP_PATH);
    // Locked: back to the calendar. Her door is today's date (calendar note), never a PIN screen.
    else if (status === "locked") router.replace("/");
    else if (status === "duress") router.replace("/");
  }, [status, isOpenPath, router]);

  // First entry (and every later unlock): make sure the server knows her only by her handle
  // through an anonymous session. Best effort: offline, she still has everything on the phone.
  // A kept space is never re-created anonymously; she comes back with her phrase instead.
  const handle = status === "open" && settings && !settings.kept ? settings.handle : null;
  useEffect(() => {
    if (handle) void startSpace(handle);
  }, [handle]);

  if (isOpenPath || status === "open") return <>{children}</>;
  return <div className="flex-1 bg-bg" />;
}
