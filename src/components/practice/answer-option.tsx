"use client";

import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type OptionState = "idle" | "selected" | "correct" | "wrong" | "missed" | "dim";

export function AnswerOption({ index, text, state, multi, disabled, onClick }: {
  index: number; text: string; state: OptionState; multi: boolean; disabled?: boolean; onClick?: () => void;
}) {
  const letter = String.fromCharCode(65 + index);
  return (
    <button
      type="button"
      role={multi ? "checkbox" : "radio"}
      aria-checked={state === "selected" || state === "correct" || state === "wrong"}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "group flex min-h-14 w-full items-start gap-3.5 rounded-md border-[1.5px] px-4 py-3.5 text-left text-[16px] leading-snug transition-[border-color,background-color,transform] duration-150 active:scale-[0.995]",
        state === "idle" && "border-line-strong bg-surface hover:border-ink",
        state === "selected" && "border-ink bg-surface shadow-[inset_0_0_0_1px_var(--color-ink)]",
        state === "correct" && "border-go bg-go-soft",
        state === "wrong" && "animate-shake border-stop bg-stop-soft",
        state === "missed" && "border-dashed border-go bg-surface",
        state === "dim" && "border-line bg-surface opacity-55",
        disabled && "cursor-default",
      )}
    >
      <span className={cn(
        "mt-px grid size-7 shrink-0 place-items-center font-mono text-[13px] font-medium transition-colors",
        multi ? "rounded-xs" : "rounded-full",
        state === "idle" && "border border-line-strong text-muted group-hover:border-ink group-hover:text-ink",
        state === "selected" && "bg-ink text-white",
        state === "correct" && "bg-go text-white",
        state === "wrong" && "bg-stop text-white",
        state === "missed" && "border border-go text-go",
        state === "dim" && "border border-line text-faint",
      )}>
        {state === "correct" ? <Check className="size-4" /> : state === "wrong" ? <X className="size-4" /> : letter}
      </span>
      <span className="pt-0.5">{text}</span>
    </button>
  );
}
