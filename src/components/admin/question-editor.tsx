"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Check, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea, Label } from "@/components/ui/field";
import { Notice, Panel } from "@/components/ui/misc";
import { ImagePicker } from "./image-picker";
import { saveQuestionAction } from "@/lib/actions/admin";
import type { QuestionPayload } from "@/lib/admin/question-csv";
import { cn } from "@/lib/utils";

const LOCALES = [["mk", "Македонски"], ["sq", "Shqip"], ["en", "English"]] as const;
type Loc = (typeof LOCALES)[number][0];

export function QuestionEditor({ initial, categories, approved }: {
  initial: QuestionPayload;
  categories: { id: string; name: string }[];
  approved: boolean;
}) {
  const router = useRouter();
  const [q, setQ] = useState<QuestionPayload>(initial);
  const [loc, setLoc] = useState<Loc>("mk");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const set = <K extends keyof QuestionPayload>(k: K, v: QuestionPayload[K]) => { setSaved(false); setQ((s) => ({ ...s, [k]: v })); };
  const setAnswer = (i: number, patch: Partial<QuestionPayload["answers"][number]>) =>
    set("answers", q.answers.map((a, j) => (j === i ? { ...a, ...patch } : a)));
  const toggleCorrect = (i: number) =>
    set("answers", q.answers.map((a, j) => (q.multiple_correct ? (j === i ? { ...a, is_correct: !a.is_correct } : a) : { ...a, is_correct: j === i })));
  const move = (i: number, d: -1 | 1) => {
    const a = [...q.answers]; const j = i + d;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]]; set("answers", a);
  };
  const complete = (l: Loc) => !!q.translations[l].prompt.trim() && q.answers.every((a) => a.text[l].trim());
  const save = () => start(async () => {
    setError(null);
    const r = await saveQuestionAction(q);
    if (!r.ok) { setError(r.error); return; }
    setSaved(true);
    if (!q.id) router.replace(`/admin/questions/${r.data.id}`);
    else router.refresh();
  });

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <Panel>
          <div className="flex gap-1 border-b border-line px-3 pt-3" role="tablist">
            {LOCALES.map(([l, name]) => (
              <button key={l} role="tab" aria-selected={loc === l} onClick={() => setLoc(l)} type="button"
                className={cn("-mb-px flex items-center gap-2 rounded-t-sm border-b-2 px-3 py-2 text-sm", loc === l ? "border-ink font-medium" : "border-transparent text-ink-2 hover:text-ink")}>
                {name}<span className={cn("size-1.5 rounded-full", complete(l) ? "bg-go" : "bg-stop")} aria-label={complete(l) ? "complete" : "incomplete"} />
              </button>
            ))}
          </div>
          <div className="space-y-5 p-5">
            <Field label={`Question (${loc})${loc === "mk" ? " *" : ""}`} htmlFor="prompt">
              <Textarea id="prompt" lang={loc} value={q.translations[loc].prompt} maxLength={2000}
                onChange={(e) => set("translations", { ...q.translations, [loc]: { ...q.translations[loc], prompt: e.target.value } })} />
            </Field>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <Label>Answers ({loc}) — mark the correct {q.multiple_correct ? "answers" : "answer"}</Label>
              </div>
              <ol className="space-y-2">
                {q.answers.map((a, i) => (
                  <li key={a.id ?? `n${i}`} className="flex items-center gap-2">
                    <button type="button" onClick={() => toggleCorrect(i)} aria-pressed={a.is_correct} aria-label={`Answer ${i + 1} correct`}
                      className={cn("grid size-9 shrink-0 place-items-center rounded-sm border text-sm font-medium", a.is_correct ? "border-go bg-go text-white" : "border-line-strong text-ink-2 hover:border-ink")}>
                      {a.is_correct ? <Check className="size-4" /> : String.fromCharCode(65 + i)}
                    </button>
                    <Input lang={loc} aria-label={`Answer ${i + 1} (${loc})`} value={a.text[loc]} maxLength={1000} className="h-10"
                      onChange={(e) => setAnswer(i, { text: { ...a.text, [loc]: e.target.value } })} />
                    <div className="flex shrink-0">
                      <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="grid size-8 place-items-center text-ink-2 disabled:opacity-30" aria-label="Move up"><ArrowUp className="size-4" /></button>
                      <button type="button" onClick={() => move(i, 1)} disabled={i === q.answers.length - 1} className="grid size-8 place-items-center text-ink-2 disabled:opacity-30" aria-label="Move down"><ArrowDown className="size-4" /></button>
                      <button type="button" onClick={() => set("answers", q.answers.filter((_, j) => j !== i))} disabled={q.answers.length <= 2} className="grid size-8 place-items-center text-stop disabled:opacity-30" aria-label="Remove answer"><Trash2 className="size-4" /></button>
                    </div>
                  </li>
                ))}
              </ol>
              {q.answers.length < 6 ? (
                <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => set("answers", [...q.answers, { is_correct: false, text: { mk: "", sq: "", en: "" } }])}><Plus />Add answer</Button>
              ) : null}
            </div>
            <Field label={`Explanation (${loc})`} htmlFor="explanation" hint="Shown after answering. Explain the rule, not just the answer.">
              <Textarea id="explanation" lang={loc} value={q.translations[loc].explanation} maxLength={4000}
                onChange={(e) => set("translations", { ...q.translations, [loc]: { ...q.translations[loc], explanation: e.target.value } })} />
            </Field>
          </div>
        </Panel>
        <Panel className="p-5">
          <h2 className="mb-4 font-semibold">Image</h2>
          <ImagePicker value={q.image_path} onChange={(v) => set("image_path", v)} />
        </Panel>
      </div>

      <div className="space-y-6">
        <Panel className="space-y-4 p-5">
          <h2 className="font-semibold">Settings</h2>
          <Field label="Category" htmlFor="category">
            <Select id="category" value={q.category_id} onChange={(e) => set("category_id", e.target.value)}>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Difficulty" htmlFor="difficulty">
              <Select id="difficulty" value={q.difficulty} onChange={(e) => set("difficulty", Number(e.target.value))}>
                <option value={1}>1 · easy</option><option value={2}>2 · medium</option><option value={3}>3 · hard</option>
              </Select>
            </Field>
            <Field label="Points" htmlFor="points">
              <Input id="points" type="number" min={1} max={10} value={q.points} onChange={(e) => set("points", Number(e.target.value))} />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={q.multiple_correct} onChange={(e) => {
              const multi = e.target.checked;
              const first = Math.max(0, q.answers.findIndex((a) => a.is_correct));
              setQ((s) => ({ ...s, multiple_correct: multi, answers: multi ? s.answers : s.answers.map((a, j) => ({ ...a, is_correct: j === first })) }));
            }} />Multiple correct answers
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={q.is_free} onChange={(e) => set("is_free", e.target.checked)} />Available on the free plan
          </label>
        </Panel>
        <Panel className="space-y-4 p-5">
          <h2 className="font-semibold">Source & verification</h2>
          <Field label="Origin" htmlFor="origin" hint="Only mark a question official if it is taken verbatim from a published official source.">
            <Select id="origin" value={q.origin} onChange={(e) => set("origin", e.target.value as QuestionPayload["origin"])}>
              <option value="original">Original practice question</option>
              <option value="official_published">Official (published source)</option>
              <option value="licensed">Licensed from a third party</option>
            </Select>
          </Field>
          <Field label={`Source reference${q.origin !== "original" ? " *" : ""}`} htmlFor="source" hint="Law article, handbook page or URL.">
            <Input id="source" value={q.source_reference ?? ""} maxLength={500} onChange={(e) => set("source_reference", e.target.value || null)} />
          </Field>
          <Field label="Last verified" htmlFor="verified">
            <Input id="verified" type="date" value={q.last_verified_at ?? ""} onChange={(e) => set("last_verified_at", e.target.value || null)} />
          </Field>
        </Panel>
        <Panel className="space-y-3 p-5">
          <Field label="Status" htmlFor="status" hint={approved ? undefined : "Publishing unlocks after a reviewer approves the question."}>
            <Select id="status" value={q.status} onChange={(e) => set("status", e.target.value as QuestionPayload["status"])}>
              <option value="draft">Draft</option>
              <option value="published" disabled={!approved}>Published</option>
              <option value="archived">Archived</option>
            </Select>
          </Field>
          {error ? <Notice tone="stop">{error}</Notice> : null}
          {saved ? <Notice tone="go">Saved.</Notice> : null}
          <Button className="w-full" onClick={save} disabled={pending}>{pending ? "Saving…" : q.id ? "Save changes" : "Create question"}</Button>
          {q.id && approved ? <p className="text-xs text-muted">Saving changes as an editor sends an approved question back to review.</p> : null}
        </Panel>
      </div>
    </div>
  );
}
