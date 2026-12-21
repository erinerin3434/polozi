import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { AppPageHeader } from "@/components/app/page-header";
import { AutoRefresh, CopyButton } from "@/components/account/copy-button";
import { PaymentStatusBadge } from "@/components/account/payment-status";
import { Button } from "@/components/ui/button";
import { Notice, Panel } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/data/session";
import { getSettings } from "@/lib/data/settings";
import { cancelPaymentAction } from "@/lib/actions/payments";

export const metadata = { title: "Payment" };

export default async function PaymentPage({ params, searchParams }: PageProps<"/[locale]/app/upgrade/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getTranslations("app.upgrade");
  const ta = await getTranslations("app.account");
  const fmt = await getFormatter();
  const supabase = await createClient();
  // RLS restricts this select to the student's own payments.
  const { data: p } = await supabase.from("payments").select("id,created_at,amount_mkd,provider,status,reference_code,paid_at").eq("id", id).maybeSingle();
  if (!p) notFound();
  const [settings, access] = await Promise.all([getSettings(), getAccess()]);
  const bank = settings.bankTransfer;
  const waitingForProvider = p.status === "pending" && p.provider !== "bank_transfer" && sp.status === "success";

  const rows: [string, string | undefined, boolean][] = [
    [t("recipient"), bank?.recipient, false],
    [t("bank"), bank?.bank, false],
    [t("account"), bank?.iban ?? bank?.account, true],
    [t("amount"), `${p.amount_mkd} MKD`, false],
    [t("reference"), p.reference_code, true],
  ];

  return (
    <>
      <Link href="/app/account" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink"><ArrowLeft className="size-4" />{ta("title")}</Link>
      <AppPageHeader title={p.provider === "bank_transfer" && p.status === "pending" ? t("instructionsTitle") : ta("payments")}
        actions={<PaymentStatusBadge status={p.status} />} />
      <div className="max-w-2xl space-y-5">
        {waitingForProvider ? <><AutoRefresh /><Notice tone="sign">{t("returnSuccess")}</Notice></> : null}
        {p.status === "paid" ? (
          <Notice tone="go" icon={<CheckCircle2 className="size-4" />}>
            {access?.premium_until ? ta("statusPremium", { date: fmt.dateTime(new Date(access.premium_until), { dateStyle: "long" }) }) : ta("status_paid")}
          </Notice>
        ) : null}

        {p.provider === "bank_transfer" && p.status === "pending" ? (
          <>
            <p className="text-ink-2">{t("instructionsLead")}</p>
            <Panel>
              <dl className="divide-y divide-line">
                {rows.filter(([, v]) => v).map(([k, v, copy]) => (
                  <div key={k} className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-center sm:gap-4">
                    <dt className="text-sm text-muted sm:w-44 sm:shrink-0">{k}</dt>
                    <dd className="flex min-w-0 flex-1 items-center justify-between gap-2">
                      <span className={copy ? "break-all font-mono font-medium tabular" : "font-medium"}>{v}</span>
                      {copy ? <CopyButton value={v!} label={t("copy")} done={t("copied")} /> : null}
                    </dd>
                  </div>
                ))}
              </dl>
            </Panel>
            <Notice tone="signal">{t("pendingNote")}</Notice>
          </>
        ) : (
          <Panel className="p-5">
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-muted">{ta("colDate")}</dt><dd className="font-medium">{fmt.dateTime(new Date(p.created_at), { dateStyle: "medium", timeStyle: "short" })}</dd></div>
              <div><dt className="text-muted">{ta("colMethod")}</dt><dd className="font-medium">{ta(`method_${p.provider}` as "method_casys")}</dd></div>
              <div><dt className="text-muted">{ta("colAmount")}</dt><dd className="font-mono font-medium tabular">{p.amount_mkd} MKD</dd></div>
              <div><dt className="text-muted">{ta("colReference")}</dt><dd className="font-mono font-medium">{p.reference_code}</dd></div>
            </dl>
          </Panel>
        )}

        {p.status === "pending" ? (
          <form action={cancelPaymentAction.bind(null, p.id)}>
            <Button variant="ghost" className="text-stop">{t("cancelPayment")}</Button>
          </form>
        ) : null}
      </div>
    </>
  );
}
