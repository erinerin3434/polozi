import Link from "next/link";
import { Download, Plus, Upload } from "lucide-react";
import { AdminHeader, FilterBar, Pager, StatusBadge, Table, Td, qs } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Badge } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { requireStaffPage } from "@/lib/admin/guard";
import { pickLocale } from "@/lib/utils";

export const metadata = { title: "Questions" };
const PAGE = 30;

export default async function QuestionsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaffPage("editor");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const supabase = await createClient();
  const { data: cats } = await supabase.from("categories").select("id,slug,name").order("sort_order");

  let q = supabase.from("questions")
    .select("id,status,review_status,origin,difficulty,is_free,is_dev_seed,last_verified_at,updated_at,category_id,question_translations(locale,prompt)", { count: "exact" })
    .order("updated_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (sp.category) q = q.eq("category_id", sp.category);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.review) q = q.eq("review_status", sp.review);
  if (sp.origin === "dev") q = q.eq("is_dev_seed", true);
  else if (sp.origin) q = q.eq("origin", sp.origin);
  if (sp.q?.trim()) {
    const { data: hits } = await supabase.from("question_translations").select("question_id").ilike("prompt", `%${sp.q.trim().replace(/[%_]/g, "")}%`).limit(500);
    q = q.in("id", [...new Set((hits ?? []).map((h) => h.question_id as string))].concat("00000000-0000-0000-0000-000000000000"));
  }
  const { data: rows, count, error } = await q;
  const catName = new Map((cats ?? []).map((c) => [c.id as string, pickLocale(c.name, "en")]));

  return (
    <>
      <AdminHeader title="Questions" lead="Every question needs a source, a review by a reviewer and all three languages before it can be published."
        actions={<>
          <Button asChild variant="outline" size="sm"><a href={`/admin/questions/export${qs(sp, { page: undefined })}`}><Download />Export CSV</a></Button>
          <Button asChild variant="outline" size="sm"><Link href="/admin/questions/import"><Upload />Import CSV</Link></Button>
          <Button asChild size="sm"><Link href="/admin/questions/new"><Plus />New question</Link></Button>
        </>} />
      <FilterBar>
        <Input name="q" defaultValue={sp.q} placeholder="Search text…" className="w-56" aria-label="Search" />
        <Select name="category" defaultValue={sp.category ?? ""} className="w-48" aria-label="Category">
          <option value="">All categories</option>
          {(cats ?? []).map((c) => <option key={c.id} value={c.id}>{pickLocale(c.name, "en")}</option>)}
        </Select>
        <Select name="status" defaultValue={sp.status ?? ""} className="w-36" aria-label="Status">
          <option value="">Any status</option><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option>
        </Select>
        <Select name="review" defaultValue={sp.review ?? ""} className="w-44" aria-label="Review">
          <option value="">Any review state</option><option value="draft">Not submitted</option><option value="in_review">In review</option>
          <option value="changes_requested">Changes requested</option><option value="approved">Approved</option>
        </Select>
        <Select name="origin" defaultValue={sp.origin ?? ""} className="w-44" aria-label="Origin">
          <option value="">Any origin</option><option value="official_published">Official (published)</option><option value="licensed">Licensed</option>
          <option value="original">Original practice</option><option value="dev">Development seed</option>
        </Select>
        <Button type="submit" variant="outline">Filter</Button>
        {Object.keys(sp).length ? <Button asChild variant="ghost"><Link href="/admin/questions">Reset</Link></Button> : null}
      </FilterBar>
      {error ? <p className="text-stop">{error.message}</p> : null}
      <Table head={["Question", "Category", "Origin", "Status", "Review", "Verified"]} empty="No questions match these filters.">
        {(rows ?? []).map((r) => {
          const tr = r.question_translations as { locale: string; prompt: string }[];
          const prompt = tr.find((t) => t.locale === "mk")?.prompt ?? tr[0]?.prompt ?? "—";
          const missing = ["mk", "sq", "en"].filter((l) => !tr.some((t) => t.locale === l));
          return (
            <tr key={r.id} className="hover:bg-paper/70">
              <Td className="max-w-[420px]">
                <Link href={`/admin/questions/${r.id}`} className="line-clamp-2 font-medium hover:underline">{prompt}</Link>
                <div className="mt-1 flex flex-wrap gap-1">
                  {r.is_free ? <Badge>free</Badge> : null}
                  {r.is_dev_seed ? <Badge tone="signal">dev seed</Badge> : null}
                  {missing.length ? <Badge tone="stop">missing {missing.join(", ")}</Badge> : null}
                </div>
              </Td>
              <Td className="text-ink-2">{catName.get(r.category_id) ?? "—"}</Td>
              <Td className="text-ink-2">{r.origin.replace("_", " ")}</Td>
              <Td><StatusBadge status={r.status} /></Td>
              <Td><StatusBadge status={r.review_status} /></Td>
              <Td className="font-mono text-xs text-ink-2">{r.last_verified_at ?? "—"}</Td>
            </tr>
          );
        })}
      </Table>
      <Pager page={page} pageSize={PAGE} total={count ?? 0} href={(p) => `/admin/questions${qs(sp, { page: p })}`} />
    </>
  );
}
