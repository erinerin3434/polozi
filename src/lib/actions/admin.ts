"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireStaffAction } from "@/lib/admin/guard";
import { csvObjects } from "@/lib/admin/csv";
import { rowToPayload, type QuestionPayload } from "@/lib/admin/question-csv";

export type AdminResult<T = null> = { ok: true; data: T } | { ok: false; error: string };

function fail(error: { message?: string } | string | null | undefined): { ok: false; error: string } {
  const msg = typeof error === "string" ? error : error?.message ?? "Unknown error";
  return { ok: false, error: msg.replace(/^.*?ERROR:\s*/, "") };
}

const uuid = z.string().uuid();
const locStr = z.object({ mk: z.string().max(2000), sq: z.string().max(2000), en: z.string().max(2000) });

// ---------------- Questions ----------------
const questionSchema = z.object({
  id: uuid.optional(),
  category_id: uuid,
  difficulty: z.coerce.number().int().min(1).max(3),
  multiple_correct: z.boolean(),
  points: z.coerce.number().int().min(1).max(10),
  image_path: z.string().max(300).nullable(),
  origin: z.enum(["original", "official_published", "licensed"]),
  source_id: uuid.nullable().optional(),
  source_reference: z.string().max(500).nullable(),
  last_verified_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  is_free: z.boolean(),
  status: z.enum(["draft", "published", "archived"]),
  translations: z.object({
    mk: z.object({ prompt: z.string().max(2000), explanation: z.string().max(4000) }),
    sq: z.object({ prompt: z.string().max(2000), explanation: z.string().max(4000) }),
    en: z.object({ prompt: z.string().max(2000), explanation: z.string().max(4000) }),
  }),
  answers: z.array(z.object({ id: uuid.optional(), is_correct: z.boolean(), text: locStr })).min(2).max(8),
});

export async function saveQuestionAction(input: QuestionPayload): Promise<AdminResult<{ id: string }>> {
  await requireStaffAction("editor");
  const parsed = questionSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_save_question", { p: parsed.data });
  if (error) return fail(error);
  revalidatePath("/admin/questions");
  return { ok: true, data: { id: data as string } };
}

export async function reviewQuestionAction(id: string, status: "in_review" | "approved" | "changes_requested", note: string): Promise<AdminResult> {
  await requireStaffAction(status === "in_review" ? "editor" : "reviewer");
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_review_question", { p_question: id, p_status: status, p_note: note || null });
  if (error) return fail(error);
  revalidatePath(`/admin/questions/${id}`);
  revalidatePath("/admin/questions");
  return { ok: true, data: null };
}

export async function setQuestionStatusAction(id: string, status: "draft" | "published" | "archived"): Promise<AdminResult> {
  await requireStaffAction("editor");
  const supabase = await createClient();
  const { error } = await supabase.from("questions").update({ status }).eq("id", uuid.parse(id));
  if (error) return fail(error.message.includes("published_requires_approval") ? "A question must be approved by a reviewer before it can be published." : error);
  revalidatePath(`/admin/questions/${id}`);
  revalidatePath("/admin/questions");
  return { ok: true, data: null };
}

export interface ImportReport { created: number; updated: number; errors: { line: number; error: string }[] }

export async function importQuestionsAction(_: unknown, form: FormData): Promise<AdminResult<ImportReport>> {
  await requireStaffAction("editor");
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("Choose a CSV file.");
  if (file.size > 2 * 1024 * 1024) return fail("The file is larger than 2 MB. Split it into smaller files.");
  const rows = csvObjects(await file.text());
  if (rows.length > 1000) return fail("At most 1000 rows per import.");
  const supabase = await createClient();
  const { data: cats } = await supabase.from("categories").select("id,slug");
  const bySlug = new Map((cats ?? []).map((c) => [c.slug as string, c.id as string]));
  const report: ImportReport = { created: 0, updated: 0, errors: [] };
  for (const [i, row] of rows.entries()) {
    const line = i + 2;
    const conv = rowToPayload(row, bySlug);
    if (!conv.ok) { report.errors.push({ line, error: conv.error }); continue; }
    const { error } = await supabase.rpc("admin_save_question", { p: conv.payload });
    if (error) report.errors.push({ line, error: error.message });
    else if (conv.payload.id) report.updated++;
    else report.created++;
  }
  revalidatePath("/admin/questions");
  return { ok: true, data: report };
}

// ---------------- Categories ----------------
const categorySchema = z.object({
  id: uuid.optional(),
  slug: z.string().regex(/^[a-z0-9-]+$/, "Slug: lowercase letters, digits and dashes").max(60),
  name: locStr.refine((v) => v.mk.trim().length > 0, "Macedonian name is required"),
  description: locStr,
  icon: z.string().max(40).default("book-open"),
  sort_order: z.coerce.number().int().min(0).max(999),
  is_active: z.boolean(),
  curriculum_reference: z.string().max(300).nullable(),
  verified_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
});

