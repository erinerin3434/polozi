import { cn } from "@/lib/utils";

/** Mark: a priority-road diamond carrying a check — "you have the right of way, you passed". */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-7", className)} aria-hidden="true">
      <rect x="5.4" y="5.4" width="21.2" height="21.2" rx="3" transform="rotate(45 16 16)" fill="#12161b" />
      <rect x="9.3" y="9.3" width="13.4" height="13.4" rx="1.6" transform="rotate(45 16 16)" fill="#f2b400" />
      <path d="M11.6 16.3l3 3 5.9-6.3" fill="none" stroke="#12161b" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ className, inverse }: { className?: string; inverse?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className={cn("text-[19px] font-semibold tracking-[-0.03em]", inverse ? "text-white" : "text-ink")}>
        polozi<span className="text-signal">.</span>mk
      </span>
    </span>
  );
}
