/** Admin RPC & RBAC integration tests (local Supabase). */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const service = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

type U = { id: string; client: SupabaseClient };
async function makeUser(role: "student" | "editor" | "reviewer" | "admin"): Promise<U> {
  const email = `a-${role}-${crypto.randomUUID().slice(0, 8)}@polozi.test`;
  const { data, error } = await service.auth.admin.createUser({ email, password: "Test-password-123", email_confirm: true });
  if (error) throw error;
  if (role !== "student") await service.from("profiles").update({ role }).eq("id", data.user.id);
  const client = createClient(url, anonKey, { auth: { persistSession: false } });
  await client.auth.signInWithPassword({ email, password: "Test-password-123" });
  return { id: data.user.id, client };
}

let student: U, editor: U, reviewer: U, admin: U, categoryId: string;
const tr = (p: string) => ({ mk: { prompt: `${p} мк`, explanation: "" }, sq: { prompt: `${p} sq`, explanation: "" }, en: { prompt: `${p} en`, explanation: "" } });
const ans = (t: string, ok: boolean) => ({ is_correct: ok, text: { mk: `${t} мк`, sq: `${t} sq`, en: `${t} en` } });
const payload = (extra: Record<string, unknown> = {}) => ({
  category_id: categoryId, difficulty: 2, multiple_correct: false, points: 1, image_path: null, origin: "original",
  source_reference: null, last_verified_at: null, is_free: false, status: "draft",
  translations: tr("Test question"), answers: [ans("Yes", true), ans("No", false)], ...extra,
});

beforeAll(async () => {
  [student, editor, reviewer, admin] = await Promise.all([makeUser("student"), makeUser("editor"), makeUser("reviewer"), makeUser("admin")]);
  categoryId = (await service.from("categories").select("id").limit(1).single()).data!.id;
});

describe("question workflow", () => {
  it("students cannot save questions", async () => {
    const { error } = await student.client.rpc("admin_save_question", { p: payload() });
    expect(error?.message).toContain("not_allowed");
  });

  it("validates answers and sources", async () => {
    expect((await editor.client.rpc("admin_save_question", { p: payload({ answers: [ans("a", false), ans("b", false)] }) })).error?.message).toContain("no_correct_answer");
    expect((await editor.client.rpc("admin_save_question", { p: payload({ answers: [ans("a", true), ans("b", true)] }) })).error?.message).toContain("single_answer_has_multiple_correct");
    expect((await editor.client.rpc("admin_save_question", { p: payload({ origin: "official_published" }) })).error?.message).toContain("source_reference_required");
    expect((await editor.client.rpc("admin_save_question", { p: payload({ status: "published" }) })).error?.message).toContain("publish_requires_approval");
  });

  it("editor creates → submits; editor cannot approve; reviewer approves; editor publishes; editor edit sends it back", async () => {
    const { data: id, error } = await editor.client.rpc("admin_save_question", { p: payload() });
    expect(error).toBeNull();
    const { data: ans1 } = await service.from("answers").select("id,position,is_correct").eq("question_id", id).order("position");
    expect(ans1!.map((a) => a.is_correct)).toEqual([true, false]);

    expect((await editor.client.rpc("admin_review_question", { p_question: id, p_status: "in_review" })).error).toBeNull();
    expect((await editor.client.rpc("admin_review_question", { p_question: id, p_status: "approved" })).error?.message).toContain("only_reviewers_can_approve");
    expect((await reviewer.client.rpc("admin_review_question", { p_question: id, p_status: "approved", p_note: "Checked against the handbook" })).error).toBeNull();
    expect((await editor.client.from("questions").update({ status: "published" }).eq("id", id)).error).toBeNull();

    const { data: hist } = await service.from("question_reviews").select("to_status,note").eq("question_id", id).order("created_at");
    expect(hist!.map((h) => h.to_status)).toEqual(["in_review", "approved"]);
    expect(hist![1].note).toBe("Checked against the handbook");

    // editor edits the published question, keeping answer ids (reordered) → back to review, unpublished
    const p2 = payload({ id, status: "published", answers: [{ id: ans1![1].id, ...ans("No", false) }, { id: ans1![0].id, ...ans("Yes!", true) }] });
    expect((await editor.client.rpc("admin_save_question", { p: p2 })).error).toBeNull();
    const { data: q } = await service.from("questions").select("status,review_status").eq("id", id).single();
    expect(q).toEqual({ status: "draft", review_status: "in_review" });
    const { data: ans2 } = await service.from("answers").select("id,position,is_correct").eq("question_id", id).order("position");
    expect(ans2!.map((a) => a.id)).toEqual([ans1![1].id, ans1![0].id]);
    expect(ans2!.map((a) => a.is_correct)).toEqual([false, true]);

    const { data: audit } = await service.from("admin_audit_logs").select("action,entity").eq("entity_id", id).eq("actor_id", editor.id);
    expect(audit!.length).toBeGreaterThan(0);
  });

  it("cannot publish with missing translations", async () => {
    const p = payload({ translations: { ...tr("x"), sq: { prompt: "", explanation: "" } } });
    const { data: id } = await editor.client.rpc("admin_save_question", { p });
    expect((await reviewer.client.rpc("admin_review_question", { p_question: id, p_status: "approved" })).error?.message).toContain("translations_incomplete");
  });
});

