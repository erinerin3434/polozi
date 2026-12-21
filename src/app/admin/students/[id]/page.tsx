import { notFound } from "next/navigation";
import { AdminHeader, StatusBadge, Stat, Table, Td } from "@/components/admin/ui";
import { GrantPremiumForm, RoleForm } from "@/components/admin/student-forms";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { requireStaffPage } from "@/lib/admin/guard";
import { nowMs } from "@/lib/utils";
import { revokeSubscriptionAction } from "@/lib/actions/admin";
import { pickLocale } from "@/lib/utils";

export const metadata = { title: "Student" };

export default async function StudentPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireStaffPage("admin");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: p }, { data: subs }, { data: pays }, { data: progress }, { data: exams }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id).maybeSingle(),
    supabase.from("subscriptions").select("*").eq("user_id", id).order("ends_at", { ascending: false }),
    supabase.from("payments").select("id,created_at,amount_mkd,provider,status,reference_code").eq("user_id", id).order("created_at", { ascending: false }),
    supabase.from("student_progress").select("answered,correct,categories(name)").eq("user_id", id),
    supabase.from("exam_sessions").select("id,started_at,status,score_percent,passed").eq("user_id", id).order("started_at", { ascending: false }).limit(10),
  ]);
  if (!p) notFound();
  const now = nowMs();
  const active = (subs ?? []).filter((s) => s.status === "active" && new Date(s.ends_at).getTime() > now);
  const until = active.reduce<string | null>((m, s) => (!m || s.ends_at > m ? s.ends_at : m), null);
  const answered = (progress ?? []).reduce((n, r) => n + r.answered, 0);
  const correct = (progress ?? []).reduce((n, r) => n + r.correct, 0);

  return (
    <>
      <AdminHeader title={p.full_name || p.email} back={{ href: "/admin/students", label: "Students" }}
        lead={<span className="text-sm">{p.email} · joined {p.created_at.slice(0, 10)} · language {p.locale}</span>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Plan" value={until ? "Premium" : "Free"} hint={until ? `until ${until.slice(0, 10)}` : undefined} />
        <Stat label="Answers" value={answered} />
        <Stat label="Accuracy" value={answered ? `${Math.round((100 * correct) / answered)}%` : "—"} />
        <Stat label="Mock exams" value={exams?.length ?? 0} hint={exams?.[0]?.score_percent != null ? `last ${Number(exams[0].score_percent)}%` : undefined} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel className="p-5"><h2 className="mb-4 font-semibold">Grant premium manually</h2><GrantPremiumForm userId={p.id} /></Panel>
        <Panel className="p-5"><h2 className="mb-4 font-semibold">Role & access</h2><RoleForm userId={p.id} role={p.role} disabled={p.is_disabled} self={p.id === me.id} /></Panel>
      </div>
      <h2 className="mb-3 mt-8 font-semibold">Subscriptions</h2>
      <Table head={["Period", "Source", "Status", ""]} empty="No premium periods." minWidth={600}>
        {(subs ?? []).map((s) => (
          <tr key={s.id}>
            <Td className="font-mono text-xs">{s.starts_at.slice(0, 10)} → {s.ends_at.slice(0, 10)}</Td>
            <Td className="text-ink-2">{s.payment_id ? "payment" : `manual: ${s.note ?? ""}`}</Td>
            <Td><StatusBadge status={s.status} /></Td>
            <Td className="text-right">{s.status === "active" ? (
              <form action={revokeSubscriptionAction.bind(null, p.id, s.id)}><Button size="sm" variant="ghost" className="text-stop">Revoke</Button></form>
            ) : null}</Td>
          </tr>
        ))}
      </Table>
      <h2 className="mb-3 mt-8 font-semibold">Payments</h2>
      <Table head={["Date", "Amount", "Method", "Reference", "Status"]} empty="No payments." minWidth={600}>
        {(pays ?? []).map((x) => (
          <tr key={x.id}>
            <Td className="font-mono text-xs">{x.created_at.slice(0, 16).replace("T", " ")}</Td>
            <Td className="font-mono tabular">{x.amount_mkd} MKD</Td>
            <Td>{x.provider.replace("_", " ")}</Td>
            <Td className="font-mono text-xs">{x.reference_code}</Td>
            <Td><StatusBadge status={x.status} /></Td>
          </tr>
        ))}
      </Table>
      <h2 className="mb-3 mt-8 font-semibold">Progress by topic</h2>
      <Table head={["Topic", "Answered", "Accuracy"]} empty="No answers yet." minWidth={480}>
        {(progress ?? []).map((r, i) => (
          <tr key={i}>
            <Td>{pickLocale((r.categories as unknown as { name: unknown } | null)?.name, "en")}</Td>
            <Td className="font-mono tabular">{r.answered}</Td>
            <Td className="font-mono tabular">{r.answered ? Math.round((100 * r.correct) / r.answered) : 0}%</Td>
          </tr>
        ))}
      </Table>
    </>
  );
}
