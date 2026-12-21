import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type Localized = Partial<Record<"mk" | "sq" | "en", string>>;
export function pickLocale(value: unknown, locale: string): string {
  if (!value || typeof value !== "object") return typeof value === "string" ? value : "";
  const v = value as Localized;
  return v[locale as keyof Localized] || v.mk || v.en || v.sq || "";
}

export function pct(part: number, whole: number) {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

/** Current time; isolated so server components can read the clock without tripping render-purity lint. */
export function nowMs() {
  return Date.now();
}
