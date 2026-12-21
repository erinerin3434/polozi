"use client";

import { useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { QuestionImage } from "@/components/app/question-image";
import { SIGN_KEYS } from "@/components/brand/signs";
import { Select } from "@/components/ui/field";

const TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
const MAX = 2 * 1024 * 1024;

/** Upload goes straight to the "question-media" bucket; storage policies only allow editors to write. */
export async function uploadMedia(file: File, folder = "questions"): Promise<string> {
  if (!TYPES.includes(file.type)) throw new Error("Use PNG, JPEG, WebP or SVG.");
  if (file.size > MAX) throw new Error("The image must be 2 MB or smaller.");
  const ext = file.type === "image/svg+xml" ? "svg" : file.type.split("/")[1].replace("jpeg", "jpg");
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await createClient().storage.from("question-media").upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(error.message);
  return path;
}

export function ImagePicker({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <div className="flex flex-wrap items-start gap-4">
        <div className="grid size-32 place-items-center overflow-hidden rounded-sm border border-line bg-paper">
          {value ? <QuestionImage path={value} className="max-h-28 border-0" /> : <span className="text-xs text-muted">No image</span>}
        </div>
        <div className="flex flex-col gap-2">
          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-sm border border-line bg-surface px-3 text-sm hover:border-line-strong">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}Upload image
            <input type="file" accept={TYPES.join(",")} className="sr-only" disabled={busy} onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              setBusy(true); setError(null);
              try { onChange(await uploadMedia(f)); } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
            }} />
          </label>
          <Select aria-label="Built-in sign" className="h-9 w-48 text-sm" value={value?.startsWith("sign:") ? value : ""}
            onChange={(e) => onChange(e.target.value || null)}>
            <option value="">Built-in sign…</option>
            {SIGN_KEYS.map((k) => <option key={k} value={`sign:${k}`}>{k}</option>)}
          </Select>
          {value ? <button type="button" onClick={() => onChange(null)} className="inline-flex items-center gap-1 text-sm text-stop"><X className="size-3.5" />Remove</button> : null}
        </div>
      </div>
      {value && !value.startsWith("sign:") ? <p className="mt-2 break-all font-mono text-xs text-muted">{value}</p> : null}
      {error ? <p role="alert" className="mt-2 text-sm text-stop">{error}</p> : null}
    </div>
  );
}
