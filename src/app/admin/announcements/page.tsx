import { AdminHeader, Table, Td } from "@/components/admin/ui";
import { AnnouncementDialog, type AnnouncementInput } from "@/components/admin/forms";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { requireStaffPage } from "@/lib/admin/guard";
import { deleteAnnouncementAction } from "@/lib/actions/admin";

export const metadata = { title: "Announcements" };
const local = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : null);

export default async function AnnouncementsPage() {
  await requireStaffPage("editor");
  const supabase = await createClient();
  const { data } = await supabase.from("announcements").select("*").order("starts_at", { ascending: false });
  const now = new Date().toISOString();
  return (
    <>
      <AdminHeader title="Announcements" lead="Short notices shown at the top of the student dashboard (up to three at a time)." actions={<AnnouncementDialog />} />
      <Table head={["Title", "Audience", "Window", "State", ""]} empty="No announcements." minWidth={720}>
        {(data ?? []).map((a) => {
          const live = a.is_published && a.starts_at <= now && (!a.ends_at || a.ends_at > now);
          return (
            <tr key={a.id}>
              <Td><p className="font-medium">{a.title.mk}</p><p className="line-clamp-1 text-xs text-muted">{a.body?.mk}</p></Td>
              <Td className="capitalize">{a.audience}</Td>
              <Td className="font-mono text-xs">{a.starts_at.slice(0, 16).replace("T", " ")}<br />→ {a.ends_at ? a.ends_at.slice(0, 16).replace("T", " ") : "no end"}</Td>
              <Td>{live ? <Badge tone="go">live</Badge> : a.is_published ? <Badge tone="signal">scheduled/ended</Badge> : <Badge>draft</Badge>}</Td>
              <Td className="whitespace-nowrap text-right">
                <AnnouncementDialog initial={{ ...(a as AnnouncementInput), starts_at: local(a.starts_at)!, ends_at: local(a.ends_at) }} />
                <form className="inline" action={deleteAnnouncementAction.bind(null, a.id)}><Button size="sm" variant="ghost" className="text-stop">Delete</Button></form>
              </Td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}
