"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BookMarked,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageCircleQuestion,
  Play,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  StickyNote,
  Trash2,
  Trophy,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { SUBJECTS } from "@/lib/constants";
import { Exam, MistakeNote, Question } from "@/types";
import { MathText } from "@/components/ui/MathText";

function formatCorrectAnswerLabel(q: Question): string {
  if (q.type === "multiple_choice") return `Đáp án ${q.correctAnswer}`;
  if (q.type === "true_false") {
    return (q.statements || [])
      .map((s) => `${s.id}: ${s.isTrue ? "Đúng" : "Sai"}`)
      .join(", ");
  }
  if (q.type === "essay") return "Xem dàn ý & biểu điểm";
  return q.correctAnswer || "";
}

export default function MistakesPage() {
  const router = useRouter();
  const { mistakes, profile, saveMistake, deleteMistake, saveExam } = useStudy();

  const [tab, setTab] = useState<"active" | "mastered" | "all">("active");
  const [subject, setSubject] = useState<string>("ALL");
  const [groupByTopic, setGroupByTopic] = useState<boolean>(false);
  const [search, setSearch] = useState("");
  const [openCards, setOpenCards] = useState<Record<string, boolean>>({});
  const [revealSolution, setRevealSolution] = useState<Record<string, boolean>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savedNoteId, setSavedNoteId] = useState<string | null>(null);
  const [aiExplainMap, setAiExplainMap] = useState<Record<string, string>>({});
  const [loadingAiId, setLoadingAiId] = useState<string | null>(null);
  const [launching, setLaunching] = useState(false);

  const stats = useMemo(() => {
    const active = mistakes.filter((m) => m.status === "active");
    const mastered = mistakes.filter((m) => m.status === "mastered");
    const masteryPct =
      mistakes.length > 0
        ? Math.round((mastered.length / mistakes.length) * 100)
        : 100;

    // Chuyên đề sai nhiều nhất trong các câu đang cần ôn
    const topicCounts: Record<string, number> = {};
    for (const m of active) {
      topicCounts[m.topic] = (topicCounts[m.topic] || 0) + m.wrongCount;
    }
    const topWeakTopic = Object.entries(topicCounts).sort(
      (a, b) => b[1] - a[1]
    )[0];

    // Đếm số lỗi sai theo môn
    const bySubject: Record<string, number> = {};
    for (const m of mistakes) {
      if (tab === "all" || m.status === tab) {
        bySubject[m.subject] = (bySubject[m.subject] || 0) + 1;
      }
    }

    return {
      activeCount: active.length,
      masteredCount: mastered.length,
      totalCount: mistakes.length,
      masteryPct,
      topWeakTopic: topWeakTopic
        ? { name: topWeakTopic[0], count: topWeakTopic[1] }
        : null,
      bySubject,
    };
  }, [mistakes, tab]);

  const filtered = useMemo(() => {
    return mistakes.filter((m) => {
      if (tab !== "all" && m.status !== tab) return false;
      if (subject !== "ALL" && m.subject !== subject) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          m.question.content.toLowerCase().includes(q) ||
          m.topic.toLowerCase().includes(q) ||
          m.examTitle.toLowerCase().includes(q) ||
          (m.personalNote || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [mistakes, tab, subject, search]);

  const groupedByTopic = useMemo(() => {
    const groups: Record<string, MistakeNote[]> = {};
    for (const m of filtered) {
      const key = `${m.subject} • ${m.topic}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(m);
    }
    return Object.entries(groups).sort((a, b) => b[1].length - a[1].length);
  }, [filtered]);

  const activeFiltered = useMemo(
    () => filtered.filter((m) => m.status === "active"),
    [filtered]
  );

  function toggleCard(id: string) {
    setOpenCards((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function expandOrCollapseAll(expand: boolean) {
    const next: Record<string, boolean> = {};
    for (const m of filtered) next[m.id] = expand;
    setOpenCards(next);
  }

  async function handlePracticeMistakes() {
    const pool =
      activeFiltered.length > 0
        ? activeFiltered
        : mistakes.filter((m) => m.status === "active");
    if (pool.length === 0) return;

    setLaunching(true);
    try {
      const picked = pool.slice(0, 40);
      const questions: Question[] = picked.map((m, idx) => ({
        ...m.question,
        // Giữ nguyên m.id để khi nộp bài StudyContext nhận diện đúng 100% lỗi sai tương ứng!
        id: m.id,
        number: idx + 1,
      }));
      const uniqueSubjects = Array.from(new Set(picked.map((m) => m.subject)));
      const examSubject =
        uniqueSubjects.length === 1 ? uniqueSubjects[0] : "Tổng hợp";

      const now = new Date().toISOString();
      // Dùng 1 ID cố định thay vì tạo mới mỗi lần bấm -> không bị nhân bản nhiều đề!
      const examId = "mistake-drill-session";
      const drillExam: Exam = {
        id: examId,
        title: `Ôn tập Sổ tay lỗi sai${
          subject !== "ALL" ? ` - ${subject}` : ""
        } (${questions.length} câu)`,
        description:
          "Đề luyện lại tự động từ Sổ tay lỗi sai. Câu nào làm đúng sẽ tự động chuyển sang Đã nắm vững!",
        category: "CHUYEN_DE",
        subject: examSubject,
        durationMinutes: Math.max(10, Math.min(90, questions.length * 2)),
        tags: ["Sổ tay lỗi sai"],
        questions,
        createdAt: now,
        updatedAt: now,
      };
      await saveExam(drillExam);
      router.push(`/exams/${examId}/take`);
    } finally {
      setLaunching(false);
    }
  }

  async function toggleMastered(note: MistakeNote) {
    const nextStatus = note.status === "active" ? "mastered" : "active";
    const updated: MistakeNote = {
      ...note,
      status: nextStatus,
    };
    if (nextStatus === "mastered") {
      updated.masteredAt = new Date().toISOString();
    } else {
      delete updated.masteredAt;
    }
    await saveMistake(updated);
  }

  async function handleSavePersonalNote(note: MistakeNote) {
    const val = (noteDrafts[note.id] ?? note.personalNote ?? "").trim();
    const updated: MistakeNote = { ...note };
    if (val) updated.personalNote = val;
    else delete updated.personalNote;
    await saveMistake(updated);
    setSavedNoteId(note.id);
    setTimeout(() => setSavedNoteId(null), 2000);
  }

  async function askLumiExplain(note: MistakeNote) {
    setLoadingAiId(note.id);
    try {
      const res = await fetch("/api/ai/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "explain_question",
          profile,
          question: {
            type: note.question.type,
            passage: note.question.passage,
            content: note.question.content,
            correctAnswer: formatCorrectAnswerLabel(note.question),
            userAnswer: note.lastUserAnswer,
            explanation: note.question.explanation,
          },
        }),
      });
      const data = await res.json();
      if (data.reply) {
        setAiExplainMap((prev) => ({ ...prev, [note.id]: data.reply }));
      }
    } finally {
      setLoadingAiId(null);
    }
  }

  function renderMistakeCard(note: MistakeNote) {
    const q = note.question;
    const isOpen = Boolean(openCards[note.id]);
    const showSol = revealSolution[note.id] !== false; // mặc định hiện lời giải khi mở thẻ, có thể ẩn để tự nhớ
    const draftNote = noteDrafts[note.id] ?? note.personalNote ?? "";
    const isMastered = note.status === "mastered";

    return (
      <article
        key={note.id}
        className={`rounded-2xl bg-white border transition-all duration-200 overflow-hidden ${
          isOpen
            ? isMastered
              ? "border-emerald-300 shadow-sm"
              : "border-indigo-300 shadow-sm"
            : isMastered
            ? "border-emerald-200/80 hover:border-emerald-300"
            : "border-slate-200 hover:border-indigo-300"
        }`}
      >
        {/* COMPACT SCANNABLE HEADER */}
        <div
          onClick={() => toggleCard(note.id)}
          className="p-4 sm:px-5 flex items-start justify-between gap-3 cursor-pointer hover:bg-slate-50/60 transition"
        >
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <span
              className={`w-1.5 self-stretch rounded-full shrink-0 ${
                isMastered ? "bg-emerald-500" : "bg-rose-500"
              }`}
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[11px] font-bold">
                  {note.subject}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 text-[11px] font-bold">
                  {note.topic}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 text-[11px] font-extrabold">
                  Sai {note.wrongCount} lần
                </span>
                {isMastered && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-[11px] font-extrabold">
                    Đã nắm vững
                  </span>
                )}
                {q.imageUrl && (
                  <span
                    className="inline-flex items-center gap-0.5 text-[10px] font-bold text-slate-400"
                    title="Câu có hình ảnh"
                  >
                    <ImageIcon className="w-3 h-3" />
                  </span>
                )}
                {note.personalNote && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 text-[10px] font-bold">
                    <StickyNote className="w-2.5 h-2.5" />
                    Ghi chú
                  </span>
                )}
              </div>

              <div className={isOpen ? "" : "line-clamp-2"}>
                <MathText
                  content={q.content}
                  className="text-sm font-semibold text-slate-900"
                />
              </div>

              <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-400">
                <span className="truncate max-w-[260px]">{note.examTitle}</span>
                <span>•</span>
                <span>
                  {new Date(note.lastWrongAt).toLocaleDateString("vi-VN")}
                </span>
              </div>
            </div>
          </div>

          <div
            className="flex items-center gap-1.5 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => toggleMastered(note)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                isMastered
                  ? "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
              }`}
              title={isMastered ? "Đưa lại vào Cần ôn" : "Đánh dấu Đã nắm vững"}
            >
              {isMastered ? (
                <RotateCcw className="w-3.5 h-3.5" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {isMastered ? "Ôn lại" : "Đã nắm"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleCard(note.id)}
              className="p-1.5 rounded-xl bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 transition cursor-pointer"
              aria-label={isOpen ? "Thu gọn" : "Mở xem chi tiết"}
            >
              {isOpen ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* EXPANDED STUDY BODY */}
        {isOpen && (
          <div className="px-4 sm:px-6 pb-5 pt-2 border-t border-slate-100 space-y-4 animate-fade-up">
            {/* Reading Passage if any */}
            {q.passage && (
              <div className="rounded-2xl bg-indigo-50/40 border border-indigo-200/70 p-3.5 space-y-1">
                {q.passageTitle && (
                  <div className="text-[11px] font-extrabold text-indigo-700">
                    {q.passageTitle}
                  </div>
                )}
                <MathText
                  content={q.passage}
                  className="text-xs sm:text-sm text-slate-700"
                />
              </div>
            )}

            {/* Question Image */}
            {q.imageUrl && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={q.imageUrl}
                  alt="Hình đề bài"
                  className="max-h-64 mx-auto rounded-lg object-contain"
                />
              </div>
            )}

            {/* 2-Column Answer Comparison */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-2xl bg-rose-50/80 border border-rose-200 p-3.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-rose-500">
                  Lần gần nhất bạn chọn
                </div>
                <div className="text-sm font-extrabold text-rose-800 mt-0.5">
                  {note.lastUserAnswer}
                </div>
              </div>
              <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200 p-3.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600">
                  Đáp án đúng
                </div>
                <div className="text-sm font-extrabold text-emerald-800 mt-0.5">
                  {formatCorrectAnswerLabel(q)}
                </div>
              </div>
            </div>

            {/* Solution Toggle + Content */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setRevealSolution((prev) => ({
                      ...prev,
                      [note.id]: !showSol,
                    }))
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-600 hover:underline cursor-pointer"
                >
                  {showSol ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      Ẩn lời giải (tự nhẩm lại)
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      Hiện lời giải chi tiết
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => askLumiExplain(note)}
                  disabled={loadingAiId === note.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-50 border border-violet-200 text-violet-700 text-xs font-bold hover:bg-violet-100 transition cursor-pointer"
                >
                  {loadingAiId === note.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <MessageCircleQuestion className="w-3.5 h-3.5" />
                  )}
                  Nhờ Lumi phân tích lỗi sai này
                </button>
              </div>

              {showSol && (
                <div className="rounded-2xl bg-indigo-50/40 border border-indigo-100 p-4 space-y-3">
                  {q.type === "multiple_choice" && q.options && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {q.options.map((o) => (
                        <div
                          key={o.id}
                          className={`p-2.5 rounded-xl border flex items-start gap-2 ${
                            o.id === q.correctAnswer
                              ? "bg-emerald-50 border-emerald-300 font-bold text-emerald-900"
                              : "bg-white border-slate-200 text-slate-700"
                          }`}
                        >
                          <span>{o.id}.</span>
                          <div className="flex-1 space-y-1">
                            <MathText content={o.text} />
                            {o.imageUrl && (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={o.imageUrl}
                                alt={`Ảnh ${o.id}`}
                                className="max-h-24 rounded object-contain"
                              />
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {q.rubric && (
                    <MathText
                      content={q.rubric}
                      className="text-xs sm:text-sm text-slate-700"
                    />
                  )}

                  <MathText
                    content={q.explanation}
                    className="text-xs sm:text-sm text-slate-700"
                  />

                  {q.explanationImageUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={q.explanationImageUrl}
                      alt="Ảnh lời giải"
                      className="max-h-64 mx-auto rounded-xl border border-indigo-200 bg-white p-1.5 object-contain"
                    />
                  )}
                </div>
              )}
            </div>

            {/* Lumi AI Analysis */}
            {aiExplainMap[note.id] && (
              <div className="rounded-2xl bg-violet-50 border border-violet-200 p-4 space-y-1.5">
                <div className="text-xs font-extrabold text-violet-700 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Lumi phân tích lỗi sai này:
                </div>
                <MathText
                  content={aiExplainMap[note.id]}
                  className="text-sm text-slate-800"
                />
              </div>
            )}

            {/* Footer: Personal Reflection Note + Delete */}
            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1">
                <StickyNote className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={draftNote}
                  onChange={(e) =>
                    setNoteDrafts((prev) => ({
                      ...prev,
                      [note.id]: e.target.value,
                    }))
                  }
                  placeholder="Ghi chú rút kinh nghiệm cho lần sau (vd: Nhớ xét điều kiện xác định)..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-400 text-xs outline-none"
                />
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleSavePersonalNote(note)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savedNoteId === note.id ? "Đã lưu!" : "Lưu ghi chú"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm("Xóa câu này khỏi Sổ tay lỗi sai?")) {
                      deleteMistake(note.id);
                    }
                  }}
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                  title="Xóa khỏi sổ tay"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </article>
    );
  }

  return (
    <div className="space-y-6 stagger-children">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <BookMarked className="w-7 h-7 text-rose-500" />
            Sổ tay <span className="text-gradient">lỗi sai</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Nhấn vào từng câu để ôn lại chi tiết, ghi chú rút kinh nghiệm hoặc bốc toàn bộ câu sai để luyện thi thật.
          </p>
        </div>

        {stats.activeCount > 0 && (
          <button
            type="button"
            onClick={handlePracticeMistakes}
            disabled={launching}
            className="btn-shine inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 text-white text-xs sm:text-sm font-extrabold shadow-lg shadow-rose-500/20 hover:opacity-95 transition cursor-pointer disabled:opacity-60"
          >
            {launching ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4 fill-white" />
            )}
            Luyện lại {activeFiltered.length || stats.activeCount} câu sai
          </button>
        )}
      </div>

      {/* 3 Compact Overview Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3.5 card-lift">
          <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {stats.activeCount}
            </div>
            <div className="text-xs font-semibold text-slate-500">
              Câu đang cần ôn lại
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3.5 card-lift">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
                {stats.masteredCount}
              </span>
              <span className="text-xs font-extrabold text-emerald-600 tabular-nums">
                ({stats.masteryPct}%)
              </span>
            </div>
            <div className="text-xs font-semibold text-slate-500">
              Đã vá & nắm vững
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3.5 card-lift">
          <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-slate-900 truncate">
              {stats.topWeakTopic ? stats.topWeakTopic.name : "Chưa có lỗ hổng"}
            </div>
            <div className="text-xs font-semibold text-slate-500">
              {stats.topWeakTopic
                ? `Hay sai nhất (${stats.topWeakTopic.count} lượt)`
                : "Tiếp tục giữ phong độ!"}
            </div>
          </div>
        </div>
      </section>

      {/* Filter & View Controls */}
      <section className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Status segmented pills */}
          <div className="inline-flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
            {(
              [
                { id: "active", label: `Cần ôn (${stats.activeCount})` },
                { id: "mastered", label: `Đã nắm vững (${stats.masteredCount})` },
                { id: "all", label: `Tất cả (${stats.totalCount})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  tab === t.id
                    ? "bg-white text-indigo-700 shadow-2xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Search + Group + Expand/Collapse */}
          <div className="flex flex-wrap items-center gap-2 flex-1 lg:justify-end">
            <div className="relative flex-1 min-w-[200px] lg:max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm nội dung, chuyên đề, ghi chú..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-400 text-xs outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setGroupByTopic((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                groupByTopic
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "bg-slate-50 text-slate-600 border-slate-200 hover:border-indigo-300"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Gom chuyên đề
            </button>

            {filtered.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const anyOpen = filtered.some((m) => openCards[m.id]);
                  expandOrCollapseAll(!anyOpen);
                }}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-600 hover:border-indigo-300 cursor-pointer"
              >
                {filtered.some((m) => openCards[m.id])
                  ? "Thu gọn hết"
                  : "Mở hết"}
              </button>
            )}
          </div>
        </div>

        {/* Subject filter chips */}
        {Object.keys(stats.bySubject).length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setSubject("ALL")}
              className={`px-3 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                subject === "ALL"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300"
              }`}
            >
              Tất cả môn
            </button>
            {SUBJECTS.filter((s) => (stats.bySubject[s] || 0) > 0).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSubject(s)}
                className={`px-3 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                  subject === s
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300"
                }`}
              >
                {s} ({stats.bySubject[s]})
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Mistakes Content */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-white border border-dashed border-slate-300 p-12 text-center space-y-2">
          <div className="text-4xl">{tab === "active" ? "🎉" : "📘"}</div>
          <p className="text-sm font-extrabold text-slate-800">
            {tab === "active"
              ? "Tuyệt vời! Bạn không còn câu lỗi sai nào cần ôn trong mục này."
              : "Chưa có câu nào ở đây."}
          </p>
          <p className="text-xs text-slate-500">
            Mỗi khi bạn nộp bài thi có câu sai, hệ thống sẽ tự động ghi lại vào Sổ tay lỗi sai để bạn ôn tập.
          </p>
        </div>
      ) : groupByTopic ? (
        <div className="space-y-6">
          {groupedByTopic.map(([groupTitle, items]) => (
            <div key={groupTitle} className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-indigo-500" />
                  {groupTitle}
                </h2>
                <span className="text-xs font-bold text-slate-400">
                  {items.length} câu
                </span>
              </div>
              <div className="space-y-2.5">
                {items.map((note) => renderMistakeCard(note))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((note) => renderMistakeCard(note))}
        </div>
      )}
    </div>
  );
}
