import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { AdminHeader, Stat } from "@/components/admin/ui";
import { AdminDailyChart } from "@/components/admin/charts";
import { Notice, Panel, Meter } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { requireStaffPage } from "@/lib/admin/guard";
import { hasRole } from "@/lib/data/session";

export const metadata = { title: "Overview" };

interface Stats {
  students: number; students_new_7d: number; active_7d: number; premium_active: number; answers_7d: number;
  exams_30d: number; exam_pass_rate_30d: number | null; revenue_30d: number | null; payments_pending: number | null;
  reports_open: number; contact_open: number; questions: Record<string, number> | null; review_queue: number; dev_seed_published: number;
  daily: { day: string; answers: number; signups: number }[];
  weakest_categories: { slug: string; name: string; answered: number; accuracy: number }[];
}

export default async function AdminHome() {
  const profile = await requireStaffPage("editor");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_stats");
  if (error) return <Notice tone="stop">Could not load analytics: {error.message}</Notice>;
  const s = data as Stats;
  const isAdmin = hasRole(profile.role, "admin");
  return (
    <>
      <AdminHeader title="Overview" lead="Live figures from the database. Nothing on this page is estimated." />
      {s.dev_seed_published > 0 ? (
        <Notice tone="signal" icon={<AlertTriangle className="size-4" />} className="mb-6">
          {s.dev_seed_published} published question(s) come from the development seed. Replace or archive them before launch —{" "}
          <Link className="underline" href="/admin/questions?origin=dev">review them</Link>.
        </Notice>
      ) : null}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Students" value={s.students} hint={`+${s.students_new_7d} in the last 7 days`} />
        <Stat label="Active (7 days)" value={s.active_7d} hint={`${s.answers_7d} answers`} />
        <Stat label="Premium active" value={s.premium_active} />
        <Stat label="Mock exams (30 days)" value={s.exams_30d} hint={s.exam_pass_rate_30d != null ? `${s.exam_pass_rate_30d}% passed` : "No exams yet"} />
        {isAdmin ? <Stat label="Revenue (30 days)" value={`${s.revenue_30d ?? 0} MKD`} /> : null}
        {isAdmin ? <Stat label="Payments awaiting" value={s.payments_pending ?? 0} tone={s.payments_pending ? "signal" : undefined} hint={<Link className="underline" href="/admin/payments?status=pending">Open payments</Link>} /> : null}
        <Stat label="Review queue" value={s.review_queue} tone={s.review_queue ? "signal" : undefined} hint={<Link className="underline" href="/admin/questions?review=in_review">Open queue</Link>} />
        <Stat label="Open reports" value={s.reports_open + s.contact_open} tone={s.reports_open ? "stop" : undefined} hint={<Link className="underline" href="/admin/reports">{s.reports_open} reports · {s.contact_open} messages</Link>} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Panel className="p-5">
          <h2 className="font-semibold">Last 30 days</h2>
          <p className="text-sm text-muted">Answers submitted and new student sign-ups per day</p>
          <AdminDailyChart data={s.daily.map((d) => ({ ...d, day: d.day.slice(5) }))} />
        </Panel>
        <Panel className="p-5">
          <h2 className="font-semibold">Hardest topics</h2>
          <p className="mb-4 text-sm text-muted">Accuracy across all students</p>
          {s.weakest_categories.length ? (
            <ul className="space-y-3.5">
              {s.weakest_categories.slice(0, 6).map((c) => (
                <li key={c.slug}>
                  <div className="mb-1 flex justify-between text-sm"><span>{c.name}</span><span className="font-mono tabular text-ink-2">{c.accuracy}% · {c.answered}</span></div>
                  <Meter value={c.accuracy} tone={c.accuracy < 60 ? "stop" : c.accuracy < 80 ? "signal" : "go"} />
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">No answers yet.</p>}
          <h2 className="mt-7 font-semibold">Question bank</h2>
          <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
            {(["published", "draft", "archived"] as const).map((k) => (
              <div key={k} className="rounded-sm bg-paper p-2.5"><dt className="text-xs capitalize text-muted">{k}</dt><dd className="font-mono text-lg font-semibold tabular">{s.questions?.[k] ?? 0}</dd></div>
            ))}
          </dl>
        </Panel>
      </div>
    </>
  );
}
