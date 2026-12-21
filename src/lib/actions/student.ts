"use server";

import { getLocale } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { errorCode, type ErrorCode } from "@/lib/errors";
import type { PracticeResult, QPayload } from "@/lib/data/types";
import { profileSchema } from "@/lib/validation";

type R<T> = { ok: true; data: T } | { ok: false; error: ErrorCode };
const uuid = z.string().uuid();
const uuids = z.array(uuid).max(10);

export async function startPracticeAction(mode: "category" | "mixed" | "mistakes" | "signs", categoryId?: string | null) {
  const locale = await getLocale();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_practice", {
    p_mode: mode, p_category: categoryId && uuid.safeParse(categoryId).success ? categoryId : null,
  });
  if (error) {
    const code = errorCode(error);
    redirect({ href: code === "premium_required" ? "/app/upgrade" : "/app/learn", locale });
  }
  redirect({ href: `/app/practice/${data}`, locale });
}

export async function loadPracticeQuestions(sessionId: string): Promise<R<QPayload[]>> {
  if (!uuid.safeParse(sessionId).success) return { ok: false, error: "session_not_found" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_practice_questions", { p_session: sessionId, p_locale: await getLocale(), p_limit: 10 });
  return error ? { ok: false, error: errorCode(error) } : { ok: true, data: data as QPayload[] };
}

export async function submitPracticeAnswer(sessionId: string, questionId: string, answerIds: string[]): Promise<R<PracticeResult>> {
  if (!uuid.safeParse(sessionId).success || !uuid.safeParse(questionId).success || !uuids.safeParse(answerIds).success) {
    return { ok: false, error: "invalid_answer" };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_practice_answer", {
    p_session: sessionId, p_question: questionId, p_answer_ids: answerIds, p_locale: await getLocale(),
  });
  return error ? { ok: false, error: errorCode(error) } : { ok: true, data: data as PracticeResult };
}

const reportSchema = z.object({
  questionId: uuid,
  reason: z.enum(["incorrect_answer", "unclear", "translation", "outdated", "other"]),
  message: z.string().max(2000).optional().default(""),
});
export async function reportQuestionAction(input: unknown): Promise<R<null>> {
  const p = reportSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "generic" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("report_question", { p_question: p.data.questionId, p_reason: p.data.reason, p_message: p.data.message });
  return error ? { ok: false, error: errorCode(error) } : { ok: true, data: null };
}

export async function startExamAction(): Promise<R<null>> {
  const locale = await getLocale();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_exam");
  if (error) return { ok: false, error: errorCode(error) };
  redirect({ href: `/app/exam/${data}`, locale });
  return { ok: true, data: null };
}

export async function saveExamAnswer(sessionId: string, questionId: string, answerIds: string[], flagged: boolean): Promise<R<null>> {
  if (!uuid.safeParse(sessionId).success || !uuid.safeParse(questionId).success || !uuids.safeParse(answerIds).success) {
    return { ok: false, error: "invalid_answer" };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_exam_answer", { p_session: sessionId, p_question: questionId, p_answer_ids: answerIds, p_flagged: !!flagged });
  return error ? { ok: false, error: errorCode(error) } : { ok: true, data: null };
}

export async function submitExamAction(sessionId: string): Promise<R<null>> {
  if (!uuid.safeParse(sessionId).success) return { ok: false, error: "session_not_found" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_exam", { p_session: sessionId });
  if (error) return { ok: false, error: errorCode(error) };
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, data: null };
}

export interface IntersectionResult {
  is_correct: boolean; correct_order: string[][]; explanation: string; rule_reference: string; source_reference: string | null;
}
export async function submitIntersectionAction(id: string, order: string[]): Promise<R<IntersectionResult>> {
  if (!uuid.safeParse(id).success || !z.array(z.string().max(8)).max(12).safeParse(order).success) return { ok: false, error: "invalid_answer" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_intersection", { p_id: id, p_answer: order, p_locale: await getLocale() });
  return error ? { ok: false, error: errorCode(error) } : { ok: true, data: data as IntersectionResult };
}

export async function updateProfileAction(input: unknown): Promise<R<{ locale: string }>> {
  const p = profileSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "generic" };
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return { ok: false, error: "not_authenticated" };
  const { error } = await supabase.from("profiles")
    .update({ full_name: p.data.fullName, locale: p.data.locale, daily_goal: p.data.dailyGoal })
    .eq("id", u.user.id);
  if (error) return { ok: false, error: "generic" };
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, data: { locale: p.data.locale } };
}

export async function changePasswordAction(password: string): Promise<R<null>> {
  if (typeof password !== "string" || password.length < 8 || password.length > 72) return { ok: false, error: "generic" };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  return error ? { ok: false, error: "generic" } : { ok: true, data: null };
}
