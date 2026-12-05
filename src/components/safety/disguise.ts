// The disguise app shown in the tab title, favicon and installed PWA (safety rule 4).
// Never put "EchoHer" or any word about abuse in these values.
export const DISGUISES = {
  calendar: { title: "Ken", icon: "/icons/calendar.svg" },
  // TODO(design): take the recipes disguise name and icon from Setup.dc.html.
  recipes: { title: "Recipes", icon: "/icons/recipes.svg" },
} as const;

export type DisguiseId = keyof typeof DISGUISES;
export const DEFAULT_DISGUISE: DisguiseId = "calendar";

// Stored only on her phone. The key name is deliberately bland.
const STORAGE_KEY = "ken.skin";

export function readDisguise(): DisguiseId {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value && value in DISGUISES ? (value as DisguiseId) : DEFAULT_DISGUISE;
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
}
