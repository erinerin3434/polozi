import "server-only";
import { createClient } from "@/lib/supabase/server";

export interface PublicSettings {
  freeDailyLimit: number; priceMkd: number; premiumDays: number; freeMistakesVisible: number;
  bankTransfer: { recipient?: string; bank?: string; iban?: string; account?: string; purpose_prefix?: string } | null;
}

const DEFAULTS: PublicSettings = { freeDailyLimit: 20, priceMkd: 299, premiumDays: 30, freeMistakesVisible: 5, bankTransfer: null };

export async function getSettings(): Promise<PublicSettings> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("app_settings").select("key,value");
    const m = new Map((data ?? []).map((r) => [r.key as string, r.value]));
    return {
      freeDailyLimit: Number(m.get("free_daily_limit") ?? DEFAULTS.freeDailyLimit),
      priceMkd: Number(m.get("premium_price_mkd") ?? DEFAULTS.priceMkd),
      premiumDays: Number(m.get("premium_days") ?? DEFAULTS.premiumDays),
      freeMistakesVisible: Number(m.get("free_mistakes_visible") ?? DEFAULTS.freeMistakesVisible),
      bankTransfer: (m.get("bank_transfer") as PublicSettings["bankTransfer"]) ?? null,
    };
  } catch {
    return DEFAULTS;
  }
}
