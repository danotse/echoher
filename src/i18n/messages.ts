import { fallbackChain, messageFeatures, type Locale, type MessageFeature } from "./config";

type MessageValue = string | string[] | Messages;
type Messages = { [key: string]: MessageValue };

// Only plain objects are merged key by key. Arrays (weekday and month names, word lists)
// are leaf values: a language either has the whole list or falls back to the whole list.
const isNested = (value: unknown): value is Messages =>
  typeof value === "object" && value !== null && !Array.isArray(value);

async function loadFeature(locale: Locale, feature: MessageFeature): Promise<Messages> {
  try {
    const mod = (await import(`../messages/${locale}/${feature}.json`)) as { default: Messages };
    return mod.default;
  } catch {
    return {};
  }
}

export function mergeMessages(base: Messages, override: Messages): Messages {
  const out: Messages = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const prev = out[key];
    out[key] = isNested(value) && isNested(prev) ? mergeMessages(prev, value) : value;
  }
  return out;
}

function missingKeys(reference: Messages, actual: Messages, prefix = ""): string[] {
  return Object.entries(reference).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    const other = actual[key];
    if (other === undefined) return [path];
    if (isNested(value) && isNested(other)) {
      return missingKeys(value, other, path);
    }
    return [];
  });
}

const warned = new Set<string>();

export async function loadMessages(locale: Locale): Promise<Messages> {
  const chain = fallbackChain[locale];
  const result: Messages = {};
  for (const feature of messageFeatures) {
    const layers = await Promise.all(chain.map((l) => loadFeature(l, feature)));
    // Lowest priority first: en, then am, then om.
    const merged = layers.reduceRight<Messages>((acc, layer) => mergeMessages(acc, layer), {});
    if (process.env.NODE_ENV === "development" && chain.length > 1) {
      for (const key of missingKeys(merged, layers[0])) {
        const id = `${locale}:${feature}.${key}`;
        if (!warned.has(id)) {
          warned.add(id);
          console.warn(`[i18n] missing ${id}, using fallback`);
        }
      }
    }
    result[feature] = merged;
  }
  return result;
}
