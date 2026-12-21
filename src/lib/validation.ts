import { z } from "zod";

// Error messages are i18n keys resolved by the form (namespace "auth" / "contact").
export const loginSchema = z.object({
  email: z.string().trim().email("errEmail"),
  password: z.string().min(1, "errInvalidCredentials"),
  next: z.string().optional(),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "errName").max(120, "errName"),
    email: z.string().trim().email("errEmail").max(200, "errEmail"),
    password: z.string().min(8, "errWeakPassword").max(72, "errWeakPassword"),
    confirm: z.string(),
    terms: z.literal(true, { error: "errTerms" }),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "errPasswordsMatch" });

export const forgotSchema = z.object({ email: z.string().trim().email("errEmail") });
export const resetSchema = z
  .object({ password: z.string().min(8, "errWeakPassword").max(72, "errWeakPassword"), confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "errPasswordsMatch" });

export const contactSchema = z.object({
  name: z.string().trim().min(1, "errName").max(120, "errName"),
  email: z.string().trim().email("errEmail").max(200, "errEmail"),
  topic: z.enum(["general", "payment", "content", "partnership"]),
  message: z.string().trim().min(10, "errMessage").max(5000, "errMessage"),
  website: z.string().max(0).optional(), // honeypot
});

export const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  locale: z.enum(["mk", "sq", "en"]),
  dailyGoal: z.coerce.number().int().min(5).max(200),
});

/** Only allow same-site relative redirects. */
export function safeNext(next: unknown, fallback = "/app") {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string; fieldErrors?: Record<string, string> };

export function zodFieldErrors(err: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const k = String(issue.path[0] ?? "_");
    out[k] ??= issue.message;
  }
  return out;
}
