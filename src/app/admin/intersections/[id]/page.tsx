import { notFound } from "next/navigation";
import { AdminHeader } from "@/components/admin/ui";
import { IntersectionEditor } from "@/components/admin/intersection-editor";
import type { IntersectionInput } from "@/lib/admin/intersection-defaults";
import { Notice } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { requireStaffPage } from "@/lib/admin/guard";
import { hasRole } from "@/lib/data/session";

export const metadata = { title: "Edit intersection" };

export default async function EditIntersection({ params }: { params: Promise<{ id: string }> }) {
  const p = await requireStaffPage("editor");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: s } = await supabase.from("intersection_scenarios").select("*,intersection_translations(*)").eq("id", id).maybeSingle();
  if (!s) notFound();
  const tr = s.intersection_translations as ({ locale: "mk" | "sq" | "en" } & IntersectionInput["translations"]["mk"])[];
  const pick = (l: "mk" | "sq" | "en") => {
    const t = tr.find((x) => x.locale === l);
    return { title: t?.title ?? "", prompt: t?.prompt ?? "", explanation: t?.explanation ?? "", rule_reference: t?.rule_reference ?? "" };
  };
  const initial: IntersectionInput = {
    id: s.id, slug: s.slug, scene: s.scene, correct_order: s.correct_order, difficulty: s.difficulty, sort_order: s.sort_order, status: s.status,
    review_status: s.review_status, source_reference: s.source_reference, last_verified_at: s.last_verified_at, is_free: s.is_free,
    translations: { mk: pick("mk"), sq: pick("sq"), en: pick("en") },
  };
  return (
    <>
      <AdminHeader title={initial.translations.mk.title || s.slug} back={{ href: "/admin/intersections", label: "Intersections" }} />
      {s.is_dev_seed ? <Notice tone="signal" className="mb-6">Development scenario. Have an instructor confirm the order and rule reference before launch.</Notice> : null}
      <IntersectionEditor key={s.updated_at} initial={initial} isReviewer={hasRole(p.role, "reviewer")} />
    </>
  );
}
