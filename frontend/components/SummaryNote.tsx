// components/SummaryNote.tsx
import React from "react";
import { Bot, Lightbulb } from "lucide-react";

interface SummaryNoteProps {
  title: string;
  insight: string;
  executionTimeMs: number;
}

export default function SummaryNote({ title, insight, executionTimeMs }: SummaryNoteProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-indigo-50 p-5">
      {/* Decorative blob */}
      <div className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-blue-200/40 blur-2xl" />

      <div className="relative flex gap-4">
        {/* AI icon */}
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 shadow-md shadow-blue-500/25">
          <Bot className="h-5 w-5 text-white" />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="mb-1.5 flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-amber-500" />
            <span className="text-sm font-semibold text-slate-800">
              Yönetici Özet Notu
            </span>
            <span className="ml-auto rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-medium text-slate-500 shadow-sm">
              ⏱ {executionTimeMs} ms
            </span>
          </div>
          <p className="text-sm leading-relaxed text-slate-700">{insight}</p>
          <p className="mt-2 text-[11px] text-slate-400">
            * Bu özet, Modül 2 tamamlandığında gerçek LLM çıktısıyla otomatik olarak oluşturulacaktır.
          </p>
        </div>
      </div>
    </div>
  );
}
