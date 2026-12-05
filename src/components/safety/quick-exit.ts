// Quick exit (safety rule 5): clear in-memory sensitive state, then leave without a
// history entry so Back does not return to the safe space.

type Clearer = () => void;
const clearers = new Set<Clearer>();

/** Register a function that wipes sensitive in-memory state (query cache, decrypted data, keys). */
export function registerSensitiveState(clear: Clearer): () => void {
  clearers.add(clear);
  return () => clearers.delete(clear);
}

export const DISGUISE_HOME = "/";

const EXITED_KEY = "ken.closed";

export function exitedToCalendar() {
  try {
    return sessionStorage.getItem(EXITED_KEY) === "1";
  } catch {
    return false;
  }
}

export function quickExit() {
  for (const clear of clearers) {
    try {
      clear();
    } catch {
      // Keep going: leaving fast matters more than a clean wipe of one store.
    }
  }
  try {
    window.sessionStorage.clear();
    window.sessionStorage.setItem(EXITED_KEY, "1");
  } catch {
    // ignore
  }
  window.location.replace(DISGUISE_HOME);
}
