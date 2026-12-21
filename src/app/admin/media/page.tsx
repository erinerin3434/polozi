import { AdminHeader } from "@/components/admin/ui";
import { MediaGrid, MediaUpload } from "@/components/admin/media-grid";
import { Notice } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { requireStaffPage } from "@/lib/admin/guard";

export const metadata = { title: "Images" };

export default async function MediaPage() {
  await requireStaffPage("editor");
  const supabase = await createClient();
  const [{ data: files, error }, { data: qs }] = await Promise.all([
    supabase.storage.from("question-media").list("questions", { limit: 500, sortBy: { column: "created_at", order: "desc" } }),
    supabase.from("questions").select("image_path").not("image_path", "is", null),
  ]);
  const usage = new Map<string, number>();
  for (const q of qs ?? []) usage.set(q.image_path as string, (usage.get(q.image_path as string) ?? 0) + 1);
  const items = (files ?? []).filter((f) => f.id).map((f) => {
    const path = `questions/${f.name}`;
    return { path, size: (f.metadata as { size?: number } | null)?.size ?? 0, used: usage.get(path) ?? 0 };
  });
  return (
    <>
      <AdminHeader title="Images" lead="Images for questions. PNG, JPEG, WebP or SVG up to 2 MB. Built-in traffic signs (sign:stop, …) need no upload." actions={<MediaUpload />} />
      {error ? <Notice tone="stop">{error.message}</Notice> : null}
      <Notice tone="signal" className="mb-5">Only upload images you created or have a licence for. Official sign artwork must come from an official source with a verified licence.</Notice>
      <MediaGrid items={items} />
    </>
  );
}
