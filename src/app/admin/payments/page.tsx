import Link from "next/link";
import { AdminHeader, FilterBar, Pager, StatusBadge, Table, Td, qs } from "@/components/admin/ui";
import { PaymentActions } from "@/components/admin/payment-actions";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { requireStaffPage } from "@/lib/admin/guard";

export const metadata = { title: "Payments" };
const PAGE = 50;

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaffPage("admin");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const supabase = await createClient();
  let q = supabase.from("payments").select("id,created_at,paid_at,amount_mkd,provider,status,reference_code,provider_reference,user_id,profiles!payments_user_id_fkey(full_name,email)", { count: "exact" })
    .order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.provider) q = q.eq("provider", sp.provider);
  if (sp.ref?.trim()) q = q.ilike("reference_code", `%${sp.ref.trim().replace(/[%_]/g, "")}%`);
  const { data, count, error } = await q;
  return (
    <>
      <AdminHeader title="Payments" lead="Bank transfers are activated here after you see the money on the account statement. Card payments activate automatically after the provider's verified callback." />
      <FilterBar>
        <Input name="ref" defaultValue={sp.ref} placeholder="Reference code" className="w-44" aria-label="Reference" />
        <Select name="status" defaultValue={sp.status ?? ""} className="w-40" aria-label="Status">
          <option value="">Any status</option>{["pending", "paid", "failed", "cancelled", "refunded"].map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>
        <Select name="provider" defaultValue={sp.provider ?? ""} className="w-40" aria-label="Method">
          <option value="">Any method</option><option value="bank_transfer">Bank transfer</option><option value="casys">Card (CaSys)</option>
        </Select>
        <Button type="submit" variant="outline">Filter</Button>
      </FilterBar>
      {error ? <Notice tone="stop">{error.message}</Notice> : null}
      <Table head={["Created", "Student", "Amount", "Method", "Reference", "Status", ""]} empty="No payments match." minWidth={900}>
        {(data ?? []).map((p) => {
          const u = p.profiles as unknown as { full_name: string; email: string } | null;
          return (
            <tr key={p.id}>
              <Td className="font-mono text-xs">{p.created_at.slice(0, 16).replace("T", " ")}{p.paid_at ? <span className="block text-go">paid {p.paid_at.slice(0, 10)}</span> : null}</Td>
              <Td><Link className="hover:underline" href={`/admin/students/${p.user_id}`}>{u?.full_name || "—"}</Link><p className="text-xs text-muted">{u?.email}</p></Td>
              <Td className="font-mono tabular">{p.amount_mkd} MKD</Td>
              <Td>{p.provider === "bank_transfer" ? "Bank transfer" : "Card (CaSys)"}{p.provider_reference ? <span className="block font-mono text-xs text-muted">{p.provider_reference}</span> : null}</Td>
              <Td className="font-mono text-xs font-medium">{p.reference_code}</Td>
              <Td><StatusBadge status={p.status} /></Td>
              <Td><PaymentActions id={p.id} status={p.status} reference={p.reference_code} amount={p.amount_mkd} /></Td>
            </tr>
          );
        })}
      </Table>
      <Pager page={page} pageSize={PAGE} total={count ?? 0} href={(n) => `/admin/payments${qs(sp, { page: n })}`} />
    </>
  );
}
