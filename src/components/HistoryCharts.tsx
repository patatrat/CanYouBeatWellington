"use client";

import dynamic from "next/dynamic";

// The History page's charts, drawn in the browser only. Rendering the
// charting library on the server was a good share of each page rebuild's
// CPU, and these are below the fold anyway. Each placeholder holds the
// chart's height so nothing jumps when it appears.

const placeholder = (height: number) =>
  function ChartPlaceholder() {
    return <div style={{ height }} aria-hidden className="animate-pulse rounded-lg bg-slate-100 motion-reduce:animate-none" />;
  };

export const MonthlyGoodDaysChart = dynamic(() => import("./MonthlyGoodDaysChart"), {
  ssr: false,
  loading: placeholder(300),
});

export const SeasonBreakdown = dynamic(() => import("./SeasonBreakdown"), {
  ssr: false,
  loading: placeholder(7 * 34 + 24),
});

export const MonthlyAveragesChart = dynamic(() => import("./MonthlyAveragesChart"), {
  ssr: false,
  loading: placeholder(260),
});
