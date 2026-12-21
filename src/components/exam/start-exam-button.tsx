"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/misc";
import { startExamAction } from "@/lib/actions/student";
import type { ErrorCode } from "@/lib/errors";

export function StartExamButton({ label }: { label: string }) {
  const te = useTranslations("app.errors");
  const [pending, start] = useTransition();
  const [error, setError] = useState<ErrorCode | null>(null);
  return (
    <div className="space-y-3">
      <Button size="lg" disabled={pending} onClick={() => start(async () => {
        const r = await startExamAction();
        if (r && !r.ok) setError(r.error);
      })}><Play />{label}</Button>
      {error ? <Notice tone="stop">{te.has(error) ? te(error) : te("generic")}</Notice> : null}
    </div>
  );
}
