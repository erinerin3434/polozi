import Link from "next/link";
import { AdminHeader, FilterBar, Pager, Table, Td, qs } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Badge, Notice } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { requireStaffPage } from "@/lib/admin/guard";
import { nowMs } from "@/lib/utils";

export const metadata = { title: "Students" };
const PAGE = 50;

interface Row { id: string; email: string; full_name: string; role: string; locale: string; is_disabled: boolean; created_at: string; premium_until: string | null; answered: number; last_active: string | null; total: number }

export default async function StudentsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaffPage("admin");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_list_students", { p_search: sp.q ?? null, p_limit: PAGE, p_offset: (page - 1) * PAGE });
  const rows = (data ?? []) as Row[];
  const now = nowMs();
  return (
    <>
      <AdminHeader title="Students" lead="Accounts and their access. Personal data is visible to admins only; every change is written to the audit log." />
      <FilterBar>
        <Input name="q" defaultValue={sp.q} placeholder="Name or email" className="w-64" aria-label="Search" />
        <Button type="submit" variant="outline">Search</Button>
      </FilterBar>
      {error ? <Notice tone="stop">{error.message}</Notice> : null}
      <Table head={["Name", "Role", "Plan", "Answers", "Last active", "Joined"]} empty="No accounts found." minWidth={760}>
        {rows.map((r) => {
          const premium = r.premium_until && new Date(r.premium_until).getTime() > now;
          return (
            <tr key={r.id} className="hover:bg-paper/70">
              <Td><Link href={`/admin/students/${r.id}`} className="font-medium hover:underline">{r.full_name || "—"}</Link><p className="text-xs text-muted">{r.email}</p></Td>
              <Td>{r.role !== "student" ? <Badge tone="sign">{r.role}</Badge> : <span className="text-ink-2">student</span>}{r.is_disabled ? <Badge tone="stop" className="ml-1">disabled</Badge> : null}</Td>
              <Td>{premium ? <Badge tone="signal">premium → {r.premium_until!.slice(0, 10)}</Badge> : <span className="text-ink-2">free</span>}</Td>
              <Td className="font-mono tabular">{r.answered}</Td>
              <Td className="font-mono text-xs">{r.last_active ?? "—"}</Td>
              <Td className="font-mono text-xs">{r.created_at.slice(0, 10)}</Td>
            </tr>
          );
        })}
      </Table>
      <Pager page={page} pageSize={PAGE} total={rows[0]?.total ?? 0} href={(p) => `/admin/students${qs(sp, { page: p })}`} />
    </>
  );
}
