// components/DataTable.tsx
"use client";

import React, { useState, useEffect } from "react";
import clsx from "clsx";
import { QueryColumn } from "@/lib/mockData";

const PAGE_SIZE = 10;

function getPageNumbers(current: number, total: number): (number | "ellipsis")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | "ellipsis")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) pages.push("ellipsis");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push("ellipsis");
  pages.push(total);
  return pages;
}

interface DataTableProps {
  columns: QueryColumn[];
  rows: Record<string, string | number>[];
}

function parseFiniteNumber(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function roundToTwo(num: number): number {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

export const formatCell = (
  value: string | number | null | undefined,
  type: QueryColumn["type"] = "text"
): string => {
  if (value === null || value === undefined) return "—";
  if (typeof value === "number" && !Number.isFinite(value)) return "—";

  switch (type) {
    case "currency": {
      const n = parseFiniteNumber(value);
      if (n === null) return String(value);
      return `₺${roundToTwo(n).toLocaleString("tr-TR", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      })}`;
    }
    case "percent": {
      const n = parseFiniteNumber(value);
      if (n === null) return String(value);
      return `%${roundToTwo(n).toLocaleString("tr-TR", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      })}`;
    }
    case "number": {
      const n = parseFiniteNumber(value);
      if (n === null) return String(value);
      return roundToTwo(n).toLocaleString("tr-TR", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      });
    }
    default: {
      if (typeof value === "number") {
        if (Number.isInteger(value)) return String(value);
        return roundToTwo(value).toLocaleString("tr-TR", {
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        });
      }
      if (typeof value === "string" && /^-?\d+\.\d+$/.test(value.trim())) {
        const n = Number(value.trim());
        if (Number.isFinite(n)) {
          return roundToTwo(n).toLocaleString("tr-TR", {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2,
          });
        }
      }
      return String(value);
    }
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
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [rows]);

  const totalRows = rows.length;
  const shouldPaginate = totalRows > PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = shouldPaginate ? (safePage - 1) * PAGE_SIZE : 0;
  const endIndex = shouldPaginate ? Math.min(startIndex + PAGE_SIZE, totalRows) : totalRows;
  const pageNumbers = shouldPaginate ? getPageNumbers(safePage, totalPages) : [];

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
              {rows.map((row, ri) => {
                const isHiddenOnScreen =
                  shouldPaginate && (ri < startIndex || ri >= endIndex);
                return (
                  <tr
                    key={ri}
                    className={clsx(
                      "transition-colors hover:bg-blue-50/40",
                      ri % 2 === 0 ? "bg-white" : "bg-slate-50/50",
                      isHiddenOnScreen && "hidden print:table-row"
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
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {shouldPaginate && (
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 print:hidden">
          <span className="font-medium text-slate-500">
            {startIndex + 1}–{endIndex} / Toplam {totalRows} kayıt
          </span>

          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safePage === 1}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Önceki
            </button>

            {pageNumbers.map((item, idx) =>
              item === "ellipsis" ? (
                <span
                  key={`ellipsis-${idx}`}
                  className="px-1.5 text-slate-400 select-none"
                >
                  ...
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCurrentPage(item)}
                  aria-current={item === safePage ? "page" : undefined}
                  className={clsx(
                    "min-w-[28px] rounded-lg border px-2 py-1 font-medium transition",
                    item === safePage
                      ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  )}
                >
                  {item}
                </button>
              )
            )}

            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage === totalPages}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Sonraki
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
