"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, X, RotateCcw } from "lucide-react";
import { Sign } from "@/components/brand/signs";
import { cn } from "@/lib/utils";

/** Public demo question (the same question exists as a free practice question). */
export function QuestionPreview() {
  const t = useTranslations("home");
  const [picked, setPicked] = useState<number | null>(null);
  const answers = [t("previewA1"), t("previewA2"), t("previewA3")];
  const correct = 0;
  const done = picked !== null;
  return (
    <div className="rounded-md border border-line bg-surface p-5 shadow-lift sm:p-7">
      <div className="flex items-start gap-5">
        <Sign sign="stop" className="size-16 shrink-0 sm:size-20" title="STOP" />
        <p className="pt-1 text-lg font-semibold leading-snug sm:text-xl">{t("previewQuestion")}</p>
      </div>
      <div className="mt-6 space-y-2.5" role="radiogroup" aria-label={t("previewQuestion")}>
        {answers.map((a, i) => {
          const isCorrect = done && i === correct;
          const isWrong = done && i === picked && i !== correct;
          return (
            <button
              key={i}
              role="radio"
              aria-checked={picked === i}
              disabled={done}
              onClick={() => setPicked(i)}
              className={cn(
                "flex w-full items-start gap-3 rounded-sm border px-4 py-3.5 text-left text-[15px] leading-snug transition-[border,background] duration-150",
                !done && "border-line-strong hover:border-ink hover:bg-paper",
                isCorrect && "border-go bg-go-soft",
                isWrong && "animate-shake border-stop bg-stop-soft",
                done && !isCorrect && !isWrong && "border-line opacity-55",
              )}
            >
              <span className={cn("grid size-6 shrink-0 place-items-center rounded-xs border font-mono text-xs",
                isCorrect ? "border-go bg-go text-white" : isWrong ? "border-stop bg-stop text-white" : "border-line-strong text-muted")}>
                {isCorrect ? <Check className="size-3.5" /> : isWrong ? <X className="size-3.5" /> : String.fromCharCode(65 + i)}
              </span>
              {a}
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
        {done ? (
          <div className="mt-5 animate-rise border-t border-line pt-5">
            <p className={cn("font-semibold", picked === correct ? "text-go" : "text-stop")}>
              {picked === correct ? t("previewCorrect") : t("previewWrong")}
            </p>
            <p className="mt-1.5 leading-relaxed text-ink-2">{t("previewExplain")}</p>
            <button onClick={() => setPicked(null)} className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-sign hover:underline">
              <RotateCcw className="size-3.5" /> {t("previewAgain")}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
