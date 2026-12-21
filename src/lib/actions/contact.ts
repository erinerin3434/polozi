"use server";

import { createClient } from "@/lib/supabase/server";
import { type ActionResult, contactSchema, zodFieldErrors } from "@/lib/validation";

export async function contactAction(input: unknown): Promise<ActionResult> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errorGeneric", fieldErrors: zodFieldErrors(parsed.error) };
  if (parsed.data.website) return { ok: true }; // honeypot: silently accept bots
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_contact", {
    p_name: parsed.data.name, p_email: parsed.data.email, p_topic: parsed.data.topic, p_message: parsed.data.message,
  });
  if (error) return { ok: false, error: error.message.includes("rate_limited") ? "rateLimited" : "errorGeneric" };
  return { ok: true };
}
