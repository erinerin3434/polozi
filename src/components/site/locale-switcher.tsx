"use client";

import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { Languages } from "lucide-react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { localeNames, localeShort, locales, type Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

export function LocaleSwitcher({ className, tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const router = useRouter();
  const [pending, start] = useTransition();
  const t = useTranslations("common");

  return (
    <div className={cn("relative inline-flex items-center", className)}>
      <Languages aria-hidden className={cn("pointer-events-none absolute left-2.5 size-4", tone === "dark" ? "text-white/60" : "text-muted")} />
      <select
        aria-label={t("language")}
        value={locale}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value as Locale;
          const qs = typeof window !== "undefined" ? window.location.search : "";
          start(() => router.replace(`${pathname}${qs}`, { locale: next }));
        }}
        className={cn(
          "h-9 cursor-pointer appearance-none rounded-sm border bg-transparent pl-8 pr-3 text-sm font-medium transition-colors",
          tone === "dark" ? "border-white/15 text-white hover:border-white/40 [&>option]:text-ink" : "border-line-strong text-ink-2 hover:border-ink",
        )}
      >
        {locales.map((l) => (
          <option key={l} value={l}>
            {localeShort[l]} · {localeNames[l]}
          </option>
        ))}
      </select>
    </div>
  );
}
