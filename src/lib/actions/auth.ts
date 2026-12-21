"use server";

import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/env";
import {
  type ActionResult, forgotSchema, loginSchema, registerSchema, resetSchema, safeNext, zodFieldErrors,
} from "@/lib/validation";

function authErrorKey(message: string, code?: string) {
  const m = `${code ?? ""} ${message}`.toLowerCase();
  if (m.includes("invalid login") || m.includes("invalid_credentials")) return "errInvalidCredentials";
  if (m.includes("not confirmed") || m.includes("email_not_confirmed")) return "errEmailNotConfirmed";
  if (m.includes("already registered") || m.includes("user_already_exists")) return "errUserExists";
  if (m.includes("password") && (m.includes("weak") || m.includes("short"))) return "errWeakPassword";
  if (m.includes("rate") || m.includes("too many")) return "rateLimited";
  return "errorGeneric";
}

export async function loginAction(input: unknown): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errInvalidCredentials", fieldErrors: zodFieldErrors(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error) return { ok: false, error: authErrorKey(error.message, error.code) };
  const locale = await getLocale();
  const next = safeNext(parsed.data.next);
  // An absolute admin path is outside the localised tree.
  if (next.startsWith("/admin")) {
    const { redirect: nextRedirect } = await import("next/navigation");
    nextRedirect(next);
  }
  redirect({ href: next.replace(/^\/(mk|sq|en)(?=\/|$)/, "") || "/app", locale });
  return { ok: true };
}

export async function registerAction(input: unknown): Promise<ActionResult<{ needsConfirmation: boolean; email: string }>> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errorGeneric", fieldErrors: zodFieldErrors(parsed.error) };
  const locale = await getLocale();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName, locale },
      emailRedirectTo: `${SITE_URL}/auth/callback?next=${encodeURIComponent(locale === "mk" ? "/app" : `/${locale}/app`)}`,
    },
  });
  if (error) return { ok: false, error: authErrorKey(error.message, error.code) };
  // Supabase returns a user with no identities when the email is already registered (anti-enumeration).
  if (data.user && data.user.identities?.length === 0) return { ok: false, error: "errUserExists" };
  if (data.session) redirect({ href: "/app", locale });
  return { ok: true, data: { needsConfirmation: true, email: parsed.data.email } };
}

export async function forgotAction(input: unknown): Promise<ActionResult> {
  const parsed = forgotSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errEmail", fieldErrors: zodFieldErrors(parsed.error) };
  const locale = await getLocale();
  const supabase = await createClient();
  const next = locale === "mk" ? "/reset-password" : `/${locale}/reset-password`;
  await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo: `${SITE_URL}/auth/callback?next=${encodeURIComponent(next)}` });
  return { ok: true }; // never reveal whether the account exists
}

export async function resetAction(input: unknown): Promise<ActionResult> {
  const parsed = resetSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errWeakPassword", fieldErrors: zodFieldErrors(parsed.error) };
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return { ok: false, error: "errLinkInvalid" };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, error: authErrorKey(error.message, error.code) };
  return { ok: true };
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const locale = await getLocale();
  redirect({ href: "/", locale });
}
