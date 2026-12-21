import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const privatePaths = ["/app", "/sq/app", "/en/app", "/mk/app", "/admin", "/api", "/auth", "/reset-password", "/sq/reset-password", "/en/reset-password"];
  return { rules: [{ userAgent: "*", allow: "/", disallow: privatePaths }], sitemap: `${SITE_URL}/sitemap.xml`, host: SITE_URL };
}
