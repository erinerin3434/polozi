"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import { saveAnnouncementAction, saveCategoryAction, saveExamConfigAction } from "@/lib/actions/admin";

type Loc = { mk: string; sq: string; en: string };
const L = [["mk", "MK"], ["sq", "SQ"], ["en", "EN"]] as const;

function useSave() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) => start(async () => {
    setError(null);
    const r = await fn();
    if (!r.ok) setError(r.error ?? "Failed");
    else { setOpen(false); router.refresh(); }
  });
  return { error, pending, open, setOpen, run };
}

function LocInputs({ label, value, onChange, area, required }: { label: string; value: Loc; onChange: (v: Loc) => void; area?: boolean; required?: boolean }) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      {L.map(([l, tag]) => (
        <div key={l} className="flex items-start gap-2">
          <span className="mt-2.5 w-7 shrink-0 font-mono text-xs text-muted">{tag}</span>
          {area
            ? <Textarea lang={l} aria-label={`${label} ${tag}`} className="min-h-20" value={value[l]} onChange={(e) => onChange({ ...value, [l]: e.target.value })} />
            : <Input lang={l} aria-label={`${label} ${tag}`} className="h-10" required={required && l === "mk"} value={value[l]} onChange={(e) => onChange({ ...value, [l]: e.target.value })} />}
        </div>
      ))}
    </fieldset>
  );
}

