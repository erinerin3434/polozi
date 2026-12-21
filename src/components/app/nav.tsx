"use client";

import { useTranslations } from "next-intl";
import { LayoutGrid, BookOpen, Timer, NotebookPen, Waypoints, LineChart, UserRound, Shield, Sparkles } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/app", key: "dashboard", icon: LayoutGrid, exact: true },
  { href: "/app/learn", key: "learn", icon: BookOpen },
  { href: "/app/exam", key: "exam", icon: Timer },
  { href: "/app/mistakes", key: "mistakes", icon: NotebookPen },
  { href: "/app/intersections", key: "intersections", icon: Waypoints },
  { href: "/app/progress", key: "progress", icon: LineChart },
  { href: "/app/account", key: "account", icon: UserRound },
] as const;

function isActive(pathname: string, href: string, exact?: boolean) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`) || (href === "/app/learn" && pathname.startsWith("/app/practice"));
}

export function SideNav({ isStaff, isPremium }: { isStaff: boolean; isPremium: boolean }) {
  const t = useTranslations("app.nav");
  const pathname = usePathname();
  return (
    <nav aria-label="App" className="flex flex-col gap-0.5">
      {ITEMS.map(({ href, key, icon: Icon, ...rest }) => {
        const active = isActive(pathname, href, "exact" in rest);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={cn("group relative flex items-center gap-3 rounded-sm px-3 py-2.5 text-[15px] transition-colors",
              active ? "bg-ink text-white" : "text-ink-2 hover:bg-sunken hover:text-ink")}>
            <Icon className="size-[18px]" aria-hidden />
            {t(key)}
          </Link>
        );
      })}
      {!isPremium ? (
        <Link href="/app/upgrade" className="mt-3 flex items-center gap-3 rounded-sm border border-signal/50 bg-signal-soft px-3 py-2.5 text-[15px] font-medium text-signal-ink hover:border-signal">
          <Sparkles className="size-[18px]" aria-hidden />{t("upgrade")}
        </Link>
      ) : null}
      {isStaff ? (
        // The admin panel is a separate root layout, so a full page load is required.
        // eslint-disable-next-line @next/next/no-html-link-for-pages
        <a href="/admin" className="mt-3 flex items-center gap-3 rounded-sm px-3 py-2.5 text-[15px] text-ink-2 hover:bg-sunken hover:text-ink">
          <Shield className="size-[18px]" aria-hidden />{t("admin")}
        </a>
      ) : null}
    </nav>
  );
}

const TABS = ["dashboard", "learn", "exam", "mistakes", "account"] as const;
export function TabBar() {
  const t = useTranslations("app.nav");
  const pathname = usePathname();
  return (
    <nav aria-label="App" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
      <ul className="grid grid-cols-5">
        {TABS.map((key) => {
          const item = ITEMS.find((i) => i.key === key)!;
          const active = isActive(pathname, item.href, "exact" in item);
          const Icon = item.icon;
          return (
            <li key={key}>
              <Link href={item.href} aria-current={active ? "page" : undefined}
                className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                  active ? "text-ink" : "text-muted")}>
                <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", active && "bg-signal")}>
                  <Icon className="size-[19px]" aria-hidden />
                </span>
                <span className="max-w-full truncate px-1">{t(key)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Secondary links for mobile (shown on the dashboard and in the account page). */
export function MobileMoreLinks() {
  const t = useTranslations("app.nav");
  return (
    <div className="grid grid-cols-2 gap-2 lg:hidden">
      {[ITEMS[4], ITEMS[5]].map(({ href, key, icon: Icon }) => (
        <Link key={href} href={href} className="flex items-center gap-2.5 rounded-md border border-line bg-surface px-4 py-3.5 text-[15px] font-medium">
          <Icon className="size-[18px]" aria-hidden /> {t(key)}
        </Link>
      ))}
    </div>
  );
}
