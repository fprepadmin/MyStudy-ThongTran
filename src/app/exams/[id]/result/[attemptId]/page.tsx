"use client";

import React, { use, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  RotateCcw,
  Sparkles,
  TrendingUp,
  XCircle,
  MessageCircleQuestion,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { formatMinutesLabel } from "@/lib/scoring";
import { MathText } from "@/components/ui/MathText";
import { LumiMascot } from "@/components/svg/StudyGraphics";
import { ScoreProgressionSvg } from "@/components/svg/AnalyticsCharts";
import { SuggestionCards } from "@/components/lumi/SuggestionCards";
import { buildLumiContext } from "@/lib/lumiContext";
import { LumiSuggestion, Question } from "@/types";

export default function ExamResultPage({
  params,
}: {
  params: Promise<{ id: string; attemptId: string }>;
}) {
  const { id, attemptId } = use(params);
  const {
    exams,
    attempts,
    goals,
    profile,
    getAttemptsForExam,
    updateAttemptFeedback,
  } = useStudy();

  const exam = exams.find((e) => e.id === id);
  const attempt = attempts.find((a) => a.id === attemptId);
  const examAttempts = useMemo(() => getAttemptsForExam(id), [getAttemptsForExam, id]);

  const [filter, setFilter] = useState<"all" | "wrong" | "correct" | "flagged">("all");
  const [aiReview, setAiReview] = useState<string>(attempt?.aiFeedback || "");
  const [aiSuggestions, setAiSuggestions] = useState<LumiSuggestion[]>([]);
  const [loadingAi, setLoadingAi] = useState(false);
  const [questionAiMap, setQuestionAiMap] = useState<Record<string, string>>({});
  const [loadingQuestionId, setLoadingQuestionId] = useState<string | null>(null);
  const confettiFiredRef = useRef(false);

  // Fire confetti for great scores!
  useEffect(() => {
    if (attempt && attempt.score >= 8 && !confettiFiredRef.current) {
      confettiFiredRef.current = true;
      confetti({
        particleCount: 75,
        spread: 68,
        origin: { y: 0.6 },
      });
    }
  }, [attempt]);

  // Auto-generate personalized GroqAI review if not cached yet
  useEffect(() => {
    if (!attempt || !exam || attempt.aiFeedback || loadingAi) return;
    let cancelled = false;

    async function fetchReview() {
      if (!attempt || !exam) return;
      setLoadingAi(true);
      try {
        const prev = examAttempts.find(
          (a) => a.attemptNumber === attempt.attemptNumber - 1
        );
        const wrongQuestions = exam.questions
          .filter((q) => !attempt.answers[q.id]?.isCorrect)
          .map((q) => ({
            number: q.number,
            topic: q.topic,
            content: q.content.slice(0, 120),
          }));

        const res = await fetch("/api/ai/coach", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "exam_review",
            profile,
            context: {
              examId: exam.id,
              examTitle: exam.title,
              examCategory: exam.category,
              examSubject: exam.subject,
              attemptNumber: attempt.attemptNumber,
              score: attempt.score,
              correctCount: attempt.correctCount,
              totalQuestions: attempt.totalQuestions,
              durationSeconds: attempt.durationSeconds,
              allowedSeconds: attempt.allowedSeconds,
              previousScore: prev ? prev.score : null,
              topicStats: attempt.topicStats,
              wrongQuestions,
              lumi: buildLumiContext(profile, exams, attempts, goals),
            },
          }),
        });
        const data = await res.json();
        if (!cancelled && data.reply) {
          setAiReview(data.reply);
          if (Array.isArray(data.suggestions)) {
            setAiSuggestions(data.suggestions);
          }
          await updateAttemptFeedback(attempt.id, data.reply);
        }
      } catch {
        // ignore silently
      } finally {
        if (!cancelled) setLoadingAi(false);
      }
    }

    fetchReview();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt?.id]);

  async function askLumiForQuestion(q: Question) {
    if (!attempt) return;
    setLoadingQuestionId(q.id);
    try {
      const ans = attempt.answers[q.id];
      const userAnswer =
        q.type === "multiple_choice"
          ? ans?.selectedOption || "Chưa chọn"
          : q.type === "short_answer"
          ? ans?.shortAnswer || "Chưa điền"
          : q.type === "essay"
          ? ans?.essayAnswer || "Chưa viết bài tự luận"
          : JSON.stringify(ans?.trueFalseAnswers || {});

      const correctAnswer =
        q.type === "true_false"
          ? (q.statements || [])
              .map((s) => `${s.id}: ${s.isTrue ? "Đúng" : "Sai"}`)
              .join(", ")
          : q.type === "essay"
          ? q.rubric || q.explanation || "Chấm theo tiêu chí tự luận"
          : q.correctAnswer || "";

      const res = await fetch("/api/ai/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "explain_question",
          profile,
          question: {
            type: q.type,
            passage: q.passage,
            content: q.content,
            correctAnswer,
            userAnswer,
            explanation: q.explanation,
          },
        }),
      });
      const data = await res.json();
      if (data.reply) {
        setQuestionAiMap((prev) => ({ ...prev, [q.id]: data.reply }));
      }
    } finally {
      setLoadingQuestionId(null);
    }
  }

  if (!exam || !attempt) {
    return (
      <div className="rounded-3xl bg-white border border-slate-200 p-10 text-center space-y-3">
        <p className="font-bold text-slate-700">
          Không tìm thấy kết quả bài thi này.
        </p>
        <Link
          href="/exams"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-indigo-600"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại kho đề
        </Link>
      </div>
    );
  }

  const prevAttempt = examAttempts.find(
    (a) => a.attemptNumber === attempt.attemptNumber - 1
  );
  const delta = prevAttempt ? attempt.score - prevAttempt.score : null;

  const filteredQuestions = exam.questions.filter((q) => {
    const ans = attempt.answers[q.id];
    if (filter === "wrong") return !ans?.isCorrect;
    if (filter === "correct") return Boolean(ans?.isCorrect);
    if (filter === "flagged") return Boolean(ans?.flagged);
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Top Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/exams"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="w-4 h-4" />
          Kho đề thi
        </Link>

        <div className="flex items-center gap-2.5">
          {exam.questions.length - attempt.correctCount > 0 && (
            <Link
              href="/mistakes"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-100 transition"
            >
              Đã lưu {exam.questions.length - attempt.correctCount} câu sai vào Sổ tay →
            </Link>
          )}
          <Link
            href={`/exams/${exam.id}/take`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Làm lại đề này (Lần {examAttempts.length + 1})
          </Link>
        </div>
      </div>

      {/* Score Hero Summary */}
      <section className="rounded-3xl bg-gradient-to-br from-white via-indigo-50/50 to-emerald-50/40 border border-indigo-100 p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-indigo-100 text-xs font-bold text-indigo-700">
            Hoàn thành Lần {attempt.attemptNumber} • Môn {exam.subject}
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            {exam.title}
          </h1>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <div className="px-5 py-3 rounded-2xl bg-white border border-indigo-200 shadow-2xs">
              <div className="text-[11px] font-bold text-slate-400 uppercase">
                Điểm số
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-extrabold text-indigo-600">
                  {attempt.score.toFixed(2)}
                </span>
                <span className="text-sm font-bold text-slate-400">/10</span>
                {delta !== null && (
                  <span
                    className={`ml-1 text-xs font-extrabold ${
                      delta >= 0 ? "text-emerald-600" : "text-rose-600"
                    }`}
                  >
                    ({delta >= 0 ? "+" : ""}
                    {delta.toFixed(2)})
                  </span>
                )}
              </div>
            </div>

            <div className="px-4 py-3 rounded-2xl bg-white border border-slate-200">
              <div className="text-[11px] font-bold text-slate-400 uppercase">
                Số câu đúng trọn vẹn
              </div>
              <div className="text-xl font-extrabold text-emerald-600">
                {attempt.correctCount}/{attempt.totalQuestions}
              </div>
            </div>

            <div className="px-4 py-3 rounded-2xl bg-white border border-slate-200">
              <div className="text-[11px] font-bold text-slate-400 uppercase">
                Thời gian làm
              </div>
              <div className="text-xl font-extrabold text-slate-800 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-amber-500" />
                {formatMinutesLabel(attempt.durationSeconds)}
              </div>
            </div>
          </div>
        </div>

        {/* Mini Progression Chart across attempts of this exam */}
        <div className="lg:col-span-5 rounded-2xl bg-white/90 border border-slate-200/80 p-4">
          <div className="text-xs font-extrabold text-slate-700 mb-1 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-indigo-600" />
            Tiến bộ qua các lần làm đề này ({examAttempts.length} lần)
          </div>
          <ScoreProgressionSvg
            points={examAttempts.map((a) => ({
              label: `Lần ${a.attemptNumber}`,
              score: a.score,
              date: a.completedAt,
            }))}
          />
        </div>
      </section>

      {/* Personalized Lumi AI Feedback */}
      <section className="rounded-3xl bg-white border border-violet-200/80 shadow-2xs p-6">
        <div className="flex items-start gap-4">
          <div className="shrink-0">
            <LumiMascot
              size={60}
              mood={attempt.score >= 8 ? "cheering" : "happy"}
            />
          </div>
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-violet-600" />
              <h2 className="text-sm font-extrabold text-violet-900">
                Nhận xét cá nhân hóa từ Lumi AI (Groq)
              </h2>
            </div>

            {loadingAi ? (
              <div className="flex items-center gap-2 text-xs text-slate-500 py-2">
                <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
                Lumi đang phân tích bài làm và từng chuyên đề của bạn...
              </div>
            ) : (
              <div className="space-y-3">
                <MathText
                  content={aiReview || "Hoàn thành bài thi rất tốt!"}
                  className="text-sm text-slate-700"
                />
                {aiSuggestions.length > 0 && (
                  <SuggestionCards suggestions={aiSuggestions} />
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Detailed Answer Key & Explanations */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-slate-900">
            Đáp án & Giải thích chi tiết
          </h2>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "all", label: `Tất cả (${exam.questions.length})` },
                {
                  id: "wrong",
                  label: `Câu sai (${
                    exam.questions.length - attempt.correctCount
                  })`,
                },
                { id: "correct", label: `Câu đúng (${attempt.correctCount})` },
                { id: "flagged", label: "Đã đánh dấu" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  filter === f.id
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {filteredQuestions.map((q) => {
            const ans = attempt.answers[q.id];
            const isCorrect = Boolean(ans?.isCorrect);

            return (
              <div
                key={q.id}
                className={`rounded-3xl bg-white border p-5 sm:p-6 space-y-4 ${
                  isCorrect ? "border-emerald-200" : "border-rose-200"
                }`}
              >
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-xl text-xs font-extrabold ${
                        isCorrect
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {isCorrect ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      Câu {q.number}
                    </span>
                    {q.topic && (
                      <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold">
                        {q.topic}
                      </span>
                    )}
                    {q.type === "true_false" && (
                      <span className="text-xs font-bold text-indigo-600">
                        Đạt {Math.round((ans?.earnedRatio || 0) * 100)}% điểm câu
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => askLumiForQuestion(q)}
                    disabled={loadingQuestionId === q.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-50 text-violet-700 border border-violet-200 text-xs font-bold hover:bg-violet-100 transition cursor-pointer"
                  >
                    {loadingQuestionId === q.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <MessageCircleQuestion className="w-3.5 h-3.5" />
                    )}
                    {q.type === "essay"
                      ? "Nhờ Lumi chấm & góp ý bài viết"
                      : "Hỏi Lumi giải thích thêm"}
                  </button>
                </div>

                {/* Reading Passage / Ngữ liệu */}
                {q.passage && (
                  <div className="rounded-2xl border border-indigo-200/70 bg-indigo-50/30 p-4 space-y-1.5">
                    {q.passageTitle && (
                      <div className="text-[11px] font-extrabold text-indigo-700 uppercase">
                        {q.passageTitle}
                      </div>
                    )}
                    <MathText
                      content={q.passage}
                      className="text-xs sm:text-sm text-slate-700"
                    />
                  </div>
                )}

                {/* Question Content & Image */}
                <MathText
                  content={q.content}
                  className="text-sm sm:text-base font-medium text-slate-900"
                />
                {q.imageUrl && (
                  <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={q.imageUrl}
                      alt={`Ảnh câu ${q.number}`}
                      className="max-h-64 mx-auto rounded-lg object-contain"
                    />
                  </div>
                )}

                {/* User vs Correct Answer */}
                {q.type === "multiple_choice" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(q.options || []).map((opt) => {
                      const isRight =
                        opt.id.toUpperCase() ===
                        (q.correctAnswer || "").toUpperCase();
                      const isPicked = ans?.selectedOption === opt.id;
                      return (
                        <div
                          key={opt.id}
                          className={`p-3 rounded-2xl border text-sm flex items-start gap-2.5 ${
                            isRight
                              ? "bg-emerald-50 border-emerald-300 text-emerald-900 font-semibold"
                              : isPicked
                              ? "bg-rose-50 border-rose-300 text-rose-900"
                              : "bg-slate-50/60 border-slate-200 text-slate-600"
                          }`}
                        >
                          <span className="font-extrabold">{opt.id}.</span>
                          <div className="flex-1 space-y-1.5">
                            <MathText content={opt.text} />
                            {opt.imageUrl && (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={opt.imageUrl}
                                alt={`Ảnh phương án ${opt.id}`}
                                className="max-h-32 rounded-lg border border-slate-200 bg-white p-1 object-contain"
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {q.type === "true_false" && (
                  <div className="space-y-2">
                    {(q.statements || []).map((st) => {
                      const picked = ans?.trueFalseAnswers?.[st.id];
                      const ok = picked === st.isTrue;
                      return (
                        <div
                          key={st.id}
                          className={`p-3 rounded-xl border text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2 ${
                            ok
                              ? "bg-emerald-50/70 border-emerald-200"
                              : "bg-rose-50/70 border-rose-200"
                          }`}
                        >
                          <div className="flex items-start gap-2 flex-1">
                            <span className="font-bold uppercase">{st.id})</span>
                            <MathText content={st.text} />
                          </div>
                          <div className="flex items-center gap-2 text-xs font-bold shrink-0">
                            <span className="text-slate-500">
                              Bạn chọn:{" "}
                              {picked === true
                                ? "Đúng"
                                : picked === false
                                ? "Sai"
                                : "Trống"}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-white border text-emerald-700">
                              Đáp án: {st.isTrue ? "Đúng" : "Sai"}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {q.type === "essay" && (
                  <div className="space-y-3">
                    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-1.5">
                      <div className="text-xs font-extrabold text-slate-600 uppercase">
                        Bài viết của bạn
                      </div>
                      <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                        {ans?.essayAnswer?.trim() || "(Bạn chưa viết bài cho câu này)"}
                      </p>
                    </div>
                    {q.rubric && (
                      <div className="rounded-2xl bg-emerald-50/60 border border-emerald-200 p-4 space-y-1.5">
                        <div className="text-xs font-extrabold text-emerald-700 uppercase">
                          Dàn ý & Biểu điểm chấm
                        </div>
                        <MathText
                          content={q.rubric}
                          className="text-sm text-slate-800"
                        />
                      </div>
                    )}
                  </div>
                )}

                {q.type === "short_answer" && (
                  <div className="flex flex-wrap gap-3 text-sm">
                    <div
                      className={`px-4 py-2 rounded-xl border font-bold ${
                        isCorrect
                          ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                          : "bg-rose-50 border-rose-200 text-rose-700"
                      }`}
                    >
                      Bạn điền: {ans?.shortAnswer || "(bỏ trống)"}
                    </div>
                    <div className="px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                      Đáp án đúng: {q.correctAnswer}
                    </div>
                  </div>
                )}

                {/* Detailed Explanation + Explanation Image */}
                <div className="rounded-2xl bg-indigo-50/50 border border-indigo-100 p-4 space-y-3">
                  <div className="text-xs font-extrabold text-indigo-700 uppercase tracking-wide">
                    Lời giải chi tiết
                  </div>
                  <MathText
                    content={q.explanation}
                    className="text-sm text-slate-700"
                  />
                  {q.explanationImageUrl && (
                    <div className="pt-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={q.explanationImageUrl}
                        alt={`Ảnh lời giải câu ${q.number}`}
                        className="max-h-72 mx-auto rounded-xl border border-indigo-200 bg-white p-1.5 object-contain"
                      />
                    </div>
                  )}
                </div>

                {/* On-demand Lumi AI deep explanation */}
                {questionAiMap[q.id] && (
                  <div className="rounded-2xl bg-violet-50 border border-violet-200 p-4 space-y-2">
                    <div className="text-xs font-extrabold text-violet-700 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      Lumi AI giải thích riêng cho bạn:
                    </div>
                    <MathText
                      content={questionAiMap[q.id]}
                      className="text-sm text-slate-800"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
