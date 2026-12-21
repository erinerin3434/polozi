import Link from "next/link";
import { AdminHeader, StatusBadge, Table, Td } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { requireStaffPage } from "@/lib/admin/guard";
import { setContactHandledAction, setReportStatusAction } from "@/lib/actions/admin";
import { cn } from "@/lib/utils";

export const metadata = { title: "Reports & messages" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ tab?: string; all?: string }> }) {
  await requireStaffPage("editor");
  const { tab = "reports", all } = await searchParams;
  const supabase = await createClient();
  const tabs = [["reports", "Question reports"], ["messages", "Contact messages"]] as const;
  let body: React.ReactNode;
  if (tab === "messages") {
    let q = supabase.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(200);
    if (!all) q = q.eq("handled", false);
    const { data } = await q;
    body = (
      <Table head={["Received", "From", "Message", ""]} empty="No messages waiting." minWidth={760}>
        {(data ?? []).map((m) => (
          <tr key={m.id}>
            <Td className="font-mono text-xs">{m.created_at.slice(0, 16).replace("T", " ")}</Td>
            <Td><p className="font-medium">{m.name}</p><a className="text-xs text-sign underline" href={`mailto:${m.email}`}>{m.email}</a><p className="text-xs text-muted">{m.topic}</p></Td>
            <Td className="max-w-md whitespace-pre-line">{m.message}</Td>
            <Td className="text-right"><form action={setContactHandledAction.bind(null, m.id, !m.handled)}><Button size="sm" variant={m.handled ? "ghost" : "outline"}>{m.handled ? "Reopen" : "Mark handled"}</Button></form></Td>
          </tr>
        ))}
      </Table>
    );
  } else {
    let q = supabase.from("user_reports").select("id,reason,message,status,created_at,question_id,question_translations:questions(question_translations(locale,prompt))").order("created_at", { ascending: false }).limit(200);
    if (!all) q = q.eq("status", "open");
    const { data } = await q;
    body = (
      <Table head={["Reported", "Question", "Reason", "Status", ""]} empty="No open reports." minWidth={820}>
        {(data ?? []).map((r) => {
          const tr = (r.question_translations as unknown as { question_translations: { locale: string; prompt: string }[] } | null)?.question_translations ?? [];
          return (
            <tr key={r.id}>
              <Td className="font-mono text-xs">{r.created_at.slice(0, 16).replace("T", " ")}</Td>
              <Td className="max-w-sm">{r.question_id ? <Link className="line-clamp-2 hover:underline" href={`/admin/questions/${r.question_id}`}>{tr.find((t) => t.locale === "mk")?.prompt ?? r.question_id}</Link> : "—"}</Td>
              <Td><p className="font-medium">{r.reason.replace("_", " ")}</p>{r.message ? <p className="max-w-xs text-xs text-ink-2">{r.message}</p> : null}</Td>
              <Td><StatusBadge status={r.status} /></Td>
              <Td className="whitespace-nowrap text-right">
                {r.status === "open" ? <>
                  <form className="inline" action={setReportStatusAction.bind(null, r.id, "resolved")}><Button size="sm" variant="outline">Resolved</Button></form>
                  <form className="inline" action={setReportStatusAction.bind(null, r.id, "dismissed")}><Button size="sm" variant="ghost">Dismiss</Button></form>
                </> : <form className="inline" action={setReportStatusAction.bind(null, r.id, "open")}><Button size="sm" variant="ghost">Reopen</Button></form>}
              </Td>
            </tr>
          );
        })}
      </Table>
    );
  }
  return (
    <>
      <AdminHeader title="Reports & messages" lead="Problems students flagged on questions, and messages from the contact form." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {tabs.map(([k, label]) => (
          <Link key={k} href={`/admin/reports?tab=${k}`} className={cn("rounded-sm px-3 py-1.5 text-sm", tab === k ? "bg-ink text-white" : "bg-surface text-ink-2 ring-1 ring-line hover:text-ink")}>{label}</Link>
        ))}
        <Link href={`/admin/reports?tab=${tab}${all ? "" : "&all=1"}`} className="ml-auto text-sm text-sign underline">{all ? "Show open only" : "Show all"}</Link>
      </div>
      {body}
    </>
  );
}
