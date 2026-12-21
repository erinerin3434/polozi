"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, Flag, Grid3x3, CloudOff, Send } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/misc";
import { Dialog, DialogContent, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { QuestionImage } from "@/components/app/question-image";
import { AnswerOption } from "@/components/practice/answer-option";
import { saveExamAnswer, submitExamAction } from "@/lib/actions/student";
import type { ExamSession } from "@/lib/data/types";
import { cn } from "@/lib/utils";

type AnswerState = { selected: string[]; flagged: boolean };

function fmtClock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function ExamRunner({ exam }: { exam: ExamSession }) {
  const t = useTranslations("app.exam");
  const tp = useTranslations("app.practice");
  const router = useRouter();
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, AnswerState>>(() =>
    Object.fromEntries(exam.questions.map((q) => [q.id, { selected: q.selected_answer_ids ?? [], flagged: q.flagged }])));
  const [saveError, setSaveError] = useState(false);
  const [submitting, startSubmit] = useTransition();
  const [timeUp, setTimeUp] = useState(false);
  // Server/client clock offset, measured once on mount.
  const [offset] = useState(() => new Date(exam.server_now).getTime() - Date.now());
  const deadline = new Date(exam.expires_at).getTime();
  const [left, setLeft] = useState(() => deadline - (Date.now() + offset));
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const submittedRef = useRef(false);
  const answersRef = useRef(answers);
  useEffect(() => { answersRef.current = answers; }, [answers]);

  const q = exam.questions[idx];
  const total = exam.questions.length;
  const answeredCount = Object.values(answers).filter((a) => a.selected.length).length;
  const flaggedCount = Object.values(answers).filter((a) => a.flagged).length;

  const persist = useCallback((qid: string, state: AnswerState) => {
    clearTimeout(timers.current[qid]);
    timers.current[qid] = setTimeout(async () => {
      const r = await saveExamAnswer(exam.id, qid, state.selected, state.flagged);
      setSaveError(!r.ok && r.error !== "exam_closed" && r.error !== "exam_time_over");
    }, 250);
  }, [exam.id]);

  const update = (qid: string, fn: (s: AnswerState) => AnswerState) => {
    setAnswers((prev) => {
      const nextState = fn(prev[qid]);
      persist(qid, nextState);
      return { ...prev, [qid]: nextState };
    });
  };

  const submit = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    startSubmit(async () => {
      // flush pending saves first
      Object.values(timers.current).forEach(clearTimeout);
      await Promise.all(exam.questions.map((qq) => {
        const a = answersRef.current[qq.id];
        const orig = qq.selected_answer_ids ?? [];
        const changed = a.flagged !== qq.flagged || a.selected.join() !== orig.join();
        return changed ? saveExamAnswer(exam.id, qq.id, a.selected, a.flagged) : null;
      }));
      await submitExamAction(exam.id);
      router.refresh();
    });
  }, [exam.id, exam.questions, router]);


  useEffect(() => {
    const id = setInterval(() => {
      const l = deadline - (Date.now() + offset);
      setLeft(l);
      if (l <= 0 && !submittedRef.current) { setTimeUp(true); submit(); }
    }, 250);
    return () => clearInterval(id);
  }, [deadline, offset, submit]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (!submittedRef.current) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector("[role=dialog]")) return;
      const n = Number(e.key);
      if (n >= 1 && n <= q.answers.length) {
        const id = q.answers[n - 1].id;
        update(q.id, (s) => ({ ...s, selected: q.multiple_correct ? (s.selected.includes(id) ? s.selected.filter((x) => x !== id) : [...s.selected, id]) : [id] }));
      }
      if (e.key === "ArrowRight") setIdx((i) => Math.min(total - 1, i + 1));
      if (e.key === "ArrowLeft") setIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, total]);

  const low = left < 5 * 60 * 1000;
  const critical = left < 60 * 1000;
  const a = answers[q.id];

  const navigator = (
    <div>
      <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 lg:grid-cols-5">
        {exam.questions.map((qq, i) => {
          const st = answers[qq.id];
          return (
            <button key={qq.id} onClick={() => setIdx(i)} aria-label={`${i + 1}`} aria-current={i === idx}
              className={cn(
                "relative grid h-10 place-items-center rounded-sm font-mono text-sm tabular transition-colors",
                st.selected.length ? "bg-ink text-white" : "border border-line-strong bg-surface text-ink-2 hover:border-ink",
                i === idx && "ring-2 ring-sign ring-offset-2",
              )}>
              {i + 1}
              {st.flagged ? <span className="absolute -right-1 -top-1 size-3 rounded-full border-2 border-surface bg-signal" /> : null}
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="size-3 rounded-xs bg-ink" />{t("legendAnswered")}</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-signal" />{t("legendFlagged")}</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded-xs border border-line-strong" />{t("legendEmpty")}</span>
      </div>
    </div>
  );

  const confirm = (
    <Dialog>
      <DialogTrigger asChild><Button disabled={submitting}><Send />{t("submit")}</Button></DialogTrigger>
      <DialogContent title={t("confirmTitle")}>
        <div className="space-y-2 text-ink-2">
          <p>{t("confirmBody", { answered: answeredCount, total })}</p>
          {total - answeredCount > 0 ? <p className="font-medium text-stop">{t("confirmUnanswered", { count: total - answeredCount })}</p> : null}
          {flaggedCount > 0 ? <p className="font-medium text-signal-ink">{t("confirmFlagged", { count: flaggedCount })}</p> : null}
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <DialogClose asChild><Button variant="outline">{t("keepGoing")}</Button></DialogClose>
          <Button onClick={submit} disabled={submitting}>{t("confirmSubmit")}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );

  return (
    <div className="lg:grid lg:grid-cols-[1fr_260px] lg:gap-8">
      <div className="sticky top-14 z-20 -mx-4 mb-5 flex items-center gap-3 border-b border-line bg-paper/95 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 lg:top-16 lg:col-span-2 lg:mx-0 lg:rounded-md lg:border lg:px-5">
        <div className={cn("flex items-baseline gap-2 rounded-sm px-2.5 py-1 font-mono text-xl font-semibold tabular transition-colors",
          critical ? "animate-pulse bg-stop text-white" : low ? "bg-stop-soft text-stop" : "bg-sunken text-ink")}
          role="timer" aria-label={t("timeLeft")}>
          {fmtClock(left)}
        </div>
        <span className="hidden text-sm text-muted sm:inline">{t("answeredCount", { answered: answeredCount, total })}</span>
        {saveError ? <span className="flex items-center gap-1 text-xs text-stop"><CloudOff className="size-3.5" />{t("saveError")}</span> : null}
        <div className="ml-auto flex items-center gap-2">
          <Dialog>
            <DialogTrigger asChild><Button variant="outline" size="icon" className="lg:hidden" aria-label={t("navigator")}><Grid3x3 /></Button></DialogTrigger>
            <DialogContent title={t("navigator")}>{navigator}</DialogContent>
          </Dialog>
          {confirm}
        </div>
      </div>

      {timeUp ? <Notice tone="signal" className="mb-4">{t("timeUp")}</Notice> : null}

      <article key={q.id} className="animate-fade rounded-lg border border-line bg-surface p-5 shadow-lift sm:p-8">
        <div className="flex items-center justify-between">
          <p className="eyebrow">{tp("question", { n: idx + 1 })} / {total}</p>
          <button onClick={() => update(q.id, (s) => ({ ...s, flagged: !s.flagged }))} aria-pressed={a.flagged}
            className={cn("inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-sm transition-colors",
              a.flagged ? "border-signal bg-signal-soft text-signal-ink" : "border-line text-muted hover:border-ink hover:text-ink")}>
            <Flag className={cn("size-3.5", a.flagged && "fill-current")} />{a.flagged ? t("flagged") : t("flag")}
          </button>
        </div>
        <div className={cn("mt-5 flex flex-col gap-5", q.image_path && "sm:flex-row sm:items-start")}>
          {q.image_path ? <QuestionImage path={q.image_path} className="shrink-0 self-center sm:self-start" /> : null}
          <h2 className="text-xl font-semibold leading-snug sm:text-[1.4rem]">{q.prompt}</h2>
        </div>
        <p className="mt-3 text-xs text-muted">{q.multiple_correct ? tp("selectMany") : tp("selectOne")}</p>
        <div className="mt-4 space-y-2.5" role={q.multiple_correct ? "group" : "radiogroup"} aria-label={q.prompt}>
          {q.answers.map((ans, i) => (
            <AnswerOption key={ans.id} index={i} text={ans.text} multi={q.multiple_correct}
              state={a.selected.includes(ans.id) ? "selected" : "idle"} disabled={submitting}
              onClick={() => update(q.id, (s) => ({
                ...s,
                selected: q.multiple_correct ? (s.selected.includes(ans.id) ? s.selected.filter((x) => x !== ans.id) : [...s.selected, ans.id]) : [ans.id],
              }))} />
          ))}
        </div>
        <div className="mt-8 flex items-center justify-between border-t border-line pt-5">
          <Button variant="ghost" onClick={() => setIdx((i) => Math.max(0, i - 1))} disabled={idx === 0}><ArrowLeft />{tp("question", { n: idx })}</Button>
          {idx < total - 1
            ? <Button onClick={() => setIdx((i) => i + 1)}>{tp("question", { n: idx + 2 })}<ArrowRight /></Button>
            : confirm}
        </div>
      </article>

      <aside className="hidden lg:block">
        <div className="sticky top-36 rounded-md border border-line bg-surface p-4">
          <p className="mb-3 text-sm font-medium">{t("navigator")}</p>
          {navigator}
        </div>
      </aside>
    </div>
  );
}
