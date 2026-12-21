"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { RotateCcw, Play, ArrowRight, Scale, Info } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { IntersectionBoard } from "./board";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/misc";
import { submitIntersectionAction, type IntersectionResult } from "@/lib/actions/student";
import type { Scene } from "@/lib/intersections/types";
import { cn } from "@/lib/utils";

export function IntersectionPlayer({ id, scene, prompt, nextId }: { id: string; scene: Scene; prompt: string; nextId: string | null }) {
  const t = useTranslations("app.intersections");
  const te = useTranslations("app.errors");
  const [order, setOrder] = useState<string[]>([]);
  const [result, setResult] = useState<IntersectionResult | null>(null);
  const [playKey, setPlayKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const total = scene.vehicles.length;

  const toggle = (vid: string) => setOrder((o) => (o.includes(vid) ? o.filter((x) => x !== vid) : [...o, vid]));
  const reset = () => { setOrder([]); setResult(null); setError(null); setPlayKey((k) => k + 1); };
  const check = () => start(async () => {
    const r = await submitIntersectionAction(id, order);
    if (!r.ok) { setError(te.has(r.error) ? te(r.error) : te("generic")); return; }
    setResult(r.data); setPlayKey((k) => k + 1);
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-8">
      <div>
        <div className="overflow-hidden rounded-lg border border-line bg-asphalt-2 shadow-lift">
          <IntersectionBoard scene={scene} order={order} selectable={!result} onSelect={toggle}
            play={result ? result.correct_order : null} playKey={playKey}
            result={result ? (result.is_correct ? "correct" : "wrong") : null} label={prompt} />
        </div>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-5 bg-[repeating-linear-gradient(90deg,#f2b400_0_4px,transparent_4px_8px)]" />{t("legendPath")}</span>
        </div>
      </div>

      <div className="flex flex-col">
        <p className="text-lg leading-relaxed">{prompt}</p>
        {!result ? <p className="mt-2 text-sm text-muted">{t("tapHint")}</p> : null}

        <div className="mt-6">
          <p className="eyebrow">{t("yourOrder")}</p>
          <ol className="mt-3 flex min-h-12 flex-wrap items-center gap-2">
            {Array.from({ length: total }).map((_, i) => (
              <li key={i} className={cn("grid h-11 min-w-11 place-items-center rounded-sm border-[1.5px] px-3 font-mono text-base font-semibold transition-colors",
                order[i] ? "border-ink bg-ink text-white animate-pop" : "border-dashed border-line-strong text-faint")}>
                {order[i] ?? i + 1}
              </li>
            ))}
          </ol>
        </div>

        {error ? <Notice tone="stop" className="mt-4">{error}</Notice> : null}

        {result ? (
          <div className="mt-6 animate-rise space-y-4" aria-live="polite">
            <div className={cn("rounded-md border-l-4 p-5", result.is_correct ? "border-go bg-go-soft" : "border-stop bg-stop-soft")}>
              <p className={cn("font-semibold", result.is_correct ? "text-go" : "text-stop")}>{result.is_correct ? t("correct") : t("incorrect")}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <span className="text-ink-2">{t("correctOrder")}:</span>
                {result.correct_order.map((g, i) => (
                  <span key={i} className="flex items-center gap-2">
                    {i > 0 ? <ArrowRight className="size-3.5 text-muted" /> : null}
                    <span className="rounded-xs bg-ink px-2 py-0.5 font-mono font-semibold text-white">{g.join(" + ")}</span>
                    {g.length > 1 ? <span className="text-xs text-muted">({t("together")})</span> : null}
                  </span>
                ))}
              </div>
              <p className="mt-3 leading-relaxed text-ink-2">{result.explanation}</p>
            </div>
            {result.rule_reference ? (
              <div className="flex gap-3 rounded-md border border-line bg-surface p-4 text-sm">
                <Scale className="mt-0.5 size-4 shrink-0 text-sign" />
                <div><p className="font-medium">{t("rule")}</p><p className="mt-0.5 text-ink-2">{result.rule_reference}</p></div>
              </div>
            ) : null}
            {result.source_reference ? <p className="flex items-start gap-1.5 text-xs text-muted"><Info className="mt-px size-3.5 shrink-0" />{result.source_reference}</p> : null}
          </div>
        ) : null}

        <div className="mt-auto flex flex-wrap gap-2 pt-8">
          {!result ? (
            <>
              <Button size="lg" onClick={check} disabled={order.length !== total || pending}>{t("check")}</Button>
              <Button size="lg" variant="outline" onClick={reset} disabled={!order.length}><RotateCcw />{t("reset")}</Button>
            </>
          ) : (
            <>
              <Button size="lg" variant="outline" onClick={() => setPlayKey((k) => k + 1)}><Play />{t("replay")}</Button>
              <Button size="lg" variant="outline" onClick={reset}><RotateCcw />{t("reset")}</Button>
              {nextId ? <Button asChild size="lg"><Link href={`/app/intersections/${nextId}`}>{t("next")} <ArrowRight /></Link></Button> : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
