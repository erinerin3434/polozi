"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Trash2, Upload, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { QuestionImage } from "@/components/app/question-image";
import { Notice } from "@/components/ui/misc";
import { uploadMedia } from "./image-picker";

export function MediaUpload() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-sm bg-ink px-3 text-sm font-medium text-white hover:bg-ink/90">
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}Upload images
        <input type="file" multiple accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" disabled={busy} onChange={async (e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          setBusy(true); setError(null);
          try { for (const f of files) await uploadMedia(f); } catch (err) { setError((err as Error).message); }
          setBusy(false); router.refresh();
        }} />
      </label>
      {error ? <Notice tone="stop" className="mt-2">{error}</Notice> : null}
    </div>
  );
}

export function MediaGrid({ items }: { items: { path: string; size: number; used: number }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  if (!items.length) return <p className="rounded-md border border-line bg-surface px-4 py-10 text-center text-sm text-muted">No uploaded images yet.</p>;
  return (
    <>
      {error ? <Notice tone="stop" className="mb-3">{error}</Notice> : null}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {items.map((m) => (
          <li key={m.path} className="overflow-hidden rounded-md border border-line bg-surface">
            <div className="grid h-32 place-items-center bg-paper p-2"><QuestionImage path={m.path} className="max-h-28 border-0" /></div>
            <div className="space-y-1 p-2.5 text-xs">
              <p className="truncate font-mono" title={m.path}>{m.path.split("/").pop()}</p>
              <p className="text-muted">{Math.round(m.size / 1024)} KB · {m.used ? `used by ${m.used}` : "unused"}</p>
              <div className="flex gap-1">
                <button type="button" className="inline-flex items-center gap-1 rounded-xs px-1.5 py-1 hover:bg-sunken" onClick={() => navigator.clipboard.writeText(m.path)}><Copy className="size-3" />Path</button>
                <button type="button" disabled={pending || m.used > 0} title={m.used ? "In use by a question" : "Delete"} className="inline-flex items-center gap-1 rounded-xs px-1.5 py-1 text-stop hover:bg-stop-soft disabled:opacity-40"
                  onClick={() => start(async () => {
                    if (!confirm("Delete this image?")) return;
                    const { error: err } = await createClient().storage.from("question-media").remove([m.path]);
                    if (err) setError(err.message); else router.refresh();
                  })}><Trash2 className="size-3" />Delete</button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
