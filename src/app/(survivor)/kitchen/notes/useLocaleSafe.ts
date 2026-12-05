"use client";

import { useLocale } from "next-intl";
import { isLocale, type Locale } from "@/i18n/config";

export function useLocaleSafe(): Locale {
  const locale = useLocale();
  return isLocale(locale) ? locale : "am";
}
