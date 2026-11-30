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
  LabelList,
} from "recharts";
import { ChartDataPoint } from "@/lib/mockData";
import { TrendingUp } from "lucide-react";

type MetricFormat = "currency" | "percent" | "number";

function detectMetricFormat(colName?: string): MetricFormat {
  if (!colName) return "number";
  const lower = colName.toLocaleLowerCase("tr-TR");
  if (
    lower.includes("oran") ||
    lower.includes("yuzde") ||
    lower.includes("yüzde") ||
    lower.includes("rate") ||
    lower.includes("percent")
  ) {
    return "percent";
  }
  if (
    lower.includes("fiyat") ||
    lower.includes("ciro") ||
    lower.includes("tutar") ||
    lower.includes("gelir") ||
    lower.includes("price") ||
    lower.includes("revenue")
  ) {
    return "currency";
  }
  return "number";
}

function formatMetricValue(val: number, format: MetricFormat, compact = false): string {
  if (!Number.isFinite(val)) return "";
  if (format === "percent") {
    if (compact) {
      return `%${Number.isInteger(val) ? val : Number(val.toFixed(1))}`;
    }
    return `%${val.toLocaleString("tr-TR", { maximumFractionDigits: 2 })}`;
  }

  const prefix = format === "currency" ? "₺" : "";
  if (compact) {
    if (Math.abs(val) >= 1_000_000) return `${prefix}${(val / 1_000_000).toFixed(1)}M`;
    if (Math.abs(val) >= 1_000) return `${prefix}${(val / 1_000).toFixed(1)}K`;
    return `${prefix}${Number.isInteger(val) ? val.toLocaleString("tr-TR") : Number(val.toFixed(2))}`;
  }

  return `${prefix}${val.toLocaleString("tr-TR", { maximumFractionDigits: 2 })}`;
}

interface AnalyticsChartProps {
  data: ChartDataPoint[];
  title: string;
  chartType: "bar" | "line" | "pie" | "composed";
  xAxisKey: string;
  valueKey: string;
  valueLabel?: string;
  fixedWidth?: number;
  fixedHeight?: number;
}

// Custom tooltip
const CustomTooltip = ({
  active,
  payload,
  label,
  metricFormat,
}: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
  metricFormat: MetricFormat;
}) => {
  if (active && payload && payload.length) {
    const val = Number(payload[0].value);
    const formatted = formatMetricValue(val, metricFormat, false);

    return (
      <div className="rounded-xl border border-slate-100 bg-white px-3 py-2.5 shadow-lg">
        <p className="mb-1 text-xs font-medium text-slate-500">{label}</p>
        <p className="text-sm font-bold text-slate-800">{formatted}</p>
      </div>
    );
  }
  return null;
};

const PALETTE = [
  "#3b82f6", "#6366f1", "#8b5cf6", "#06b6d4",
  "#10b981", "#f59e0b", "#ef4444", "#ec4899",
];

const MAX_TICK_LINE_CHARS = 10;

