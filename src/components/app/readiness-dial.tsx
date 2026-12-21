"use client";

import { useEffect, useState } from "react";

export function ReadinessDial({ value, size = 132 }: { value: number; size?: number }) {
  const [v, setV] = useState(0);
  useEffect(() => { const id = requestAnimationFrame(() => setV(value)); return () => cancelAnimationFrame(id); }, [value]);
  const r = 52, c = 2 * Math.PI * r, arc = c * 0.75;
  const color = value >= 85 ? "#11805a" : value >= 60 ? "#f2b400" : "#c42f27";
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={`${value}%`}>
      <g transform="rotate(135 60 60)">
        <circle cx="60" cy="60" r={r} fill="none" stroke="#efede7" strokeWidth="9" strokeDasharray={`${arc} ${c}`} strokeLinecap="round" />
        <circle cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round"
          strokeDasharray={`${(arc * v) / 100} ${c}`} style={{ transition: "stroke-dasharray 900ms cubic-bezier(.2,.8,.2,1)" }} />
      </g>
      <text x="60" y="66" textAnchor="middle" fontSize="28" fontWeight="600" fill="#12161b" fontFamily="var(--font-mono)">{value}</text>
      <text x="60" y="84" textAnchor="middle" fontSize="10" fill="#6a717c" fontFamily="var(--font-mono)">/ 100</text>
    </svg>
  );
}
