import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { AdminNav } from "@/components/admin/nav";
import { AdminMobileNav } from "@/components/admin/mobile-nav";
import { Badge } from "@/components/ui/misc";
import { onest, mono } from "@/lib/fonts";
import { redirect } from "next/navigation";
import { getProfile, hasRole } from "@/lib/data/session";
import "../globals.css";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Polozi.mk admin" },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#15191f", width: "device-width", initialScale: 1 };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  if (!profile) redirect("/login?next=/admin");
  if (profile.is_disabled || !hasRole(profile.role, "editor")) {
    return (
      <html lang="en" className={`${onest.variable} ${mono.variable}`}>
        <body className="grid min-h-dvh place-items-center bg-paper p-6 text-center">
          <div>
            <LogoMark className="mx-auto size-10" />
            <h1 className="mt-5 text-xl font-semibold">No access</h1>
            <p className="mt-2 text-ink-2">This area is only for Polozi.mk staff.</p>
            <Link href="/app" className="mt-5 inline-block text-sign underline">Go to your dashboard</Link>
          </div>
        </body>
      </html>
    );
  }
  const role = profile.role as "editor" | "reviewer" | "admin";
  return (
    <html lang="en" className={`${onest.variable} ${mono.variable}`}>
      <body className="min-h-dvh bg-paper">
        <div className="lg:grid lg:grid-cols-[248px_1fr]">
          <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto bg-asphalt px-3 py-5 lg:flex">
            <Link href="/admin" className="mb-6 flex items-center gap-2.5 px-3 text-white">
              <LogoMark className="size-7" /><span className="font-semibold">Polozi<span className="text-signal">.mk</span></span>
              <span className="ml-auto rounded-xs bg-white/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-white/60">Admin</span>
            </Link>
            <AdminNav role={role} />
            <div className="mt-auto border-t border-white/10 px-3 pt-4 text-sm">
              <p className="truncate text-white">{profile.full_name}</p>
              <p className="truncate text-xs text-white/50">{profile.email}</p>
              <Badge tone="signal" className="mt-2 capitalize">{role}</Badge>
              <Link href="/app" className="mt-4 flex items-center gap-1.5 text-white/60 hover:text-white"><ExternalLink className="size-3.5" />Student app</Link>
            </div>
          </aside>
          <div className="min-w-0">
            <header className="sticky top-0 z-30 flex h-14 items-center gap-3 bg-asphalt px-3 text-white lg:hidden">
              <AdminMobileNav role={role} />
              <LogoMark className="size-6" /><span className="font-semibold">Admin</span>
              <Badge tone="signal" className="ml-auto capitalize">{role}</Badge>
            </header>
            <main id="main" className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">{children}</main>
          </div>
        </div>
      </body>
    </html>
  );
}