export async function saveCategoryAction(input: unknown): Promise<AdminResult> {
  await requireStaffAction("editor");
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message);
  const { id, ...row } = parsed.data;
  const supabase = await createClient();
  const { error } = id ? await supabase.from("categories").update(row).eq("id", id) : await supabase.from("categories").insert(row);
  if (error) return fail(error.code === "23505" ? "That slug is already used." : error);
  revalidatePath("/admin/categories");
  return { ok: true, data: null };
}

// ---------------- Intersections ----------------
export async function saveIntersectionAction(input: unknown): Promise<AdminResult<{ id: string }>> {
  await requireStaffAction("editor");
  const parsed = z.object({
    id: uuid.optional(),
    slug: z.string().regex(/^[a-z0-9-]+$/).max(80),
    scene: z.object({ layout: z.literal("cross"), approaches: z.record(z.string(), z.any()), vehicles: z.array(z.object({
      id: z.string().min(1).max(3), type: z.enum(["car", "bus", "truck", "ambulance", "bike"]),
      from: z.enum(["N", "E", "S", "W"]), to: z.enum(["N", "E", "S", "W"]),
    }).passthrough()).min(2).max(4) }).passthrough(),
    correct_order: z.array(z.array(z.string())).min(1),
    difficulty: z.coerce.number().int().min(1).max(3),
    sort_order: z.coerce.number().int().min(0),
    status: z.enum(["draft", "published", "archived"]),
    review_status: z.enum(["draft", "in_review", "approved", "changes_requested"]),
    source_reference: z.string().max(500).nullable(),
    last_verified_at: z.string().nullable(),
    is_free: z.boolean(),
    translations: z.record(z.enum(["mk", "sq", "en"]), z.object({ title: z.string(), prompt: z.string(), explanation: z.string(), rule_reference: z.string() })),
  }).safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  const ids = new Set(parsed.data.scene.vehicles.map((v) => v.id));
  const ordered = parsed.data.correct_order.flat();
  if (ordered.length !== ids.size || !ordered.every((v) => ids.has(v))) return fail("The correct order must list every vehicle exactly once.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_save_intersection", { p: parsed.data });
  if (error) return fail(error);
  revalidatePath("/admin/intersections");
  return { ok: true, data: { id: data as string } };
}

// ---------------- Exam configs ----------------
export async function saveExamConfigAction(input: unknown): Promise<AdminResult> {
  await requireStaffAction("admin");
  const parsed = z.object({
    id: uuid.optional(),
    name: z.string().min(3).max(120),
    description: z.string().max(1000),
    question_count: z.coerce.number().int().min(1).max(200),
    time_limit_minutes: z.coerce.number().int().min(1).max(300),
    pass_percent: z.coerce.number().min(1).max(100),
    distribution: z.array(z.object({ category_id: uuid, count: z.coerce.number().int().min(1).max(200) })),
    is_official_verified: z.boolean(),
    source_reference: z.string().max(500).nullable(),
    verified_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  }).safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message);
  const d = parsed.data;
  if (d.distribution.reduce((n, x) => n + x.count, 0) > d.question_count) return fail("The category distribution adds up to more than the question count.");
  if (d.is_official_verified && (!d.source_reference || !d.verified_at)) return fail("An official structure needs a source reference and a verification date.");
  const { id, ...row } = d;
  const supabase = await createClient();
  const { error } = id ? await supabase.from("exam_configs").update(row).eq("id", id) : await supabase.from("exam_configs").insert(row);
  if (error) return fail(error);
  revalidatePath("/admin/exams");
  return { ok: true, data: null };
}

export async function activateExamConfigAction(id: string) {
  await requireStaffAction("admin");
  const supabase = await createClient();
  await supabase.rpc("admin_activate_exam_config", { p_config: uuid.parse(id) });
  revalidatePath("/admin/exams");
}

export async function deactivateExamConfigAction(id: string) {
  await requireStaffAction("admin");
  const supabase = await createClient();
  await supabase.from("exam_configs").update({ is_active: false }).eq("id", uuid.parse(id));
  revalidatePath("/admin/exams");
}

// ---------------- Students & premium ----------------
export async function grantPremiumAction(userId: string, _: unknown, form: FormData): Promise<AdminResult> {
  await requireStaffAction("admin");
  const parsed = z.object({ days: z.coerce.number().int().min(1).max(730), note: z.string().min(3, "Add a short reason").max(500) })
    .safeParse({ days: form.get("days"), note: form.get("note") });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message);
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_grant_premium", { p_user: uuid.parse(userId), p_days: parsed.data.days, p_note: parsed.data.note });
  if (error) return fail(error);
  revalidatePath(`/admin/students/${userId}`);
  return { ok: true, data: null };
}

