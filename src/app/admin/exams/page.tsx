import { AdminHeader, Table, Td } from "@/components/admin/ui";
import { ExamConfigDialog, type ExamConfigInput } from "@/components/admin/forms";
import { Button } from "@/components/ui/button";
import { Badge, Notice } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { requireStaffPage } from "@/lib/admin/guard";
import { activateExamConfigAction, deactivateExamConfigAction } from "@/lib/actions/admin";
import { pickLocale } from "@/lib/utils";

export const metadata = { title: "Exam setup" };

export default async function ExamsPage() {
  await requireStaffPage("admin");
  const supabase = await createClient();
  const [{ data: configs }, { data: cats }, { count: published }] = await Promise.all([
    supabase.from("exam_configs").select("*").order("created_at", { ascending: false }),
    supabase.from("categories").select("id,name").order("sort_order"),
    supabase.from("questions").select("*", { count: "exact", head: true }).eq("status", "published"),
  ]);
  const categories = (cats ?? []).map((c) => ({ id: c.id as string, name: pickLocale(c.name, "en") }));
  return (
    <>
      <AdminHeader title="Exam setup" actions={<ExamConfigDialog categories={categories} />}
        lead="Mock exams use the single active configuration. Students see the question count, time limit and pass mark — and whether the structure is verified against official rules." />
      <Notice tone="signal" className="mb-5">Do not mark a configuration as official until you have checked the current rules of the responsible authority. {published ?? 0} questions are currently published.</Notice>
      <Table head={["Name", "Questions", "Time", "Pass mark", "Structure", "State", ""]} minWidth={820} empty="No configurations. Mock exams are unavailable until one is active.">
        {(configs ?? []).map((c) => (
          <tr key={c.id}>
            <Td><p className="font-medium">{c.name}</p>{c.description ? <p className="line-clamp-2 text-xs text-muted">{c.description}</p> : null}</Td>
            <Td className="font-mono tabular">{c.question_count}{(c.distribution as unknown[]).length ? <span className="block text-xs text-muted">{(c.distribution as unknown[]).length} fixed topics</span> : null}</Td>
            <Td className="font-mono tabular">{c.time_limit_minutes} min</Td>
            <Td className="font-mono tabular">{Number(c.pass_percent)}%</Td>
            <Td>{c.is_official_verified ? <Badge tone="go">verified {c.verified_at}</Badge> : <Badge tone="signal">not verified</Badge>}</Td>
            <Td>{c.is_active ? <Badge tone="ink">active</Badge> : <Badge>inactive</Badge>}</Td>
            <Td className="whitespace-nowrap text-right">
              <form className="inline" action={(c.is_active ? deactivateExamConfigAction : activateExamConfigAction).bind(null, c.id)}>
                <Button size="sm" variant={c.is_active ? "ghost" : "outline"}>{c.is_active ? "Deactivate" : "Activate"}</Button>
              </form>
              <ExamConfigDialog categories={categories} initial={c as ExamConfigInput} />
            </Td>
          </tr>
        ))}
      </Table>
    </>
  );
}
