"use server";

import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProvider } from "@/lib/payments";
import type { Checkout, PaymentRecord } from "@/lib/payments/types";
import { SITE_URL } from "@/lib/env";
import { errorCode, type ErrorCode } from "@/lib/errors";

export async function createPaymentAction(providerId: string): Promise<{ ok: false; error: ErrorCode } | { ok: true; checkout: Checkout }> {
  const provider = getProvider(providerId);
  if (!provider) return { ok: false, error: "generic" };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: "not_authenticated" };
  const { data, error } = await supabase.rpc("create_payment", { p_provider: provider.id });
  if (error) return { ok: false, error: errorCode(error) };
  const payment = data as PaymentRecord;
  const locale = await getLocale();
  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", auth.user.id).single();
  const checkout = await provider.createCheckout(payment, {
    siteUrl: SITE_URL, customerEmail: auth.user.email ?? "", customerName: profile?.full_name ?? "", locale,
  });
  if (checkout.type === "instructions") redirect({ href: `/app/upgrade/${payment.id}`, locale });
  return { ok: true, checkout };
}

export async function cancelPaymentAction(paymentId: string) {
  const supabase = await createClient();
  await supabase.rpc("cancel_my_payment", { p_payment: paymentId });
  redirect({ href: "/app/account", locale: await getLocale() });
}
