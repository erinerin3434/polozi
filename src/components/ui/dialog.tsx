"use client";

import { Dialog as D } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

export function DialogContent({ title, description, children, className }: {
  title: string; description?: string; children: React.ReactNode; className?: string;
}) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-ink/45 backdrop-blur-[2px] data-[state=open]:animate-fade" />
      <D.Content className={cn(
        "fixed inset-x-0 bottom-0 z-50 max-h-[90dvh] overflow-y-auto rounded-t-lg bg-surface p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-pop data-[state=open]:animate-rise",
        "sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg sm:pb-6",
        className,
      )}>
        <div className="flex items-start justify-between gap-4">
          <D.Title className="text-lg font-semibold">{title}</D.Title>
          <D.Close className="-mr-2 -mt-1 grid size-9 place-items-center rounded-sm text-muted hover:bg-sunken hover:text-ink" aria-label="Close"><X className="size-4" /></D.Close>
        </div>
        {description ? <D.Description className="mt-1.5 text-sm text-ink-2">{description}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}
        <div className="mt-5">{children}</div>
      </D.Content>
    </D.Portal>
  );
}
