import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/env";
import { locales } from "@/i18n/routing";
import { localePath } from "@/lib/seo";

const PAGES = ["/", "/pricing", "/faq", "/about", "/contact", "/register", "/privacy", "/terms"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.flatMap((p) =>
    locales.map((l) => ({
      url: `${SITE_URL}${localePath(l, p)}`,
      changeFrequency: p === "/" ? "weekly" : "monthly",
      priority: p === "/" ? 1 : p === "/pricing" ? 0.8 : 0.5,
      alternates: { languages: Object.fromEntries(locales.map((x) => [x, `${SITE_URL}${localePath(x, p)}`])) },
    })),
  );
}
