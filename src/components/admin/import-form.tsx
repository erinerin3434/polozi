"use client";

import { useActionState } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/misc";
import { importQuestionsAction } from "@/lib/actions/admin";

export function ImportForm() {
  const [state, action, pending] = useActionState(importQuestionsAction, null);
  return (
    <form action={action} className="space-y-4">
      <label htmlFor="file" className="flex cursor-pointer flex-col items-center gap-2 rounded-md border-[1.5px] border-dashed border-line-strong bg-paper px-6 py-10 text-center hover:border-ink">
        <Upload className="size-6 text-ink-2" />
        <span className="font-medium">Choose a CSV file</span>
        <span className="text-xs text-muted">Max 2 MB, 1000 rows</span>
        <input id="file" name="file" type="file" accept=".csv,text/csv" required className="mt-2 text-sm" />
      </label>
      <Button type="submit" disabled={pending}>{pending ? "Importing…" : "Import"}</Button>
      {state && !state.ok ? <Notice tone="stop">{state.error}</Notice> : null}
      {state?.ok ? (
        <div className="space-y-3">
          <Notice tone={state.data.errors.length ? "signal" : "go"}>
            Created {state.data.created}, updated {state.data.updated}{state.data.errors.length ? `, ${state.data.errors.length} row(s) skipped` : ""}.
          </Notice>
          {state.data.errors.length ? (
            <ul className="max-h-64 space-y-1 overflow-y-auto rounded-sm bg-stop-soft p-3 font-mono text-xs text-stop">
              {state.data.errors.map((e) => <li key={e.line}>Line {e.line}: {e.error}</li>)}
            </ul>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}
