import { AdminHeader, FilterBar, Pager, Table, Td, qs } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { createClient } from "@/lib/supabase/server";
import { requireStaffPage } from "@/lib/admin/guard";

export const metadata = { title: "Audit log" };
const PAGE = 50;

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaffPage("admin");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const supabase = await createClient();
  let q = supabase.from("admin_audit_logs").select("id,created_at,action,entity,entity_id,details,profiles(full_name,email)", { count: "exact" })
    .order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (sp.entity) q = q.eq("entity", sp.entity);
  const { data, count } = await q;
  const entities = ["questions", "answers", "categories", "exam_configs", "payments", "subscriptions", "profiles", "app_settings", "announcements", "intersection_scenarios", "user_reports"];
  return (
    <>
      <AdminHeader title="Audit log" lead="Written by database triggers for every staff change. It cannot be edited or deleted from the app." />
      <FilterBar>
        <Select name="entity" defaultValue={sp.entity ?? ""} className="w-52" aria-label="Entity">
          <option value="">All entities</option>{entities.map((e) => <option key={e} value={e}>{e}</option>)}
        </Select>
        <Button type="submit" variant="outline">Filter</Button>
      </FilterBar>
      <Table head={["When", "Who", "Action", "Changes"]} empty="No entries." minWidth={860}>
        {(data ?? []).map((r) => {
          const who = r.profiles as unknown as { full_name: string; email: string } | null;
          return (
            <tr key={r.id}>
              <Td className="whitespace-nowrap font-mono text-xs">{r.created_at.slice(0, 19).replace("T", " ")}</Td>
              <Td>{who?.full_name ?? "system"}<p className="text-xs text-muted">{who?.email}</p></Td>
              <Td><span className="font-medium">{r.action}</span> <span className="text-ink-2">{r.entity}</span><p className="font-mono text-[11px] text-muted">{r.entity_id}</p></Td>
              <Td><pre className="max-h-32 max-w-md overflow-auto whitespace-pre-wrap break-all rounded-xs bg-paper p-2 font-mono text-[11px] leading-snug">{JSON.stringify(r.details, null, 1).slice(0, 1500)}</pre></Td>
            </tr>
          );
        })}
      </Table>
      <Pager page={page} pageSize={PAGE} total={count ?? 0} href={(n) => `/admin/audit${qs(sp, { page: n })}`} />
    </>
  );
}
