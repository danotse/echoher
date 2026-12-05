// The disguise app shown in the tab title, favicon and installed PWA (safety rule 4).
// Never put "EchoHer" or any word about abuse in these values.
export const DISGUISES = {
  calendar: { title: "Ken", icon: "/icons/calendar.svg", manifest: "/m/calendar" },
  // TODO(design): confirm the recipes app name and icon (Setup.dc.html shows only the tile).
  recipes: { title: "Recipes", icon: "/icons/recipes.svg", manifest: "/m/recipes" },
} as const;

export type DisguiseId = keyof typeof DISGUISES;
export const DEFAULT_DISGUISE: DisguiseId = "calendar";

export function isDisguiseId(value: unknown): value is DisguiseId {
  return typeof value === "string" && value in DISGUISES;
}

// Stored only on her phone. The key name is deliberately bland.
const STORAGE_KEY = "ken.skin";
const CHANGE_EVENT = "ken:skin";

export function readDisguise(): DisguiseId {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return isDisguiseId(value) ? value : DEFAULT_DISGUISE;
  } catch {
    return DEFAULT_DISGUISE;
  }
}

export function writeDisguise(id: DisguiseId) {
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Private mode or storage blocked: the default disguise still applies.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeDisguise(callback: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}