// ---------- Category ----------
export interface CategoryInput {
  id?: string; slug: string; name: Loc; description: Loc; icon: string; sort_order: number; is_active: boolean;
  curriculum_reference: string | null; verified_at: string | null;
}
export function CategoryDialog({ initial }: { initial?: CategoryInput }) {
  const s = useSave();
  const [c, setC] = useState<CategoryInput>(initial ?? {
    slug: "", name: { mk: "", sq: "", en: "" }, description: { mk: "", sq: "", en: "" }, icon: "book-open", sort_order: 0, is_active: true, curriculum_reference: null, verified_at: null,
  });
  return (
    <Dialog open={s.open} onOpenChange={s.setOpen}>
      <DialogTrigger asChild>{initial ? <Button variant="ghost" size="sm"><Pencil />Edit</Button> : <Button size="sm"><Plus />New category</Button>}</DialogTrigger>
      <DialogContent title={initial ? "Edit category" : "New category"} className="sm:max-w-xl">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); s.run(() => saveCategoryAction(c)); }}>
          <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
            <Field label="Slug" htmlFor="slug" hint="Used in links; lowercase and dashes."><Input id="slug" value={c.slug} pattern="[a-z0-9-]+" required onChange={(e) => setC({ ...c, slug: e.target.value })} /></Field>
            <Field label="Order" htmlFor="order"><Input id="order" type="number" min={0} value={c.sort_order} onChange={(e) => setC({ ...c, sort_order: Number(e.target.value) })} /></Field>
          </div>
          <LocInputs label="Name" value={c.name} onChange={(name) => setC({ ...c, name })} required />
          <LocInputs label="Description" value={c.description} onChange={(description) => setC({ ...c, description })} area />
          <Field label="Curriculum reference" htmlFor="cref" hint="Where this topic appears in the official curriculum.">
            <Input id="cref" value={c.curriculum_reference ?? ""} onChange={(e) => setC({ ...c, curriculum_reference: e.target.value || null })} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Verified on" htmlFor="ver"><Input id="ver" type="date" value={c.verified_at ?? ""} onChange={(e) => setC({ ...c, verified_at: e.target.value || null })} /></Field>
            <Field label="Icon (Lucide name)" htmlFor="icon"><Input id="icon" value={c.icon} onChange={(e) => setC({ ...c, icon: e.target.value })} /></Field>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={c.is_active} onChange={(e) => setC({ ...c, is_active: e.target.checked })} />Visible to students</label>
          {s.error ? <Notice tone="stop">{s.error}</Notice> : null}
          <Button type="submit" disabled={s.pending} className="w-full">{s.pending ? "Saving…" : "Save"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Exam config ----------
export interface ExamConfigInput {
  id?: string; name: string; description: string; question_count: number; time_limit_minutes: number; pass_percent: number;
  distribution: { category_id: string; count: number }[]; is_official_verified: boolean; source_reference: string | null; verified_at: string | null;
}
export function ExamConfigDialog({ initial, categories }: { initial?: ExamConfigInput; categories: { id: string; name: string }[] }) {
  const s = useSave();
  const [c, setC] = useState<ExamConfigInput>(initial ?? {
    name: "", description: "", question_count: 20, time_limit_minutes: 30, pass_percent: 80, distribution: [], is_official_verified: false, source_reference: null, verified_at: null,
  });
  const count = (id: string) => c.distribution.find((d) => d.category_id === id)?.count ?? 0;
  const setCount = (id: string, n: number) =>
    setC({ ...c, distribution: [...c.distribution.filter((d) => d.category_id !== id), ...(n > 0 ? [{ category_id: id, count: n }] : [])] });
  const assigned = c.distribution.reduce((n, d) => n + d.count, 0);
  return (
    <Dialog open={s.open} onOpenChange={s.setOpen}>
      <DialogTrigger asChild>{initial ? <Button variant="ghost" size="sm"><Pencil />Edit</Button> : <Button size="sm"><Plus />New configuration</Button>}</DialogTrigger>
      <DialogContent title={initial ? "Edit exam configuration" : "New exam configuration"} className="sm:max-w-xl">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); s.run(() => saveExamConfigAction(c)); }}>
          <Field label="Name" htmlFor="name"><Input id="name" required minLength={3} value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} /></Field>
          <Field label="Description" htmlFor="desc"><Textarea id="desc" className="min-h-20" value={c.description} onChange={(e) => setC({ ...c, description: e.target.value })} /></Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Questions" htmlFor="qc"><Input id="qc" type="number" min={1} max={200} value={c.question_count} onChange={(e) => setC({ ...c, question_count: Number(e.target.value) })} /></Field>
            <Field label="Minutes" htmlFor="tl"><Input id="tl" type="number" min={1} max={300} value={c.time_limit_minutes} onChange={(e) => setC({ ...c, time_limit_minutes: Number(e.target.value) })} /></Field>
            <Field label="Pass %" htmlFor="pp"><Input id="pp" type="number" min={1} max={100} step="0.5" value={c.pass_percent} onChange={(e) => setC({ ...c, pass_percent: Number(e.target.value) })} /></Field>
          </div>
          <fieldset>
            <legend className="text-sm font-medium">Questions per category</legend>
            <p className="mb-2 text-xs text-muted">{assigned} of {c.question_count} assigned; the rest are drawn at random from all published questions.</p>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {categories.map((cat) => (
                <label key={cat.id} className="flex items-center justify-between gap-2 rounded-sm bg-paper px-2.5 py-1.5 text-sm">
                  <span className="truncate">{cat.name}</span>
                  <Input type="number" min={0} max={200} className="h-8 w-16 px-2" value={count(cat.id)} onChange={(e) => setCount(cat.id, Number(e.target.value))} aria-label={`${cat.name} questions`} />
                </label>
              ))}
            </div>
          </fieldset>
          <div className="rounded-sm border border-line p-3">
            <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={c.is_official_verified} onChange={(e) => setC({ ...c, is_official_verified: e.target.checked })} />Matches the official exam structure</label>
            <p className="mt-1 text-xs text-muted">Only tick this after checking the current official rules. Students see whether the structure is verified.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Source reference" htmlFor="src"><Input id="src" value={c.source_reference ?? ""} onChange={(e) => setC({ ...c, source_reference: e.target.value || null })} /></Field>
              <Field label="Verified on" htmlFor="vd"><Input id="vd" type="date" value={c.verified_at ?? ""} onChange={(e) => setC({ ...c, verified_at: e.target.value || null })} /></Field>
            </div>
          </div>
          {s.error ? <Notice tone="stop">{s.error}</Notice> : null}
          <Button type="submit" disabled={s.pending} className="w-full">{s.pending ? "Saving…" : "Save"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Announcement ----------
export interface AnnouncementInput {
  id?: string; title: Loc; body: Loc; audience: "all" | "free" | "premium"; is_published: boolean; starts_at: string; ends_at: string | null;
}
export function AnnouncementDialog({ initial }: { initial?: AnnouncementInput }) {
  const s = useSave();
  const [a, setA] = useState<AnnouncementInput>(initial ?? {
    title: { mk: "", sq: "", en: "" }, body: { mk: "", sq: "", en: "" }, audience: "all", is_published: false, starts_at: new Date().toISOString().slice(0, 16), ends_at: null,
  });
  return (
    <Dialog open={s.open} onOpenChange={s.setOpen}>
      <DialogTrigger asChild>{initial ? <Button variant="ghost" size="sm"><Pencil />Edit</Button> : <Button size="sm"><Plus />New announcement</Button>}</DialogTrigger>
      <DialogContent title={initial ? "Edit announcement" : "New announcement"} className="sm:max-w-xl">
        <form className="space-y-4" onSubmit={(e) => {
          e.preventDefault();
          s.run(() => saveAnnouncementAction({ ...a, starts_at: new Date(a.starts_at).toISOString(), ends_at: a.ends_at ? new Date(a.ends_at).toISOString() : null }));
        }}>
          <LocInputs label="Title" value={a.title} onChange={(title) => setA({ ...a, title })} required />
          <LocInputs label="Message" value={a.body} onChange={(body) => setA({ ...a, body })} area />
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Audience" htmlFor="aud">
              <Select id="aud" value={a.audience} onChange={(e) => setA({ ...a, audience: e.target.value as AnnouncementInput["audience"] })}>
                <option value="all">Everyone</option><option value="free">Free plan</option><option value="premium">Premium</option>
              </Select>
            </Field>
            <Field label="Starts" htmlFor="st"><Input id="st" type="datetime-local" required value={a.starts_at} onChange={(e) => setA({ ...a, starts_at: e.target.value })} /></Field>
            <Field label="Ends" htmlFor="en"><Input id="en" type="datetime-local" value={a.ends_at ?? ""} onChange={(e) => setA({ ...a, ends_at: e.target.value || null })} /></Field>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={a.is_published} onChange={(e) => setA({ ...a, is_published: e.target.checked })} />Published</label>
          {s.error ? <Notice tone="stop">{s.error}</Notice> : null}
          <Button type="submit" disabled={s.pending} className="w-full">{s.pending ? "Saving…" : "Save"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
