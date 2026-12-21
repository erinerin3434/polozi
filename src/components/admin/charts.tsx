"use client";

import { Bar, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, ComposedChart } from "recharts";

export function AdminDailyChart({ data }: { data: { day: string; answers: number; signups: number }[] }) {
  return (
    <div className="mt-4 h-64">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#e4e2dc" />
          <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#6b7178" }} interval={4} />
          <YAxis yAxisId="a" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#6b7178" }} allowDecimals={false} />
          <YAxis yAxisId="s" orientation="right" hide allowDecimals={false} />
          <Tooltip cursor={{ fill: "rgba(18,22,27,0.04)" }} contentStyle={{ borderRadius: 6, border: "1px solid #e4e2dc", fontSize: 12 }} />
          <Bar yAxisId="a" dataKey="answers" name="Answers" fill="#12161b" radius={[2, 2, 0, 0]} maxBarSize={14} />
          <Line yAxisId="s" dataKey="signups" name="Sign-ups" stroke="#f2b400" strokeWidth={2} dot={false} type="monotone" />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
