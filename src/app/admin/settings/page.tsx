import { AdminHeader } from "@/components/admin/ui";
import { SettingsForm } from "@/components/admin/settings-form";
import { Notice, Panel } from "@/components/ui/misc";
import { requireStaffPage } from "@/lib/admin/guard";
import { getSettings } from "@/lib/data/settings";
import { enabledProviders } from "@/lib/payments";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireStaffPage("admin");
  const s = await getSettings();
  const providers = enabledProviders().map((p) => p.id);
  const b = s.bankTransfer ?? {};
  return (
    <>
      <AdminHeader title="Settings" lead="Business settings stored in the database. Payment provider credentials are environment variables and never shown here." />
      <Panel className="mb-6 p-5 text-sm">
        <h2 className="font-semibold">Payment methods</h2>
        <p className="mt-1 text-ink-2">Enabled and configured: <strong>{providers.length ? providers.join(", ") : "none"}</strong> (set with <code>PAYMENT_PROVIDERS</code> and the provider&apos;s variables).</p>
        {!providers.includes("casys") ? <Notice tone="sign" className="mt-3">Card payments are off. To enable CaSys cPay, sign a merchant agreement, verify the integration against CaSys&apos; current specification, and set the <code>CASYS_*</code> variables.</Notice> : null}
      </Panel>
      <SettingsForm v={{
        premium_price_mkd: s.priceMkd, premium_days: s.premiumDays, free_daily_limit: s.freeDailyLimit, free_mistakes_visible: s.freeMistakesVisible,
        recipient: b.recipient ?? "", bank: b.bank ?? "", iban: b.iban ?? b.account ?? "", purpose_prefix: b.purpose_prefix ?? "",
      }} />
    </>
  );
}
