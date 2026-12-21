"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Flag } from "lucide-react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label, Select, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import { reportQuestionAction } from "@/lib/actions/student";

const REASONS = ["incorrect_answer", "unclear", "translation", "outdated", "other"] as const;

export function ReportDialog({ questionId }: { questionId: string }) {
  const t = useTranslations("app.practice");
  const c = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<(typeof REASONS)[number]>("incorrect_answer");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "done" | "error">("idle");
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setState("idle"); }}>
      <DialogTrigger className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <Flag className="size-3.5" /> {t("report")}
      </DialogTrigger>
      <DialogContent title={t("reportTitle")}>
        {state === "done" ? <Notice tone="go">{t("reportThanks")}</Notice> : (
          <form className="space-y-4" onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await reportQuestionAction({ questionId, reason, message });
              setState(r.ok ? "done" : "error");
            });
          }}>
            {state === "error" ? <Notice tone="stop">{c("errorGeneric")}</Notice> : null}
            <div>
              <Label htmlFor="reason">{t("reportReason")}</Label>
              <Select id="reason" value={reason} onChange={(e) => setReason(e.target.value as typeof reason)}>
                {REASONS.map((r) => <option key={r} value={r}>{t(`reason_${r}`)}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="msg">{t("reportMessage")}</Label>
              <Textarea id="msg" maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} />
            </div>
            <Button type="submit" disabled={pending} className="w-full">{t("reportSend")}</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
