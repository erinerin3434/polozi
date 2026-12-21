import { NextResponse, type NextRequest } from "next/server";
import { getProvider } from "@/lib/payments";
import { createAdminClient } from "@/lib/supabase/admin";
import { safeNext } from "@/lib/validation";

/**
 * Provider return/notification endpoint. Premium is activated ONLY after the provider's signature is verified
 * and the amount matches the pending payment. Activation is idempotent in the database.
 */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/payments/[provider]/return">) {
  const { provider: providerId } = await ctx.params;
  const provider = getProvider(providerId);
  const url = request.nextUrl;
  if (!provider?.verifyCallback) return NextResponse.json({ error: "unknown_provider" }, { status: 404 });

  const form = await request.formData();
  const params: Record<string, string> = {};
  form.forEach((v, k) => { if (typeof v === "string") params[k] = v; });

  if (url.searchParams.get("result") !== "ok") {
    return NextResponse.redirect(new URL(`${safeNext(url.searchParams.get("next"), "/app/account")}?status=failed`, url.origin), 303);
  }

  const admin = createAdminClient();
  let paymentId: string | null = null;
  try {
    const result = await provider.verifyCallback(params);
    const { data: payment } = await admin.from("payments").select("id,amount_mkd,status,provider")
      .eq("reference_code", result.paymentReference).eq("provider", provider.id).single();
    if (!payment) throw new Error("payment_not_found");
    paymentId = payment.id;
    if (result.amountMkd !== undefined && result.amountMkd !== payment.amount_mkd) throw new Error("amount_mismatch");
    const { error } = await admin.rpc("activate_payment", {
      p_payment: payment.id, p_actor: null, p_provider_reference: result.providerReference ?? null, p_payload: result.payload,
    });
    if (error) throw error;
    return NextResponse.redirect(new URL(`/app/upgrade/${payment.id}?status=success`, url.origin), 303);
  } catch (e) {
    console.error("[payments] callback rejected", provider.id, (e as Error).message);
    if (paymentId) await admin.from("payments").update({ status: "failed" }).eq("id", paymentId).eq("status", "pending");
    return NextResponse.redirect(new URL(`/app/account?status=failed`, url.origin), 303);
  }
}
