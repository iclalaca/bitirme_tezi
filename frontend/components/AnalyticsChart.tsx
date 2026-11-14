// components/AnalyticsChart.tsx
"use client";

import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";
import { ChartDataPoint } from "@/lib/mockData";
import { TrendingUp } from "lucide-react";

interface AnalyticsChartProps {
  data: ChartDataPoint[];
  title: string;
  chartType: "bar" | "line" | "pie" | "composed";
  xAxisKey: string;
  valueKey: string;
}

// Custom tooltip
const CustomTooltip = ({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
}) => {
  if (active && payload && payload.length) {
    const val = payload[0].value;
    const formatted =
      val > 10000
        ? `₺${val.toLocaleString("tr-TR")}`
        : val < 20
        ? `${val} adet`
        : val < 100
        ? `%${val.toFixed(2)}`
        : val.toLocaleString("tr-TR");

    return (
      <div className="rounded-xl border border-slate-700 bg-[#0F172A] px-3 py-2.5 shadow-xl shadow-black/60">
        <p className="mb-1 text-xs font-medium text-slate-400">{label}</p>
        <p className="text-sm font-bold text-white">{formatted}</p>
      </div>
    );
  }
  return null;
};

const PALETTE = [
  "#2563eb", "#3b82f6", "#60a5fa", "#6366f1",
  "#818cf8", "#06b6d4", "#10b981", "#f59e0b",
];

export default function AnalyticsChart({
  data,
  title,
  chartType,
  xAxisKey,
  valueKey,
}: AnalyticsChartProps) {
  const maxVal = Math.max(...data.map((d) => d[valueKey as keyof ChartDataPoint] as number));

  const axisFormatter = (v: number) => {
    if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
    if (v >= 1_000)     return `${(v / 1_000).toFixed(0)}K`;
    return String(v);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Analitik Grafik
        </span>
        <div className="flex items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-950/60 px-2.5 py-1">
          <TrendingUp className="h-3.5 w-3.5 text-blue-400" />
          <span className="text-xs font-medium text-blue-300">
            {chartType === "line" ? "Trend" : "Karşılaştırma"}
          </span>
        </div>
      </div>

      {/* Chart title */}
      <p className="text-sm font-semibold text-slate-200">{title}</p>

      {/* Chart */}
      <div className="h-64 w-full rounded-xl border border-slate-800 bg-[#0B1120]/70 p-2">
        <ResponsiveContainer width="100%" height="100%">
          {chartType === "line" ? (
            <LineChart data={data} margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey={xAxisKey}
                tick={{ fontSize: 10, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={axisFormatter}
                tick={{ fontSize: 10, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
                width={44}
              />
              <Tooltip content={<CustomTooltip />} />
              <Line
                type="monotone"
                dataKey={valueKey}
                stroke="#3b82f6"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "#3b82f6", strokeWidth: 0 }}
                activeDot={{ r: 5, fill: "#60a5fa" }}
              />
            </LineChart>
          ) : (
            <BarChart
              data={data}
              margin={{ top: 8, right: 16, bottom: 8, left: 8 }}
              barCategoryGap="28%"
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
              <XAxis
                dataKey={xAxisKey}
                tick={{ fontSize: 10, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={axisFormatter}
                tick={{ fontSize: 10, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
                width={44}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(30, 41, 59, 0.4)" }} />
              <Bar dataKey={valueKey} radius={[6, 6, 0, 0]} maxBarSize={56}>
                {data.map((_, idx) => (
                  <Cell
                    key={idx}
                    fill={
                      (data[idx][valueKey as keyof ChartDataPoint] as number) === maxVal
                        ? "#2563eb"
                        : PALETTE[idx % PALETTE.length]
                    }
                    fillOpacity={
                      (data[idx][valueKey as keyof ChartDataPoint] as number) === maxVal ? 1 : 0.8
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
