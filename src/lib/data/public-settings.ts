import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import type { PublicSettings } from "./settings";

const DEFAULTS = { freeDailyLimit: 20, priceMkd: 299, premiumDays: 30 };

/** Cookie-less, cached read of public pricing settings so marketing pages stay static (ISR). */
export async function getPublicPricing(): Promise<Pick<PublicSettings, "freeDailyLimit" | "priceMkd" | "premiumDays">> {
  if (!SUPABASE_URL || !SUPABASE_KEY) return DEFAULTS;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/app_settings?select=key,value&key=in.(free_daily_limit,premium_price_mkd,premium_days)`,
      { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }, next: { revalidate: 300 } },
    );
    if (!res.ok) return DEFAULTS;
    const rows = (await res.json()) as { key: string; value: unknown }[];
    const m = new Map(rows.map((r) => [r.key, Number(r.value)]));
    return {
      freeDailyLimit: m.get("free_daily_limit") ?? DEFAULTS.freeDailyLimit,
      priceMkd: m.get("premium_price_mkd") ?? DEFAULTS.priceMkd,
      premiumDays: m.get("premium_days") ?? DEFAULTS.premiumDays,
    };
  } catch {
    return DEFAULTS;
  }
}
