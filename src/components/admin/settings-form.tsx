"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Notice, Panel } from "@/components/ui/misc";
import { saveSettingsAction } from "@/lib/actions/admin";

export function SettingsForm({ v }: { v: { premium_price_mkd: number; premium_days: number; free_daily_limit: number; free_mistakes_visible: number; recipient: string; bank: string; iban: string; purpose_prefix: string } }) {
  const [state, action, pending] = useActionState(saveSettingsAction, null);
  return (
    <form action={action} className="space-y-6">
      <Panel className="p-5">
        <h2 className="font-semibold">Plans</h2>
        <p className="mb-4 text-sm text-muted">Changes apply to new payments; existing premium periods are not changed.</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Premium price (MKD)" htmlFor="price"><Input id="price" name="premium_price_mkd" type="number" min={0} defaultValue={v.premium_price_mkd} required /></Field>
          <Field label="Premium length (days)" htmlFor="days"><Input id="days" name="premium_days" type="number" min={1} max={365} defaultValue={v.premium_days} required /></Field>
          <Field label="Free answers per day" htmlFor="limit"><Input id="limit" name="free_daily_limit" type="number" min={0} defaultValue={v.free_daily_limit} required /></Field>
          <Field label="Free mistakes visible" htmlFor="mist"><Input id="mist" name="free_mistakes_visible" type="number" min={0} defaultValue={v.free_mistakes_visible} required /></Field>
        </div>
      </Panel>
      <Panel className="p-5">
        <h2 className="font-semibold">Bank transfer details</h2>
        <p className="mb-4 text-sm text-muted">Shown to students who choose bank transfer. Leave the IBAN empty to hide the bank transfer option.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Recipient (company name)" htmlFor="rec"><Input id="rec" name="recipient" defaultValue={v.recipient} /></Field>
          <Field label="Bank" htmlFor="bank"><Input id="bank" name="bank" defaultValue={v.bank} /></Field>
          <Field label="Account / IBAN" htmlFor="iban"><Input id="iban" name="iban" defaultValue={v.iban} className="font-mono" /></Field>
          <Field label="Payment purpose prefix" htmlFor="pp"><Input id="pp" name="purpose_prefix" defaultValue={v.purpose_prefix} /></Field>
        </div>
      </Panel>
      {state && !state.ok ? <Notice tone="stop">{state.error}</Notice> : null}
      {state?.ok ? <Notice tone="go">Settings saved.</Notice> : null}
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save settings"}</Button>
    </form>
  );
}
