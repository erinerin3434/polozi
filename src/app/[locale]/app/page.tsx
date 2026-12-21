import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Flame, Target, CheckCircle2, NotebookPen, Megaphone, Info, Timer, BookOpen } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Panel, Meter, Badge } from "@/components/ui/misc";
import { ReadinessDial } from "@/components/app/readiness-dial";
import { MobileMoreLinks } from "@/components/app/nav";
import { getDashboardData } from "@/lib/data/student";
import { READINESS } from "@/lib/readiness";
import { pickLocale } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

export default async function Dashboard({ params }: PageProps<"/[locale]/app">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("app.dashboard");
  const fmt = await getFormatter();
  const d = await getDashboardData(locale);
  const firstName = d.profile.full_name.split(" ")[0];
  const goal = d.profile.daily_goal;

  const recText = (() => {
    switch (d.rec.kind) {
      case "start": return { title: t("recStartTitle"), body: t("recStartBody") };
      case "mistakes": return { title: t("recMistakesTitle"), body: t("recMistakesBody", { count: d.rec.count }) };
      case "weak": return { title: t("recWeakTitle", { topic: d.rec.topic }), body: t("recWeakBody", { acc: d.rec.acc }) };
      case "untouched": return { title: t("recUntouchedTitle", { topic: d.rec.topic }), body: t("recUntouchedBody") };
      case "exam": return { title: t("recExamTitle"), body: t("recExamBody") };
    }
  })();

  const stats = [
    { icon: CheckCircle2, label: t("answered"), value: fmt.number(d.totalAnswered) },
    { icon: Target, label: t("accuracy"), value: d.accuracy === null ? "—" : `${d.accuracy}%` },
    { icon: Flame, label: t("streak"), value: t("streakDays", { count: d.streak.current }) },
    { icon: NotebookPen, label: t("mistakesOpen"), value: fmt.number(d.openMistakes), href: "/app/mistakes" },
  ];

  return (
    <div className="space-y-6">
      <div className="animate-rise">
        <h1 className="text-[1.75rem] font-semibold sm:text-3xl">{firstName ? t("greeting", { name: firstName }) : t("greetingNoName")}</h1>
        <p className="mt-1 text-ink-2">{t("lead")}</p>
      </div>

      {d.announcements.map((a) => (
        <div key={a.id} className="flex gap-3 rounded-md border border-sign/25 bg-sign-soft px-4 py-3.5 text-sm text-[#173f86]">
          <Megaphone className="mt-0.5 size-4 shrink-0" />
          <div><p className="font-semibold">{pickLocale(a.title, locale)}</p>{pickLocale(a.body, locale) ? <p className="mt-0.5">{pickLocale(a.body, locale)}</p> : null}</div>
        </div>
      ))}

      {/* Recommendation */}
      <Link href={d.rec.href} prefetch={false} className="group flex items-center gap-5 overflow-hidden rounded-md bg-asphalt p-5 text-white transition-transform hover:-translate-y-0.5 sm:p-6">
        <div className="grid size-12 shrink-0 place-items-center rounded-sm bg-signal text-ink">
          {d.rec.kind === "exam" ? <Timer className="size-5" /> : d.rec.kind === "mistakes" ? <NotebookPen className="size-5" /> : <BookOpen className="size-5" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="eyebrow !text-signal">{t("nextTitle")}</p>
          <p className="mt-1 text-lg font-semibold leading-snug">{recText.title}</p>
          <p className="mt-0.5 text-sm text-white/65">{recText.body}</p>
        </div>
        <ArrowRight className="size-5 shrink-0 transition-transform group-hover:translate-x-1" />
      </Link>

      <div className="grid gap-px overflow-hidden rounded-md border border-line bg-line grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => {
          const inner = (
            <>
              <s.icon className="size-4 text-muted" aria-hidden />
              <p className="mt-3 font-mono text-2xl font-semibold tabular">{s.value}</p>
              <p className="mt-0.5 text-sm text-muted">{s.label}</p>
            </>
          );
          return s.href
            ? <Link key={s.label} href={s.href} className="bg-surface p-5 transition-colors hover:bg-paper">{inner}</Link>
            : <div key={s.label} className="bg-surface p-5">{inner}</div>;
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        {/* Readiness */}
        <Panel className="p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">{t("readiness")}</h2>
            {d.readiness.available ? <Badge tone={d.readiness.level === "high" ? "go" : d.readiness.level === "mid" ? "signal" : "stop"}>{t(`level_${d.readiness.level}`)}</Badge> : null}
          </div>
          {d.readiness.available ? (
            <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
              <ReadinessDial value={d.readiness.score} />
              <p className="text-sm leading-relaxed text-ink-2">
                {t("readinessParts", { a: d.readiness.accuracy, c: d.readiness.coverage, e: d.readiness.exams === null ? t("readinessNoExams") : `${d.readiness.exams}%` })}
              </p>
            </div>
          ) : (
            <div className="mt-4">
              <Meter value={(d.readiness.answered / d.readiness.min) * 100} tone="signal" label={t("readiness")} />
              <p className="mt-3 text-sm text-ink-2">{t("readinessNotEnough", { min: d.readiness.min, count: d.readiness.answered })}</p>
            </div>
          )}
          <details className="mt-5 border-t border-line pt-4 text-sm">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 font-medium text-sign"><Info className="size-4" />{t("readinessHow")}</summary>
            <p className="mt-2 leading-relaxed text-ink-2">
              {t("readinessExplain", {
                wa: READINESS.W.a * 100, wc: READINESS.W.c * 100, we: READINESS.W.e * 100, recent: READINESS.RECENT,
                perTopic: READINESS.PER_TOPIC, wa2: READINESS.W2.a * 100, wc2: READINESS.W2.c * 100,
              })}
            </p>
          </details>
        </Panel>

        {/* Daily goal + weakest */}
        <div className="space-y-6">
          <Panel className="p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{t("dailyGoal")}</h2>
              <span className="font-mono text-sm text-muted tabular">{d.todayAnswered}/{goal}</span>
            </div>
            <Meter className="mt-4 h-2" value={(d.todayAnswered / goal) * 100} tone={d.todayAnswered >= goal ? "go" : "ink"} label={t("dailyGoal")} />
            <p className="mt-3 text-sm text-ink-2">{d.todayAnswered >= goal ? t("dailyGoalDone") : t("dailyGoalProgress", { done: d.todayAnswered, goal })}</p>
          </Panel>
          <Panel className="p-6">
            <h2 className="font-semibold">{t("weakTitle")}</h2>
            {d.weak.length ? (
              <ul className="mt-4 space-y-4">
                {d.weak.map((w) => (
                  <li key={w.id}>
                    <Link href={`/app/practice/new?category=${w.id}`} prefetch={false} className="group block">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium group-hover:underline">{w.name}</span>
                        <span className="font-mono tabular text-muted">{w.acc}%</span>
                      </div>
                      <Meter className="mt-2" value={w.acc} tone={w.acc >= 85 ? "go" : w.acc >= 60 ? "signal" : "stop"} label={w.name} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-ink-2">{t("weakEmpty")}</p>}
          </Panel>
        </div>
      </div>

      <MobileMoreLinks />

      <Panel>
        <h2 className="border-b border-line px-6 py-4 font-semibold">{t("recentTitle")}</h2>
        {d.activity.length ? (
          <ul className="divide-y divide-line">
            {d.activity.map((a) => (
              <li key={`${a.kind}-${a.id}`}>
                <Link href={a.kind === "exam" ? `/app/exam/${a.id}` : `/app/practice/${a.id}`} className="flex items-center justify-between gap-4 px-6 py-3.5 hover:bg-paper">
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-medium">
                      {a.kind === "exam" ? t("examSession") : a.label.mode === "mistakes" ? t("practiceMistakes") : a.label.topic ? t("practiceSession", { topic: a.label.topic }) : t("practiceMixed")}
                    </p>
                    <p className="text-xs text-muted">{fmt.relativeTime(new Date(a.at))}</p>
                  </div>
                  {a.kind === "exam" ? (
                    <Badge tone={a.passed ? "go" : "stop"}>{a.percent}% · {a.passed ? t("passed") : t("failed")}</Badge>
                  ) : <span className="shrink-0 font-mono text-sm text-ink-2 tabular">{t("resultCorrect", { correct: a.correct!, total: a.total! })}</span>}
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="px-6 py-8 text-sm text-ink-2">{t("recentEmpty")}</p>}
      </Panel>
    </div>
  );
}
