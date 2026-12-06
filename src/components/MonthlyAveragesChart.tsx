"use client";

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import type { MonthDatum } from "@/utils/historyCharts";
import { CHART, SEASON_COLOURS } from "@/utils/chartTheme";
import ChartTooltip from "./ChartTooltip";

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: { payload: MonthDatum }[]; label?: string }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <ChartTooltip
      title={`${label} · ${d.season}`}
      lines={[`${d.pct}% good days`, `${d.good} of ${d.total} days across all years`]}
    />
  );
};

// Data comes pre-totalled from the server (utils/historyCharts.ts). The
// page renders the headline itself, so it shows before this chart loads.
const MonthlyAveragesChart = ({ data }: { data: MonthDatum[] }) => {
  return (
    <div>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
          <CartesianGrid stroke={CHART.grid} vertical={false} />
          <XAxis dataKey="month" tick={{ fontSize: 11, fill: CHART.axis }} axisLine={false} tickLine={false} />
          <YAxis
            tick={{ fontSize: 11, fill: CHART.axis }}
            axisLine={false}
            tickLine={false}
            domain={[0, (max: number) => Math.max(10, Math.ceil(max / 5) * 5)]}
            tickFormatter={(v) => `${v}%`}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: CHART.cursor }} />
          <Bar dataKey="pct" radius={[2, 2, 0, 0]} maxBarSize={28}>
            {data.map((d) => (
              <Cell key={d.month} fill={SEASON_COLOURS[d.season] ?? CHART.good} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      {/* Bars are coloured by season, so name each colour. */}
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-gray-500">
        {[...new Set(data.map((d) => d.season))].map((season) => (
          <span key={season} className="inline-flex items-center gap-1.5">
            <span className="inline-block h-[11px] w-[11px] rounded-sm" style={{ background: SEASON_COLOURS[season] }} />
            {season}
          </span>
        ))}
      </div>
    </div>
  );
};

export default MonthlyAveragesChart;
