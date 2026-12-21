import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { Link, redirect } from "@/i18n/navigation";
import { IntersectionPlayer } from "@/components/intersections/player";
import { createClient } from "@/lib/supabase/server";
import { errorCode } from "@/lib/errors";
import type { Scene } from "@/lib/intersections/types";

export const metadata = { title: "Intersection" };

export default async function IntersectionPage({ params }: PageProps<"/[locale]/app/intersections/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getTranslations("app.intersections");
  const supabase = await createClient();
  const [{ data, error }, { data: list }] = await Promise.all([
    supabase.rpc("get_intersection", { p_id: id, p_locale: locale }),
    supabase.rpc("get_intersections", { p_locale: locale }),
  ]);
  if (error) {
    if (errorCode(error) === "premium_required") redirect({ href: "/app/upgrade", locale });
    notFound();
  }
  const items = (list ?? []) as { id: string; locked: boolean }[];
  const i = items.findIndex((x) => x.id === id);
  const next = items.slice(i + 1).find((x) => !x.locked)?.id ?? null;
  return (
    <>
      <Link href="/app/intersections" className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="size-4" />{t("back")}</Link>
      <h1 className="mb-6 text-2xl font-semibold sm:text-3xl">{data.title}</h1>
      <IntersectionPlayer key={id} id={id} scene={data.scene as Scene} prompt={data.prompt} nextId={next} />
    </>
  );
}
