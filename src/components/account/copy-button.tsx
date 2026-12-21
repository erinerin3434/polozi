"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Check } from "lucide-react";

export function CopyButton({ value, label, done }: { value: string; label: string; done: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" onClick={async () => { await navigator.clipboard.writeText(value); setOk(true); setTimeout(() => setOk(false), 1800); }}
      className="inline-flex shrink-0 items-center gap-1 rounded-sm px-2 py-1 text-xs text-sign hover:bg-sign-soft" aria-label={`${label}: ${value}`}>
      {ok ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}{ok ? done : label}
    </button>
  );
}

/** Re-renders the server page while a payment awaits provider confirmation. */
export function AutoRefresh({ everyMs = 4000 }: { everyMs?: number }) {
  const router = useRouter();
  useEffect(() => { const id = setInterval(() => router.refresh(), everyMs); return () => clearInterval(id); }, [router, everyMs]);
  return null;
}
