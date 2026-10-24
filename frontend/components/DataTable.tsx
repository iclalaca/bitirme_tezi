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
    "Teslim Edildi": "bg-emerald-50 text-emerald-700 border border-emerald-200",
    "Kargoda":       "bg-blue-50 text-blue-700 border border-blue-200",
    "Beklemede":     "bg-amber-50 text-amber-700 border border-amber-200",
    "İptal":         "bg-red-50 text-red-700 border border-red-200",
    "Kredi Kartı":   "bg-violet-50 text-violet-700 border border-violet-200",
    "Nakit":         "bg-slate-50 text-slate-700 border border-slate-200",
    "Havale":        "bg-cyan-50 text-cyan-700 border border-cyan-200",
    "Elektronik":    "bg-blue-50 text-blue-700 border border-blue-200",
    "Ev & Yaşam":    "bg-teal-50 text-teal-700 border border-teal-200",
    "Giyim & Tekstil": "bg-pink-50 text-pink-700 border border-pink-200",
    "Gıda & İçecek": "bg-orange-50 text-orange-700 border border-orange-200",
    "Kozmetik & Bakım": "bg-rose-50 text-rose-700 border border-rose-200",
    "Spor & Outdoor": "bg-green-50 text-green-700 border border-green-200",
    "Kırtasiye & Ofis": "bg-amber-50 text-amber-700 border border-amber-200",
  };
  return map[value] ?? "bg-slate-50 text-slate-700 border border-slate-200";
};

export default function DataTable({ columns, rows }: DataTableProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Veri Tablosu
        </span>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
          {rows.length} satır
        </span>
      </div>

      {/* Table wrapper */}
      <div className="overflow-hidden rounded-xl border border-slate-100 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-sm">
            {/* Head */}
            <thead>
              <tr className="bg-slate-50">
                <th className="w-10 border-b border-slate-100 px-4 py-3 text-left text-xs font-semibold text-slate-400">
                  #
                </th>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={clsx(
                      "border-b border-slate-100 px-4 py-3 text-xs font-semibold text-slate-500 whitespace-nowrap",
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
                    "transition-colors hover:bg-blue-50/40",
                    ri % 2 === 0 ? "bg-white" : "bg-slate-50/50"
                  )}
                >
                  {/* Row index */}
                  <td className="border-b border-slate-50 px-4 py-3 text-xs text-slate-300">
                    {ri + 1}
                  </td>

                  {columns.map((col) => {
                    const val = row[col.key];
                    return (
                      <td
                        key={col.key}
                        className={clsx(
                          "border-b border-slate-50 px-4 py-3 whitespace-nowrap",
                          col.type === "number" || col.type === "currency" || col.type === "percent"
                            ? "text-right font-medium tabular-nums text-slate-800"
                            : "text-left text-slate-700"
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
