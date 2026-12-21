import { getTranslations } from "next-intl/server";
import { Lock } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { getSettings } from "@/lib/data/settings";
import { cn } from "@/lib/utils";

export async function LockedPanel({ className, title }: { className?: string; title?: string }) {
  const t = await getTranslations("app.locked");
  const s = await getSettings();
  return (
    <div className={cn("flex flex-col items-start gap-4 rounded-md border border-signal/40 bg-signal-soft p-6 sm:flex-row sm:items-center", className)}>
      <div className="grid size-10 shrink-0 place-items-center rounded-full bg-signal text-ink"><Lock className="size-4.5" /></div>
      <div className="flex-1">
        <h3 className="font-semibold text-ink">{title ?? t("title")}</h3>
        <p className="mt-0.5 text-sm text-signal-ink">{t("body", { price: s.priceMkd, days: s.premiumDays })}</p>
      </div>
      <Button asChild><Link href="/app/upgrade">{t("cta")}</Link></Button>
    </div>
  );
}
