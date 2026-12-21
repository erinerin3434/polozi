import { getTranslations } from "next-intl/server";
import { Check } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export async function PricingPlans({ limit, price, days, className }: { limit: number; price: number; days: number; className?: string }) {
  const t = await getTranslations("pricing");
  const free = [t("freeF1", { limit }), t("freeF2"), t("freeF3"), t("freeF4"), t("freeF5")];
  const premium = [t("premiumF1"), t("premiumF2"), t("premiumF3"), t("premiumF4"), t("premiumF5"), t("premiumF6")];
  return (
    <div className={cn("grid gap-4 md:grid-cols-2", className)}>
      <div className="flex flex-col rounded-md border border-line bg-surface p-7">
        <h3 className="text-lg font-semibold">{t("freeName")}</h3>
        <p className="mt-1 text-sm text-muted">{t("freeCaption")}</p>
        <p className="mt-6 flex items-baseline gap-1.5">
          <span className="font-mono text-5xl font-semibold tracking-tight tabular">0</span>
          <span className="text-muted">MKD</span>
        </p>
        <ul className="mt-7 flex-1 space-y-3 text-[15px]">
          {free.map((f) => <li key={f} className="flex gap-3"><Check className="mt-0.5 size-4 shrink-0 text-ink-2" />{f}</li>)}
        </ul>
        <Button asChild variant="outline" size="lg" className="mt-8"><Link href="/register">{t("freeCta")}</Link></Button>
      </div>
      <div className="relative flex flex-col overflow-hidden rounded-md bg-asphalt p-7 text-white">
        <div aria-hidden className="lane absolute inset-x-0 top-0 text-signal" />
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">{t("premiumName")}</h3>
          <span className="rounded-xs bg-signal px-2 py-0.5 text-xs font-semibold text-ink">{t("recommended")}</span>
        </div>
        <p className="mt-1 text-sm text-white/60">{t("premiumCaption", { days })}</p>
        <p className="mt-6 flex items-baseline gap-1.5">
          <span className="font-mono text-5xl font-semibold tracking-tight tabular">{price}</span>
          <span className="text-white/60">MKD {t("perPeriod", { days })}</span>
        </p>
        <p className="mt-2 text-sm text-signal">{t("oneTime")}</p>
        <ul className="mt-6 flex-1 space-y-3 text-[15px] text-white/90">
          {premium.map((f) => <li key={f} className="flex gap-3"><Check className="mt-0.5 size-4 shrink-0 text-signal" />{f}</li>)}
        </ul>
        <Button asChild variant="signal" size="lg" className="mt-8"><Link href="/app/upgrade">{t("premiumCta")}</Link></Button>
      </div>
    </div>
  );
}
