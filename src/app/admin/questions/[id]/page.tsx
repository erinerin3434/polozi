import { notFound } from "next/navigation";
import Link from "next/link";
import { AdminHeader, StatusBadge } from "@/components/admin/ui";
import { QuestionEditor } from "@/components/admin/question-editor";
import { ReviewPanel } from "@/components/admin/review-panel";
import { Badge, Notice, Panel } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { requireStaffPage } from "@/lib/admin/guard";
import { hasRole } from "@/lib/data/session";
import type { QuestionPayload } from "@/lib/admin/question-csv";
import { pickLocale } from "@/lib/utils";

export const metadata = { title: "Edit question" };

type L = "mk" | "sq" | "en";

export default async function QuestionPage({ params }: { params: Promise<{ id: string }> }) {
  const profile = await requireStaffPage("editor");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: q }, { data: cats }, { data: reviews }, { data: reports }, { data: stats }] = await Promise.all([
    supabase.from("questions").select("*,question_translations(locale,prompt,explanation),answers(id,position,is_correct,answer_translations(locale,text))").eq("id", id).maybeSingle(),
    supabase.from("categories").select("id,name").order("sort_order"),
    supabase.from("question_reviews").select("id,from_status,to_status,note,created_at,profiles(full_name)").eq("question_id", id).order("created_at", { ascending: false }).limit(20),
    supabase.from("user_reports").select("id,reason,message,status,created_at").eq("question_id", id).order("created_at", { ascending: false }).limit(10),
    supabase.from("practice_answers").select("is_correct").eq("question_id", id).limit(5000),
  ]);
  if (!q) notFound();

  const tr = q.question_translations as { locale: L; prompt: string; explanation: string }[];
  const answers = [...(q.answers as { id: string; position: number; is_correct: boolean; answer_translations: { locale: L; text: string }[] }[])].sort((a, b) => a.position - b.position);
  const t = (l: L) => tr.find((x) => x.locale === l) ?? { prompt: "", explanation: "" };
  const initial: QuestionPayload = {
    id: q.id, category_id: q.category_id, difficulty: q.difficulty, multiple_correct: q.multiple_correct, points: q.points,
    image_path: q.image_path, origin: q.origin, source_id: q.source_id, source_reference: q.source_reference, last_verified_at: q.last_verified_at,
    is_free: q.is_free, status: q.status,
    translations: { mk: { prompt: t("mk").prompt, explanation: t("mk").explanation }, sq: { prompt: t("sq").prompt, explanation: t("sq").explanation }, en: { prompt: t("en").prompt, explanation: t("en").explanation } },
    answers: answers.map((a) => ({
      id: a.id, is_correct: a.is_correct,
      text: { mk: a.answer_translations.find((x) => x.locale === "mk")?.text ?? "", sq: a.answer_translations.find((x) => x.locale === "sq")?.text ?? "", en: a.answer_translations.find((x) => x.locale === "en")?.text ?? "" },
    })),
  };
  const attempts = stats?.length ?? 0;
  const correctRate = attempts ? Math.round((100 * (stats ?? []).filter((s) => s.is_correct).length) / attempts) : null;

  return (
    <>
      <AdminHeader title="Edit question" back={{ href: "/admin/questions", label: "Questions" }}
        lead={<span className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-mono text-xs text-muted">{q.id}</span>
          {q.is_dev_seed ? <Badge tone="signal">development seed — not for production</Badge> : null}
          {attempts ? <span>{attempts} answers · {correctRate}% correct</span> : <span className="text-muted">No answers yet</span>}
        </span>} />
      {q.is_dev_seed ? <Notice tone="signal" className="mb-6">This question was written for development. Verify it against the official rules with a qualified instructor, or archive it, before going live.</Notice> : null}
      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <ReviewPanel id={q.id} review={q.review_status} status={q.status} isReviewer={hasRole(profile.role, "reviewer")} />
        <Panel className="p-5">
          <h2 className="font-semibold">History & reports</h2>
          <ul className="mt-3 max-h-48 space-y-2 overflow-y-auto text-sm">
            {(reports ?? []).map((r) => (
              <li key={r.id} className="rounded-sm bg-stop-soft/60 p-2">
                <span className="font-medium">Report: {r.reason.replace("_", " ")}</span> <StatusBadge status={r.status} />
                {r.message ? <p className="text-ink-2">{r.message}</p> : null}
              </li>
            ))}
            {(reviews ?? []).map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-xs text-muted">{new Date(r.created_at).toISOString().slice(0, 16).replace("T", " ")}</span>
                <span>{(r.profiles as unknown as { full_name: string } | null)?.full_name ?? "System"}</span>
                <StatusBadge status={r.to_status} />
                {r.note ? <span className="w-full text-ink-2">“{r.note}”</span> : null}
              </li>
            ))}
            {!reviews?.length && !reports?.length ? <li className="text-muted">No review activity yet.</li> : null}
          </ul>
          {reports?.length ? <Link href="/admin/reports" className="mt-2 inline-block text-sm text-sign underline">All reports</Link> : null}
        </Panel>
      </div>
      <QuestionEditor key={q.updated_at} initial={initial} approved={q.review_status === "approved"}
        categories={(cats ?? []).map((c) => ({ id: c.id as string, name: pickLocale(c.name, "en") }))} />
    </>
  );
}
