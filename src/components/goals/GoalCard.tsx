"use client";

import React from "react";
import Link from "next/link";
import {
  Archive,
  CalendarClock,
  CheckCircle2,
  Play,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import {
  GOAL_TYPE_META,
  computeGoalProgress,
  formatDeadline,
  getGoalExamIds,
} from "@/lib/goals";
import { getLocalDateKey } from "@/lib/scoring";
import { StudyGoal } from "@/types";

const STATE_STYLE = {
  done: {
    ring: "border-emerald-200",
    bar: "from-emerald-400 to-teal-500",
    badge: "bg-emerald-100 text-emerald-700",
  },
  active: {
    ring: "border-slate-200",
    bar: "from-indigo-500 to-violet-500",
    badge: "bg-indigo-50 text-indigo-700",
  },
  urgent: {
    ring: "border-amber-300",
    bar: "from-amber-400 to-orange-500",
    badge: "bg-amber-100 text-amber-800",
  },
  overdue: {
    ring: "border-rose-200",
    bar: "from-rose-400 to-rose-500",
    badge: "bg-rose-100 text-rose-700",
  },
  archived: {
    ring: "border-slate-200",
    bar: "from-slate-300 to-slate-400",
    badge: "bg-slate-100 text-slate-500",
  },
} as const;

export function GoalCard({ goal, compact = false }: { goal: StudyGoal; compact?: boolean }) {
  const { attempts, saveGoal, deleteGoal, exams } = useStudy();
  const p = computeGoalProgress(goal, attempts);
  const style = STATE_STYLE[p.state];
  const meta = GOAL_TYPE_META[goal.type];
  const linkedExamIds = getGoalExamIds(goal);
  const linkedExams = linkedExamIds
    .map((id) => exams.find((e) => e.id === id))
    .filter((e): e is NonNullable<typeof e> => Boolean(e));
  const goalCreatedDay = getLocalDateKey(new Date(goal.createdAt));
  const completedExamIdSet = new Set(
    attempts
      .filter(
        (a) =>
          getLocalDateKey(new Date(a.completedAt)) >= goalCreatedDay &&
          linkedExamIds.includes(a.examId)
      )
      .map((a) => a.examId)
  );

  const progressLabel =
    goal.type === "custom"
      ? p.done
        ? "Hoàn thành"
        : "Chưa xong"
      : goal.type === "score_target"
      ? `${p.current.toFixed(1)} / ${p.target} điểm`
      : `${Math.round(p.current)} / ${p.target} ${meta.unit}`;

  return (
    <div className={`rounded-2xl bg-white border ${style.ring} p-4 card-lift`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 mb-1">
            <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${style.badge}`}>
              {p.state === "done"
                ? "✅ Đã đạt"
                : p.state === "overdue"
                ? "⏰ Quá hạn"
                : p.state === "urgent"
                ? "🔥 Sắp hết hạn"
                : p.state === "archived"
                ? "Lưu trữ"
                : `${meta.emoji} ${meta.label}`}
            </span>
            {goal.createdBy === "lumi" && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-violet-50 text-violet-700">
                <Sparkles className="w-2.5 h-2.5" /> Lumi
              </span>
            )}
          </div>
          <div className="text-sm font-bold text-slate-900 leading-snug">{goal.title}</div>
          {!compact && goal.reason && (
            <p className="text-xs text-slate-500 mt-1">{goal.reason}</p>
          )}
        </div>
        <div className="text-right shrink-0">
          <div className="text-lg font-extrabold text-slate-900 leading-none">{p.pct}%</div>
          <div
            className={`text-[11px] font-bold mt-1 inline-flex items-center gap-1 ${
              p.state === "overdue"
                ? "text-rose-600"
                : p.state === "urgent"
                ? "text-amber-600"
                : "text-slate-500"
            }`}
          >
            <CalendarClock className="w-3 h-3" />
            {p.done ? "Xong" : formatDeadline(p.daysLeft)}
          </div>
        </div>
      </div>

      <div className="mt-3 h-2.5 rounded-full bg-slate-100 overflow-hidden">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${style.bar} transition-all duration-700`}
          style={{ width: `${Math.max(p.pct, 3)}%` }}
        />
      </div>

      {/* Linked Exams Chips (gán trực tiếp vào từng đề) */}
      {linkedExams.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {linkedExams.map((ex) => {
            const isDoneEx = completedExamIdSet.has(ex.id);
            return (
              <Link
                key={ex.id}
                href={`/exams/${ex.id}/take`}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition max-w-full ${
                  isDoneEx
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                    : "bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100"
                }`}
              >
                {isDoneEx ? (
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                ) : (
                  <Play className="w-3 h-3 shrink-0 fill-current" />
                )}
                <span className="truncate max-w-[210px]">{ex.title}</span>
              </Link>
            );
          })}
        </div>
      )}

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] font-semibold text-slate-500 flex flex-wrap gap-x-2">
          <span>{progressLabel}</span>
          {goal.subject && <span>• {goal.subject}</span>}
          {goal.topic && <span>• {goal.topic}</span>}
        </div>

        {!compact && (
          <div className="flex items-center gap-1">
            {linkedExams.length === 1 && !p.done && (
              <Link
                href={`/exams/${linkedExams[0].id}/take`}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-bold hover:bg-indigo-700"
              >
                <Play className="w-3 h-3 fill-white" /> Làm đề
              </Link>
            )}
            {goal.status === "active" && !p.done && (
              <button
                type="button"
                onClick={() =>
                  saveGoal({
                    ...goal,
                    status: "completed",
                    completedAt: new Date().toISOString(),
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 cursor-pointer"
                title="Đánh dấu hoàn thành mục tiêu"
              >
                <CheckCircle2 className="w-3 h-3" /> Hoàn thành
              </button>
            )}
            {goal.status !== "archived" && (
              <button
                type="button"
                title="Lưu trữ"
                onClick={() => saveGoal({ ...goal, status: "archived" })}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              title="Xóa mục tiêu"
              onClick={() => {
                if (window.confirm(`Xóa mục tiêu "${goal.title}"?`)) deleteGoal(goal.id);
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
