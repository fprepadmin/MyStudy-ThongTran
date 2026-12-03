"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  CalendarClock,
  Check,
  Flag,
  Link2,
  Loader2,
  Plus,
  Sparkles,
  Target,
  Trophy,
  X,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { GoalCard } from "@/components/goals/GoalCard";
import { UpcomingExamCard } from "@/components/goals/UpcomingExamCard";
import { SuggestionCards } from "@/components/lumi/SuggestionCards";
import { MathText } from "@/components/ui/MathText";
import {
  EXAM_CATEGORY_GROUPS,
  SUBJECTS,
  isMistakeDrillExam,
} from "@/lib/constants";
import {
  GOAL_TYPE_META,
  addDaysKey,
  computeGoalProgress,
  matchExamsFromGoalText,
} from "@/lib/goals";
import { buildLumiContext } from "@/lib/lumiContext";
import { ExamCategory, GoalType, LumiSuggestion, StudyGoal } from "@/types";

const QUICK_DEADLINES = [
  { label: "Hôm nay", days: 0 },
  { label: "3 ngày", days: 3 },
  { label: "1 tuần", days: 7 },
  { label: "2 tuần", days: 14 },
];

export default function GoalsPage() {
  const { goals, attempts, exams, profile, saveGoal, serviceStatus } =
    useStudy();
  const [tab, setTab] = useState<"active" | "done" | "archived">("active");
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Create Modal Form State
  const [title, setTitle] = useState("");
  const [reason, setReason] = useState("");
  const [type, setType] = useState<GoalType>("exam_count");
  const [target, setTarget] = useState(3);
  const [deadline, setDeadline] = useState(addDaysKey(7));
  const [subject, setSubject] = useState("");
  const [selectedExamIds, setSelectedExamIds] = useState<string[]>([]);
  const [manualExamOverride, setManualExamOverride] = useState(false);
  const [category, setCategory] = useState<ExamCategory | "">("");
  const [topic, setTopic] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const libraryExams = useMemo(
    () => exams.filter((e) => !isMistakeDrillExam(e)),
    [exams]
  );

  // Tự động nhận diện đề cụ thể từ tên mục tiêu (VD: "Làm đề Toán 2 & 3")
  const autoMatchedExams = useMemo(
    () => matchExamsFromGoalText(title, subject || undefined, libraryExams),
    [title, subject, libraryExams]
  );

  useEffect(() => {
    if (manualExamOverride || type === "custom") return;
    const ids = autoMatchedExams.map((e) => e.id);
    setSelectedExamIds(ids);
    if (ids.length > 0 && type === "exam_count") {
      setTarget(ids.length);
    }
  }, [autoMatchedExams, manualExamOverride, type]);

  // Danh sách đề hiển thị trong picker (lọc theo môn nếu có, đẩy đề đã chọn lên đầu)
  const pickerExams = useMemo(() => {
    const filtered = subject
      ? libraryExams.filter((e) => e.subject === subject)
      : libraryExams;
    const selectedSet = new Set(selectedExamIds);
    return [...filtered].sort((a, b) => {
      const aSel = selectedSet.has(a.id) ? 0 : 1;
      const bSel = selectedSet.has(b.id) ? 0 : 1;
      return aSel - bSel;
    });
  }, [libraryExams, subject, selectedExamIds]);

  function toggleExamSelection(id: string) {
    setManualExamOverride(true);
    setSelectedExamIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      if (type === "exam_count" && next.length > 0) {
        setTarget(next.length);
      }
      return next;
    });
  }

  // Lumi AI Suggestions
  const [lumiLoading, setLumiLoading] = useState(false);
  const [lumiReply, setLumiReply] = useState("");
  const [lumiSuggestions, setLumiSuggestions] = useState<LumiSuggestion[]>([]);

  const grouped = useMemo(() => {
    const active: StudyGoal[] = [];
    const done: StudyGoal[] = [];
    const archived: StudyGoal[] = [];
    for (const g of goals) {
      if (g.status === "archived") archived.push(g);
      else if (computeGoalProgress(g, attempts).done) done.push(g);
      else active.push(g);
    }
    active.sort((a, b) => a.deadline.localeCompare(b.deadline));
    return { active, done, archived };
  }, [attempts, goals]);

  const urgentCount = useMemo(
    () =>
      grouped.active.filter(
        (g) => computeGoalProgress(g, attempts).daysLeft <= 2
      ).length,
    [grouped.active, attempts]
  );

  function resetForm() {
    setTitle("");
    setReason("");
    setType("exam_count");
    setTarget(3);
    setDeadline(addDaysKey(7));
    setSubject("");
    setSelectedExamIds([]);
    setManualExamOverride(false);
    setCategory("");
    setTopic("");
    setSaveError("");
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setSaveError("");
    try {
      const goal: StudyGoal = {
        id: `goal-${Date.now()}`,
        title: title.trim(),
        type,
        target: type === "custom" ? 1 : Math.max(0.5, Number(target) || 1),
        deadline,
        createdAt: new Date().toISOString(),
        createdBy: "user",
        status: "active",
      };
      if (reason.trim()) goal.reason = reason.trim();
      if (subject) goal.subject = subject;
      if (type !== "custom" && selectedExamIds.length > 0) {
        goal.examIds = selectedExamIds;
        if (selectedExamIds.length === 1) {
          goal.examId = selectedExamIds[0];
        }
      }
      if (category) goal.category = category;
      if (topic.trim()) goal.topic = topic.trim();
      await saveGoal(goal);
      resetForm();
      setShowCreateModal(false);
    } catch (err) {
      console.error("saveGoal failed:", err);
      const msg = err instanceof Error ? err.message : String(err);
      setSaveError(
        msg.toLowerCase().includes("permission")
          ? "Chưa cập nhật Firestore Rules (trường examIds). Hãy publish file firestore.rules trên Firebase Console rồi thử lại nhé!"
          : `Không thể lưu mục tiêu: ${msg}`
      );
    } finally {
      setSaving(false);
    }
  }

  async function askLumi() {
    setLumiLoading(true);
    setLumiReply("");
    setLumiSuggestions([]);
    try {
      const prompt = profile.upcomingExam
        ? `Lumi ơi, mình đang chuẩn bị cho kỳ thi gần nhất "${profile.upcomingExam.title}" vào ngày ${profile.upcomingExam.examDate} (các môn: ${profile.upcomingExam.subjects.join(", ")}${profile.upcomingExam.scoreGoal ? `, mục tiêu: ${profile.upcomingExam.scoreGoal}` : ""}). Hãy đề xuất 3 mục tiêu kèm deadline hoàn thành TRƯỚC ngày thi để mình ôn tập thật chắc nhé!`
        : "Lumi ơi, dựa vào dữ liệu học tập của mình, hãy đề xuất 3 mục tiêu có deadline cụ thể trong 1-2 tuần tới để mình có động lực hơn. Giải thích ngắn gọn lý do.";

      const res = await fetch("/api/ai/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "chat",
          profile,
          context: { lumi: buildLumiContext(profile, exams, attempts, goals) },
          messages: [{ role: "user", content: prompt }],
        }),
      });
      const json = await res.json();
      setLumiReply(json.reply || json.error || "");
      setLumiSuggestions(json.suggestions || []);
    } finally {
      setLumiLoading(false);
    }
  }

  const list = grouped[tab];

  return (
    <div className="space-y-6 stagger-children">
      {/* Clean Header + Primary Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Mục tiêu & <span className="text-gradient">Deadline</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Tiến độ tự động cập nhật mỗi khi bạn nộp bài. Bấm tạo mới hoặc để Lumi AI lên mục tiêu bám sát kỳ thi gần nhất.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="btn-shine inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-bold shadow-lg shadow-indigo-500/25 hover:opacity-95 transition cursor-pointer active:scale-[0.98]"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Tạo mục tiêu mới
          </button>

          <button
            type="button"
            onClick={askLumi}
            disabled={lumiLoading || !serviceStatus.groq}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-violet-200 text-violet-700 text-sm font-bold hover:bg-violet-50 transition cursor-pointer disabled:opacity-60"
          >
            {lumiLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4 text-violet-600" />
            )}
            Nhờ Lumi đề xuất
          </button>
        </div>
      </div>

      {/* Upcoming Exam Countdown & Setup Banner */}
      <UpcomingExamCard onAskLumiForExam={askLumi} lumiLoading={lumiLoading} />

      {/* 3 Polished Summary Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="relative overflow-hidden rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3.5 card-lift">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-500 to-violet-500 opacity-80" />
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Flag className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {grouped.active.length}
            </div>
            <div className="text-xs font-semibold text-slate-500">
              Đang thực hiện
            </div>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3.5 card-lift">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 to-teal-500 opacity-80" />
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {grouped.done.length}
            </div>
            <div className="text-xs font-semibold text-slate-500">
              Đã chinh phục
            </div>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3.5 card-lift">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-400 to-orange-500 opacity-80" />
          <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <CalendarClock className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {urgentCount}
            </div>
            <div className="text-xs font-semibold text-slate-500">
              Sắp tới hạn (≤2 ngày)
            </div>
          </div>
        </div>
      </div>

      {/* Lumi Suggestions Drawer when triggered */}
      {(lumiReply || lumiSuggestions.length > 0) && (
        <section className="rounded-3xl border border-violet-200 bg-gradient-to-br from-violet-50 via-white to-indigo-50 p-5 sm:p-6 space-y-3 animate-fade-up">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-violet-800 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-violet-600" />
              Đề xuất từ Lumi AI
            </span>
            <button
              type="button"
              onClick={() => {
                setLumiReply("");
                setLumiSuggestions([]);
              }}
              className="text-xs font-bold text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              Đóng
            </button>
          </div>
          {lumiReply && (
            <MathText content={lumiReply} className="text-sm text-slate-700" />
          )}
          <SuggestionCards suggestions={lumiSuggestions} />
        </section>
      )}

      {/* Full-Width Goals Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-2xl bg-white border border-slate-200 shadow-2xs gap-1">
            {(
              [
                { id: "active", label: `Đang chạy (${grouped.active.length})` },
                { id: "done", label: `Hoàn thành (${grouped.done.length})` },
                { id: "archived", label: `Lưu trữ (${grouped.archived.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  tab === t.id
                    ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {list.length === 0 ? (
          <div className="rounded-3xl bg-white border border-dashed border-slate-300 p-12 text-center space-y-3">
            <div className="text-4xl">🎯</div>
            <p className="text-sm font-bold text-slate-700">
              {tab === "active"
                ? "Chưa có mục tiêu nào đang chạy!"
                : "Chưa có mục tiêu nào trong mục này."}
            </p>
            {tab === "active" && (
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Tạo mục tiêu đầu tiên
                </button>
                <button
                  type="button"
                  onClick={askLumi}
                  disabled={lumiLoading || !serviceStatus.groq}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-50 text-violet-700 text-xs font-bold hover:bg-violet-100 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Nhờ Lumi gợi ý
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 stagger-children">
            {list.map((g) => (
              <GoalCard key={g.id} goal={g} />
            ))}

            {/* Quick Click-to-Create Tile on Active tab */}
            {tab === "active" && (
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="rounded-2xl border-2 border-dashed border-slate-300 hover:border-indigo-400 hover:bg-indigo-50/40 p-6 flex flex-col items-center justify-center gap-2 text-slate-500 hover:text-indigo-700 transition cursor-pointer min-h-[140px]"
              >
                <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Plus className="w-5 h-5" />
                </div>
                <span className="text-sm font-extrabold">
                  Nhấn để thêm mục tiêu mới
                </span>
                <span className="text-xs text-slate-400">
                  Số lượt đề • Mục tiêu điểm • Chuyên đề • Nhiệm vụ tự do
                </span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* ================= SLEEK CREATE GOAL MODAL (PORTAL TO BODY) ================= */}
      {showCreateModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={() => setShowCreateModal(false)}
            className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleCreate}
              className="w-full max-w-lg rounded-3xl bg-white border border-slate-200 shadow-2xl flex flex-col max-h-[88vh] overflow-hidden animate-pop-in"
            >
              {/* Sticky Modal Header */}
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
                    <Target className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      Tạo mục tiêu & Deadline mới
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Tiến độ sẽ tự động cập nhật sau mỗi lần nộp đề
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Modal Body */}
              <div className="px-6 py-5 space-y-4 overflow-y-auto flex-1">
                {/* Visual Goal Type Selector */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-600">
                    Chọn loại mục tiêu
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(GOAL_TYPE_META) as GoalType[]).map((t) => {
                      const meta = GOAL_TYPE_META[t];
                      const active = type === t;
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => {
                            setType(t);
                            setTarget(
                              t === "score_target"
                                ? 8.5
                                : t === "topic_practice"
                                ? 15
                                : t === "custom"
                                ? 1
                                : 3
                            );
                          }}
                          className={`p-3 rounded-2xl border-2 text-left transition flex items-center gap-2.5 cursor-pointer ${
                            active
                              ? "border-indigo-600 bg-indigo-50/70 text-indigo-900"
                              : "border-slate-200 bg-slate-50/50 text-slate-700 hover:border-indigo-300"
                          }`}
                        >
                          <span className="text-xl leading-none">
                            {meta.emoji}
                          </span>
                          <span className="text-xs font-extrabold leading-tight">
                            {meta.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Title */}
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Tên mục tiêu *
                  </label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    autoFocus
                    placeholder="VD: Làm đề Toán 2 & 3"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-indigo-400 text-sm font-semibold outline-none"
                  />
                </div>

                {/* Optional Reason / Note */}
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Lý do / Ghi chú (tuỳ chọn)
                  </label>
                  <input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="VD: Tăng độ làm quen với dạng đề KTCK, nâng điểm trung bình"
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-indigo-400 text-xs font-medium outline-none"
                  />
                </div>

                {/* Target + Deadline */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Chỉ tiêu{" "}
                      {GOAL_TYPE_META[type].unit &&
                        `(${GOAL_TYPE_META[type].unit})`}
                    </label>
                    <input
                      type="number"
                      step={type === "score_target" ? 0.25 : 1}
                      min={0.5}
                      max={type === "score_target" ? 10 : 1000}
                      disabled={type === "custom"}
                      value={type === "custom" ? 1 : target}
                      onChange={(e) => setTarget(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold disabled:opacity-50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Hạn chót (Deadline)
                    </label>
                    <input
                      type="date"
                      value={deadline}
                      min={addDaysKey(0)}
                      onChange={(e) => setDeadline(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold"
                    />
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {QUICK_DEADLINES.map((qd) => (
                        <button
                          key={qd.label}
                          type="button"
                          onClick={() => setDeadline(addDaysKey(qd.days))}
                          className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-indigo-100 hover:text-indigo-700 text-[10px] font-bold text-slate-600 cursor-pointer"
                        >
                          {qd.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Subject + Optional Scope */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Môn học (tuỳ chọn)
                    </label>
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold"
                    >
                      <option value="">Tất cả môn</option>
                      {SUBJECTS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  {type === "topic_practice" ? (
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        Chuyên đề cụ thể
                      </label>
                      <input
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        placeholder="VD: Hàm số, Tích phân..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                      />
                    </div>
                  ) : type !== "custom" ? (
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        Loại đề / Kì thi (tuỳ chọn)
                      </label>
                      <select
                        value={category}
                        onChange={(e) =>
                          setCategory(e.target.value as ExamCategory | "")
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                      >
                        <option value="">Mọi loại đề &amp; kì thi</option>
                        {EXAM_CATEGORY_GROUPS.map((grp) => (
                          <optgroup key={grp.id} label={grp.label}>
                            {grp.items.map((c) => (
                              <option key={c.value} value={c.value}>
                                {c.label}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                        <option value="KHAC">Khác</option>
                      </select>
                    </div>
                  ) : null}
                </div>

                {type !== "custom" && exams.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-slate-600 inline-flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5 text-indigo-500" />
                        Gắn deadline trực tiếp vào đề ({selectedExamIds.length} đã chọn)
                      </label>
                      {selectedExamIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setManualExamOverride(true);
                            setSelectedExamIds([]);
                          }}
                          className="text-[11px] font-bold text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          Bỏ chọn hết
                        </button>
                      )}
                    </div>

                    {autoMatchedExams.length > 0 && (
                      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-[11px] font-bold text-indigo-700">
                        <span className="inline-flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          Tự động khớp {autoMatchedExams.length} đề từ tên mục tiêu
                        </span>
                        {manualExamOverride && (
                          <button
                            type="button"
                            onClick={() => setManualExamOverride(false)}
                            className="px-2 py-0.5 rounded-lg bg-indigo-600 text-white text-[10px] hover:bg-indigo-700 cursor-pointer shrink-0"
                          >
                            Áp dụng lại
                          </button>
                        )}
                      </div>
                    )}

                    <div className="max-h-40 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50/50 divide-y divide-slate-100">
                      {pickerExams.length === 0 ? (
                        <p className="p-3 text-xs text-slate-400 text-center">
                          Không có đề nào thuộc môn {subject}.
                        </p>
                      ) : (
                        pickerExams.map((e) => {
                          const checked = selectedExamIds.includes(e.id);
                          return (
                            <button
                              key={e.id}
                              type="button"
                              onClick={() => toggleExamSelection(e.id)}
                              className={`w-full px-3 py-2 text-left flex items-center gap-2.5 transition cursor-pointer ${
                                checked
                                  ? "bg-indigo-50/90 text-indigo-950"
                                  : "hover:bg-white text-slate-700"
                              }`}
                            >
                              <span
                                className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition ${
                                  checked
                                    ? "bg-indigo-600 border-indigo-600 text-white"
                                    : "bg-white border-slate-300"
                                }`}
                              >
                                {checked && <Check className="w-3 h-3 stroke-[3]" />}
                              </span>
                              <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-600 shrink-0">
                                {e.subject}
                              </span>
                              <span className="text-xs font-semibold truncate">
                                {e.title}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {saveError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                    {saveError}
                  </div>
                )}
              </div>

              {/* Sticky Modal Footer — luôn hiển thị trọn vẹn */}
              <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-100 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving || !title.trim()}
                  className="btn-shine inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-bold hover:opacity-95 transition cursor-pointer disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Target className="w-4 h-4" />
                  )}
                  Tạo mục tiêu
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
}
