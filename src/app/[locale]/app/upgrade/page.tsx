import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { Check, ShieldCheck } from "lucide-react";
import { AppPageHeader } from "@/components/app/page-header";
import { Checkout } from "@/components/account/checkout";
import { Notice, Panel } from "@/components/ui/misc";
import { getAccess } from "@/lib/data/session";
import { getSettings } from "@/lib/data/settings";
import { enabledProviders } from "@/lib/payments";

export const metadata = { title: "Premium" };

export default async function UpgradePage({ params, searchParams }: PageProps<"/[locale]/app/upgrade">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const t = await getTranslations("app.upgrade");
  const tp = await getTranslations("pricing");
  const fmt = await getFormatter();
  const [settings, access] = await Promise.all([getSettings(), getAccess()]);
  const bankReady = !!(settings.bankTransfer?.iban || settings.bankTransfer?.account);
  const providers = enabledProviders().map((p) => p.id).filter((id) => id !== "bank_transfer" || bankReady);
  const perks = [tp("premiumF1"), tp("premiumF2"), tp("premiumF3"), tp("premiumF4"), tp("premiumF5"), tp("premiumF6")];

  return (
    <>
      <AppPageHeader title={t("title")} lead={t("lead", { days: settings.premiumDays, price: settings.priceMkd })} />
      <div className="space-y-4">
        {sp.status === "failed" ? <Notice tone="stop">{t("returnFailed")}</Notice> : null}
        {access?.is_premium && access.premium_until ? (
          <Notice tone="go">{t("alreadyPremium", { date: fmt.dateTime(new Date(access.premium_until), { dateStyle: "long" }), days: settings.premiumDays })}</Notice>
        ) : null}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="relative overflow-hidden rounded-md bg-asphalt p-7 text-white">
          <div aria-hidden className="lane absolute inset-x-0 top-0 text-signal" />
          <p className="flex items-baseline gap-1.5">
            <span className="font-mono text-5xl font-semibold tracking-tight tabular">{settings.priceMkd}</span>
            <span className="text-white/60">MKD {tp("perPeriod", { days: settings.premiumDays })}</span>
          </p>
          <p className="mt-2 text-sm text-signal">{tp("oneTime")}</p>
          <p className="eyebrow mt-7 text-white/50">{t("includes")}</p>
          <ul className="mt-3 space-y-2.5 text-[15px] text-white/90">
            {perks.map((f) => <li key={f} className="flex gap-3"><Check className="mt-0.5 size-4 shrink-0 text-signal" />{f}</li>)}
          </ul>
        </div>
        <Panel className="p-6 sm:p-7">
          <Checkout providers={providers} />
          <p className="mt-6 flex gap-2 text-xs text-muted"><ShieldCheck className="size-4 shrink-0" />{tp("paymentNote")}</p>
        </Panel>
      </div>
    </>
  );
}
