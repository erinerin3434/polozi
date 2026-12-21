"use client";

import { useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Landmark, CreditCard, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/misc";
import { createPaymentAction } from "@/lib/actions/payments";
import type { Checkout as CheckoutT, ProviderId } from "@/lib/payments/types";
import { cn } from "@/lib/utils";

export function Checkout({ providers }: { providers: ProviderId[] }) {
  const t = useTranslations("app.upgrade");
  const te = useTranslations("app.errors");
  const [choice, setChoice] = useState<ProviderId | null>(providers[0] ?? null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [post, setPost] = useState<Extract<CheckoutT, { type: "form_post" }> | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  if (!providers.length) return <Notice tone="signal">{t("noMethods")}</Notice>;
  const meta = {
    bank_transfer: { icon: Landmark, title: t("bankTitle"), body: t("bankBody") },
    casys: { icon: CreditCard, title: t("cardTitle"), body: t("cardBody") },
  } as const;

  return (
    <div>
      <p className="eyebrow mb-3">{t("method")}</p>
      <div className="space-y-2.5" role="radiogroup">
        {providers.map((p) => {
          const m = meta[p];
          const active = choice === p;
          return (
            <button key={p} role="radio" aria-checked={active} onClick={() => setChoice(p)}
              className={cn("flex w-full items-start gap-4 rounded-md border-[1.5px] p-4 text-left transition-colors",
                active ? "border-ink bg-surface" : "border-line bg-surface hover:border-line-strong")}>
              <m.icon className="mt-0.5 size-5 shrink-0" />
              <span className="flex-1"><span className="block font-medium">{m.title}</span><span className="mt-0.5 block text-sm text-ink-2">{m.body}</span></span>
              <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border", active ? "border-ink bg-ink text-white" : "border-line-strong")}>{active ? <Check className="size-3" /> : null}</span>
            </button>
          );
        })}
      </div>
      {error ? <Notice tone="stop" className="mt-4">{error}</Notice> : null}
      <Button size="lg" className="mt-6 w-full" disabled={!choice || pending} onClick={() => start(async () => {
        setError(null);
        const r = await createPaymentAction(choice!);
        if (!r) return;
        if (!r.ok) { setError(te.has(r.error) ? te(r.error) : te("generic")); return; }
        if (r.checkout.type === "form_post") { setPost(r.checkout); setTimeout(() => formRef.current?.submit(), 0); }
        if (r.checkout.type === "redirect") window.location.assign(r.checkout.url);
      })}>{t("continue")}</Button>
      {post ? (
        <form ref={formRef} method="POST" action={post.action} className="hidden">
          {Object.entries(post.fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        </form>
      ) : null}
    </div>
  );
}