export async function revokeSubscriptionAction(userId: string, subscriptionId: string) {
  await requireStaffAction("admin");
  const supabase = await createClient();
  await supabase.from("subscriptions").update({ status: "revoked" }).eq("id", uuid.parse(subscriptionId)).eq("user_id", userId);
  revalidatePath(`/admin/students/${userId}`);
}

export async function updateUserRoleAction(userId: string, _: unknown, form: FormData): Promise<AdminResult> {
  await requireStaffAction("admin");
  const parsed = z.object({ role: z.enum(["student", "editor", "reviewer", "admin"]), is_disabled: z.boolean() })
    .safeParse({ role: form.get("role"), is_disabled: form.get("is_disabled") === "on" });
  if (!parsed.success) return fail("Invalid role");
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update(parsed.data).eq("id", uuid.parse(userId));
  if (error) return fail(error.message.includes("cannot_change_own_role") ? "You cannot change your own admin role." : error);
  revalidatePath(`/admin/students/${userId}`);
  return { ok: true, data: null };
}

// ---------------- Payments ----------------
export async function confirmPaymentAction(id: string): Promise<AdminResult> {
  await requireStaffAction("admin");
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_confirm_payment", { p_payment: uuid.parse(id) });
  if (error) return fail(error);
  revalidatePath("/admin/payments");
  return { ok: true, data: null };
}

export async function markPaymentAction(id: string, status: "failed" | "cancelled" | "refunded"): Promise<AdminResult> {
  await requireStaffAction("admin");
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_mark_payment", { p_payment: uuid.parse(id), p_status: status });
  if (error) return fail(error);
  revalidatePath("/admin/payments");
  return { ok: true, data: null };
}

// ---------------- Announcements ----------------
export async function saveAnnouncementAction(input: unknown): Promise<AdminResult> {
  const profile = await requireStaffAction("editor");
  const parsed = z.object({
    id: uuid.optional(),
    title: locStr.refine((v) => v.mk.trim().length > 0, "Macedonian title is required"),
    body: locStr,
    audience: z.enum(["all", "free", "premium"]),
    is_published: z.boolean(),
    starts_at: z.string().min(1),
    ends_at: z.string().nullable(),
  }).safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message);
  const { id, ...row } = parsed.data;
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("announcements").update(row).eq("id", id)
    : await supabase.from("announcements").insert({ ...row, created_by: profile.id });
  if (error) return fail(error);
  revalidatePath("/admin/announcements");
  return { ok: true, data: null };
}

export async function deleteAnnouncementAction(id: string) {
  await requireStaffAction("editor");
  const supabase = await createClient();
  await supabase.from("announcements").delete().eq("id", uuid.parse(id));
  revalidatePath("/admin/announcements");
}

// ---------------- Reports & contact ----------------
export async function setReportStatusAction(id: string, status: "open" | "resolved" | "dismissed") {
  const profile = await requireStaffAction("editor");
  const supabase = await createClient();
  await supabase.from("user_reports").update({
    status, resolved_by: status === "open" ? null : profile.id, resolved_at: status === "open" ? null : new Date().toISOString(),
  }).eq("id", uuid.parse(id));
  revalidatePath("/admin/reports");
}

export async function setContactHandledAction(id: string, handled: boolean) {
  await requireStaffAction("editor");
  const supabase = await createClient();
  await supabase.from("contact_messages").update({ handled }).eq("id", uuid.parse(id));
  revalidatePath("/admin/reports");
}

// ---------------- Settings ----------------
export async function saveSettingsAction(_: unknown, form: FormData): Promise<AdminResult> {
  await requireStaffAction("admin");
  const parsed = z.object({
    premium_price_mkd: z.coerce.number().int().min(0).max(100000),
    premium_days: z.coerce.number().int().min(1).max(365),
    free_daily_limit: z.coerce.number().int().min(0).max(1000),
    free_mistakes_visible: z.coerce.number().int().min(0).max(1000),
    recipient: z.string().max(200), bank: z.string().max(200), iban: z.string().max(60), purpose_prefix: z.string().max(60),
  }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  const { recipient, bank, iban, purpose_prefix, ...nums } = parsed.data;
  const bankTransfer = iban.trim() ? { recipient: recipient.trim(), bank: bank.trim(), iban: iban.replace(/\s+/g, " ").trim(), purpose_prefix: purpose_prefix.trim() } : {};
  const rows = [...Object.entries(nums).map(([key, value]) => ({ key, value })), { key: "bank_transfer", value: bankTransfer }];
  const supabase = await createClient();
  const { error } = await supabase.from("app_settings").upsert(rows);
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return { ok: true, data: null };
}
