"use client";

import { useEffect, useState } from "react";

let registering: Promise<ServiceWorkerRegistration> | undefined;

export function useLearningOffline() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let active = true;
    registering ??= navigator.serviceWorker.register("/sw.js").catch((error: unknown) => {
      registering = undefined;
      throw error;
    });
    void registering.then(() => navigator.serviceWorker.ready).then(async () => {
      const ready = (await caches.keys()).some((key) => key.startsWith("ken-pages-"));
      if (active) setReady(ready);
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  return ready;
}
