import { getTranslations, setRequestLocale } from "next-intl/server";
import { CheckCircle2, Lock, Waypoints } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { AppPageHeader } from "@/components/app/page-header";
import { LockedPanel } from "@/components/app/locked";
import { Badge, EmptyState } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Intersections" };

type Item = { id: string; slug: string; title: string; difficulty: number; is_free: boolean; locked: boolean; attempts: number; solved: boolean };

export default async function IntersectionsPage({ params }: PageProps<"/[locale]/app/intersections">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("app.intersections");
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_intersections", { p_locale: locale });
  const items = (data ?? []) as Item[];
  const anyLocked = items.some((i) => i.locked);
  return (
    <>
      <AppPageHeader title={t("title")} lead={t("lead")} />
      {items.length === 0 ? <EmptyState icon={<Waypoints />} title={t("empty")} /> : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((s, i) => {
            const inner = (
              <>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-muted">{String(i + 1).padStart(2, "0")}</span>
                  {s.locked ? <Lock className="size-4 text-muted" /> : s.solved ? <CheckCircle2 className="size-4 text-go" /> : null}
                </div>
                <h2 className="mt-4 font-semibold leading-snug">{s.title}</h2>
                <div className="mt-4 flex items-center gap-2">
                  <span className="flex gap-0.5" aria-label={`${t("difficulty")}: ${t(`d${s.difficulty}` as "d1")}`}>
                    {[1, 2, 3].map((d) => <span key={d} className={cn("h-1.5 w-4 rounded-full", d <= s.difficulty ? "bg-ink" : "bg-line")} />)}
                  </span>
                  <span className="text-xs text-muted">{t(`d${s.difficulty}` as "d1")}</span>
                  {s.solved ? <Badge tone="go" className="ml-auto">{t("solved")}</Badge> : <span className="ml-auto text-xs text-muted">{t("attempts", { count: s.attempts })}</span>}
                </div>
              </>
            );
            return (
              <li key={s.id}>
                {s.locked ? (
                  <div className="h-full rounded-md border border-dashed border-line-strong bg-surface/60 p-5 opacity-70">{inner}</div>
                ) : (
                  <Link href={`/app/intersections/${s.id}`} className="block h-full rounded-md border border-line bg-surface p-5 transition-[border,transform] hover:-translate-y-0.5 hover:border-ink">{inner}</Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {anyLocked ? <LockedPanel className="mt-6" /> : null}
    </>
  );
}
