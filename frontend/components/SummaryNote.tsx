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
    <div className="relative overflow-hidden rounded-2xl border border-blue-500/20 bg-gradient-to-br from-[#0F172A] via-[#111827] to-[#0B1120] p-5 shadow-lg shadow-blue-950/20">
      {/* Decorative blob */}
      <div className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full bg-blue-600/10 blur-2xl" />

      <div className="relative flex gap-4">
        {/* AI icon */}
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 shadow-md shadow-blue-600/25">
          <Bot className="h-5 w-5 text-white" />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="mb-1.5 flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-amber-400" />
            <span className="text-sm font-semibold text-white">
              {title || "Yönetici Özet Notu"}
            </span>
            <span className="ml-auto rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-[10px] font-medium text-slate-400 shadow-sm">
              ⏱ {executionTimeMs} ms
            </span>
          </div>
          <p className="text-sm leading-relaxed text-slate-300">{insight}</p>
          <p className="mt-2 text-[11px] text-slate-500">
            * Bu özet, Modül 2 tamamlandığında gerçek LLM çıktısıyla otomatik olarak oluşturulacaktır.
          </p>
        </div>
      </div>
    </div>
  );
}
