"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Sign } from "@/components/brand/signs";
import { HI, LO, SIZE, entry, signPosition, vehiclePath } from "@/lib/intersections/geometry";
import type { Arm, CorrectOrder, Scene, SceneVehicle } from "@/lib/intersections/types";
import { cn } from "@/lib/utils";

const COLORS: Record<NonNullable<SceneVehicle["color"]>, string> = {
  blue: "#2f6fd6", red: "#d2463d", amber: "#e8a600", green: "#1f9a6c", white: "#f4f4f2", graphite: "#4a525c",
};
const BASE_ANGLE: Record<Arm, number> = { S: -90, N: 90, E: 180, W: 0 };

type Pose = { x: number; y: number; a: number };

export function IntersectionBoard({
  scene, order = [], onSelect, selectable = false, play, playKey = 0, result, className, label,
}: {
  scene: Scene;
  order?: string[];
  onSelect?: (id: string) => void;
  selectable?: boolean;
  play?: CorrectOrder | null;
  playKey?: number;
  result?: "correct" | "wrong" | null;
  className?: string;
  label?: string;
}) {
  const pathRefs = useRef<Record<string, SVGPathElement | null>>({});
  const [poses, setPoses] = useState<Record<string, Pose>>({});
  const paths = useMemo(
    () => Object.fromEntries(scene.vehicles.map((v) => [v.id, vehiclePath(v.from, v.to)])),
    [scene.vehicles],
  );

  useEffect(() => {
    if (!play) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const DUR = reduce ? 1 : 1500;
    const GAP = reduce ? 1 : 250;
    const schedule = new Map<string, number>();
    play.forEach((group, gi) => group.forEach((id) => schedule.set(id, gi * (DUR + GAP))));
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const next: Record<string, Pose> = {};
      let running = false;
      for (const v of scene.vehicles) {
        const el = pathRefs.current[v.id];
        const begin = schedule.get(v.id);
        if (!el || begin === undefined) continue;
        const raw = (now - start - begin) / DUR;
        const t = Math.max(0, Math.min(1, raw));
        if (raw < 1) running = true;
        const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const len = el.getTotalLength();
        const p = el.getPointAtLength(eased * len);
        const q = el.getPointAtLength(Math.min(len, eased * len + 1));
        const a = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI;
        next[v.id] = { x: p.x, y: p.y, a: Number.isFinite(a) && (q.x !== p.x || q.y !== p.y) ? a : BASE_ANGLE[v.from] };
      }
      setPoses(next);
      if (running) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [play, playKey, scene.vehicles]);

  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className={cn("block h-auto w-full touch-manipulation select-none", className)}
      role="group"
      aria-label={label}
    >
      <defs>
        <pattern id="verge" width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill="#e6eadf" />
          <circle cx="2" cy="3" r="0.8" fill="#d3dacb" />
          <circle cx="7" cy="8" r="0.8" fill="#d3dacb" />
        </pattern>
      </defs>

      {/* verge + roads */}
      <rect width={SIZE} height={SIZE} fill="url(#verge)" />
      <rect x={LO - 8} y={0} width={HI - LO + 16} height={SIZE} fill="#c9c6bd" />
      <rect x={0} y={LO - 8} width={SIZE} height={HI - LO + 16} fill="#c9c6bd" />
      <rect x={LO} y={0} width={HI - LO} height={SIZE} fill="#2b3139" />
      <rect x={0} y={LO} width={SIZE} height={HI - LO} fill="#2b3139" />

      {/* centre dashes, stopping short of the box */}
      <g stroke="#f4f2ea" strokeWidth="2.5" strokeDasharray="14 12" opacity="0.9">
        <line x1={200} y1={0} x2={200} y2={LO - 10} />
        <line x1={200} y1={HI + 10} x2={200} y2={SIZE} />
        <line x1={0} y1={200} x2={LO - 10} y2={200} />
        <line x1={HI + 10} y1={200} x2={SIZE} y2={200} />
      </g>

      {/* approach markings + signs */}
      {(["N", "E", "S", "W"] as Arm[]).map((arm) => {
        const sign = scene.approaches?.[arm]?.sign;
        if (!sign) return null;
        const pos = signPosition(arm);
        return (
          <g key={arm}>
            <ApproachLine arm={arm} kind={sign} />
            <line x1={pos.x + 18} y1={pos.y + 30} x2={pos.x + 18} y2={pos.y + 44} stroke="#6a717c" strokeWidth="2.5" />
            <Sign sign={sign} x={pos.x} y={pos.y} width={36} height={36} />
          </g>
        );
      })}

      {/* paths (hidden geometry for animation, shown faintly as intent) */}
      {scene.vehicles.map((v) => (
        <path
          key={v.id}
          ref={(el) => { pathRefs.current[v.id] = el; }}
          d={paths[v.id]}
          fill="none"
          stroke="#f2b400"
          strokeWidth="2"
          strokeDasharray="6 6"
          strokeLinecap="round"
          opacity={play ? 0.15 : 0.55}
          className="motion-safe:animate-dash"
        />
      ))}

      {/* vehicles */}
      {scene.vehicles.map((v) => {
        const start = entry(v.from).wait;
        const pose = (play ? poses[v.id] : undefined) ?? { x: start.x, y: start.y, a: BASE_ANGLE[v.from] };
        const idx = order.indexOf(v.id);
        const interactive = selectable && !!onSelect;
        return (
          <g key={v.id}>
            <g
              transform={`translate(${pose.x} ${pose.y}) rotate(${pose.a})`}
              className={cn(interactive && "cursor-pointer")}
              onClick={interactive ? () => onSelect!(v.id) : undefined}
              role={interactive ? "button" : undefined}
              tabIndex={interactive ? 0 : undefined}
              aria-label={`${v.id}${idx >= 0 ? ` (${idx + 1})` : ""}`}
              aria-pressed={interactive ? idx >= 0 : undefined}
              onKeyDown={interactive ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect!(v.id); } } : undefined}
            >
              {interactive ? <rect x={-36} y={-24} width={72} height={48} fill="transparent" /> : null}
              <Vehicle v={v} selected={idx >= 0} />
            </g>
            <g transform={`translate(${pose.x} ${pose.y})`} pointerEvents="none">
              <circle r="9.5" fill="#12161b" stroke="#fff" strokeWidth="1.5" />
              <text y="3.8" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff" fontFamily="var(--font-mono)">{v.id}</text>
              {idx >= 0 && !play ? (
                <g transform="translate(17 -17)" className="animate-pop">
                  <circle r="10" fill="#f2b400" stroke="#12161b" strokeWidth="1.5" />
                  <text y="4" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#12161b" fontFamily="var(--font-mono)">{idx + 1}</text>
                </g>
              ) : null}
            </g>
          </g>
        );
      })}

      {result ? (
        <rect x="2" y="2" width={SIZE - 4} height={SIZE - 4} rx="10" fill="none" strokeWidth="4"
          stroke={result === "correct" ? "#11805a" : "#c42f27"} className="animate-fade" />
      ) : null}
    </svg>
  );
}

