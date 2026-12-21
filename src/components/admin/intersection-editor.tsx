"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import { IntersectionBoard } from "@/components/intersections/board";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Notice, Panel } from "@/components/ui/misc";
import { saveIntersectionAction } from "@/lib/actions/admin";
import type { CorrectOrder, Scene } from "@/lib/intersections/types";
import type { IntersectionInput, IntersectionTr as Tr } from "@/lib/admin/intersection-defaults";

type Loc = "mk" | "sq" | "en";
import { cn } from "@/lib/utils";

const orderToText = (o: CorrectOrder) => o.map((g) => g.join("+")).join(", ");
const textToOrder = (t: string): CorrectOrder => t.split(",").map((g) => g.split("+").map((s) => s.trim().toUpperCase()).filter(Boolean)).filter((g) => g.length);

export function IntersectionEditor({ initial, isReviewer }: { initial: IntersectionInput; isReviewer: boolean }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [sceneText, setSceneText] = useState(JSON.stringify(initial.scene, null, 2));
  const [orderText, setOrderText] = useState(orderToText(initial.correct_order));
  const [loc, setLoc] = useState<Loc>("mk");
  const [playKey, setPlayKey] = useState(0);
  const [play, setPlay] = useState<CorrectOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  const parsed = useMemo(() => {
    try { const s = JSON.parse(sceneText) as Scene; if (!Array.isArray(s.vehicles)) throw new Error("vehicles must be an array"); return { ok: true as const, scene: s }; }
    catch (e) { return { ok: false as const, error: (e as Error).message }; }
  }, [sceneText]);
  const order = textToOrder(orderText);
  const setTr = (patch: Partial<Tr>) => setV({ ...v, translations: { ...v.translations, [loc]: { ...v.translations[loc], ...patch } } });

  const save = () => start(async () => {
    setError(null); setSaved(false);
    if (!parsed.ok) { setError(`Scene JSON: ${parsed.error}`); return; }
    const r = await saveIntersectionAction({ ...v, scene: parsed.scene, correct_order: order });
    if (!r.ok) { setError(r.error); return; }
    setSaved(true);
    if (!v.id) router.replace(`/admin/intersections/${r.data.id}`); else router.refresh();
  });

  return (
    <div className="grid gap-6 xl:grid-cols-[400px_1fr]">
      <div className="space-y-4">
        <Panel className="p-4">
          {parsed.ok ? <IntersectionBoard scene={parsed.scene} play={play} playKey={playKey} label="Preview" /> : <p className="p-6 text-sm text-stop">Scene JSON is invalid: {parsed.error}</p>}
          <Button type="button" variant="outline" size="sm" className="mt-3 w-full" onClick={() => { setPlay(order); setPlayKey((k) => k + 1); }} disabled={!parsed.ok}><Play />Play correct order</Button>
        </Panel>
        <Panel className="p-4">
          <Field label="Correct order" htmlFor="order" hint="Vehicle ids in order, comma separated. Use + for vehicles that may go at the same time, e.g. C, A+B.">
            <Input id="order" className="font-mono" value={orderText} onChange={(e) => { setOrderText(e.target.value); setPlay(null); }} />
          </Field>
          <Field label="Scene (JSON)" htmlFor="scene" className="mt-4" hint='Arms: N, E, S, W. Signs per approach: "stop", "yield", "priority-road". Vehicles: car, bus, truck, ambulance (siren), bike.'>
            <Textarea id="scene" spellCheck={false} className={cn("min-h-72 font-mono text-xs", !parsed.ok && "border-stop")} value={sceneText} onChange={(e) => { setSceneText(e.target.value); setPlay(null); }} />
          </Field>
        </Panel>
      </div>
      <div className="space-y-6">
        <Panel>
          <div className="flex gap-1 border-b border-line px-3 pt-3" role="tablist">
            {(["mk", "sq", "en"] as const).map((l) => (
              <button key={l} type="button" role="tab" aria-selected={loc === l} onClick={() => setLoc(l)}
                className={cn("-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm uppercase", loc === l ? "border-ink font-medium" : "border-transparent text-ink-2")}>
                {l}<span className={cn("size-1.5 rounded-full", v.translations[l].title && v.translations[l].prompt ? "bg-go" : "bg-stop")} />
              </button>
            ))}
          </div>
          <div className="space-y-4 p-5">
            <Field label="Title" htmlFor="t"><Input id="t" lang={loc} value={v.translations[loc].title} onChange={(e) => setTr({ title: e.target.value })} /></Field>
            <Field label="Task" htmlFor="p"><Textarea id="p" lang={loc} className="min-h-20" value={v.translations[loc].prompt} onChange={(e) => setTr({ prompt: e.target.value })} /></Field>
            <Field label="Explanation" htmlFor="x"><Textarea id="x" lang={loc} value={v.translations[loc].explanation} onChange={(e) => setTr({ explanation: e.target.value })} /></Field>
            <Field label="Rule reference" htmlFor="r" hint="Article of the traffic law the rule comes from."><Input id="r" lang={loc} value={v.translations[loc].rule_reference} onChange={(e) => setTr({ rule_reference: e.target.value })} /></Field>
          </div>
        </Panel>
        <Panel className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Slug" htmlFor="slug"><Input id="slug" pattern="[a-z0-9-]+" value={v.slug} onChange={(e) => setV({ ...v, slug: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Difficulty" htmlFor="d"><Select id="d" value={v.difficulty} onChange={(e) => setV({ ...v, difficulty: Number(e.target.value) })}><option value={1}>1</option><option value={2}>2</option><option value={3}>3</option></Select></Field>
            <Field label="Order" htmlFor="so"><Input id="so" type="number" min={0} value={v.sort_order} onChange={(e) => setV({ ...v, sort_order: Number(e.target.value) })} /></Field>
          </div>
          <Field label="Source reference" htmlFor="src"><Input id="src" value={v.source_reference ?? ""} onChange={(e) => setV({ ...v, source_reference: e.target.value || null })} /></Field>
          <Field label="Last verified" htmlFor="lv"><Input id="lv" type="date" value={v.last_verified_at ?? ""} onChange={(e) => setV({ ...v, last_verified_at: e.target.value || null })} /></Field>
          <Field label="Review" htmlFor="rv" hint={isReviewer ? undefined : "Only reviewers can approve."}>
            <Select id="rv" value={v.review_status} onChange={(e) => setV({ ...v, review_status: e.target.value as IntersectionInput["review_status"], status: e.target.value === "approved" ? v.status : v.status === "published" ? "draft" : v.status })}>
              <option value="draft">Draft</option><option value="in_review">In review</option>
              <option value="changes_requested" disabled={!isReviewer}>Changes requested</option><option value="approved" disabled={!isReviewer}>Approved</option>
            </Select>
          </Field>
          <Field label="Status" htmlFor="st">
            <Select id="st" value={v.status} onChange={(e) => setV({ ...v, status: e.target.value as IntersectionInput["status"] })}>
              <option value="draft">Draft</option><option value="published" disabled={v.review_status !== "approved"}>Published</option><option value="archived">Archived</option>
            </Select>
          </Field>
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={v.is_free} onChange={(e) => setV({ ...v, is_free: e.target.checked })} />Available on the free plan</label>
          <div className="space-y-3 sm:col-span-2">
            {error ? <Notice tone="stop">{error}</Notice> : null}
            {saved ? <Notice tone="go">Saved.</Notice> : null}
            <Button onClick={save} disabled={pending}>{pending ? "Saving…" : v.id ? "Save changes" : "Create scenario"}</Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}
