import { notFound } from "next/navigation";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { PracticeRunner } from "@/components/practice/practice-runner";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/data/session";
import type { QPayload } from "@/lib/data/types";
import { pickLocale } from "@/lib/utils";

export const metadata = { title: "Practice" };

export default async function PracticePage({ params }: PageProps<"/[locale]/app/practice/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: session } = await supabase.from("practice_sessions").select("id,mode,category_id,answered_count,correct_count,categories(name)").eq("id", id).single();
  if (!session) notFound();
  const [{ data: questions }, access] = await Promise.all([
    supabase.rpc("get_practice_questions", { p_session: id, p_locale: await getLocale(), p_limit: 10 }),
    getAccess(),
  ]);
  const t = await getTranslations("app.dashboard");
  const catName = (session.categories as unknown as { name: Record<string, string> } | null)?.name;
  const title = catName ? pickLocale(catName, locale) : t("practiceMixed");
  return (
    <PracticeRunner
      sessionId={id}
      initial={(questions ?? []) as QPayload[]}
      initialAnswered={session.answered_count}
      initialCorrect={session.correct_count}
      title={title}
      mode={session.mode}
      categoryId={session.category_id}
      freeLimit={access?.free_daily_limit ?? 20}
    />
  );
}
