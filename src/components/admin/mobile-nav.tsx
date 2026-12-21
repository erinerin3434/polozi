"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { Dialog as D } from "radix-ui";
import { AdminNav } from "./nav";

export function AdminMobileNav({ role }: { role: "editor" | "reviewer" | "admin" }) {
  const [open, setOpen] = useState(false);
  return (
    <D.Root open={open} onOpenChange={setOpen}>
      <D.Trigger className="grid size-10 place-items-center rounded-sm text-white hover:bg-white/10 lg:hidden" aria-label="Open menu"><Menu className="size-5" /></D.Trigger>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-ink/50 data-[state=open]:animate-fade" />
        <D.Content className="fixed inset-y-0 left-0 z-50 w-72 overflow-y-auto bg-asphalt p-4 data-[state=open]:animate-fade">
          <D.Title className="sr-only">Admin menu</D.Title>
          <D.Description className="sr-only">Navigation</D.Description>
          <AdminNav role={role} onNavigate={() => setOpen(false)} />
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
