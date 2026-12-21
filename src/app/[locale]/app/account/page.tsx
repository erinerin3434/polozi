import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { LogOut, CreditCard } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { AppPageHeader } from "@/components/app/page-header";
import { MobileMoreLinks } from "@/components/app/nav";
import { ProfileForm, PasswordForm } from "@/components/account/profile-form";
import { PaymentStatusBadge } from "@/components/account/payment-status";
import { Button } from "@/components/ui/button";
import { Notice, Panel } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { getAccess, getProfile } from "@/lib/data/session";
import { logoutAction } from "@/lib/actions/auth";

export const metadata = { title: "Account" };

export default async function AccountPage({ params, searchParams }: PageProps<"/[locale]/app/account">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const t = await getTranslations("app.account");
  const tu = await getTranslations("app.upgrade");
  const ta = await getTranslations("auth");
  const fmt = await getFormatter();
  const [profile, access] = await Promise.all([getProfile(), getAccess()]);
  const supabase = await createClient();
  const { data: payments } = await supabase.from("payments").select("id,created_at,amount_mkd,provider,status,reference_code")
    .eq("user_id", profile!.id).order("created_at", { ascending: false }).limit(50);

  return (
    <>
      <AppPageHeader title={t("title")} />
      <div className="space-y-6">
        {sp.status === "failed" ? <Notice tone="stop">{tu("returnFailed")}</Notice> : null}
        <MobileMoreLinks />
        <Panel className="p-6">
          <h2 className="font-semibold">{t("subscription")}</h2>
          <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-ink-2">
              {access?.is_premium && access.premium_until
                ? t("statusPremium", { date: fmt.dateTime(new Date(access.premium_until), { dateStyle: "long" }) })
                : t("statusFree")}
            </p>
            <Button asChild variant={access?.is_premium ? "outline" : "signal"}><Link href="/app/upgrade"><CreditCard />{access?.is_premium ? t("renew") : tu("title")}</Link></Button>
          </div>
        </Panel>

        <div className="grid gap-6 lg:grid-cols-2">
          <Panel className="p-6">
            <h2 className="mb-5 font-semibold">{t("profile")}</h2>
            <p className="mb-5 text-sm text-muted">{t("email")}: <span className="text-ink">{profile!.email}</span></p>
            <ProfileForm fullName={profile!.full_name} locale={profile!.locale} dailyGoal={profile!.daily_goal} />
          </Panel>
          <Panel className="p-6">
            <h2 className="mb-5 font-semibold">{t("security")}</h2>
            <PasswordForm />
            <form action={logoutAction} className="mt-8 border-t border-line pt-5">
              <Button variant="ghost"><LogOut />{ta("logout")}</Button>
            </form>
          </Panel>
        </div>

        <Panel>
          <h2 className="border-b border-line px-6 py-4 font-semibold">{t("payments")}</h2>
          {payments?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="text-left text-xs uppercase tracking-wider text-muted">
                  <tr>{[t("colDate"), t("colAmount"), t("colMethod"), t("colReference"), t("colStatus")].map((h) => <th key={h} className="px-6 py-3 font-medium">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-paper">
                      <td className="px-6 py-3.5"><Link href={`/app/upgrade/${p.id}`} className="hover:underline">{fmt.dateTime(new Date(p.created_at), { dateStyle: "medium" })}</Link></td>
                      <td className="px-6 py-3.5 font-mono tabular">{p.amount_mkd} MKD</td>
                      <td className="px-6 py-3.5">{t(`method_${p.provider}` as "method_casys")}</td>
                      <td className="px-6 py-3.5 font-mono text-xs">{p.reference_code}</td>
                      <td className="px-6 py-3.5"><PaymentStatusBadge status={p.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="px-6 py-8 text-sm text-ink-2">{t("paymentsEmpty")}</p>}
        </Panel>
      </div>
    </>
  );
}
