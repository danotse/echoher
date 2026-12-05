// Tiny IndexedDB key-value store for the PIN records and her encrypted settings.
// Owner B's Dexie databases live alongside; wipeDevice() removes all of them.

const DB_NAME = "ken";
const STORE = "kv";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => {
          db.close();
          resolve(req.result as T);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      }),
  );
}

/** True if her store exists, checked without creating it (a wiped phone stays clean). */
export async function hasStore(): Promise<boolean> {
  try {
    return (await indexedDB.databases()).some((db) => db.name === DB_NAME);
  } catch {
    return true; // databases() unsupported: fall back to opening the store
  }
}

export function kvGet<T>(key: string): Promise<T | undefined> {
  return run<T | undefined>("readonly", (s) => s.get(key));
}

export function kvSet(key: string, value: unknown): Promise<void> {
  return run<void>("readwrite", (s) => s.put(value, key));
}

export function kvDelete(key: string): Promise<void> {
  return run<void>("readwrite", (s) => s.delete(key));
}

function deleteDatabase(name: string): Promise<void> {
  return new Promise((resolve) => {
    const req = indexedDB.deleteDatabase(name);
    req.onsuccess = req.onerror = req.onblocked = () => resolve();
  });
}

/** Deletes every IndexedDB database and web storage for this site on this phone. */
export async function wipeDevice(): Promise<void> {
  const names = new Set<string>([DB_NAME]);
  try {
    for (const db of await indexedDB.databases()) if (db.name) names.add(db.name);
  } catch {
    // indexedDB.databases() is missing on some older browsers; "ken" is still removed.
  }
  await Promise.all([...names].map(deleteDatabase));
  try {
    localStorage.clear();
    sessionStorage.clear();
  } catch {
    // ignore
  }
  try {
    for (const name of await caches.keys()) await caches.delete(name);
  } catch {
    // ignore
  }
}