function ApproachLine({ arm, kind }: { arm: Arm; kind: NonNullable<Scene["approaches"][Arm]>["sign"] }) {
  if (kind === "priority-road" || !kind) return null;
  // stop line / give-way triangles across the incoming (right-hand) lane
  const seg = {
    S: { x1: 200, y1: HI + 6, x2: HI, y2: HI + 6 },
    N: { x1: LO, y1: LO - 6, x2: 200, y2: LO - 6 },
    E: { x1: HI + 6, y1: LO, x2: HI + 6, y2: 200 },
    W: { x1: LO - 6, y1: 200, x2: LO - 6, y2: HI },
  }[arm];
  if (kind === "stop") return <line {...seg} stroke="#f4f2ea" strokeWidth="6" />;
  const teeth = [];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const cx = seg.x1 + (seg.x2 - seg.x1) * t;
    const cy = seg.y1 + (seg.y2 - seg.y1) * t;
    teeth.push(<rect key={i} x={cx - 3} y={cy - 3} width="6" height="6" transform={`rotate(45 ${cx} ${cy})`} fill="#f4f2ea" />);
  }
  return <g>{teeth}</g>;
}

function Vehicle({ v, selected }: { v: SceneVehicle; selected: boolean }) {
  const fill = COLORS[v.color ?? (v.type === "ambulance" ? "white" : "blue")];
  const long = v.type === "bus" || v.type === "truck";
  const L = long ? 62 : 42;
  const W = long ? 24 : 22;
  return (
    <g>
      {selected ? <rect x={-L / 2 - 4} y={-W / 2 - 4} width={L + 8} height={W + 8} rx="8" fill="none" stroke="#f2b400" strokeWidth="2.5" /> : null}
      <rect x={-L / 2 + 1} y={-W / 2 + 2} width={L} height={W} rx="6" fill="#000" opacity="0.25" />
      <rect x={-L / 2} y={-W / 2} width={L} height={W} rx="6" fill={fill} stroke="#12161b" strokeOpacity="0.35" />
      {long ? (
        <g fill="#cfe1f5" opacity="0.9">
          <rect x={L / 2 - 9} y={-W / 2 + 3} width="5" height={W - 6} rx="1.5" />
          {[-20, -8, 4, 16].map((x) => <rect key={x} x={x - L / 2 + 22} y={-W / 2 + 2} width="8" height="3" rx="1" />)}
        </g>
      ) : (
        <g>
          <rect x={L / 2 - 15} y={-W / 2 + 3} width="7" height={W - 6} rx="2" fill="#cfe1f5" opacity="0.92" />
          <rect x={-L / 2 + 5} y={-W / 2 + 4} width="5" height={W - 8} rx="1.5" fill="#cfe1f5" opacity="0.7" />
          <rect x={-L / 2 + 12} y={-W / 2 + 3} width={L - 28} height={W - 6} rx="3" fill="#000" opacity="0.08" />
        </g>
      )}
      {v.type === "ambulance" ? (
        <g>
          <rect x={-6} y={-W / 2} width="5" height={W} fill="#c42f27" />
          <rect x={-L / 2 + 14} y={-3} width="10" height="6" fill="#c42f27" />
          <rect x={-L / 2 + 16} y={-5} width="6" height="10" fill="#c42f27" />
          {v.siren ? (
            <g>
              <rect x={2} y={-W / 2 - 1} width="6" height="5" rx="1" fill="#2f6fd6">
                <animate attributeName="opacity" values="1;0.2;1" dur="0.7s" repeatCount="indefinite" />
              </rect>
              <rect x={2} y={W / 2 - 4} width="6" height="5" rx="1" fill="#2f6fd6">
                <animate attributeName="opacity" values="0.2;1;0.2" dur="0.7s" repeatCount="indefinite" />
              </rect>
            </g>
          ) : null}
        </g>
      ) : null}
      {/* headlights */}
      <circle cx={L / 2 - 1.5} cy={-W / 2 + 4} r="1.8" fill="#fff6c9" />
      <circle cx={L / 2 - 1.5} cy={W / 2 - 4} r="1.8" fill="#fff6c9" />
    </g>
  );
}
