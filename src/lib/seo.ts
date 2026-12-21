import type { Metadata } from "next";
import { SITE_URL } from "@/lib/env";
import { locales, routing, type Locale } from "@/i18n/routing";

/** Path for a locale under the "as-needed" prefix strategy. */
export function localePath(locale: string, path: string) {
  const clean = path === "/" ? "" : path;
  return locale === routing.defaultLocale ? clean || "/" : `/${locale}${clean}`;
}

export function pageMetadata({ locale, path, title, description, index = true }: {
  locale: string; path: string; title: string; description?: string; index?: boolean;
}): Metadata {
  const canonical = `${SITE_URL}${localePath(locale, path)}`;
  const languages = Object.fromEntries(locales.map((l) => [l, `${SITE_URL}${localePath(l, path)}`]));
  return {
    title,
    description,
    alternates: { canonical, languages: { ...languages, "x-default": `${SITE_URL}${localePath("mk", path)}` } },
    openGraph: {
      title, description, url: canonical, siteName: "Polozi.mk", type: "website",
      locale: ({ mk: "mk_MK", sq: "sq_AL", en: "en_US" } as Record<Locale, string>)[locale as Locale],
    },
    twitter: { card: "summary_large_image", title, description },
    robots: index ? { index: true, follow: true } : { index: false, follow: false },
  };
}