function formatXAxisLines(rawValue: string | number | undefined): string[] {
  const value = String(rawValue ?? "").trim();
  if (!value) return [""];

  // YYYY-MM veya YYYY/MM formatındaysa yalnızca ay kısmını (01..12) göster
  const ymMatch = /^(\d{4})[-/](\d{2})$/.exec(value);
  if (ymMatch) {
    return [ymMatch[2]];
  }

  const words = value.split(/\s+/).filter(Boolean);
  if (words.length <= 1) return [value];

  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (candidate.length <= MAX_TICK_LINE_CHARS) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

interface CustomXAxisTickProps {
  x?: number | string;
  y?: number | string;
  payload?: { value?: string | number };
}

const CustomXAxisTick = ({ x = 0, y = 0, payload }: CustomXAxisTickProps) => {
  const lines = formatXAxisLines(payload?.value);
  return (
    <g transform={`translate(${x},${y})`}>
      <text
        x={0}
        y={0}
        textAnchor="middle"
        fill="#64748b"
        fontSize={10}
      >
        {lines.map((line, idx) => (
          <tspan key={idx} x={0} dy={idx === 0 ? 10 : 11}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
};

export default function AnalyticsChart({
  data,
  title,
  chartType,
  xAxisKey,
  valueKey,
  valueLabel,
  fixedWidth,
  fixedHeight,
}: AnalyticsChartProps) {
  const isFixed = Boolean(fixedWidth && fixedHeight);
  const metricFormat = detectMetricFormat(valueLabel ?? valueKey);
  const numericValues = data
    .map((d) => Number(d[valueKey as keyof ChartDataPoint]))
    .filter((n) => Number.isFinite(n));
  const maxVal = numericValues.length > 0 ? Math.max(...numericValues) : 0;

  const axisFormatter = (v: number) => formatMetricValue(v, metricFormat, true);

  if (!data || data.length === 0 || numericValues.length === 0) {
    if (isFixed) return null;
    return (
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Analitik Grafik
          </span>
        </div>
        <p className="text-sm font-semibold text-slate-700">{title}</p>
        <div className="flex h-64 w-full items-center justify-center rounded-xl border border-slate-100 bg-slate-50 text-xs text-slate-400">
          Bu sorgu sonucu için çizilecek sayısal veri bulunamadı.
        </div>
      </div>
    );
  }

  const chartElement =
    chartType === "line" ? (
      <LineChart
        data={data}
        width={fixedWidth}
        height={fixedHeight}
        margin={{ top: 8, right: 16, bottom: 8, left: 8 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
        <XAxis
          dataKey={xAxisKey}
          tick={{ fontSize: 10, fill: "#64748b" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tickFormatter={axisFormatter}
          tick={{ fontSize: 10, fill: "#64748b" }}
          axisLine={false}
          tickLine={false}
          width={44}
        />
        <Tooltip content={<CustomTooltip metricFormat={metricFormat} />} />
        <Line
          type="monotone"
          dataKey={valueKey}
          stroke="#3b82f6"
          strokeWidth={2.5}
          dot={{ r: 3, fill: "#3b82f6", strokeWidth: 0 }}
          activeDot={{ r: 5, fill: "#1d4ed8" }}
          isAnimationActive={!isFixed}
        />
      </LineChart>
    ) : (
      <BarChart
        data={data}
        width={fixedWidth}
        height={fixedHeight}
        margin={{ top: 22, right: 16, bottom: 35, left: 8 }}
        barCategoryGap="28%"
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
        <XAxis
          dataKey={xAxisKey}
          interval={0}
          tick={<CustomXAxisTick />}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tickFormatter={axisFormatter}
          tick={{ fontSize: 10, fill: "#64748b" }}
          axisLine={false}
          tickLine={false}
          width={52}
        />
        <Tooltip content={<CustomTooltip metricFormat={metricFormat} />} cursor={{ fill: "#f1f5f9" }} />
        <Bar dataKey={valueKey} radius={[6, 6, 0, 0]} maxBarSize={56} isAnimationActive={!isFixed}>
          <LabelList
            dataKey={valueKey}
            position="top"
            formatter={(v: unknown) => {
              const num = Number(v);
              return Number.isFinite(num) ? formatMetricValue(num, metricFormat, true) : "";
            }}
            style={{ fontSize: 10, fill: "#475569", fontWeight: 600 }}
          />
          {data.map((_, idx) => (
            <Cell
              key={idx}
              fill={
                (data[idx][valueKey as keyof ChartDataPoint] as number) === maxVal
                  ? "#1d4ed8"
                  : PALETTE[idx % PALETTE.length]
              }
              fillOpacity={
                (data[idx][valueKey as keyof ChartDataPoint] as number) === maxVal ? 1 : 0.72
              }
            />
          ))}
        </Bar>
      </BarChart>
    );

  if (isFixed) {
    return (
      <div style={{ width: fixedWidth }}>
        {title && (
          <p
            style={{
              fontSize: "10pt",
              fontWeight: 600,
              color: "#334155",
              margin: "0 0 8px",
            }}
          >
            {title}
          </p>
        )}
        {chartElement}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Analitik Grafik
        </span>
        <div className="flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1">
          <TrendingUp className="h-3.5 w-3.5 text-blue-600" />
          <span className="text-xs font-medium text-blue-700">
            {chartType === "line" ? "Trend" : "Karşılaştırma"}
          </span>
        </div>
      </div>

      {/* Chart title */}
      <p className="text-sm font-semibold text-slate-700">{title}</p>

      {/* Chart */}
      <div className="h-64 w-full rounded-xl border border-slate-100 bg-gradient-to-b from-slate-50 to-white p-2">
        <ResponsiveContainer width="100%" height="100%">
          {chartElement}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
