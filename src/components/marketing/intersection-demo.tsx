"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { RotateCcw } from "lucide-react";
import { IntersectionBoard } from "@/components/intersections/board";
import type { Scene } from "@/lib/intersections/types";
import { isCorrectOrder } from "@/lib/intersections/types";

const scene: Scene = {
  layout: "cross",
  approaches: {},
  vehicles: [
    { id: "A", type: "car", from: "S", to: "N", color: "blue" },
    { id: "B", type: "car", from: "W", to: "E", color: "red" },
  ],
};
const ORDER = [["A"], ["B"]];

export function IntersectionDemo() {
  const t = useTranslations("home");
  const [order, setOrder] = useState<string[]>([]);
  const [key, setKey] = useState(0);
  const done = order.length === 2;
  const ok = done && isCorrectOrder(order, ORDER);

  return (
    <div>
      <div className="overflow-hidden rounded-md border border-white/10 bg-asphalt-2">
        <IntersectionBoard
          scene={scene}
          order={order}
          selectable={!done}
          onSelect={(id) => setOrder((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]))}
          play={done ? ORDER : null}
          playKey={key}
          result={done ? (ok ? "correct" : "wrong") : null}
          label={t("intersectionDemoHint")}
        />
      </div>
      <div className="mt-4 flex min-h-12 items-center justify-between gap-4" aria-live="polite">
        <p className={done ? (ok ? "text-[#5fd3a5]" : "text-[#ff8a80]") : "text-white/60"}>
          {done ? (ok ? t("intersectionDemoCorrect") : t("intersectionDemoWrong")) : t("intersectionDemoHint")}
        </p>
        {order.length ? (
          <button onClick={() => { setOrder([]); setKey((k) => k + 1); }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-white/15 px-3 py-2 text-sm text-white hover:border-white/40">
            <RotateCcw className="size-3.5" /> {t("intersectionDemoReset")}
          </button>
        ) : null}
      </div>
    </div>
  );
}
