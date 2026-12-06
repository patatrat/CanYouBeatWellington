"use client";

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LabelList, Cell } from "recharts";
import type { SeasonDatum } from "@/utils/historyCharts";
import { CHART, SEASON_COLOURS } from "@/utils/chartTheme";
import ChartTooltip from "./ChartTooltip";

const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: { payload: SeasonDatum }[] }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return <ChartTooltip title={d.name} lines={[`${d.pct}% good days`, `${d.good} of ${d.total} days`]} />;
};

// Data comes pre-totalled from the server (utils/historyCharts.ts). The
// page renders the headline itself, so it shows before this chart loads.
const SeasonBreakdown = ({ data }: { data: SeasonDatum[] }) => {
  return (
    <div>
      <ResponsiveContainer width="100%" height={data.length * 34 + 24}>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 40, bottom: 0, left: 8 }}>
          <CartesianGrid stroke={CHART.grid} horizontal={false} />
          <XAxis
            type="number"
            domain={[0, (max: number) => Math.max(10, Math.ceil(max / 5) * 5)]}
            tick={{ fontSize: 11, fill: CHART.axis }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${v}%`}
          />
          <YAxis type="category" dataKey="name" width={84} tick={{ fontSize: 12, fill: "#374151" }} axisLine={false} tickLine={false} />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: CHART.cursor }} />
          <Bar dataKey="pct" radius={[0, 2, 2, 0]} maxBarSize={18}>
            {data.map((d) => (
              <Cell key={d.name} fill={SEASON_COLOURS[d.name] ?? CHART.good} />
            ))}
            <LabelList dataKey="pct" position="right" formatter={(v) => `${v}%`} style={{ fontSize: 11, fill: CHART.axis }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default SeasonBreakdown;
