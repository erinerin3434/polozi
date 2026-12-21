"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const AXIS = { fontSize: 11, fill: "#6a717c", fontFamily: "var(--font-mono)" };

export function ActivityChart({ data, labels }: { data: { day: string; correct: number; wrong: number }[]; labels: { correct: string; wrong: string } }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: -24, bottom: 0 }} barCategoryGap={3}>
        <CartesianGrid vertical={false} stroke="#efede7" />
        <XAxis dataKey="day" tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
        <Tooltip cursor={{ fill: "#efede7" }} contentStyle={{ borderRadius: 6, border: "1px solid #e3e0d8", fontSize: 13 }} />
        <Bar dataKey="correct" name={labels.correct} stackId="a" fill="#11805a" radius={[0, 0, 0, 0]} />
        <Bar dataKey="wrong" name={labels.wrong} stackId="a" fill="#c42f27" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ExamTrend({ data, pass }: { data: { n: string; percent: number }[]; pass: number | null }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#efede7" />
        <XAxis dataKey="n" tick={AXIS} tickLine={false} axisLine={false} />
        <YAxis domain={[0, 100]} tick={AXIS} tickLine={false} axisLine={false} />
        {pass ? <ReferenceLine y={pass} stroke="#f2b400" strokeDasharray="6 4" /> : null}
        <Tooltip contentStyle={{ borderRadius: 6, border: "1px solid #e3e0d8", fontSize: 13 }} formatter={(v) => `${v}%`} />
        <Line type="monotone" dataKey="percent" stroke="#12161b" strokeWidth={2.5} dot={{ r: 4, fill: "#12161b" }} activeDot={{ r: 6 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
