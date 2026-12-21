import Link from "next/link";
import { AdminHeader, Table, Td } from "@/components/admin/ui";
import { Badge, Notice } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { requireStaffPage } from "@/lib/admin/guard";

export const metadata = { title: "Translations" };

export default async function TranslationsPage() {
  await requireStaffPage("editor");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_translation_gaps");
  const rows = (data ?? []) as { kind: string; id: string; label: string; missing: string[] }[];
  const href = (r: (typeof rows)[number]) => r.kind === "question" ? `/admin/questions/${r.id}` : r.kind === "intersection" ? `/admin/intersections/${r.id}` : "/admin/categories";
  return (
    <>
      <AdminHeader title="Translations" lead="Content that is missing Macedonian, Albanian or English text. A question can only be approved and published when all three are complete." />
      {error ? <Notice tone="stop">{error.message}</Notice> : null}
      <Notice tone="sign" className="mb-5">Interface text lives in <code>src/messages/{"{mk,sq,en}"}.json</code> and is checked for parity by the test suite. Have a native speaker review Albanian and Macedonian copy before launch.</Notice>
      <Table head={["Type", "Item", "Missing"]} empty="All content is translated into all three languages." minWidth={560}>
        {rows.map((r) => (
          <tr key={`${r.kind}-${r.id}`}>
            <Td className="capitalize text-ink-2">{r.kind}</Td>
            <Td className="max-w-lg"><Link href={href(r)} className="line-clamp-2 hover:underline">{r.label}</Link></Td>
            <Td><div className="flex gap-1">{r.missing.map((m) => <Badge key={m} tone="stop">{m}</Badge>)}</div></Td>
          </tr>
        ))}
      </Table>
    </>
  );
}
