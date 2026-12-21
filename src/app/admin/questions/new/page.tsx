import { AdminHeader } from "@/components/admin/ui";
import { QuestionEditor } from "@/components/admin/question-editor";
import { emptyQuestion } from "@/lib/admin/question-csv";
import { createClient } from "@/lib/supabase/server";
import { requireStaffPage } from "@/lib/admin/guard";
import { pickLocale } from "@/lib/utils";

export const metadata = { title: "New question" };

export default async function NewQuestionPage() {
  await requireStaffPage("editor");
  const supabase = await createClient();
  const { data: cats } = await supabase.from("categories").select("id,name").order("sort_order");
  const categories = (cats ?? []).map((c) => ({ id: c.id as string, name: pickLocale(c.name, "en") }));
  return (
    <>
      <AdminHeader title="New question" back={{ href: "/admin/questions", label: "Questions" }}
        lead="New questions start as drafts. Write all three languages, cite the source, then submit for review." />
      {categories.length ? <QuestionEditor initial={emptyQuestion(categories[0].id)} categories={categories} approved={false} />
        : <p>Create a category first.</p>}
    </>
  );
}
