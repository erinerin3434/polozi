import Link from "next/link";
import { Plus } from "lucide-react";
import { AdminHeader, StatusBadge, Table, Td } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { requireStaffPage } from "@/lib/admin/guard";

export const metadata = { title: "Intersections" };

export default async function IntersectionsAdmin() {
  await requireStaffPage("editor");
  const supabase = await createClient();
  const { data } = await supabase.from("intersection_scenarios").select("id,slug,difficulty,sort_order,status,review_status,is_free,is_dev_seed,intersection_translations(locale,title)").order("sort_order");
  return (
    <>
      <AdminHeader title="Intersections" lead="Interactive right-of-way scenarios. Each needs a rule reference and reviewer approval before publishing."
        actions={<Button asChild size="sm"><Link href="/admin/intersections/new"><Plus />New scenario</Link></Button>} />
      <Table head={["#", "Scenario", "Difficulty", "Status", "Review"]} minWidth={640}>
        {(data ?? []).map((s) => {
          const tr = s.intersection_translations as { locale: string; title: string }[];
          return (
            <tr key={s.id}>
              <Td className="font-mono text-xs text-muted">{s.sort_order}</Td>
              <Td><Link href={`/admin/intersections/${s.id}`} className="font-medium hover:underline">{tr.find((t) => t.locale === "mk")?.title ?? s.slug}</Link>
                <div className="mt-1 flex gap-1">{s.is_free ? <Badge>free</Badge> : null}{s.is_dev_seed ? <Badge tone="signal">dev seed</Badge> : null}<span className="font-mono text-xs text-muted">{s.slug}</span></div></Td>
              <Td>{s.difficulty}</Td>
              <Td><StatusBadge status={s.status} /></Td>
              <Td><StatusBadge status={s.review_status} /></Td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}
