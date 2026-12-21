"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, Lock, Trophy, RotateCcw, BookOpen, Info } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Badge, Meter, Notice } from "@/components/ui/misc";
import { QuestionImage } from "@/components/app/question-image";
import { AnswerOption, type OptionState } from "./answer-option";
import { ReportDialog } from "./report-dialog";
import { loadPracticeQuestions, startPracticeAction, submitPracticeAnswer } from "@/lib/actions/student";
import type { PracticeResult, QPayload } from "@/lib/data/types";
import type { ErrorCode } from "@/lib/errors";
import { cn } from "@/lib/utils";

type Phase = "answering" | "feedback" | "done" | "limit" | "empty";

export function PracticeRunner({ sessionId, initial, initialAnswered, initialCorrect, title, mode, categoryId, freeLimit }: {
  sessionId: string; initial: QPayload[]; initialAnswered: number; initialCorrect: number; title: string;
  mode: string; categoryId: string | null; freeLimit: number;
}) {
  const t = useTranslations("app.practice");
  const te = useTranslations("app.errors");
  const [queue, setQueue] = useState(initial);
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [result, setResult] = useState<PracticeResult | null>(null);
  const [answered, setAnswered] = useState(initialAnswered);
  const [correct, setCorrect] = useState(initialCorrect);
  const [phase, setPhase] = useState<Phase>(initial.length ? "answering" : initialAnswered > 0 ? "done" : "empty");
  const [error, setError] = useState<ErrorCode | null>(null);
  const [pending, start] = useTransition();
  const feedbackRef = useRef<HTMLDivElement>(null);
  const q = queue[idx];

  const toggle = useCallback((id: string) => {
    if (phase !== "answering" || !q) return;
    setSelected((s) => (q.multiple_correct ? (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]) : [id]));
  }, [phase, q]);

  const check = useCallback(() => {
    if (!q || !selected.length || pending) return;
    start(async () => {
      setError(null);
      const r = await submitPracticeAnswer(sessionId, q.id, selected);
      if (!r.ok) {
        if (r.error === "daily_limit_reached") setPhase("limit");
        else setError(r.error);
        return;
      }
      setResult(r.data);
      if (!("duplicate" in r.data)) {
        setAnswered((n) => n + 1);
        if (r.data.is_correct) setCorrect((n) => n + 1);
      }
      setPhase("feedback");
      requestAnimationFrame(() => feedbackRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    });
  }, [q, selected, pending, sessionId]);

  const next = useCallback(() => {
    if (pending) return;
    const advance = (list: QPayload[], i: number) => {
      setSelected([]); setResult(null);
      if (i < list.length) { setIdx(i); setPhase("answering"); window.scrollTo({ top: 0, behavior: "smooth" }); }
      else setPhase("done");
    };
    if (idx + 1 < queue.length) return advance(queue, idx + 1);
    start(async () => {
      const r = await loadPracticeQuestions(sessionId);
      if (r.ok && r.data.length) { setQueue(r.data); advance(r.data, 0); }
      else setPhase("done");
    });
  }, [idx, queue, pending, sessionId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
      if (document.querySelector("[role=dialog]")) return;
      const n = Number(e.key);
      if (phase === "answering" && q && n >= 1 && n <= q.answers.length) toggle(q.answers[n - 1].id);
      if (e.key === "Enter") { e.preventDefault(); if (phase === "answering") check(); else if (phase === "feedback") next(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, q, toggle, check, next]);

  const restart = () => start(async () => {
    await startPracticeAction(mode as "category", categoryId);
  });

  if (phase === "limit") {
    return (
      <div className="mx-auto max-w-lg animate-rise py-10 text-center">
        <div className="mx-auto grid size-14 place-items-center rounded-full bg-signal text-ink"><Lock className="size-6" /></div>
        <h2 className="mt-5 text-2xl font-semibold">{t("limitTitle")}</h2>
        <p className="mt-2 text-ink-2">{t("limitBody", { limit: freeLimit })}</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button asChild size="lg"><Link href="/app/upgrade">Premium</Link></Button>
          <Button asChild size="lg" variant="outline"><Link href="/app">{t("backToTopics")}</Link></Button>
        </div>
      </div>
    );
  }

  if (phase === "done" || phase === "empty") {
    const score = answered ? Math.round((correct / answered) * 100) : 0;
    return (
      <div className="mx-auto max-w-lg animate-rise py-10 text-center">
        <div className="mx-auto grid size-14 place-items-center rounded-full bg-ink text-signal">{phase === "done" ? <Trophy className="size-6" /> : <BookOpen className="size-6" />}</div>
        <h2 className="mt-5 text-2xl font-semibold">{phase === "done" && answered ? t("sessionDone") : t("emptyTitle")}</h2>
        <p className="mt-2 text-ink-2">{phase === "done" && answered ? t("sessionScore", { correct, total: answered }) : t("emptyBody")}</p>
        {answered ? <p className="mt-6 font-mono text-5xl font-semibold tabular">{score}%</p> : null}
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button size="lg" onClick={restart} disabled={pending}><RotateCcw />{t("again")}</Button>
          <Button asChild size="lg" variant="outline"><Link href="/app/learn">{t("backToTopics")}</Link></Button>
        </div>
      </div>
    );
  }

  const optionState = (id: string): OptionState => {
    if (phase === "answering") return selected.includes(id) ? "selected" : "idle";
    const isCorrect = result?.correct_answer_ids.includes(id);
    const picked = result?.selected_answer_ids.includes(id);
    if (picked && isCorrect) return "correct";
    if (picked && !isCorrect) return "wrong";
    if (isCorrect) return "missed";
    return "dim";
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow">{mode === "mistakes" ? t("mistakesMode") : title}</p>
          <p className="mt-1 text-sm text-muted">{t("progressLabel", { done: answered })}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setPhase("done")}>{t("finish")}</Button>
      </div>
      <Meter value={queue.length ? ((idx + (phase === "feedback" ? 1 : 0)) / queue.length) * 100 : 0} tone="signal" className="mb-6 h-1" label={t("progressLabel", { done: answered })} />

      <article key={q.id} className="animate-rise rounded-lg border border-line bg-surface p-5 shadow-lift sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={q.origin === "official_published" ? "sign" : "neutral"}>{q.origin === "official_published" ? t("officialBadge") : t("originalBadge")}</Badge>
          <span className="text-xs text-muted">{q.multiple_correct ? t("selectMany") : t("selectOne")}</span>
        </div>
        <div className={cn("mt-5 flex flex-col gap-5", q.image_path && "sm:flex-row sm:items-start")}>
          {q.image_path ? <QuestionImage path={q.image_path} className="shrink-0 self-center sm:self-start" /> : null}
          <h2 className="text-xl font-semibold leading-snug sm:text-[1.4rem]">{q.prompt}</h2>
        </div>
        <div className="mt-6 space-y-2.5" role={q.multiple_correct ? "group" : "radiogroup"} aria-label={q.prompt}>
          {q.answers.map((a, i) => (
            <AnswerOption key={a.id} index={i} text={a.text} multi={q.multiple_correct} state={optionState(a.id)}
              disabled={phase !== "answering"} onClick={() => toggle(a.id)} />
          ))}
        </div>

        {error ? <Notice tone="stop" className="mt-5">{te.has(error) ? te(error) : te("generic")}</Notice> : null}

        <div ref={feedbackRef} aria-live="polite">
          {phase === "feedback" && result ? (
            <div className={cn("mt-6 animate-rise rounded-md border-l-4 p-5", result.is_correct ? "border-go bg-go-soft" : "border-stop bg-stop-soft")}>
              <p className={cn("font-semibold", result.is_correct ? "text-go" : "text-stop")}>{result.is_correct ? t("correct") : t("incorrect")}</p>
              {result.explanation ? (
                <div className="mt-2">
                  <p className="text-sm font-medium text-ink">{t("explanation")}</p>
                  <p className="mt-1 leading-relaxed text-ink-2">{result.explanation}</p>
                </div>
              ) : null}
              {result.source_reference ? <p className="mt-3 flex items-start gap-1.5 text-xs text-muted"><Info className="mt-px size-3.5 shrink-0" />{t("source")}: {result.source_reference}</p> : null}
            </div>
          ) : null}
        </div>

        <div className="mt-6 flex items-center justify-between gap-4 border-t border-line pt-5">
          <ReportDialog questionId={q.id} />
          {phase === "answering" ? (
            <Button size="lg" onClick={check} disabled={!selected.length || pending}>{t("check")}</Button>
          ) : (
            <Button size="lg" onClick={next} disabled={pending} autoFocus>{t("next")} <ArrowRight /></Button>
          )}
        </div>
      </article>
      <p className="mt-4 hidden text-center text-xs text-faint sm:block">{t("keyboardHint")}</p>
    </div>
  );
}
