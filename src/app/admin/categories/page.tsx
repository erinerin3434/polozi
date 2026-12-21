import Link from "next/link";
import { AdminHeader, Table, Td } from "@/components/admin/ui";
import { CategoryDialog, type CategoryInput } from "@/components/admin/forms";
import { Badge } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { requireStaffPage } from "@/lib/admin/guard";

export const metadata = { title: "Categories" };

export default async function CategoriesPage() {
  await requireStaffPage("editor");
  const supabase = await createClient();
  const [{ data: cats }, { data: qs }] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order"),
    supabase.from("questions").select("category_id,status"),
  ]);
  const counts = new Map<string, { pub: number; all: number }>();
  for (const q of qs ?? []) {
    const c = counts.get(q.category_id) ?? { pub: 0, all: 0 };
    c.all++; if (q.status === "published") c.pub++;
    counts.set(q.category_id, c);
  }
  return (
    <>
      <AdminHeader title="Categories" lead="Topics students practise by. Names are shown in all three languages." actions={<CategoryDialog />} />
      <Table head={["#", "Name", "Slug", "Questions", "Curriculum", "Visible", ""]} minWidth={760}>
        {(cats ?? []).map((c) => {
          const n = counts.get(c.id) ?? { pub: 0, all: 0 };
          return (
            <tr key={c.id}>
              <Td className="font-mono text-xs text-muted">{c.sort_order}</Td>
              <Td><p className="font-medium">{c.name.mk}</p><p className="text-xs text-muted">{c.name.sq || "— sq"} · {c.name.en || "— en"}</p></Td>
              <Td className="font-mono text-xs">{c.slug}</Td>
              <Td><Link className="hover:underline" href={`/admin/questions?category=${c.id}`}>{n.pub} published / {n.all}</Link></Td>
              <Td className="max-w-56 text-xs text-ink-2">{c.curriculum_reference ?? <span className="text-muted">not set</span>}{c.verified_at ? <span className="block text-muted">verified {c.verified_at}</span> : null}</Td>
              <Td>{c.is_active ? <Badge tone="go">visible</Badge> : <Badge>hidden</Badge>}</Td>
              <Td className="text-right"><CategoryDialog initial={c as CategoryInput} /></Td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}
