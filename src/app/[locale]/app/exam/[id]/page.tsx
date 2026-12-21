import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { RotateCcw, ShieldAlert } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { ExamRunner } from "@/components/exam/exam-runner";
import { ExamReview } from "@/components/exam/exam-review";
import { Button } from "@/components/ui/button";
import { Meter, Panel } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { getCategoryOverview } from "@/lib/data/student";
import type { ExamSession } from "@/lib/data/types";
import { cn, pickLocale } from "@/lib/utils";

export const metadata = { title: "Mock exam" };

export default async function ExamSessionPage({ params }: PageProps<"/[locale]/app/exam/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  let { data, error } = await supabase.rpc("get_exam_session", { p_session: id, p_locale: locale });
  if (error || !data) notFound();
  let exam = data as ExamSession;

  // Time ran out while away: grade it now with the saved answers.
  if (exam.status === "in_progress" && new Date(exam.expires_at).getTime() + 15000 < new Date(exam.server_now).getTime()) {
    await supabase.rpc("submit_exam", { p_session: id });
    ({ data, error } = await supabase.rpc("get_exam_session", { p_session: id, p_locale: locale }));
    exam = data as ExamSession;
  }

  if (exam.status === "in_progress") return <ExamRunner exam={exam} />;

  const t = await getTranslations("app.exam");
  const cats = await getCategoryOverview();
  const byCat = new Map<string, { name: string; total: number; correct: number }>();
  for (const q of exam.questions) {
    const c = cats.find((x) => x.category_id === q.category_id);
    const row = byCat.get(q.category_id) ?? { name: c ? pickLocale(c.name, locale) : "—", total: 0, correct: 0 };
    row.total++; if (q.is_correct) row.correct++;
    byCat.set(q.category_id, row);
  }
  const minutes = exam.submitted_at ? Math.max(1, Math.round((new Date(exam.submitted_at).getTime() - new Date(exam.started_at).getTime()) / 60000)) : null;

  return (
    <div className="space-y-8">
      <div className={cn("relative overflow-hidden rounded-lg p-6 text-white sm:p-8", exam.passed ? "bg-go" : "bg-asphalt")}>
        <div aria-hidden className={cn("lane absolute inset-x-0 bottom-0", exam.passed ? "text-white/25" : "text-stop")} />
        <p className="eyebrow !text-white/70">{t("resultTitle")}</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-4xl font-semibold sm:text-5xl">{exam.passed ? t("passed") : t("failed")}</p>
            <p className="mt-2 text-white/80">{t("score", { points: exam.score_points ?? 0, max: exam.max_points ?? 0 })} · {t("required", { percent: Number(exam.config.pass_percent) })}{minutes ? ` · ${t("duration", { minutes })}` : ""}</p>
          </div>
          <p className="font-mono text-6xl font-semibold tabular">{Number(exam.score_percent ?? 0)}%</p>
        </div>
      </div>
      {!exam.config.is_official_verified ? <p className="flex items-start gap-2 text-sm text-signal-ink"><ShieldAlert className="mt-0.5 size-4 shrink-0" />{t("unverified")}</p> : null}

      <Panel className="p-6">
        <h2 className="font-semibold">{t("byTopic")}</h2>
        <ul className="mt-5 space-y-4">
          {[...byCat.values()].sort((a, b) => a.correct / a.total - b.correct / b.total).map((r) => {
            const p = Math.round((r.correct / r.total) * 100);
            return (
              <li key={r.name}>
                <div className="flex justify-between text-sm"><span className="font-medium">{r.name}</span><span className="font-mono tabular text-muted">{r.correct}/{r.total}</span></div>
                <Meter className="mt-2" value={p} tone={p >= 85 ? "go" : p >= 60 ? "signal" : "stop"} label={r.name} />
              </li>
            );
          })}
        </ul>
      </Panel>

      <ExamReview questions={exam.questions} />

      <div className="flex justify-center"><Button asChild size="lg"><Link href="/app/exam"><RotateCcw />{t("newExam")}</Link></Button></div>
    </div>
  );
}
