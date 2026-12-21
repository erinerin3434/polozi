/**
 * Integration tests against a LOCAL Supabase stack (`npx supabase start` + `npx supabase db reset`).
 * They exercise RLS and RPCs as real signed-in users.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const service = createClient(url, serviceKey, { auth: { persistSession: false } });

async function makeUser(role: "student" | "editor" | "reviewer" | "admin" = "student") {
  const email = `t-${role}-${crypto.randomUUID().slice(0, 8)}@polozi.test`;
  const password = "Test-password-123";
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  if (role !== "student") await service.from("profiles").update({ role }).eq("id", data.user.id);
  const client = createClient(url, anonKey, { auth: { persistSession: false } });
  const { error: e2 } = await client.auth.signInWithPassword({ email, password });
  if (e2) throw e2;
  return { id: data.user.id, client };
}

async function grantPremium(userId: string) {
  const now = Date.now();
  await service.from("subscriptions").insert({
    user_id: userId, plan: "admin_grant", starts_at: new Date(now - 1000).toISOString(), ends_at: new Date(now + 864e5).toISOString(),
  });
}

async function correctIds(questionId: string) {
  const { data } = await service.from("answers").select("id").eq("question_id", questionId).eq("is_correct", true);
  return data!.map((a) => a.id as string);
}
async function wrongId(questionId: string) {
  const { data } = await service.from("answers").select("id").eq("question_id", questionId).eq("is_correct", false).limit(1);
  return data![0].id as string;
}

let student: { id: string; client: SupabaseClient };
let premium: { id: string; client: SupabaseClient };
let admin: { id: string; client: SupabaseClient };

beforeAll(async () => {
  student = await makeUser();
  premium = await makeUser();
  await grantPremium(premium.id);
  admin = await makeUser("admin");
});

describe("row level security", () => {
  it("anonymous visitors cannot read questions or answers but can read categories", async () => {
    const anon = createClient(url, anonKey, { auth: { persistSession: false } });
    expect((await anon.from("questions").select("id")).data).toEqual([]);
    expect((await anon.from("answers").select("id,is_correct")).data).toEqual([]);
    expect((await anon.from("categories").select("id")).data!.length).toBeGreaterThan(0);
  });

  it("students cannot read answer correctness directly", async () => {
    expect((await student.client.from("answers").select("id,is_correct")).data).toEqual([]);
    expect((await student.client.from("questions").select("id")).data).toEqual([]);
  });

  it("students cannot escalate their own role", async () => {
    const { error } = await student.client.from("profiles").update({ role: "admin" }).eq("id", student.id);
    expect(error).not.toBeNull();
    const { data } = await service.from("profiles").select("role").eq("id", student.id).single();
    expect(data!.role).toBe("student");
  });

  it("students can update their own name but not other profiles", async () => {
    const ok = await student.client.from("profiles").update({ full_name: "Тест" }).eq("id", student.id).select();
    expect(ok.data![0].full_name).toBe("Тест");
    const other = await student.client.from("profiles").update({ full_name: "x" }).eq("id", premium.id).select();
    expect(other.data).toEqual([]);
  });

  it("students cannot call internal activation or read others' data", async () => {
    const { error } = await student.client.rpc("activate_payment", { p_payment: crypto.randomUUID(), p_actor: student.id });
    expect(error).not.toBeNull();
    const { data } = await student.client.from("practice_answers").select("*").eq("user_id", premium.id);
    expect(data).toEqual([]);
    const conf = await student.client.rpc("admin_confirm_payment", { p_payment: crypto.randomUUID() });
    expect(conf.error?.message).toContain("not_allowed");
  });

  it("only reviewers can approve questions; staff edits are audited", async () => {
    const editor = await makeUser("editor");
    const { data: cat } = await service.from("categories").select("id").limit(1).single();
    const ins = await editor.client.from("questions").insert({ category_id: cat!.id, review_status: "approved" }).select();
    expect(ins.error?.message).toContain("only_reviewers_can_approve");
    const draft = await editor.client.from("questions").insert({ category_id: cat!.id }).select().single();
    expect(draft.error).toBeNull();
    const pub = await editor.client.from("questions").update({ status: "published" }).eq("id", draft.data!.id);
    expect(pub.error).not.toBeNull(); // check constraint: published requires approval
    const appr = await admin.client.from("questions").update({ review_status: "approved", status: "published" }).eq("id", draft.data!.id).select().single();
    expect(appr.error).toBeNull();
    expect(appr.data!.reviewed_by).toBe(admin.id);
    const { data: logs } = await service.from("admin_audit_logs").select("*").eq("entity_id", draft.data!.id);
    expect(logs!.length).toBeGreaterThanOrEqual(2);
    await service.from("questions").delete().eq("id", draft.data!.id);
  });
});

describe("practice engine", () => {
  it("serves only free questions to free users, without correctness", async () => {
    const { data: sid } = await student.client.rpc("start_practice", { p_mode: "mixed", p_category: null });
    const { data: qs, error } = await student.client.rpc("get_practice_questions", { p_session: sid, p_locale: "en", p_limit: 30 });
    expect(error).toBeNull();
    const ids = (qs as { id: string; answers: Record<string, unknown>[] }[]).map((q) => q.id);
    const { data: freeRows } = await service.from("questions").select("id").eq("is_free", true).in("id", ids);
    expect(freeRows!.length).toBe(ids.length);
    expect(JSON.stringify(qs)).not.toContain("is_correct");
  });

  it("grades answers, records mistakes and resolves them after two correct answers", async () => {
    const u = await makeUser();
    await grantPremium(u.id);
    const { data: sid } = await u.client.rpc("start_practice", { p_mode: "mixed", p_category: null });
    const { data: qs } = await u.client.rpc("get_practice_questions", { p_session: sid, p_locale: "mk", p_limit: 1 });
    const q = (qs as { id: string }[])[0];
    const wrong = await u.client.rpc("submit_practice_answer", { p_session: sid, p_question: q.id, p_answer_ids: [await wrongId(q.id)], p_locale: "mk" });
    expect(wrong.data.is_correct).toBe(false);
    expect(wrong.data.correct_answer_ids).toEqual(await correctIds(q.id));
    let { data: m } = await u.client.from("mistakes").select("*").eq("question_id", q.id).single();
    expect(m!.wrong_count).toBe(1);

    for (let i = 0; i < 2; i++) {
      const { data: s2 } = await u.client.rpc("start_practice", { p_mode: "mistakes", p_category: null });
      const r = await u.client.rpc("submit_practice_answer", { p_session: s2, p_question: q.id, p_answer_ids: await correctIds(q.id), p_locale: "mk" });
      expect(r.data.is_correct).toBe(true);
    }
    ({ data: m } = await u.client.from("mistakes").select("*").eq("question_id", q.id).single());
    expect(m!.resolved_at).not.toBeNull();
    const { data: prog } = await u.client.from("student_progress").select("answered,correct");
    expect(prog!.reduce((a, r) => a + r.answered, 0)).toBe(3);
  });

  it("multi-answer questions need exactly the full correct set", async () => {
    const { data: multi } = await service.from("questions").select("id").eq("multiple_correct", true).eq("is_free", true).limit(1).single();
    const u = await makeUser();
    const { data: sid } = await u.client.rpc("start_practice", { p_mode: "mixed", p_category: null });
    const ids = await correctIds(multi!.id);
    const partial = await u.client.rpc("submit_practice_answer", { p_session: sid, p_question: multi!.id, p_answer_ids: ids.slice(0, 1), p_locale: "en" });
    expect(partial.data.is_correct).toBe(false);
    const { data: sid2 } = await u.client.rpc("start_practice", { p_mode: "mixed", p_category: null });
    const full = await u.client.rpc("submit_practice_answer", { p_session: sid2, p_question: multi!.id, p_answer_ids: ids, p_locale: "en" });
    expect(full.data.is_correct).toBe(true);
  });

  it("enforces the free daily limit and blocks premium-only questions", async () => {
    const u = await makeUser();
    await service.from("app_settings").update({ value: 2 }).eq("key", "free_daily_limit");
    try {
      const { data: frees } = await service.from("questions").select("id").eq("is_free", true).eq("status", "published").limit(3);
      const { data: sid } = await u.client.rpc("start_practice", { p_mode: "mixed", p_category: null });
      for (const q of frees!.slice(0, 2)) {
        const r = await u.client.rpc("submit_practice_answer", { p_session: sid, p_question: q.id, p_answer_ids: await correctIds(q.id), p_locale: "en" });
        expect(r.error).toBeNull();
      }
      const third = await u.client.rpc("submit_practice_answer", { p_session: sid, p_question: frees![2].id, p_answer_ids: await correctIds(frees![2].id), p_locale: "en" });
      expect(third.error?.message).toContain("daily_limit_reached");
      const access = await u.client.rpc("get_my_access");
      expect(access.data.remaining_today).toBe(0);
    } finally {
      await service.from("app_settings").update({ value: 20 }).eq("key", "free_daily_limit");
    }
    const { data: paid } = await service.from("questions").select("id").eq("is_free", false).eq("status", "published").limit(1).single();
    const { data: sid } = await u.client.rpc("start_practice", { p_mode: "mixed", p_category: null });
    const r = await u.client.rpc("submit_practice_answer", { p_session: sid, p_question: paid!.id, p_answer_ids: await correctIds(paid!.id), p_locale: "en" });
    expect(r.error?.message).toContain("premium_required");
  });
});

describe("exam simulator", () => {
  it("is premium-only", async () => {
    const r = await student.client.rpc("start_exam");
    expect(r.error?.message).toContain("premium_required");
  });

  it("grades a full exam correctly on the server", async () => {
    const u = await makeUser();
    await grantPremium(u.id);
    const { data: sid, error } = await u.client.rpc("start_exam");
    expect(error).toBeNull();
    const again = await u.client.rpc("start_exam");
    expect(again.data).toBe(sid); // resumes the in-progress exam
    const { data: exam } = await u.client.rpc("get_exam_session", { p_session: sid, p_locale: "sq" });
    expect(exam.questions.length).toBe(20);
    expect(JSON.stringify(exam)).not.toContain("correct_answer_ids");
    // answer 16 correctly, 3 wrong, leave 1 unanswered
    for (const [i, q] of (exam.questions as { id: string }[]).entries()) {
      if (i === 19) continue;
      const ids = i < 16 ? await correctIds(q.id) : [await wrongId(q.id)];
      const s = await u.client.rpc("save_exam_answer", { p_session: sid, p_question: q.id, p_answer_ids: ids, p_flagged: i === 3 });
      expect(s.error).toBeNull();
    }
    const { data: result } = await u.client.rpc("submit_exam", { p_session: sid });
    const { data: pts } = await service.from("questions").select("id,points").in("id", (exam.questions as { id: string }[]).map((q) => q.id));
    const byId = new Map(pts!.map((p) => [p.id, p.points]));
    const max = (exam.questions as { id: string }[]).reduce((a, q) => a + byId.get(q.id)!, 0);
    const got = (exam.questions as { id: string }[]).slice(0, 16).reduce((a, q) => a + byId.get(q.id)!, 0);
    expect(result.max_points).toBe(max);
    expect(result.score_points).toBe(got);
    expect(result.passed).toBe((got * 100) / max >= 80);
    const review = await u.client.rpc("get_exam_session", { p_session: sid, p_locale: "en" });
    expect(review.data.questions[0].correct_answer_ids.length).toBeGreaterThan(0);
    const late = await u.client.rpc("save_exam_answer", { p_session: sid, p_question: exam.questions[19].id, p_answer_ids: [], p_flagged: false });
    expect(late.error?.message).toContain("exam_closed");
  });
});

describe("intersections", () => {
  it("accepts any order within a simultaneous group and rejects wrong orders", async () => {
    const { data: list } = await premium.client.rpc("get_intersections", { p_locale: "en" });
    const simult = (list as { id: string; slug: string }[]).find((s) => s.slug === "simultaneous-right-turns")!;
    const three = (list as { id: string; slug: string }[]).find((s) => s.slug === "three-vehicles")!;
    expect((await premium.client.rpc("submit_intersection", { p_id: simult.id, p_answer: ["B", "A"], p_locale: "en" })).data.is_correct).toBe(true);
    expect((await premium.client.rpc("submit_intersection", { p_id: three.id, p_answer: ["C", "A", "B"], p_locale: "en" })).data.is_correct).toBe(true);
    expect((await premium.client.rpc("submit_intersection", { p_id: three.id, p_answer: ["A", "C", "B"], p_locale: "en" })).data.is_correct).toBe(false);
    const scen = await premium.client.rpc("get_intersection", { p_id: three.id, p_locale: "en" });
    expect(JSON.stringify(scen.data)).not.toContain("correct_order");
  });

  it("locks premium scenarios for free users", async () => {
    const { data: list } = await student.client.rpc("get_intersections", { p_locale: "en" });
    const locked = (list as { id: string; locked: boolean }[]).find((s) => s.locked)!;
    const r = await student.client.rpc("get_intersection", { p_id: locked.id, p_locale: "en" });
    expect(r.error?.message).toContain("premium_required");
  });
});

describe("payments and entitlements", () => {
  it("activates premium only after admin confirmation, idempotently, and extends correctly", async () => {
    const u = await makeUser();
    const { data: pay } = await u.client.rpc("create_payment", { p_provider: "bank_transfer" });
    expect(pay.status).toBe("pending");
    expect(pay.amount_mkd).toBe(299);
    expect((await u.client.rpc("get_my_access")).data.is_premium).toBe(false);
    const { error: forge } = await u.client.from("payments").update({ status: "paid" }).eq("id", pay.id);
    const { data: still } = await service.from("payments").select("status").eq("id", pay.id).single();
    expect(forge === null ? still!.status : "pending").toBe("pending");
    const s1 = await admin.client.rpc("admin_confirm_payment", { p_payment: pay.id });
    expect(s1.error).toBeNull();
    const s2 = await admin.client.rpc("admin_confirm_payment", { p_payment: pay.id });
    expect(s2.data.id).toBe(s1.data.id); // idempotent
    const access = (await u.client.rpc("get_my_access")).data;
    expect(access.is_premium).toBe(true);
    const days = (new Date(access.premium_until).getTime() - Date.now()) / 864e5;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThan(30.1);
    // second payment extends from current expiry
    const { data: pay2 } = await u.client.rpc("create_payment", { p_provider: "bank_transfer" });
    await admin.client.rpc("admin_confirm_payment", { p_payment: pay2.id });
    const until2 = (await u.client.rpc("get_my_access")).data.premium_until;
    expect((new Date(until2).getTime() - Date.now()) / 864e5).toBeGreaterThan(59.9);
  });

  it("expired subscriptions do not grant access", async () => {
    const u = await makeUser();
    await service.from("subscriptions").insert({
      user_id: u.id, plan: "admin_grant", starts_at: new Date(Date.now() - 40 * 864e5).toISOString(), ends_at: new Date(Date.now() - 864e5).toISOString(),
    });
    expect((await u.client.rpc("get_my_access")).data.is_premium).toBe(false);
    expect((await u.client.rpc("start_exam")).error?.message).toContain("premium_required");
  });
});
