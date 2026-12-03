"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw, Sparkles } from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { buildLumiContext } from "@/lib/lumiContext";
import { getLocalDateKey } from "@/lib/scoring";
import { LumiSuggestion } from "@/types";
import { LumiMascot } from "@/components/svg/StudyGraphics";
import { MathText } from "@/components/ui/MathText";
import { SuggestionCards } from "./SuggestionCards";

interface DailyCache {
  date: string;
  reply: string;
  suggestions: LumiSuggestion[];
}

export function LumiDailyCard() {
  const {
    profile,
    exams,
    attempts,
    goals,
    topicBanks,
    moodLogs,
    user,
    dataLoading,
    serviceStatus,
  } = useStudy();
  const cacheKey = `mystudy_lumi_daily_v2_${user?.uid || "local"}`;
  const [data, setData] = useState<DailyCache | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const persist = useCallback(
    (next: DailyCache) => {
      setData(next);
      try {
        localStorage.setItem(cacheKey, JSON.stringify(next));
      } catch {}
    },
    [cacheKey]
  );

  const fetchSuggestions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "daily_suggest",
          profile,
          context: {
            lumi: buildLumiContext(
              profile,
              exams,
              attempts,
              goals,
              topicBanks,
              moodLogs
            ),
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Lumi đang bận, thử lại sau nhé!");
      persist({
        date: getLocalDateKey(),
        reply: json.reply || "",
        suggestions: json.suggestions || [],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi kết nối Lumi");
    } finally {
      setLoading(false);
    }
  }, [attempts, exams, goals, persist, profile]);

  // Load cache or fetch once per day
  useEffect(() => {
    if (dataLoading || !serviceStatus.groq) return;
    try {
      const raw = localStorage.getItem(cacheKey);
      if (raw) {
        const cached = JSON.parse(raw) as DailyCache;
        if (cached.date === getLocalDateKey()) {
          setData(cached);
          return;
        }
      }
    } catch {}
    fetchSuggestions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataLoading, serviceStatus.groq, cacheKey]);

  function handleResolved(id: string) {
    if (!data) return;
    persist({ ...data, suggestions: data.suggestions.filter((s) => s.id !== id) });
  }

  return (
    <section className="relative overflow-hidden rounded-3xl border border-violet-200/80 bg-gradient-to-br from-violet-50 via-white to-indigo-50 p-5 sm:p-6">
      <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-violet-200/40 blur-2xl pointer-events-none" />
      <div className="relative flex items-start gap-4">
        <div className="shrink-0 hidden sm:block">
          <LumiMascot size={64} mood={loading ? "thinking" : "cheering"} className="animate-float-slow" />
        </div>
        <div className="flex-1 min-w-0 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-violet-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-violet-600" />
              Lumi gợi ý cho bạn hôm nay
            </h2>
            <button
              type="button"
              onClick={fetchSuggestions}
              disabled={loading || !serviceStatus.groq}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-violet-700 hover:bg-violet-100 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              Gợi ý mới
            </button>
          </div>

          {!serviceStatus.groq ? (
            <p className="text-xs text-slate-500">
              Thêm <code>GROQ_API_KEY</code> để Lumi đề xuất nội dung học & mục tiêu mỗi ngày.
            </p>
          ) : loading && !data ? (
            <div className="space-y-2">
              <div className="h-3 rounded bg-violet-100 w-3/4 animate-pulse" />
              <div className="h-3 rounded bg-violet-100 w-1/2 animate-pulse" />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                <div className="h-24 rounded-2xl bg-white/70 animate-pulse" />
                <div className="h-24 rounded-2xl bg-white/70 animate-pulse" />
              </div>
            </div>
          ) : error ? (
            <p className="text-xs text-rose-600 font-medium">{error}</p>
          ) : data ? (
            <>
              {data.reply && (
                <MathText content={data.reply} className="text-sm text-slate-700" />
              )}
              {data.suggestions.length > 0 ? (
                <SuggestionCards
                  suggestions={data.suggestions}
                  onResolved={handleResolved}
                />
              ) : (
                <p className="text-xs text-slate-500">
                  Bạn đã xử lý hết gợi ý hôm nay 🎉 Bấm “Gợi ý mới” nếu muốn thêm thử thách!
                </p>
              )}
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}
