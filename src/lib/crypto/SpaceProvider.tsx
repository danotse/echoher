"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { registerSensitiveState } from "@/components/safety/quick-exit";
import type { SituationChoiceId } from "@/lib/situation";
import {
  dummyDerive,
  generateDataKey,
  matchesDuress,
  open,
  seal,
  sealDuressMarker,
  unwrapDataKey,
  wrapDataKey,
  type PinRecord,
  type Sealed,
} from "./keys";
import { hasStore, kvGet, kvSet, kvDelete, wipeDevice } from "./store";

// Her private space on this phone. Nothing here is ever sent to the server (safety rule 2).

export type TrustedContact = { name: string; phone: string };

export type SpaceSettings = {
  /** Generated anonymous name, e.g. her-7c1a. */
  handle: string;
  /** Answer to "Are you 18 or older?" (safety rule 14). */
  adult: boolean;
  /** Simulated "also alert my sister": stored only here, nothing is ever sent. */
  alertContact: boolean;
  trustedContact: TrustedContact | null;
  /** "What's happening?" choice on the home screen (lib/situation.ts); null = not chosen. */
  situation?: SituationChoiceId | null;
  /** True once she has a recovery phrase ("Keep my space"). */
  kept: boolean;
  /** When the space was last locked (ms since epoch). */
  lockedAt: number | null;
};

export type SpaceStatus = "loading" | "new" | "locked" | "open" | "duress";
export type UnlockResult = "open" | "duress" | "wrong";

type SpaceContextValue = {
  status: SpaceStatus;
  settings: SpaceSettings | null;
  hasDuressPin: boolean;
  /** AES-GCM data key for on-device encryption (owner B: vault, plan, savings, progress). */
  key: CryptoKey | null;
  create: (input: { pin: string; handle: string; adult: boolean; kept?: boolean }) => Promise<void>;
  unlock: (pin: string) => Promise<UnlockResult>;
  lock: () => void;
  updateSettings: (patch: Partial<SpaceSettings>) => Promise<void>;
  /** True if `pin` is her current PIN (used to keep the duress PIN different). */
  isCurrentPin: (pin: string) => Promise<boolean>;
  /** Change her PIN and/or the duress PIN (null removes the duress PIN). */
  setPins: (input: { pin?: string; duressPin?: string | null }) => Promise<void>;
  /** Deletes her server data, then everything on this phone. */
  wipe: () => Promise<{ server: boolean }>;
};

const KEY_PIN = "pin";
const KEY_DURESS = "duress";
const KEY_SPACE = "space";
const AUTO_LOCK_MS = 2 * 60 * 1000;
const LOCK_STAMP_MS = 30 * 1000;
const SERVER_TIMEOUT_MS = 5000;

const SpaceContext = createContext<SpaceContextValue | null>(null);

