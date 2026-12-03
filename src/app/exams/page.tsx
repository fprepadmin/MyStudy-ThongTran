"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  Clock,
  FolderKanban,
  History,
  Play,
  Search,
  TrendingUp,
  HelpCircle,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import {
  CATEGORY_MAP,
  EXAM_CATEGORIES,
  EXAM_CATEGORY_GROUPS,
  SUBJECTS,
  isMistakeDrillExam,
} from "@/lib/constants";
import {
  computeGoalProgress,
  formatDeadline,
  getGoalExamIds,
} from "@/lib/goals";
import { ExamCategory, StudyGoal } from "@/types";

export default function ExamsPage() {
  const { exams, attempts, goals } = useStudy();
  const [selectedCategory, setSelectedCategory] = useState<
    ExamCategory | "ALL"
  >("ALL");
  const [selectedSubject, setSelectedSubject] = useState<string>("ALL");
  const [search, setSearch] = useState("");

  // Map examId -> danh sách deadline đang hoạt động được gán vào đề đó
  const examDeadlinesMap = useMemo(() => {
    const map: Record<string, { goal: StudyGoal; daysLeft: number }[]> = {};
    for (const g of goals) {
      if (g.status !== "active") continue;
      const p = computeGoalProgress(g, attempts);
      if (p.done) continue;
      const linked = getGoalExamIds(g);
      for (const id of linked) {
        if (!map[id]) map[id] = [];
        map[id].push({ goal: g, daysLeft: p.daysLeft });
      }
    }
    for (const list of Object.values(map)) {
      list.sort((a, b) => a.daysLeft - b.daysLeft);
    }
    return map;
  }, [goals, attempts]);

  const libraryExams = useMemo(
    () => exams.filter((e) => !isMistakeDrillExam(e)),
    [exams]
  );

  const filteredExams = useMemo(() => {
    const list = libraryExams.filter((e) => {
      if (selectedCategory !== "ALL" && e.category !== selectedCategory) {
        return false;
      }
      if (selectedSubject !== "ALL" && e.subject !== selectedSubject) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          e.title.toLowerCase().includes(q) ||
          (e.description || "").toLowerCase().includes(q) ||
          e.subject.toLowerCase().includes(q) ||
          (e.tags || []).some((t) => t.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
    // Đưa các đề đang có Deadline lên đầu danh sách, cùng mức thì xếp theo thứ tự tạo (trước -> sau)
    return list.sort((a, b) => {
      const da = examDeadlinesMap[a.id]?.[0]?.daysLeft ?? 9999;
      const db = examDeadlinesMap[b.id]?.[0]?.daysLeft ?? 9999;
      if (da !== db) return da - db;
      return (a.createdAt || "").localeCompare(b.createdAt || "");
    });
  }, [libraryExams, search, selectedCategory, selectedSubject, examDeadlinesMap]);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { ALL: libraryExams.length };
    for (const c of EXAM_CATEGORIES) map[c.value] = 0;
    for (const e of libraryExams) map[e.category] = (map[e.category] || 0) + 1;
    return map;
  }, [libraryExams]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Kho <span className="text-gradient">đề thi</span>
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Chọn đề theo phân mục KTGK, KTCK, THPTQG, Thi thử để vào phòng thi thật và theo dõi tiến bộ qua từng lần làm.
          </p>
        </div>
        <Link
          href="/manage"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:border-indigo-300 hover:text-indigo-700 transition"
        >
          <FolderKanban className="w-4 h-4 text-indigo-600" />
          Quản lý & Thêm đề
        </Link>
      </div>

      {/* Category Filter Pills — Tách 2 nhóm Loại đề & Kì thi */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory("ALL")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
              selectedCategory === "ALL"
                ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                : "bg-slate-50 text-slate-600 border-slate-200 hover:border-indigo-300"
            }`}
          >
            Tất cả ({categoryCounts.ALL})
          </button>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-teal-600 pl-1">
            Loại đề:
          </span>
          {EXAM_CATEGORY_GROUPS[0].items.map((cat) => (
            <button
              key={cat.value}
              type="button"
              onClick={() => setSelectedCategory(cat.value)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                selectedCategory === cat.value
                  ? `${cat.bg} ${cat.color} ${cat.border} ring-2 ring-indigo-300`
                  : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300"
              }`}
            >
              {cat.label} ({categoryCounts[cat.value] || 0})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-500">
            Kì thi:
          </span>
          {EXAM_CATEGORY_GROUPS[1].items.map((cat) => (
            <button
              key={cat.value}
              type="button"
              onClick={() => setSelectedCategory(cat.value)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                selectedCategory === cat.value
                  ? `${cat.bg} ${cat.color} ${cat.border} ring-2 ring-indigo-300`
                  : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300"
              }`}
            >
              {cat.label} ({categoryCounts[cat.value] || 0})
            </button>
          ))}
        </div>
      </div>

      {/* Search & Subject Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên đề, môn học, chuyên đề..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <select
          value={selectedSubject}
          onChange={(e) => setSelectedSubject(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-700 outline-none focus:border-indigo-400"
        >
          <option value="ALL">Tất cả môn học</option>
          {SUBJECTS.map((s) => (
            <option key={s} value={s}>
              Môn {s}
            </option>
          ))}
        </select>
      </div>

      {/* Exam Grid */}
      {filteredExams.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center">
          <p className="text-slate-600 font-semibold">
            Chưa có đề thi nào phù hợp với bộ lọc hiện tại.
          </p>
          <Link
            href="/manage?tab=json"
            className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
          >
            <FolderKanban className="w-4 h-4" />
            Vào Quản lý đề để thêm mới
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 stagger-children">
          {filteredExams.map((exam) => {
            const cat = CATEGORY_MAP[exam.category] || CATEGORY_MAP.KHAC;
            const examAttempts = attempts
              .filter((a) => a.examId === exam.id)
              .sort(
                (a, b) =>
                  new Date(a.completedAt).getTime() -
                  new Date(b.completedAt).getTime()
              );
            const latest = examAttempts[examAttempts.length - 1];
            const prev =
              examAttempts.length >= 2
                ? examAttempts[examAttempts.length - 2]
                : null;
            const delta = latest && prev ? latest.score - prev.score : null;
            const best =
              examAttempts.length > 0
                ? Math.max(...examAttempts.map((a) => a.score))
                : null;
            const nearestDeadline = examDeadlinesMap[exam.id]?.[0] || null;

            return (
              <div
                key={exam.id}
                className={`rounded-3xl bg-white border shadow-xs p-5 flex flex-col justify-between gap-4 card-lift ${
                  nearestDeadline
                    ? nearestDeadline.daysLeft <= 1
                      ? "border-rose-300 ring-1 ring-rose-200"
                      : "border-amber-300 ring-1 ring-amber-200/70"
                    : "border-slate-200/90 hover:border-indigo-300"
                }`}
              >
                <div>
                  {/* Deadline Badge gắn trực tiếp trên đề */}
                  {nearestDeadline && (
                    <Link
                      href="/goals"
                      className={`mb-3 px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition ${
                        nearestDeadline.daysLeft < 0
                          ? "bg-rose-50 border-rose-200 text-rose-700"
                          : nearestDeadline.daysLeft <= 1
                          ? "bg-amber-50 border-amber-300 text-amber-800"
                          : "bg-indigo-50 border-indigo-200 text-indigo-700"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {nearestDeadline.goal.title}
                        </span>
                      </span>
                      <span className="shrink-0 px-2 py-0.5 rounded-md bg-white/80 text-[10px] font-extrabold">
                        {formatDeadline(nearestDeadline.daysLeft)}
                      </span>
                    </Link>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${cat.bg} ${cat.color} ${cat.border}`}
                    >
                      {cat.label}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-700">
                      {exam.subject}
                    </span>
                  </div>

                  <h2 className="mt-3 text-base font-extrabold text-slate-900 leading-snug">
                    {exam.title}
                  </h2>
                  {exam.description && (
                    <p className="mt-1.5 text-xs text-slate-500 line-clamp-2">
                      {exam.description}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <HelpCircle className="w-3.5 h-3.5 text-indigo-500" />
                      {exam.questions.length} câu hỏi
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-amber-500" />
                      {exam.durationMinutes} phút
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <History className="w-3.5 h-3.5 text-emerald-500" />
                      Đã làm {examAttempts.length} lần
                    </span>
                  </div>

                  {latest && (
                    <div className="mt-3.5 p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-slate-500">
                          Gần nhất (Lần {latest.attemptNumber}):{" "}
                        </span>
                        <strong className="text-slate-900">
                          {latest.score.toFixed(1)}đ
                        </strong>
                        {delta !== null && (
                          <span
                            className={`ml-1.5 font-bold ${
                              delta >= 0 ? "text-emerald-600" : "text-rose-600"
                            }`}
                          >
                            ({delta >= 0 ? "+" : ""}
                            {delta.toFixed(1)})
                          </span>
                        )}
                      </div>
                      <div className="inline-flex items-center gap-1 font-bold text-indigo-600">
                        <TrendingUp className="w-3.5 h-3.5" />
                        Max {best?.toFixed(1)}đ
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <Link
                    href={`/exams/${exam.id}/take`}
                    className="btn-shine flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-bold hover:opacity-95 transition active:scale-[0.98]"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    {examAttempts.length > 0
                      ? "Làm lại (Thi thật)"
                      : "Bắt đầu thi thật"}
                  </Link>

                  {latest && (
                    <Link
                      href={`/analytics?examId=${exam.id}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold hover:bg-emerald-100 transition"
                    >
                      <History className="w-3.5 h-3.5" />
                      Tiến bộ
                    </Link>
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
