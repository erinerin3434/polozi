import { AdminHeader } from "@/components/admin/ui";
import { ImportForm } from "@/components/admin/import-form";
import { Panel } from "@/components/ui/misc";
import { requireStaffPage } from "@/lib/admin/guard";
import { QUESTION_CSV_COLUMNS } from "@/lib/admin/question-csv";

export const metadata = { title: "Import questions" };

export default async function ImportPage() {
  await requireStaffPage("editor");
  return (
    <>
      <AdminHeader title="Import questions" back={{ href: "/admin/questions", label: "Questions" }}
        lead="Upload a UTF-8 CSV. Imported questions are saved as drafts and must be reviewed before publishing. Rows with an existing id update that question." />
      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <Panel className="p-6"><ImportForm /></Panel>
        <Panel className="p-6 text-sm">
          <h2 className="font-semibold">Format</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-ink-2">
            <li>First line is the header. Column names are case-insensitive; unknown columns are ignored.</li>
            <li>Required: <code>category_slug</code>, <code>prompt_mk</code>, <code>answer1_mk</code>, <code>answer2_mk</code>, <code>correct</code>.</li>
            <li><code>correct</code> lists answer numbers, e.g. <code>2</code> or <code>1;3</code> for multiple correct answers.</li>
            <li><code>origin</code>: original, official_published or licensed. Official and licensed rows need <code>source_reference</code>.</li>
            <li>Up to 6 answers; <code>image_path</code> may be a storage path or <code>sign:stop</code>.</li>
            <li>Start from an export to get the exact columns.</li>
          </ul>
          <p className="mt-4 text-xs text-muted">Columns:</p>
          <p className="mt-1 break-words font-mono text-[11px] leading-relaxed text-ink-2">{QUESTION_CSV_COLUMNS.join(", ")}</p>
          {/* Route handler download, not a page. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a className="mt-4 inline-block text-sign underline" href="/admin/questions/export?template=1">Download an empty template</a>
        </Panel>
      </div>
    </>
  );
}