async function nonExtractable(key: CryptoKey): Promise<CryptoKey> {
  const raw = await crypto.subtle.exportKey("raw", key);
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

/** Silent alert: flags her open conversation as urgent + duress. Looks like nothing happened. */
function sendDuressAlert() {
  fetch("/api/chat/duress", { method: "POST", keepalive: true, credentials: "same-origin" }).catch(() => {});
}

export function SpaceProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SpaceStatus>("loading");
  const [settings, setSettings] = useState<SpaceSettings | null>(null);
  const [key, setKey] = useState<CryptoKey | null>(null);
  const [hasDuressPin, setHasDuressPin] = useState(false);
  // Extractable copy, kept only to re-wrap on a PIN change. Never exposed.
  const wrappingKey = useRef<CryptoKey | null>(null);
  const settingsRef = useRef<SpaceSettings | null>(null);
  // Every write of the sealed settings goes through one queue, so writes land in order.
  const writes = useRef<Promise<void>>(Promise.resolve());

  const persist = useCallback((dataKey: CryptoKey, next: SpaceSettings): Promise<void> => {
    const write = writes.current.then(async () => kvSet(KEY_SPACE, await seal(dataKey, next)));
    writes.current = write.catch(() => {});
    return write;
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async (): Promise<[PinRecord | undefined, PinRecord | undefined]> =>
      (await hasStore()) ? Promise.all([kvGet<PinRecord>(KEY_PIN), kvGet<PinRecord>(KEY_DURESS)]) : [undefined, undefined];
    load()
      .then(([pin, duress]) => {
        if (cancelled) return;
        setHasDuressPin(Boolean(duress));
        setStatus(pin ? "locked" : "new");
      })
      .catch(() => !cancelled && setStatus("new"));
    return () => {
      cancelled = true;
    };
  }, []);

  const saveSettings = useCallback(
    async (next: SpaceSettings) => {
      const k = wrappingKey.current;
      if (!k) throw new Error("locked");
      settingsRef.current = next;
      setSettings(next);
      await persist(k, next);
    },
    [persist],
  );

  const clearMemory = useCallback(() => {
    wrappingKey.current = null;
    settingsRef.current = null;
    setKey(null);
    setSettings(null);
  }, []);

  const lock = useCallback(() => {
    const k = wrappingKey.current;
    const current = settingsRef.current;
    // Best effort: record the lock time; the key is dropped from memory right away.
    if (k && current) persist(k, { ...current, lockedAt: Date.now() }).catch(() => {});
    clearMemory();
    setStatus((s) => (s === "loading" || s === "new" ? s : "locked"));
  }, [clearMemory, persist]);

  // Quick exit wipes the key and decrypted settings from memory.
  useEffect(() => registerSensitiveState(lock), [lock]);

  // Pages can close before an encrypted write finishes, so while the space is open the
  // stored lock time is refreshed every 30 s ("Last locked" is accurate to about that).
  useEffect(() => {
    if (status !== "open") return;
    const timer = setInterval(() => {
      const k = wrappingKey.current;
      const current = settingsRef.current;
      if (k && current) persist(k, { ...current, lockedAt: Date.now() }).catch(() => {});
    }, LOCK_STAMP_MS);
    return () => clearInterval(timer);
  }, [status, persist]);

  // Lock after she leaves the app for a while.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onVisibility = () => {
      clearTimeout(timer);
      if (document.visibilityState === "hidden") timer = setTimeout(lock, AUTO_LOCK_MS);
    };
    // Closing or reloading the page locks too (and records the lock time).
    window.addEventListener("pagehide", lock);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", lock);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [lock]);

  const openWith = useCallback(async (dataKey: CryptoKey, next: SpaceSettings) => {
    wrappingKey.current = dataKey;
    settingsRef.current = next;
    setKey(await nonExtractable(dataKey));
    setSettings(next);
    setStatus("open");
  }, []);

  const create = useCallback<SpaceContextValue["create"]>(
    async ({ pin, handle, adult, kept = false }) => {
      const dataKey = await generateDataKey();
      const initial: SpaceSettings = {
        handle,
        adult,
        kept,
        alertContact: false,
        trustedContact: null,
        lockedAt: null,
      };
      await kvSet(KEY_PIN, await wrapDataKey(dataKey, pin));
      await kvSet(KEY_SPACE, await seal(dataKey, initial));
      await kvDelete(KEY_DURESS);
      setHasDuressPin(false);
      await openWith(dataKey, initial);
    },
    [openWith],
  );

  const unlock = useCallback<SpaceContextValue["unlock"]>(
    async (pin) => {
      const [pinRecord, duressRecord] = await Promise.all([
        kvGet<PinRecord>(KEY_PIN),
        kvGet<PinRecord>(KEY_DURESS),
      ]);
      if (!pinRecord) return "wrong";
      // Always run both derivations so timing doesn't reveal whether a duress PIN exists.
      const [dataKey, isDuress] = await Promise.all([
        unwrapDataKey(pinRecord, pin),
        duressRecord ? matchesDuress(duressRecord, pin) : dummyDerive(pin).then(() => false),
      ]);
      if (dataKey) {
        const sealed = await kvGet<Sealed>(KEY_SPACE);
        if (!sealed) return "wrong";
        const stored = await open<SpaceSettings>(dataKey, sealed);
        await openWith(dataKey, { ...stored, kept: stored.kept ?? false });
        return "open";
      }
      if (isDuress) {
        clearMemory();
        setStatus("duress");
        sendDuressAlert();
        return "duress";
      }
      return "wrong";
    },
    [clearMemory, openWith],
  );

  const updateSettings = useCallback<SpaceContextValue["updateSettings"]>(
    async (patch) => {
      const current = settingsRef.current;
      if (!current) throw new Error("locked");
      await saveSettings({ ...current, ...patch });
    },
    [saveSettings],
  );

  const isCurrentPin = useCallback<SpaceContextValue["isCurrentPin"]>(async (pin) => {
    const record = await kvGet<PinRecord>(KEY_PIN);
    return record ? (await unwrapDataKey(record, pin)) !== null : false;
  }, []);

  const setPins = useCallback<SpaceContextValue["setPins"]>(async ({ pin, duressPin }) => {
    const dataKey = wrappingKey.current;
    if (!dataKey) throw new Error("locked");
    if (pin) await kvSet(KEY_PIN, await wrapDataKey(dataKey, pin));
    if (duressPin === null) {
      await kvDelete(KEY_DURESS);
      setHasDuressPin(false);
    } else if (duressPin) {
      await kvSet(KEY_DURESS, await sealDuressMarker(duressPin));
      setHasDuressPin(true);
    }
  }, []);

  const wipe = useCallback<SpaceContextValue["wipe"]>(async () => {
    let server = false;
    try {
      const res = await fetch("/api/account/wipe", {
        method: "POST",
        credentials: "same-origin",
        signal: AbortSignal.timeout(SERVER_TIMEOUT_MS),
      });
      server = res.ok;
    } catch {
      server = false;
    }
    clearMemory();
    await wipeDevice();
    setHasDuressPin(false);
    setStatus("new");
    return { server };
  }, [clearMemory]);

  const value = useMemo<SpaceContextValue>(
    () => ({ status, settings, hasDuressPin, key, create, unlock, lock, updateSettings, isCurrentPin, setPins, wipe }),
    [status, settings, hasDuressPin, key, create, unlock, lock, updateSettings, isCurrentPin, setPins, wipe],
  );

  return <SpaceContext.Provider value={value}>{children}</SpaceContext.Provider>;
}

export function useSpace(): SpaceContextValue {
  const ctx = useContext(SpaceContext);
  if (!ctx) throw new Error("useSpace must be used inside SpaceProvider");
  return ctx;
}

/**
 * For owner B: encrypt/decrypt on-device data with her PIN-protected key.
 * Returns null while the space is locked (or opened with the duress PIN).
 */
export function useEncryption() {
  const { key } = useSpace();
  return useMemo(
    () =>
      key
        ? {
            key,
            seal: (value: unknown) => seal(key, value),
            open: <T,>(sealed: Sealed) => open<T>(key, sealed),
          }
        : null,
    [key],
  );
}
