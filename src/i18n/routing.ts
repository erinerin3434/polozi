import { defineRouting } from "next-intl/routing";

export const locales = ["mk", "sq", "en"] as const;
export type Locale = (typeof locales)[number];

export const routing = defineRouting({
  locales,
  defaultLocale: "mk",
  localePrefix: "as-needed",
  localeDetection: false,
});

export const localeNames: Record<Locale, string> = { mk: "Македонски", sq: "Shqip", en: "English" };
export const localeShort: Record<Locale, string> = { mk: "МК", sq: "SQ", en: "EN" };
