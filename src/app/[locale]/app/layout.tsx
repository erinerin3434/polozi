import type { Metadata } from "next";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { LogOut } from "lucide-react";
import { Link, redirect } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { SideNav, TabBar } from "@/components/app/nav";
import { LocaleSwitcher } from "@/components/site/locale-switcher";
import { Badge } from "@/components/ui/misc";
import { getAccess, getProfile, getUser } from "@/lib/data/session";
import { logoutAction } from "@/lib/actions/auth";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children, params }: LayoutProps<"/[locale]/app">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await getUser();
  if (!user) redirect({ href: "/login?next=/app", locale });
  const [profile, access] = await Promise.all([getProfile(), getAccess()]);
  if (profile?.is_disabled) redirect({ href: "/login", locale });
  const t = await getTranslations("app");
  const ta = await getTranslations("auth");
  const fmt = await getFormatter();
  const isStaff = !!profile && profile.role !== "student";
  const premiumUntil = access?.premium_until ? fmt.dateTime(new Date(access.premium_until), { day: "numeric", month: "short", year: "numeric" }) : null;

  const plan = access?.is_premium ? (
    <Badge tone="ink" className="gap-1.5"><span className="size-1.5 rounded-full bg-signal" />{t("plan.premiumUntil", { date: premiumUntil ?? "" })}</Badge>
  ) : (
    <Link href="/app/upgrade" className="text-sm text-muted hover:text-ink">
      {t("plan.free")} · <span className="tabular">{t("plan.remainingToday", { count: access?.remaining_today ?? 0 })}</span>
    </Link>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface px-4 py-5 lg:flex">
        <Link href="/app" className="px-2"><Logo /></Link>
        <div className="mt-8 flex-1"><SideNav isStaff={isStaff} isPremium={!!access?.is_premium} /></div>
        <div className="space-y-3 border-t border-line pt-4">
          <div className="px-2">
            <p className="truncate text-sm font-medium">{profile?.full_name || user!.email}</p>
            <p className="truncate text-xs text-muted">{user!.email}</p>
          </div>
          <LocaleSwitcher className="w-full [&_select]:w-full" />
          <form action={logoutAction}>
            <button className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-sm text-muted hover:bg-sunken hover:text-ink">
              <LogOut className="size-4" /> {ta("logout")}
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-paper/92 px-4 backdrop-blur-md sm:px-6 lg:h-16 lg:px-10">
          <Link href="/app" className="lg:hidden" aria-label="Polozi.mk"><Logo className="[&_span:last-child]:text-[17px]" /></Link>
          <div className="ml-auto flex min-w-0 items-center gap-3">{plan}</div>
        </header>
        <main id="main" className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">{children}</main>
      </div>
      <TabBar />
    </div>
  );
}
