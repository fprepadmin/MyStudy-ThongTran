"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import {
  CalendarClock,
  Check,
  Loader2,
  Play,
  Target,
  X,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import {
  GOAL_TYPE_META,
  addDaysKey,
  findDuplicateGoal,
  goalFromSuggestion,
  matchExamsFromGoalText,
} from "@/lib/goals";
import { LumiSuggestion } from "@/types";

function describeTarget(s: LumiSuggestion): string {
  const meta = GOAL_TYPE_META[s.goalType || "custom"];
  if (!s.goalType || s.goalType === "custom") return meta.label;
  const unit = meta.unit;
  const target = s.target ?? (s.goalType === "score_target" ? 8 : 1);
  return s.goalType === "score_target"
    ? `Đạt ≥ ${target} ${unit}`
    : `${target} ${unit}`;
}

export function SuggestionCards({
  suggestions,
  onResolved,
  compact = false,
}: {
  suggestions: LumiSuggestion[];
  onResolved?: (id: string, accepted: boolean) => void;
  compact?: boolean;
}) {
  const { saveGoal, exams, goals } = useStudy();
  const [state, setState] = useState<
    Record<string, "saving" | "accepted" | "dismissed">
  >({});
  const [toast, setToast] = useState<string | null>(null);

  // Tự động lọc bỏ các gợi ý mục tiêu đã tồn tại trong danh sách mục tiêu của bạn
  const visible = useMemo(() => {
    return suggestions.filter((s) => {
      if (state[s.id] === "dismissed") return false;
      if (
        s.kind === "goal" &&
        state[s.id] !== "accepted" &&
        state[s.id] !== "saving" &&
        findDuplicateGoal(s, goals)
      ) {
        return false;
      }
      return true;
    });
  }, [suggestions, state, goals]);

  if (!visible.length && !toast) return null;

  async function accept(s: LumiSuggestion) {
    // Kiểm tra trùng lần cuối trước khi ghi Firestore
    const dup = findDuplicateGoal(s, goals);
    if (dup) {
      setToast(`Mục tiêu "${dup.title}" đã tồn tại — không tạo trùng.`);
      setState((p) => ({ ...p, [s.id]: "dismissed" }));
      onResolved?.(s.id, false);
      setTimeout(() => setToast(null), 3500);
      return;
    }

    setState((p) => ({ ...p, [s.id]: "saving" }));
    try {
      await saveGoal(goalFromSuggestion(s, exams));
      setState((p) => ({ ...p, [s.id]: "accepted" }));
      confetti({ particleCount: 55, spread: 60, origin: { y: 0.7 } });
      setToast(`Đã tạo mục tiêu "${s.title}"! Tự động đồng bộ tiến độ.`);

      // Tự ẩn thẻ sau 900ms để giao diện gọn sạch
      setTimeout(() => {
        setState((p) => ({ ...p, [s.id]: "dismissed" }));
        onResolved?.(s.id, true);
      }, 900);
      setTimeout(() => setToast(null), 3500);
    } catch (err) {
      console.error(err);
      setState((p) => {
        const next = { ...p };
        delete next[s.id];
        return next;
      });
      alert(
        "Không thể lưu mục tiêu. Hãy kiểm tra Firestore rules đã được publish chưa."
      );
    }
  }

  function dismiss(s: LumiSuggestion) {
    setState((p) => ({ ...p, [s.id]: "dismissed" }));
    onResolved?.(s.id, false);
  }

  return (
    <div className="space-y-2.5">
      {toast && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-bold text-emerald-700 flex items-center gap-2 animate-fade-up">
          <Check className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {visible.length > 0 && (
        <div
          className={`grid gap-2.5 ${
            compact ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"
          }`}
        >
          {visible.map((s) => {
            const st = state[s.id];
            const exam = s.examId
              ? exams.find((e) => e.id === s.examId)
              : null;
            const matchedExams =
              s.kind === "goal"
                ? (s.examIds?.length
                    ? exams.filter((e) => s.examIds!.includes(e.id))
                    : s.examId
                    ? exam
                      ? [exam]
                      : []
                    : matchExamsFromGoalText(s.title, s.subject, exams))
                : [];
            const isPractice = s.kind === "practice";

            return (
              <div
                key={s.id}
                className={`relative rounded-2xl border p-3.5 transition-all duration-300 animate-fade-up ${
                  st === "accepted"
                    ? "bg-emerald-50 border-emerald-200 scale-[0.98] opacity-75"
                    : isPractice
                    ? "bg-sky-50/70 border-sky-200"
                    : "bg-white border-violet-200 shadow-sm"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl shrink-0 flex items-center justify-center ${
                      isPractice
                        ? "bg-sky-100 text-sky-600"
                        : "bg-violet-100 text-violet-600"
                    }`}
                  >
                    {isPractice ? (
                      <Play className="w-4 h-4" />
                    ) : (
                      <Target className="w-4.5 h-4.5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">
                      {isPractice
                        ? "Lumi gợi ý làm đề"
                        : "Lumi đề xuất mục tiêu"}
                    </div>
                    <div className="text-sm font-bold text-slate-900 leading-snug">
                      {s.title}
                    </div>
                    {s.reason && (
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        {s.reason}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {!isPractice && (
                        <>
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-violet-50 text-violet-700">
                            {GOAL_TYPE_META[s.goalType || "custom"].emoji}{" "}
                            {describeTarget(s)}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-700">
                            <CalendarClock className="w-3 h-3" />
                            Hạn{" "}
                            {addDaysKey(Math.round(s.deadlineDays ?? 3))
                              .split("-")
                              .reverse()
                              .slice(0, 2)
                              .join("/")}
                          </span>
                        </>
                      )}
                      {s.subject && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                          {s.subject}
                        </span>
                      )}
                      {s.topic && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                          {s.topic}
                        </span>
                      )}
                      {matchedExams.length > 0 && !isPractice && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 max-w-[260px] truncate">
                          📎 Gán vào {matchedExams.length} đề:{" "}
                          {matchedExams.map((e) => e.title).join(", ")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 mt-3">
                  {st === "accepted" ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                      <Check className="w-4 h-4" /> Đã thêm vào Mục tiêu!
                    </span>
                  ) : isPractice ? (
                    <>
                      <button
                        type="button"
                        onClick={() => dismiss(s)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-500 hover:bg-slate-100 cursor-pointer"
                      >
                        Để sau
                      </button>
                      {exam ? (
                        <Link
                          href={`/exams/${exam.id}/take`}
                          onClick={() => onResolved?.(s.id, true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-bold hover:bg-sky-700"
                        >
                          <Play className="w-3.5 h-3.5 fill-white" />
                          Làm ngay: {exam.title.slice(0, 28)}
                          {exam.title.length > 28 ? "…" : ""}
                        </Link>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => dismiss(s)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-500 hover:bg-slate-100 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" /> Bỏ qua
                      </button>
                      <button
                        type="button"
                        onClick={() => accept(s)}
                        disabled={st === "saving"}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-xs font-bold hover:opacity-90 cursor-pointer disabled:opacity-60"
                      >
                        {st === "saving" ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        Đồng ý tạo mục tiêu
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
