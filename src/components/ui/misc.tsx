import { cn } from "@/lib/utils";

export function Panel({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-md border border-line bg-surface", className)} {...props} />;
}

export function Badge({ tone = "neutral", className, ...props }: React.HTMLAttributes<HTMLSpanElement> & {
  tone?: "neutral" | "go" | "stop" | "sign" | "signal" | "ink";
}) {
  const tones = {
    neutral: "bg-sunken text-ink-2",
    go: "bg-go-soft text-go",
    stop: "bg-stop-soft text-stop",
    sign: "bg-sign-soft text-sign",
    signal: "bg-signal-soft text-signal-ink",
    ink: "bg-ink text-white",
  } as const;
  return <span className={cn("inline-flex items-center gap-1 rounded-xs px-1.5 py-0.5 text-xs font-medium", tones[tone], className)} {...props} />;
}

export function Meter({ value, tone = "ink", className, label }: { value: number; tone?: "ink" | "go" | "stop" | "signal" | "sign"; className?: string; label?: string }) {
  const color = { ink: "bg-ink", go: "bg-go", stop: "bg-stop", signal: "bg-signal", sign: "bg-sign" }[tone];
  const v = Math.max(0, Math.min(100, value));
  return (
    <div role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} aria-label={label}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-sunken", className)}>
      <div className={cn("h-full rounded-full transition-[width] duration-700 ease-out", color)} style={{ width: `${v}%` }} />
    </div>
  );
}

export function EmptyState({ icon, title, body, action, className }: {
  icon?: React.ReactNode; title: string; body?: string; action?: React.ReactNode; className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center rounded-md border border-dashed border-line-strong px-6 py-12 text-center", className)}>
      {icon ? <div className="mb-4 grid size-11 place-items-center rounded-full bg-sunken text-ink-2 [&_svg]:size-5">{icon}</div> : null}
      <h3 className="text-base font-semibold">{title}</h3>
      {body ? <p className="mt-1.5 max-w-sm text-sm text-muted">{body}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Notice({ tone = "sign", children, className, icon }: { tone?: "sign" | "signal" | "stop" | "go"; children: React.ReactNode; className?: string; icon?: React.ReactNode }) {
  const tones = {
    sign: "border-sign/25 bg-sign-soft text-[#173f86]",
    signal: "border-signal/40 bg-signal-soft text-signal-ink",
    stop: "border-stop/25 bg-stop-soft text-[#8f2019]",
    go: "border-go/25 bg-go-soft text-[#0b5e42]",
  } as const;
  return (
    <div className={cn("flex gap-3 rounded-sm border px-3.5 py-3 text-sm leading-relaxed [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0", tones[tone], className)}>
      {icon}
      <div className="min-w-0">{children}</div>
    </div>
  );
}
