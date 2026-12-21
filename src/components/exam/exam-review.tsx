"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, X, Minus } from "lucide-react";
import { QuestionImage } from "@/components/app/question-image";
import { AnswerOption, type OptionState } from "@/components/practice/answer-option";
import { ReportDialog } from "@/components/practice/report-dialog";
import type { ExamQuestion } from "@/lib/data/types";
import { cn } from "@/lib/utils";

export function ExamReview({ questions }: { questions: ExamQuestion[] }) {
  const t = useTranslations("app.exam");
  const tp = useTranslations("app.practice");
  const [onlyWrong, setOnlyWrong] = useState(false);
  const list = questions.map((q, i) => ({ q, n: i + 1 })).filter(({ q }) => !onlyWrong || !q.is_correct);
  return (
    <section>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold">{t("review")}</h2>
        <label className="flex items-center gap-2 text-sm text-ink-2">
          <input type="checkbox" className="size-4 accent-ink" checked={onlyWrong} onChange={(e) => setOnlyWrong(e.target.checked)} />
          {t("showOnlyWrong")}
        </label>
      </div>
      <ol className="space-y-4">
        {list.map(({ q, n }) => {
          const unanswered = !q.selected_answer_ids.length;
          const state = (id: string): OptionState => {
            const ok = q.correct_answer_ids?.includes(id);
            const picked = q.selected_answer_ids.includes(id);
            return picked && ok ? "correct" : picked ? "wrong" : ok ? "missed" : "dim";
          };
          return (
            <li key={q.id} className="rounded-md border border-line bg-surface p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <span className={cn("grid size-6 place-items-center rounded-full text-white", q.is_correct ? "bg-go" : unanswered ? "bg-faint" : "bg-stop")}>
                  {q.is_correct ? <Check className="size-3.5" /> : unanswered ? <Minus className="size-3.5" /> : <X className="size-3.5" />}
                </span>
                <span className="eyebrow">{tp("question", { n })}</span>
                {unanswered ? <span className="text-xs text-muted">· {t("unanswered")}</span> : null}
              </div>
              <div className={cn("mt-4 flex flex-col gap-4", q.image_path && "sm:flex-row sm:items-start")}>
                {q.image_path ? <QuestionImage path={q.image_path} className="size-20 shrink-0 sm:size-20" /> : null}
                <h3 className="text-lg font-semibold leading-snug">{q.prompt}</h3>
              </div>
              <div className="mt-4 space-y-2">
                {q.answers.map((a, i) => <AnswerOption key={a.id} index={i} text={a.text} multi={q.multiple_correct} state={state(a.id)} disabled />)}
              </div>
              {q.explanation ? (
                <div className="mt-4 rounded-sm bg-sunken p-4 text-sm leading-relaxed text-ink-2">
                  <span className="font-medium text-ink">{tp("explanation")}: </span>{q.explanation}
                </div>
              ) : null}
              <div className="mt-3"><ReportDialog questionId={q.id} /></div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
