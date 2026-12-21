"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { confirmPaymentAction, markPaymentAction } from "@/lib/actions/admin";

export function PaymentActions({ id, status, reference, amount }: { id: string; status: string; reference: string; amount: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (msg: string, fn: () => Promise<{ ok: boolean; error?: string }>) => {
    if (!confirm(msg)) return;
    start(async () => { setError(null); const r = await fn(); if (!r.ok) setError(r.error ?? "Failed"); else router.refresh(); });
  };
  return (
    <div className="flex flex-wrap justify-end gap-1">
      {status === "pending" || status === "failed" ? (
        <Button size="sm" disabled={pending} onClick={() => run(`Confirm that ${amount} MKD with reference ${reference} was received? This activates premium.`, () => confirmPaymentAction(id))}>Confirm received</Button>
      ) : null}
      {status === "pending" ? (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => run("Mark this payment as failed?", () => markPaymentAction(id, "failed"))}>Mark failed</Button>
      ) : null}
      {status === "paid" ? (
        <Button size="sm" variant="ghost" className="text-stop" disabled={pending} onClick={() => run("Mark as refunded? The premium period from this payment is revoked. Refund the money through the bank/provider separately.", () => markPaymentAction(id, "refunded"))}>Refunded</Button>
      ) : null}
      {error ? <p className="w-full text-right text-xs text-stop">{error}</p> : null}
    </div>
  );
}