describe("admin-only functions", () => {
  it("stats are staff-only and hide revenue from non-admins", async () => {
    expect((await student.client.rpc("admin_stats")).error?.message).toContain("not_allowed");
    const ed = await editor.client.rpc("admin_stats");
    expect(ed.error).toBeNull();
    expect(ed.data.revenue_30d).toBeNull();
    const ad = await admin.client.rpc("admin_stats");
    expect(typeof ad.data.revenue_30d).toBe("number");
    expect(ad.data.daily).toHaveLength(30);
  });

  it("student directory is admin-only", async () => {
    expect((await editor.client.rpc("admin_list_students", {})).error?.message).toContain("not_allowed");
    const { data } = await admin.client.rpc("admin_list_students", { p_search: "a-student" });
    expect(data.some((r: { id: string }) => r.id === student.id)).toBe(true);
  });

  it("editors cannot change settings, roles or exam configs; admins can", async () => {
    await editor.client.from("app_settings").update({ value: 1 }).eq("key", "free_daily_limit");
    expect((await service.from("app_settings").select("value").eq("key", "free_daily_limit").single()).data!.value).toBe(20);
    expect((await editor.client.from("profiles").update({ role: "admin" }).eq("id", editor.id)).error).not.toBeNull();
    const { data: cfg } = await service.from("exam_configs").select("id").limit(1).single();
    expect((await editor.client.rpc("admin_activate_exam_config", { p_config: cfg!.id })).error?.message).toContain("not_allowed");
    expect((await admin.client.rpc("admin_activate_exam_config", { p_config: cfg!.id })).error).toBeNull();
    expect((await admin.client.from("profiles").update({ role: "reviewer" }).eq("id", student.id)).error).toBeNull();
    await service.from("profiles").update({ role: "student" }).eq("id", student.id);
  });

  it("translation gaps list content missing a language", async () => {
    const { data } = await editor.client.rpc("admin_translation_gaps");
    expect(Array.isArray(data)).toBe(true);
    expect((await student.client.rpc("admin_translation_gaps")).data).toEqual([]);
  });

  it("intersection save validates and requires approval to publish", async () => {
    const base = {
      slug: `t-${crypto.randomUUID().slice(0, 6)}`, scene: { layout: "cross", approaches: {}, vehicles: [{ id: "A", type: "car", from: "S", to: "N" }, { id: "B", type: "car", from: "W", to: "E" }] },
      correct_order: [["B"], ["A"]], difficulty: 1, sort_order: 99, status: "published", review_status: "draft", is_free: false,
      translations: { mk: { title: "Т", prompt: "П", explanation: "", rule_reference: "" } },
    };
    expect((await editor.client.rpc("admin_save_intersection", { p: base })).error?.message).toContain("publish_requires_approval");
    expect((await editor.client.rpc("admin_save_intersection", { p: { ...base, status: "draft", review_status: "approved" } })).error?.message).toContain("only_reviewers_can_approve");
    expect((await reviewer.client.rpc("admin_save_intersection", { p: { ...base, review_status: "approved" } })).error).toBeNull();
  });
});
