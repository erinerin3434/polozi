import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { NotebookPen, Play, CheckCircle2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { AppPageHeader } from "@/components/app/page-header";
import { LockedPanel } from "@/components/app/locked";
import { QuestionImage } from "@/components/app/question-image";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/data/session";
import { getCategoryOverview } from "@/lib/data/student";
import { startPracticeAction } from "@/lib/actions/student";
import type { QPayload, QSolution } from "@/lib/data/types";
import { cn, pickLocale } from "@/lib/utils";

export const metadata = { title: "Mistakes" };

type Item = QPayload & QSolution & { wrong_count: number; correct_streak: number; last_wrong_at: string; resolved_at: string | null; last_selected: string[] | null };

export default async function MistakesPage({ params, searchParams }: PageProps<"/[locale]/app/mistakes">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const category = typeof sp.category === "string" && /^[0-9a-f-]{36}$/i.test(sp.category) ? sp.category : null;
  const showResolved = sp.resolved === "1";
  const t = await getTranslations("app.mistakes");
  const tp = await getTranslations("app.practice");
  const fmt = await getFormatter();
  const supabase = await createClient();
  const [access, cats, { data }] = await Promise.all([
    getAccess(), getCategoryOverview(),
    supabase.rpc("get_mistakes", { p_locale: locale, p_category: category, p_include_resolved: showResolved }),
  ]);
  const res = (data ?? { total: 0, visible: 0, is_limited: false, items: [] }) as { total: number; visible: number; is_limited: boolean; items: Item[] };
  const premium = !!access?.is_premium;
  const qs = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams();
    const merged = { category, resolved: showResolved ? "1" : null, ...patch };
    Object.entries(merged).forEach(([k, v]) => v && p.set(k, v));
    const s = p.toString();
    return `/app/mistakes${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <AppPageHeader title={t("title")} lead={t("lead")} actions={premium && res.total > 0 ? (
        <form action={startPracticeAction.bind(null, "mistakes", category)}><Button><Play />{t("practice")}</Button></form>
      ) : null} />

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <div className="-mx-1 flex max-w-full gap-1.5 overflow-x-auto px-1 pb-1">
          <Link href={qs({ category: null })} className={cn("shrink-0 rounded-full border px-3.5 py-1.5 text-sm", !category ? "border-ink bg-ink text-white" : "border-line-strong bg-surface hover:border-ink")}>{t("allTopics")}</Link>
          {cats.filter((c) => c.published_count > 0).map((c) => (
            <Link key={c.category_id} href={qs({ category: c.category_id })}
              className={cn("shrink-0 rounded-full border px-3.5 py-1.5 text-sm", category === c.category_id ? "border-ink bg-ink text-white" : "border-line-strong bg-surface hover:border-ink")}>
              {pickLocale(c.name, locale)}
            </Link>
          ))}
        </div>
        <Link href={qs({ resolved: showResolved ? null : "1" })} className="ml-auto flex items-center gap-2 text-sm text-ink-2">
          <span className={cn("grid size-4 place-items-center rounded-xs border", showResolved ? "border-ink bg-ink text-white" : "border-line-strong")}>{showResolved ? "✓" : ""}</span>
          {t("showMastered")}
        </Link>
      </div>

      {res.is_limited ? <div className="mb-6 space-y-3"><p className="text-sm text-ink-2">{t("limited", { visible: res.visible, total: res.total })}</p><LockedPanel /></div> : null}

      {res.items.length === 0 ? <EmptyState icon={<NotebookPen />} title={t("empty")} /> : (
        <ul className="space-y-4">
          {res.items.map((m) => (
            <li key={m.id} className={cn("rounded-md border bg-surface p-5 sm:p-6", m.resolved_at ? "border-go/30" : "border-line")}>
              <div className="flex flex-wrap items-center gap-2">
                {m.resolved_at ? <Badge tone="go"><CheckCircle2 className="size-3" />{t("mastered")}</Badge> : <Badge tone="stop">{t("open")}</Badge>}
                <Badge>{t("wrongCount", { count: m.wrong_count })}</Badge>
                {!m.resolved_at ? <Badge tone="signal">{t("streak", { count: m.correct_streak })}</Badge> : null}
                <span className="ml-auto text-xs text-muted">{fmt.relativeTime(new Date(m.last_wrong_at))}</span>
              </div>
              <div className={cn("mt-4 flex flex-col gap-4", m.image_path && "sm:flex-row sm:items-start")}>
                {m.image_path ? <QuestionImage path={m.image_path} className="size-16 shrink-0 sm:size-16" /> : null}
                <h2 className="text-lg font-semibold leading-snug">{m.prompt}</h2>
              </div>
              <ul className="mt-4 space-y-1.5 text-[15px]">
                {m.answers.map((a) => {
                  const ok = m.correct_answer_ids.includes(a.id);
                  const mine = m.last_selected?.includes(a.id);
                  return (
                    <li key={a.id} className={cn("flex items-start gap-2 rounded-sm px-3 py-2", ok ? "bg-go-soft text-ink" : mine ? "bg-stop-soft text-ink line-through decoration-stop/50" : "text-muted")}>
                      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", ok ? "bg-go" : mine ? "bg-stop" : "bg-line-strong")} />
                      <span>{a.text}{mine && !ok ? <span className="ml-2 text-xs no-underline">({t("yourLast")})</span> : null}</span>
                    </li>
                  );
                })}
              </ul>
              {m.explanation ? <p className="mt-4 border-t border-line pt-4 text-sm leading-relaxed text-ink-2"><span className="font-medium text-ink">{tp("explanation")}: </span>{m.explanation}</p> : null}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
