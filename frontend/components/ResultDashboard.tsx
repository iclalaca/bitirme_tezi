// components/ResultDashboard.tsx
"use client";

import React, { useState } from "react";
import { MockResponse } from "@/lib/mockData";
import DataTable from "./DataTable";
import AnalyticsChart from "./AnalyticsChart";
import SummaryNote from "./SummaryNote";
import { CheckCircle2, Code2, ChevronDown, ChevronUp, Clock, Database } from "lucide-react";
import clsx from "clsx";

interface ResultDashboardProps {
  result: MockResponse;
  databaseFilename: string;
}

export default function ResultDashboard({ result, databaseFilename }: ResultDashboardProps) {
  const [showSql, setShowSql] = useState(false);

  return (
    <div className="animate-slide-up space-y-5">
      {/* ── Status bar ────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span className="text-sm font-semibold text-emerald-800">
            Sorgu Başarılı
          </span>
        </div>
        <span className="text-slate-300">|</span>
        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          <Clock className="h-3.5 w-3.5" />
          <span>{result.executionTimeMs} ms</span>
        </div>
        <span className="text-slate-300">|</span>
        <span className="text-xs text-slate-500">
          {result.rows.length} satır döndü
        </span>
        <span className="text-slate-300">|</span>
        <span className="flex items-center gap-1 text-xs text-slate-500">
          <Database className="h-3.5 w-3.5" />
          <span className="font-mono">{databaseFilename}</span>
        </span>

        {/* SQL toggle */}
        <button
          onClick={() => setShowSql((p) => !p)}
          className="ml-auto flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm transition hover:bg-slate-50"
        >
          <Code2 className="h-3.5 w-3.5 text-blue-500" />
          SQL&nbsp;{showSql ? "Gizle" : "Görüntüle"}
          {showSql ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* ── SQL Block ─────────────────────────────────────── */}
      {showSql && (
        <div className="animate-fade-in overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
          <div className="flex items-center gap-2 border-b border-slate-700 px-4 py-2">
            <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-green-400" />
            <span className="ml-2 text-xs text-slate-400">generated.sql</span>
          </div>
          <pre className="sql-code overflow-x-auto p-4 text-emerald-400">
            {result.sql}
          </pre>
        </div>
      )}

      {/* ── Main result grid ──────────────────────────────── */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Table */}
        <div className="card p-5">
          <DataTable columns={result.columns} rows={result.rows} />
        </div>

        {/* Chart */}
        <div className="card p-5">
          <AnalyticsChart
            data={result.chartData}
            title={result.chartTitle}
            chartType={result.chartType}
            xAxisKey={result.xAxisKey}
            valueKey={result.valueKey}
          />
        </div>
      </div>

      {/* ── Summary ───────────────────────────────────────── */}
      <SummaryNote
        title={result.summary}
        insight={result.insight}
        executionTimeMs={result.executionTimeMs}
      />
    </div>
  );
}
