"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  ExternalLink,
  Loader2,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { CATEGORY_MAP } from "@/lib/constants";
import {
  formatMinutesLabel,
  getLocalDateKey,
} from "@/lib/scoring";
import {
  ScoreProgressionSvg,
  StudyHeatmapSvg,
} from "@/components/svg/AnalyticsCharts";
import { MathText } from "@/components/ui/MathText";
import { SuggestionCards } from "@/components/lumi/SuggestionCards";
import { buildLumiContext } from "@/lib/lumiContext";
import { LumiSuggestion } from "@/types";

function AnalyticsContent() {
  const searchParams = useSearchParams();
  const initialExamId = searchParams.get("examId") || "";
  const { exams, attempts, goals, profile } = useStudy();

  const [selectedExamId, setSelectedExamId] = useState<string>(
    initialExamId || exams[0]?.id || ""
  );
  const [studyPlan, setStudyPlan] = useState<string>("");
  const [planSuggestions, setPlanSuggestions] = useState<LumiSuggestion[]>([]);
  const [loadingPlan, setLoadingPlan] = useState(false);

  const effectiveExamId = selectedExamId || exams[0]?.id || "";

  const examAttempts = useMemo(() => {
    return attempts
      .filter((a) => a.examId === effectiveExamId)
      .sort(
        (a, b) =>
          new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime()
      );
  }, [attempts, effectiveExamId]);

  const bySubject = useMemo(() => {
    const map: Record<string, { sum: number; count: number; best: number }> = {};
    for (const a of attempts) {
      if (!map[a.examSubject]) {
        map[a.examSubject] = { sum: 0, count: 0, best: 0 };
      }
      map[a.examSubject].sum += a.score;
      map[a.examSubject].count += 1;
      map[a.examSubject].best = Math.max(map[a.examSubject].best, a.score);
    }
    return Object.entries(map)
      .map(([subject, s]) => ({
        subject,
        avg: s.sum / s.count,
        count: s.count,
        best: s.best,
      }))
      .sort((a, b) => b.avg - a.avg);
  }, [attempts]);

  const byCategory = useMemo(() => {
    const map: Record<string, { sum: number; count: number }> = {};
    for (const a of attempts) {
      if (!map[a.examCategory]) map[a.examCategory] = { sum: 0, count: 0 };
      map[a.examCategory].sum += a.score;
      map[a.examCategory].count += 1;
    }
    return Object.entries(map).map(([cat, s]) => ({
      category: cat,
      label: CATEGORY_MAP[cat as keyof typeof CATEGORY_MAP]?.label || cat,
      avg: s.sum / s.count,
      count: s.count,
    }));
  }, [attempts]);

  const topicBreakdown = useMemo(() => {
    const map: Record<string, { correct: number; total: number }> = {};
    for (const a of attempts) {
      for (const [topic, st] of Object.entries(a.topicStats || {})) {
        if (!map[topic]) map[topic] = { correct: 0, total: 0 };
        map[topic].correct += st.correct;
        map[topic].total += st.total;
      }
    }
    return Object.entries(map)
      .map(([topic, st]) => ({
        topic,
        pct: st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0,
        total: st.total,
      }))
      .sort((a, b) => a.pct - b.pct);
  }, [attempts]);

  const attemptDatesCount = useMemo(() => {
    const map: Record<string, number> = {};
    for (const a of attempts) {
      const k = getLocalDateKey(new Date(a.completedAt));
      map[k] = (map[k] || 0) + 1;
    }
    return map;
  }, [attempts]);

  async function generateStudyPlan() {
    setLoadingPlan(true);
    try {
      const avgScore =
        attempts.length > 0
          ? Number(
              (
                attempts.reduce((acc, a) => acc + a.score, 0) / attempts.length
              ).toFixed(2)
            )
          : 0;
      const res = await fetch("/api/ai/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "study_plan",
          profile,
          context: {
            totalAttempts: attempts.length,
            averageScore: avgScore,
            bySubject,
            weakTopics: topicBreakdown.slice(0, 5),
            lumi: buildLumiContext(profile, exams, attempts, goals),
          },
        }),
      });
      const data = await res.json();
      if (data.reply) setStudyPlan(data.reply);
      if (Array.isArray(data.suggestions)) setPlanSuggestions(data.suggestions);
    } finally {
      setLoadingPlan(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Theo dõi năng lực & Lịch sử từng đề
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Phân tích sự tiến bộ qua từng lần làm lại đề, điểm mạnh/yếu theo chuyên đề và lộ trình AI cá nhân hóa.
          </p>
        </div>

        <button
          type="button"
          onClick={generateStudyPlan}
          disabled={loadingPlan}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-bold shadow-sm shadow-indigo-200 hover:opacity-95 transition cursor-pointer disabled:opacity-60"
        >
          {loadingPlan ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          Lumi lập kế hoạch ôn tập 7 ngày
        </button>
      </div>

      {/* AI Study Plan Output */}
      {studyPlan && (
        <section className="rounded-3xl bg-gradient-to-br from-violet-50/80 via-white to-indigo-50/50 border border-violet-200 p-6 space-y-4">
          <div className="text-sm font-extrabold text-violet-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-violet-600" />
            Kế hoạch ôn tập 7 ngày cá nhân hóa cho {profile.nickname || profile.displayName}
          </div>
          <MathText content={studyPlan} className="text-sm text-slate-700" />
          {planSuggestions.length > 0 && (
            <SuggestionCards suggestions={planSuggestions} />
          )}
        </section>
      )}

      {/* Per-Exam Progression Section */}
      <section className="rounded-3xl bg-white border border-slate-200 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-600" />
            <h2 className="text-base font-extrabold text-slate-900">
              Tiến bộ qua từng lần làm của một đề
            </h2>
          </div>

          <select
            value={effectiveExamId}
            onChange={(e) => setSelectedExamId(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold text-slate-800 max-w-md outline-none focus:border-indigo-400"
          >
            {exams.map((e) => (
              <option key={e.id} value={e.id}>
                [{e.category}] {e.title}
              </option>
            ))}
          </select>
        </div>

        <ScoreProgressionSvg
          points={examAttempts.map((a) => ({
            label: `Lần ${a.attemptNumber}`,
            score: a.score,
            date: a.completedAt,
          }))}
        />

        {examAttempts.length > 0 && (
          <div className="overflow-x-auto pt-2">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 text-[11px] uppercase">
                  <th className="py-2.5 pr-4">Lần thi</th>
                  <th className="py-2.5 px-4">Điểm số</th>
                  <th className="py-2.5 px-4">Đúng / Tổng</th>
                  <th className="py-2.5 px-4">Thời gian</th>
                  <th className="py-2.5 px-4">Ngày làm</th>
                  <th className="py-2.5 pl-4 text-right">Xem bài</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {examAttempts.map((att, idx) => {
                  const prev = idx > 0 ? examAttempts[idx - 1] : null;
                  const diff = prev ? att.score - prev.score : null;
                  return (
                    <tr key={att.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-4 font-bold text-slate-900">
                        Lần {att.attemptNumber}
                      </td>
                      <td className="py-3 px-4 font-extrabold text-indigo-700">
                        {att.score.toFixed(2)}đ
                        {diff !== null && (
                          <span
                            className={`ml-1.5 text-xs font-bold ${
                              diff >= 0 ? "text-emerald-600" : "text-rose-600"
                            }`}
                          >
                            ({diff >= 0 ? "+" : ""}
                            {diff.toFixed(2)})
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-semibold">
                        {att.correctCount}/{att.totalQuestions}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {formatMinutesLabel(att.durationSeconds)}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {new Date(att.completedAt).toLocaleDateString("vi-VN")}
                      </td>
                      <td className="py-3 pl-4 text-right">
                        <Link
                          href={`/exams/${att.examId}/result/${att.id}`}
                          className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline"
                        >
                          Chi tiết
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Competency Grid: Subject + Topic + Category */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* By Subject & Category */}
        <div className="rounded-3xl bg-white border border-slate-200 p-6 space-y-5">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-emerald-600" />
            <h2 className="text-base font-extrabold text-slate-900">
              Năng lực theo Môn học & Phân mục
            </h2>
          </div>

          {bySubject.length === 0 ? (
            <p className="text-xs text-slate-400">Chưa có dữ liệu làm bài.</p>
          ) : (
            <div className="space-y-3.5">
              {bySubject.map((s) => (
                <div key={s.subject} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-800">
                      {s.subject}{" "}
                      <span className="text-slate-400 font-medium">
                        ({s.count} lượt)
                      </span>
                    </span>
                    <span className="text-indigo-700">
                      TB {s.avg.toFixed(1)}đ • Max {s.best.toFixed(1)}đ
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        s.avg >= 8
                          ? "bg-emerald-500"
                          : s.avg >= 6.5
                          ? "bg-indigo-500"
                          : "bg-amber-500"
                      }`}
                      style={{ width: `${Math.min(100, (s.avg / 10) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {byCategory.length > 0 && (
            <div className="pt-4 border-t border-slate-100">
              <div className="text-xs font-bold text-slate-500 mb-2.5">
                Điểm trung bình theo phân mục đề
              </div>
              <div className="flex flex-wrap gap-2">
                {byCategory.map((c) => (
                  <div
                    key={c.category}
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  >
                    <span className="font-bold text-slate-700">{c.label}: </span>
                    <strong className="text-indigo-600">{c.avg.toFixed(1)}đ</strong>
                    <span className="text-slate-400"> ({c.count})</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* By Topic (Weakest first) */}
        <div className="rounded-3xl bg-white border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-amber-500" />
            <h2 className="text-base font-extrabold text-slate-900">
              Độ thành thạo theo Chuyên đề (ưu tiên ôn từ trên xuống)
            </h2>
          </div>

          {topicBreakdown.length === 0 ? (
            <p className="text-xs text-slate-400">
              Hoàn thành ít nhất 1 đề để xem độ thành thạo từng chuyên đề.
            </p>
          ) : (
            <div className="space-y-3">
              {topicBreakdown.map((t) => (
                <div key={t.topic} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-800">{t.topic}</span>
                    <span
                      className={
                        t.pct >= 80
                          ? "text-emerald-600"
                          : t.pct >= 60
                          ? "text-amber-600"
                          : "text-rose-600"
                      }
                    >
                      {t.pct}% ({t.total} câu)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        t.pct >= 80
                          ? "bg-emerald-500"
                          : t.pct >= 60
                          ? "bg-amber-400"
                          : "bg-rose-500"
                      }`}
                      style={{ width: `${t.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 12-Week Study Streak Heatmap */}
      <section className="rounded-3xl bg-white border border-slate-200 p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-orange-500" />
            <h2 className="text-base font-extrabold text-slate-900">
              Bản đồ duy trì thói quen học tập (12 tuần gần nhất)
            </h2>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
            <span>Ít</span>
            <span className="w-3 h-3 rounded bg-slate-100" />
            <span className="w-3 h-3 rounded bg-orange-200" />
            <span className="w-3 h-3 rounded bg-orange-400" />
            <span className="w-3 h-3 rounded bg-orange-600" />
            <span>Nhiều</span>
          </div>
        </div>

        <StudyHeatmapSvg
          activeDates={profile.streak.activeDates}
          attemptDatesCount={attemptDatesCount}
        />
      </section>
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-3xl bg-white border border-slate-200 animate-pulse" />
      }
    >
      <AnalyticsContent />
    </Suspense>
  );
}
