// components/DataTable.tsx
import React from "react";
import clsx from "clsx";
import { QueryColumn } from "@/lib/mockData";

interface DataTableProps {
  columns: QueryColumn[];
  rows: Record<string, string | number>[];
}

const formatCell = (value: string | number, type: QueryColumn["type"]) => {
  if (value === null || value === undefined) return "—";
  switch (type) {
    case "currency":
      return `₺${Number(value).toLocaleString("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
    case "percent":
      return `%${Number(value).toFixed(2)}`;
    case "number":
      return Number(value).toLocaleString("tr-TR");
    default:
      return String(value);
  }
};

const badgeColor = (value: string) => {
  const map: Record<string, string> = {
    "Teslim Edildi": "bg-emerald-950/60 text-emerald-300 border border-emerald-500/30",
    "Kargoda":       "bg-blue-950/60 text-blue-300 border border-blue-500/30",
    "Beklemede":     "bg-amber-950/60 text-amber-300 border border-amber-500/30",
    "İptal":         "bg-rose-950/60 text-rose-300 border border-rose-500/30",
    "Kredi Kartı":   "bg-violet-950/60 text-violet-300 border border-violet-500/30",
    "Nakit":         "bg-slate-800 text-slate-300 border border-slate-700",
    "Havale":        "bg-cyan-950/60 text-cyan-300 border border-cyan-500/30",
    "Elektronik":    "bg-blue-950/60 text-blue-300 border border-blue-500/30",
    "Ev & Yaşam":    "bg-teal-950/60 text-teal-300 border border-teal-500/30",
    "Giyim & Tekstil": "bg-pink-950/60 text-pink-300 border border-pink-500/30",
    "Gıda & İçecek": "bg-orange-950/60 text-orange-300 border border-orange-500/30",
    "Kozmetik & Bakım": "bg-rose-950/60 text-rose-300 border border-rose-500/30",
    "Spor & Outdoor": "bg-emerald-950/60 text-emerald-300 border border-emerald-500/30",
    "Kırtasiye & Ofis": "bg-amber-950/60 text-amber-300 border border-amber-500/30",
  };
  return map[value] ?? "bg-slate-800 text-slate-300 border border-slate-700";
};

export default function DataTable({ columns, rows }: DataTableProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Veri Tablosu
        </span>
        <span className="rounded-full bg-slate-800/80 border border-slate-700/80 px-2.5 py-0.5 text-xs font-medium text-slate-300">
          {rows.length} satır
        </span>
      </div>

      {/* Table wrapper */}
      <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0F172A] shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-sm">
            {/* Head */}
            <thead>
              <tr className="bg-[#0B1120]">
                <th className="w-10 border-b border-slate-800 px-4 py-3 text-left text-xs font-semibold text-slate-500">
                  #
                </th>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={clsx(
                      "border-b border-slate-800 px-4 py-3 text-xs font-semibold text-slate-300 whitespace-nowrap",
                      col.type === "number" || col.type === "currency" || col.type === "percent"
                        ? "text-right"
                        : "text-left"
                    )}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>

            {/* Body */}
            <tbody>
              {rows.map((row, ri) => (
                <tr
                  key={ri}
                  className={clsx(
                    "transition-colors hover:bg-blue-950/40",
                    ri % 2 === 0 ? "bg-[#0F172A]" : "bg-[#111827]/60"
                  )}
                >
                  {/* Row index */}
                  <td className="border-b border-slate-800/60 px-4 py-3 text-xs text-slate-500">
                    {ri + 1}
                  </td>

                  {columns.map((col) => {
                    const val = row[col.key];
                    return (
                      <td
                        key={col.key}
                        className={clsx(
                          "border-b border-slate-800/60 px-4 py-3 whitespace-nowrap",
                          col.type === "number" || col.type === "currency" || col.type === "percent"
                            ? "text-right font-medium tabular-nums text-white"
                            : "text-left text-slate-200"
                        )}
                      >
                        {col.type === "badge" ? (
                          <span
                            className={clsx(
                              "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
                              badgeColor(String(val))
                            )}
                          >
                            {String(val)}
                          </span>
                        ) : (
                          <span>{formatCell(val, col.type)}</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
