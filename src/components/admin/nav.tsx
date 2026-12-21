"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, FileQuestion, FolderTree, Languages, Image as ImageIcon, Route, Timer, Users, CreditCard,
  Megaphone, Flag, ScrollText, Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";

const RANK = { student: 0, editor: 1, reviewer: 2, admin: 3 } as const;
type Role = keyof typeof RANK;

export const ADMIN_NAV: { href: string; label: string; icon: typeof Users; min: Role; group: string }[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, min: "editor", group: "General" },
  { href: "/admin/questions", label: "Questions", icon: FileQuestion, min: "editor", group: "Content" },
  { href: "/admin/categories", label: "Categories", icon: FolderTree, min: "editor", group: "Content" },
  { href: "/admin/intersections", label: "Intersections", icon: Route, min: "editor", group: "Content" },
  { href: "/admin/translations", label: "Translations", icon: Languages, min: "editor", group: "Content" },
  { href: "/admin/media", label: "Images", icon: ImageIcon, min: "editor", group: "Content" },
  { href: "/admin/exams", label: "Exam setup", icon: Timer, min: "admin", group: "Content" },
  { href: "/admin/reports", label: "Reports & messages", icon: Flag, min: "editor", group: "Community" },
  { href: "/admin/announcements", label: "Announcements", icon: Megaphone, min: "editor", group: "Community" },
  { href: "/admin/students", label: "Students", icon: Users, min: "admin", group: "Business" },
  { href: "/admin/payments", label: "Payments", icon: CreditCard, min: "admin", group: "Business" },
  { href: "/admin/audit", label: "Audit log", icon: ScrollText, min: "admin", group: "System" },
  { href: "/admin/settings", label: "Settings", icon: Settings, min: "admin", group: "System" },
];

export function AdminNav({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  const pathname = usePathname();
  const items = ADMIN_NAV.filter((i) => RANK[role] >= RANK[i.min]);
  const groups = [...new Set(items.map((i) => i.group))];
  return (
    <nav aria-label="Admin" className="space-y-5">
      {groups.map((g) => (
        <div key={g}>
          <p className="px-3 pb-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-white/35">{g}</p>
          <ul className="space-y-0.5">
            {items.filter((i) => i.group === g).map((i) => {
              const active = i.href === "/admin" ? pathname === "/admin" : pathname.startsWith(i.href);
              return (
                <li key={i.href}>
                  <Link href={i.href} onClick={onNavigate} aria-current={active ? "page" : undefined}
                    className={cn("flex items-center gap-2.5 rounded-sm px-3 py-2 text-sm transition-colors",
                      active ? "bg-white/10 text-white" : "text-white/65 hover:bg-white/5 hover:text-white")}>
                    <i.icon className={cn("size-4", active && "text-signal")} />{i.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
