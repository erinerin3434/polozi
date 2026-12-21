import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

export function AdminHeader({ title, lead, actions, back }: { title: string; lead?: React.ReactNode; actions?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-7">
      {back ? <Link href={back.href} className="mb-3 inline-flex items-center gap-1 text-sm text-ink-2 hover:text-ink"><ChevronLeft className="size-4" />{back.label}</Link> : null}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold sm:text-[1.75rem]">{title}</h1>
          {lead ? <p className="mt-1.5 max-w-2xl text-ink-2">{lead}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

export function Table({ head, children, empty, minWidth = 720 }: { head: React.ReactNode[]; children: React.ReactNode; empty?: string; minWidth?: number }) {
  const hasRows = Array.isArray(children) ? children.length > 0 : !!children;
  return (
    <div className="overflow-hidden rounded-md border border-line bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full text-sm" style={{ minWidth }}>
          <thead className="border-b border-line bg-paper/60 text-left text-xs uppercase tracking-wider text-muted">
            <tr>{head.map((h, i) => <th key={i} className="px-4 py-2.5 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line">{children}</tbody>
        </table>
      </div>
      {!hasRows ? <p className="px-4 py-10 text-center text-sm text-muted">{empty ?? "Nothing here yet."}</p> : null}
    </div>
  );
}

export function Td({ className, ...p }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn("px-4 py-3 align-top", className)} {...p} />;
}

const TONES: Record<string, "neutral" | "go" | "stop" | "sign" | "signal" | "ink"> = {
  published: "go", approved: "go", paid: "go", resolved: "go", active: "go",
  draft: "neutral", archived: "neutral", cancelled: "neutral", dismissed: "neutral", revoked: "neutral",
  in_review: "signal", pending: "signal", open: "signal",
  changes_requested: "stop", failed: "stop",
  refunded: "sign",
};
export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return <Badge tone={TONES[status] ?? "neutral"} className={className}>{status.replace(/_/g, " ")}</Badge>;
}

export function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: "stop" | "signal" }) {
  return (
    <div className="rounded-md border border-line bg-surface p-4">
      <p className="text-xs uppercase tracking-wider text-muted">{label}</p>
      <p className={cn("mt-1.5 font-mono text-2xl font-semibold tabular", tone === "stop" && "text-stop", tone === "signal" && "text-signal-ink")}>{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function Pager({ page, pageSize, total, href }: { page: number; pageSize: number; total: number; href: (p: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between text-sm text-ink-2">
      <span>{total} total · page {page} of {pages}</span>
      <div className="flex gap-1">
        {page > 1 ? <Link className="grid size-9 place-items-center rounded-sm border border-line bg-surface hover:border-line-strong" href={href(page - 1)} aria-label="Previous page"><ChevronLeft className="size-4" /></Link> : null}
        {page < pages ? <Link className="grid size-9 place-items-center rounded-sm border border-line bg-surface hover:border-line-strong" href={href(page + 1)} aria-label="Next page"><ChevronRight className="size-4" /></Link> : null}
      </div>
    </div>
  );
}

export function FilterBar({ children }: { children: React.ReactNode }) {
  return <form className="mb-4 flex flex-wrap items-end gap-2 [&_input]:h-10 [&_select]:h-10">{children}</form>;
}

export function qs(base: Record<string, string | undefined>, patch: Record<string, string | number | undefined>) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...base, ...patch })) if (v !== undefined && v !== "") u.set(k, String(v));
  const s = u.toString();
  return s ? `?${s}` : "";
}
