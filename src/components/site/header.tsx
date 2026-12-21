"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Menu, X, ArrowRight } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { LocaleSwitcher } from "./locale-switcher";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const t = useTranslations("nav");
  const tc = useTranslations("common");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSignedIn(!!s));
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { sub.subscription.unsubscribe(); window.removeEventListener("scroll", onScroll); };
  }, []);

  // Close the mobile menu on navigation (state adjusted during render, not in an effect).
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) { setLastPath(pathname); setOpen(false); }
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  const links = [
    { href: "/#features", label: t("features") },
    { href: "/#intersections", label: t("intersections") },
    { href: "/pricing", label: t("pricing") },
    { href: "/faq", label: t("faq") },
    { href: "/about", label: t("about") },
  ];

  return (
    <header className={cn(
      "sticky top-0 z-40 border-b transition-[background,border-color] duration-200",
      scrolled || open ? "border-line bg-paper/92 backdrop-blur-md" : "border-transparent bg-paper",
    )}>
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5">
        <Link href="/" className="shrink-0 rounded-sm" aria-label="Polozi.mk">
          <Logo />
        </Link>
        <nav className="hidden flex-1 items-center gap-1 lg:flex" aria-label="Main">
          {links.map((l) => (
            <Link key={l.href} href={l.href}
              className={cn("rounded-sm px-3 py-2 text-[15px] text-ink-2 transition-colors hover:text-ink",
                pathname === l.href && "text-ink font-medium")}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-2 lg:flex">
          <LocaleSwitcher />
          {signedIn ? (
            <Button asChild><Link href="/app">{t("dashboard")} <ArrowRight /></Link></Button>
          ) : (
            <>
              <Button asChild variant="ghost"><Link href="/login">{t("login")}</Link></Button>
              <Button asChild><Link href="/register">{t("register")}</Link></Button>
            </>
          )}
        </div>
        <button
          className="ml-auto grid size-10 place-items-center rounded-sm text-ink lg:hidden"
          aria-expanded={open} aria-controls="mobile-nav" aria-label={tc("menu")}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      <div id="mobile-nav" hidden={!open} className="h-[calc(100dvh-4rem)] overflow-y-auto border-t border-line bg-paper px-5 pb-10 pt-4 lg:hidden">
        <nav className="flex flex-col" aria-label="Mobile">
          {links.map((l, i) => (
            <Link key={l.href} href={l.href} style={{ animationDelay: `${i * 30}ms` }}
              className="animate-rise border-b border-line py-4 text-lg font-medium text-ink">
              {l.label}
            </Link>
          ))}
          <Link href="/contact" className="animate-rise border-b border-line py-4 text-lg font-medium text-ink">{t("contact")}</Link>
        </nav>
        <div className="mt-6 flex flex-col gap-3">
          {signedIn ? (
            <Button asChild size="lg"><Link href="/app">{t("dashboard")}</Link></Button>
          ) : (
            <>
              <Button asChild size="lg"><Link href="/register">{t("register")}</Link></Button>
              <Button asChild size="lg" variant="outline"><Link href="/login">{t("login")}</Link></Button>
            </>
          )}
          <LocaleSwitcher className="mt-2 [&_select]:h-11 [&_select]:w-full" />
        </div>
      </div>
    </header>
  );
}
