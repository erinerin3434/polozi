import { getTranslations, setRequestLocale } from "next-intl/server";
import { icons, Shuffle, ArrowRight } from "lucide-react";
import { AppPageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Meter, EmptyState, Badge } from "@/components/ui/misc";
import { getCategoryOverview } from "@/lib/data/student";
import { getAccess } from "@/lib/data/session";
import { startPracticeAction } from "@/lib/actions/student";
import { pickLocale, pct } from "@/lib/utils";

export const metadata = { title: "Learn" };

function toPascal(s: string) { return s.replace(/(^|-)(\w)/g, (_, __, c: string) => c.toUpperCase()); }

export default async function LearnPage({ params }: PageProps<"/[locale]/app/learn">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("app.learn");
  const [cats, access] = await Promise.all([getCategoryOverview(), getAccess()]);
  const premium = !!access?.is_premium;

  return (
    <>
      <AppPageHeader title={t("title")} lead={t("lead")} />
      <form action={startPracticeAction.bind(null, "mixed", null)} className="mb-6">
        <button className="group flex w-full items-center gap-4 rounded-md border border-ink bg-ink p-5 text-left text-white transition-transform hover:-translate-y-0.5">
          <span className="grid size-11 place-items-center rounded-sm bg-signal text-ink"><Shuffle className="size-5" /></span>
          <span className="flex-1">
            <span className="block font-semibold">{t("mixedTitle")}</span>
            <span className="block text-sm text-white/65">{t("mixedBody")}</span>
          </span>
          <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" />
        </button>
      </form>

      {cats.length === 0 ? <EmptyState title={t("empty")} /> : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {cats.map((c, i) => {
            const Icon = icons[toPascal(c.icon) as keyof typeof icons] ?? icons.BookOpen;
            const acc = pct(c.correct, c.answered);
            const available = premium ? c.published_count : c.free_count;
            return (
              <li key={c.category_id} className="animate-rise" style={{ animationDelay: `${i * 35}ms` }}>
                <div className="flex h-full flex-col rounded-md border border-line bg-surface p-5 transition-colors hover:border-line-strong">
                  <div className="flex items-start gap-4">
                    <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-sunken text-ink"><Icon className="size-[18px]" aria-hidden /></span>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-semibold leading-snug">{pickLocale(c.name, locale)}</h2>
                      <p className="mt-0.5 text-sm text-muted">{pickLocale(c.description, locale)}</p>
                    </div>
                  </div>
                  <div className="mt-5 flex-1">
                    {c.answered > 0 ? (
                      <>
                        <Meter value={acc} tone={acc >= 85 ? "go" : acc >= 60 ? "signal" : "stop"} label={pickLocale(c.name, locale)} />
                        <p className="mt-2 text-xs text-muted">{t("progress", { answered: c.answered, acc })}</p>
                      </>
                    ) : <p className="text-xs text-muted">{t("notStarted")}</p>}
                  </div>
                  <div className="mt-5 flex items-center justify-between gap-3">
                    <span className="text-sm text-ink-2">
                      {c.published_count === 0 ? t("noQuestions") : t("questions", { count: c.published_count })}
                      {!premium && c.published_count > 0 ? <Badge tone="neutral" className="ml-2">{t("freeQuestions", { count: c.free_count })}</Badge> : null}
                    </span>
                    <form action={startPracticeAction.bind(null, "category", c.category_id)}>
                      <Button size="sm" disabled={available === 0}>{t("start")}</Button>
                    </form>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
