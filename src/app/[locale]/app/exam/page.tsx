import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { Timer, ListChecks, Target, ShieldAlert, ShieldCheck, ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { AppPageHeader } from "@/components/app/page-header";
import { LockedPanel } from "@/components/app/locked";
import { StartExamButton } from "@/components/exam/start-exam-button";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, Notice, Panel } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { getAccess, getUser } from "@/lib/data/session";

export const metadata = { title: "Mock exam" };

export default async function ExamIntro({ params }: PageProps<"/[locale]/app/exam">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("app.exam");
  const fmt = await getFormatter();
  const supabase = await createClient();
  const user = await getUser();
  const [access, { data: config }, { data: sessions }] = await Promise.all([
    getAccess(),
    supabase.from("exam_configs").select("name,question_count,time_limit_minutes,pass_percent,is_official_verified,source_reference").eq("is_active", true).maybeSingle(),
    supabase.from("exam_sessions").select("id,status,started_at,expires_at,submitted_at,score_percent,passed,config_snapshot")
      .eq("user_id", user!.id).order("started_at", { ascending: false }).limit(20),
  ]);
  const inProgress = (sessions ?? []).find((s) => s.status === "in_progress" && new Date(s.expires_at) > new Date());
  const history = (sessions ?? []).filter((s) => s.status !== "in_progress");

  return (
    <>
      <AppPageHeader title={t("title")} lead={t("lead")} />
      {!config ? <Notice tone="signal">{t("noConfig")}</Notice> : (
        <Panel className="overflow-hidden">
          <div className="grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {[
              { icon: ListChecks, v: t("questions", { count: config.question_count }) },
              { icon: Timer, v: t("time", { minutes: config.time_limit_minutes }) },
              { icon: Target, v: t("passMark", { percent: Number(config.pass_percent) }) },
            ].map((x) => (
              <div key={x.v} className="flex items-center gap-3 p-5"><x.icon className="size-5 text-muted" /><span className="font-medium">{x.v}</span></div>
            ))}
          </div>
          <div className="border-t border-line p-5">
            {config.is_official_verified ? (
              <p className="flex items-start gap-2 text-sm text-go"><ShieldCheck className="mt-0.5 size-4 shrink-0" />{t("verified", { source: config.source_reference ?? "" })}</p>
            ) : (
              <p className="flex items-start gap-2 text-sm text-signal-ink"><ShieldAlert className="mt-0.5 size-4 shrink-0" />{t("unverified")}</p>
            )}
          </div>
          <div className="flex flex-col gap-3 border-t border-line bg-paper p-5 sm:flex-row sm:items-center">
            {!access?.is_premium ? <LockedPanel className="w-full" /> : inProgress ? (
              <Button asChild size="lg"><Link href={`/app/exam/${inProgress.id}`}>{t("resume")} <ArrowRight /></Link></Button>
            ) : <StartExamButton label={t("start")} />}
          </div>
        </Panel>
      )}

      <h2 className="mb-4 mt-10 text-lg font-semibold">{t("historyTitle")}</h2>
      {history.length === 0 ? <EmptyState icon={<Timer />} title={t("historyEmpty")} /> : (
        <Panel>
          <ul className="divide-y divide-line">
            {history.map((s) => (
              <li key={s.id}>
                <Link href={`/app/exam/${s.id}`} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-paper">
                  <div>
                    <p className="font-medium">{fmt.dateTime(new Date(s.submitted_at ?? s.started_at), { dateStyle: "medium", timeStyle: "short" })}</p>
                    <p className="text-xs text-muted">{(s.config_snapshot as { name: string }).name}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-lg font-semibold tabular">{Number(s.score_percent ?? 0)}%</span>
                    <Badge tone={s.passed ? "go" : "stop"}>{s.passed ? t("passed") : t("failed")}</Badge>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}
