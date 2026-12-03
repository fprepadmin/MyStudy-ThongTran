"use client";

import React, { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Send,
  X,
  ZoomIn,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { CATEGORY_MAP } from "@/lib/constants";
import { DraftAnswers, formatDuration, gradeExam } from "@/lib/scoring";
import { ExamAttempt, Question } from "@/types";
import { MathText } from "@/components/ui/MathText";

export default function TakeExamPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { exams, getAttemptsForExam, saveAttempt } = useStudy();

  const exam = exams.find((e) => e.id === id);

  const [startedAt] = useState(() => new Date().toISOString());
  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    exam ? exam.durationMinutes * 60 : 1800
  );
  const [currentIdx, setCurrentIdx] = useState(0);
  const [draft, setDraft] = useState<DraftAnswers>({
    multipleChoice: {},
    trueFalse: {},
    shortAnswer: {},
    essay: {},
  });
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [zoomImg, setZoomImg] = useState<string | null>(null);
  const hasSubmittedRef = useRef(false);

  // Sync initial timer if exam loads asynchronously
  useEffect(() => {
    if (exam) {
      setSecondsLeft((prev) =>
        prev === 1800 && exam.durationMinutes !== 30
          ? exam.durationMinutes * 60
          : prev
      );
    }
  }, [exam]);

  const handleSubmit = useCallback(async () => {
    if (!exam || hasSubmittedRef.current) return;
    hasSubmittedRef.current = true;
    setSubmitting(true);

    const allowedSeconds = exam.durationMinutes * 60;
    const durationSeconds = Math.max(1, allowedSeconds - secondsLeft);
    const { answers, score, correctCount, topicStats } = gradeExam(
      exam,
      draft,
      flagged
    );

    const prevAttempts = getAttemptsForExam(exam.id);
    const attemptId = `att-${Date.now()}`;
    const newAttempt: ExamAttempt = {
      id: attemptId,
      examId: exam.id,
      examTitle: exam.title,
      examCategory: exam.category,
      examSubject: exam.subject,
      attemptNumber: prevAttempts.length + 1,
      score,
      correctCount,
      totalQuestions: exam.questions.length,
      durationSeconds,
      allowedSeconds,
      answers,
      topicStats,
      startedAt,
      completedAt: new Date().toISOString(),
    };

    try {
      await saveAttempt(newAttempt);
      router.replace(`/exams/${exam.id}/result/${attemptId}`);
    } catch (err) {
      console.error("Submit exam failed:", err);
      hasSubmittedRef.current = false;
      setSubmitting(false);
      alert(
        `Lưu bài thi lên Firestore chưa thành công (${
          err instanceof Error ? err.message : "Lỗi kết nối"
        }). Hãy kiểm tra Firestore Rules đã Publish bản mới nhất chưa rồi bấm Nộp bài lại nhé!`
      );
    }
  }, [
    draft,
    exam,
    flagged,
    getAttemptsForExam,
    router,
    saveAttempt,
    secondsLeft,
    startedAt,
  ]);

  // Real countdown timer
  useEffect(() => {
    if (!exam) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [exam]);

  // Auto submit on timeout
  useEffect(() => {
    if (exam && secondsLeft === 0 && !hasSubmittedRef.current) {
      handleSubmit();
    }
  }, [exam, secondsLeft, handleSubmit]);

  const isQuestionAnswered = useCallback(
    (q: Question) => {
      if (q.type === "multiple_choice") {
        return Boolean(draft.multipleChoice[q.id]);
      }
      if (q.type === "true_false") {
        const tf = draft.trueFalse[q.id] || {};
        return Object.values(tf).some((v) => v === true || v === false);
      }
      if (q.type === "essay") {
        return Boolean((draft.essay[q.id] || "").trim());
      }
      return Boolean((draft.shortAnswer[q.id] || "").trim());
    },
    [draft]
  );

  const answeredCount = useMemo(() => {
    if (!exam) return 0;
    return exam.questions.filter(isQuestionAnswered).length;
  }, [exam, isQuestionAnswered]);

  if (!exam) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="rounded-3xl bg-white border border-slate-200 p-8 text-center space-y-3 max-w-md">
          <p className="font-bold text-slate-800">Không tìm thấy đề thi.</p>
          <Link
            href="/exams"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-indigo-600"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay lại kho đề
          </Link>
        </div>
      </div>
    );
  }

  const currentQuestion = exam.questions[currentIdx];
  const cat = CATEGORY_MAP[exam.category] || CATEGORY_MAP.KHAC;
  const isLowTime = secondsLeft <= 300 && secondsLeft > 60;
  const isCriticalTime = secondsLeft <= 60;

  function toggleFlag(qId: string) {
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(qId)) next.delete(qId);
      else next.add(qId);
      return next;
    });
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Exam Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/exams"
              onClick={(e) => {
                if (
                  !window.confirm(
                    "Thoát phòng thi bây giờ sẽ không lưu kết quả. Bạn chắc chắn chứ?"
                  )
                ) {
                  e.preventDefault();
                }
              }}
              className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 transition shrink-0"
              title="Thoát phòng thi"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border ${cat.bg} ${cat.color} ${cat.border}`}
                >
                  {cat.shortLabel}
                </span>
                <span className="text-xs font-semibold text-slate-500">
                  {exam.subject}
                </span>
              </div>
              <h1 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                {exam.title}
              </h1>
            </div>
          </div>

          {/* Live Countdown Timer */}
          <div className="flex items-center gap-3 shrink-0">
            <div
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-mono text-sm sm:text-base font-extrabold border transition ${
                isCriticalTime
                  ? "bg-rose-50 text-rose-600 border-rose-300 animate-pulse"
                  : isLowTime
                  ? "bg-amber-50 text-amber-700 border-amber-300"
                  : "bg-indigo-50 text-indigo-700 border-indigo-200"
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>{formatDuration(secondsLeft)}</span>
            </div>

            <button
              type="button"
              onClick={() => setShowSubmitModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs sm:text-sm font-bold hover:bg-indigo-700 shadow-sm shadow-indigo-200 transition cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Nộp bài
            </button>
          </div>
        </div>
      </header>

      {/* Main Exam Area */}
      <div className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Question Card */}
        <div className="lg:col-span-8 space-y-4">
          {currentQuestion && (
            <div className="rounded-3xl bg-white border border-slate-200/90 shadow-2xs p-6 sm:p-8 space-y-6">
              {/* Question Header */}
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <span className="px-3 py-1 rounded-xl bg-indigo-600 text-white text-xs font-extrabold">
                    Câu {currentQuestion.number} / {exam.questions.length}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold">
                    {currentQuestion.type === "multiple_choice"
                      ? "Trắc nghiệm 4 phương án"
                      : currentQuestion.type === "true_false"
                      ? "Trắc nghiệm Đúng / Sai"
                      : currentQuestion.type === "essay"
                      ? "Tự luận"
                      : "Trả lời ngắn"}
                  </span>
                  {currentQuestion.topic && (
                    <span className="hidden sm:inline-block px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 text-xs font-semibold">
                      {currentQuestion.topic}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => toggleFlag(currentQuestion.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    flagged.has(currentQuestion.id)
                      ? "bg-amber-50 text-amber-700 border-amber-300"
                      : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <Flag
                    className={`w-3.5 h-3.5 ${
                      flagged.has(currentQuestion.id) ? "fill-amber-500" : ""
                    }`}
                  />
                  {flagged.has(currentQuestion.id) ? "Đã đánh dấu" : "Đánh dấu"}
                </button>
              </div>

              {/* Reading Passage / Ngữ liệu (Tiếng Anh, Ngữ Văn...) */}
              {currentQuestion.passage && (
                <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-4 sm:p-5 space-y-2 max-h-80 overflow-y-auto">
                  {currentQuestion.passageTitle && (
                    <div className="text-xs font-extrabold text-indigo-700 uppercase tracking-wide">
                      {currentQuestion.passageTitle}
                    </div>
                  )}
                  <MathText
                    content={currentQuestion.passage}
                    className="text-sm sm:text-[15px] text-slate-800 leading-relaxed"
                  />
                </div>
              )}

              {/* Question Body */}
              <div className="space-y-4">
                <MathText
                  content={currentQuestion.content}
                  className="text-base sm:text-[17px] text-slate-900 font-medium"
                />

                {currentQuestion.imageUrl && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3 text-center">
                    <button
                      type="button"
                      onClick={() => setZoomImg(currentQuestion.imageUrl!)}
                      className="relative group inline-block cursor-zoom-in"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={currentQuestion.imageUrl}
                        alt={`Hình câu ${currentQuestion.number}`}
                        className="max-h-72 rounded-xl mx-auto object-contain"
                      />
                      <span className="absolute bottom-2 right-2 px-2 py-1 rounded-lg bg-slate-900/70 text-white text-[11px] font-semibold opacity-0 group-hover:opacity-100 transition inline-flex items-center gap-1">
                        <ZoomIn className="w-3 h-3" />
                        Phóng to
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {/* Answer Input Area */}
              {currentQuestion.type === "multiple_choice" && (
                <div className="space-y-3">
                  {(currentQuestion.options || []).map((opt) => {
                    const selected =
                      draft.multipleChoice[currentQuestion.id] === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            multipleChoice: {
                              ...prev.multipleChoice,
                              [currentQuestion.id]: opt.id,
                            },
                          }))
                        }
                        className={`w-full text-left p-4 rounded-2xl border-2 transition flex items-start gap-3.5 cursor-pointer ${
                          selected
                            ? "border-indigo-600 bg-indigo-50/70 shadow-2xs"
                            : "border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50/60"
                        }`}
                      >
                        <span
                          className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center text-sm font-extrabold transition ${
                            selected
                              ? "bg-indigo-600 text-white"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {opt.id}
                        </span>
                        <div className="flex-1 space-y-2 pt-1">
                          <MathText
                            content={opt.text}
                            className="text-sm sm:text-base text-slate-800"
                          />
                          {opt.imageUrl && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={opt.imageUrl}
                              alt={`Hình phương án ${opt.id}`}
                              className="max-h-36 rounded-lg border border-slate-200 bg-white p-1 object-contain"
                            />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {currentQuestion.type === "true_false" && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500 font-medium">
                    Chọn Đúng hoặc Sai cho từng ý a, b, c, d (chấm chuẩn thang điểm THPTQG: 1 ý 10%, 2 ý 25%, 3 ý 50%, 4 ý 100%):
                  </p>
                  {(currentQuestion.statements || []).map((st) => {
                    const currentVal =
                      draft.trueFalse[currentQuestion.id]?.[st.id] ?? null;
                    return (
                      <div
                        key={st.id}
                        className="p-4 rounded-2xl border border-slate-200 bg-slate-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-2.5 flex-1">
                          <span className="font-extrabold text-indigo-700 text-sm uppercase">
                            {st.id})
                          </span>
                          <div className="flex-1 space-y-2">
                            <MathText
                              content={st.text}
                              className="text-sm text-slate-800"
                            />
                            {st.imageUrl && (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={st.imageUrl}
                                alt={`Hình ý ${st.id}`}
                                className="max-h-36 rounded-lg border border-slate-200 bg-white p-1 object-contain"
                              />
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                trueFalse: {
                                  ...prev.trueFalse,
                                  [currentQuestion.id]: {
                                    ...(prev.trueFalse[currentQuestion.id] || {}),
                                    [st.id]: true,
                                  },
                                },
                              }))
                            }
                            className={`px-4 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                              currentVal === true
                                ? "bg-emerald-600 text-white border-emerald-600"
                                : "bg-white text-slate-600 border-slate-200 hover:border-emerald-400"
                            }`}
                          >
                            Đúng
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                trueFalse: {
                                  ...prev.trueFalse,
                                  [currentQuestion.id]: {
                                    ...(prev.trueFalse[currentQuestion.id] || {}),
                                    [st.id]: false,
                                  },
                                },
                              }))
                            }
                            className={`px-4 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                              currentVal === false
                                ? "bg-rose-600 text-white border-rose-600"
                                : "bg-white text-slate-600 border-slate-200 hover:border-rose-400"
                            }`}
                          >
                            Sai
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {currentQuestion.type === "essay" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                    <span>Bài làm tự luận của bạn:</span>
                    <span className="text-indigo-600">
                      {
                        (draft.essay[currentQuestion.id] || "")
                          .trim()
                          .split(/\s+/)
                          .filter(Boolean).length
                      }{" "}
                      từ
                    </span>
                  </div>
                  <textarea
                    rows={10}
                    value={draft.essay[currentQuestion.id] || ""}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        essay: {
                          ...prev.essay,
                          [currentQuestion.id]: e.target.value,
                        },
                      }))
                    }
                    placeholder="Viết bài làm tự luận của bạn vào đây... Sau khi nộp bài, bạn có thể đối chiếu dàn ý biểu điểm và nhờ Lumi AI chấm & góp ý chi tiết!"
                    className="w-full p-4 rounded-2xl border-2 border-slate-200 text-sm sm:text-base text-slate-900 leading-relaxed outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
              )}

              {currentQuestion.type === "short_answer" && (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-600">
                    Nhập đáp án ngắn của bạn (số hoặc cụm từ ngắn):
                  </label>
                  <input
                    type="text"
                    value={draft.shortAnswer[currentQuestion.id] || ""}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        shortAnswer: {
                          ...prev.shortAnswer,
                          [currentQuestion.id]: e.target.value,
                        },
                      }))
                    }
                    placeholder="Ví dụ: 8 hoặc 12.5"
                    className="w-full max-w-sm px-4 py-3 rounded-2xl border-2 border-slate-200 text-base font-bold text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
              )}

              {/* Prev / Next Navigation */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Câu trước
                </button>

                {currentIdx < exam.questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentIdx((i) =>
                        Math.min(exam.questions.length - 1, i + 1)
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
                  >
                    Câu tiếp theo
                    <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowSubmitModal(true)}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Hoàn tất & Nộp bài
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: Question Navigator */}
        <aside className="lg:col-span-4 rounded-3xl bg-white border border-slate-200/90 p-5 sticky top-24 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900">
              Phiếu trả lời
            </h2>
            <span className="text-xs font-bold text-indigo-600">
              {answeredCount}/{exam.questions.length} đã làm
            </span>
          </div>

          {/* Progress bar */}
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-indigo-600 rounded-full transition-all duration-300"
              style={{
                width: `${(answeredCount / Math.max(1, exam.questions.length)) * 100}%`,
              }}
            />
          </div>

          {/* Question Grid */}
          <div className="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-5 gap-2">
            {exam.questions.map((q, idx) => {
              const answered = isQuestionAnswered(q);
              const isFlag = flagged.has(q.id);
              const isCurrent = idx === currentIdx;

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`relative h-10 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                    isCurrent
                      ? "ring-2 ring-indigo-500 ring-offset-1 border-indigo-600 bg-indigo-600 text-white"
                      : answered
                      ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:border-indigo-300"
                  }`}
                >
                  {q.number}
                  {isFlag && (
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 border border-white absolute -top-1 -right-1" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 text-[11px] text-slate-500 font-medium">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-indigo-100 border border-indigo-300" />
              Đã làm
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-slate-100 border border-slate-200" />
              Chưa làm
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              Đánh dấu
            </span>
          </div>
        </aside>
      </div>

      {/* Submit Confirmation Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                {answeredCount < exam.questions.length ? (
                  <AlertTriangle className="w-5 h-5 text-amber-500" />
                ) : (
                  <Send className="w-5 h-5" />
                )}
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Xác nhận nộp bài thi?
                </h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Bạn đã trả lời{" "}
                  <strong className="text-slate-800">
                    {answeredCount}/{exam.questions.length}
                  </strong>{" "}
                  câu hỏi. Thời gian còn lại:{" "}
                  <strong className="text-indigo-600">
                    {formatDuration(secondsLeft)}
                  </strong>
                  . Sau khi nộp bài, bạn sẽ xem được điểm số, giải thích chi tiết từng câu và nhận xét từ Lumi AI!
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 cursor-pointer"
              >
                Làm tiếp
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer disabled:opacity-60"
              >
                {submitting ? "Đang chấm điểm..." : "Nộp bài ngay"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox for Question Image */}
      {zoomImg && (
        <div
          onClick={() => setZoomImg(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setZoomImg(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="w-5 h-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={zoomImg}
            alt="Phóng to hình ảnh"
            className="max-w-full max-h-[90vh] rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
