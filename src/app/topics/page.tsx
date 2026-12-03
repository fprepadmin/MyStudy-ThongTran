"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Clock,
  FolderKanban,
  Layers,
  Loader2,
  Play,
  Shuffle,
  SlidersHorizontal,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import {
  SCHOOL_SUBJECTS,
  SUBJECTS,
  THPTQG_2027_SUBJECTS,
} from "@/lib/constants";
import { DifficultyLevel, Exam, Question } from "@/types";

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default function TopicsPracticePage() {
  const router = useRouter();
  const { topicBanks, saveExam } = useStudy();

  // Luôn tách riêng theo 1 môn cụ thể — tuyệt đối không gom chung nhiều môn!
  const [activeSubject, setActiveSubject] = useState<string>("Toán");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [drawMode, setDrawMode] = useState<"total" | "by_type">("total");
  const [totalCount, setTotalCount] = useState<number>(10);
  const [mcCount, setMcCount] = useState<number>(8);
  const [tfCount, setTfCount] = useState<number>(2);
  const [saCount, setSaCount] = useState<number>(2);
  const [essayCount, setEssayCount] = useState<number>(0);
  const [difficulty, setDifficulty] = useState<DifficultyLevel | "ALL">("ALL");
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [customTitle, setCustomTitle] = useState<string>("");
  const [creating, setCreating] = useState(false);

  const countBySubject = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of SUBJECTS) map[s] = 0;
    for (const b of topicBanks) {
      map[b.subject] = (map[b.subject] || 0) + 1;
    }
    return map;
  }, [topicBanks]);

  // Nếu môn đang chọn chưa có chủ đề nào nhưng môn khác có, tự nhảy sang môn đầu tiên có dữ liệu
  useEffect(() => {
    if (topicBanks.length === 0) return;
    if ((countBySubject[activeSubject] || 0) === 0) {
      const firstWithData = SUBJECTS.find((s) => (countBySubject[s] || 0) > 0);
      if (firstWithData) {
        setActiveSubject(firstWithData);
        setSelectedIds([]);
      }
    }
  }, [topicBanks.length, countBySubject, activeSubject]);

  function handleSwitchSubject(nextSubject: string) {
    if (nextSubject === activeSubject) return;
    setActiveSubject(nextSubject);
    // Đổi môn -> xóa lựa chọn cũ để không bao giờ gộp chung chủ đề khác môn
    setSelectedIds([]);
  }

  const visibleBanks = useMemo(
    () =>
      topicBanks
        .filter((b) => b.subject === activeSubject)
        .sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || "")),
    [topicBanks, activeSubject]
  );

  // Chỉ lấy chủ đề thuộc ĐÚNG môn đang chọn
  const selectedBanks = useMemo(
    () => visibleBanks.filter((b) => selectedIds.includes(b.id)),
    [visibleBanks, selectedIds]
  );

  const pool = useMemo(() => {
    const all: Question[] = [];
    for (const b of selectedBanks) {
      for (const q of b.questions) {
        if (difficulty === "ALL" || q.difficulty === difficulty) {
          all.push({ ...q, topic: q.topic || b.name });
        }
      }
    }
    return all;
  }, [selectedBanks, difficulty]);

  const poolByType = useMemo(
    () => ({
      multiple_choice: pool.filter((q) => q.type === "multiple_choice"),
      true_false: pool.filter((q) => q.type === "true_false"),
      short_answer: pool.filter((q) => q.type === "short_answer"),
      essay: pool.filter((q) => q.type === "essay"),
    }),
    [pool]
  );

  function toggleBank(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function selectAllVisible() {
    setSelectedIds(visibleBanks.map((b) => b.id));
  }

  async function handleAutoDrawAndStart() {
    if (pool.length === 0) return;
    setCreating(true);
    try {
      let picked: Question[] = [];
      if (drawMode === "total") {
        picked = shuffleArray(pool).slice(0, Math.min(totalCount, pool.length));
      } else {
        picked = [
          ...shuffleArray(poolByType.multiple_choice).slice(0, mcCount),
          ...shuffleArray(poolByType.true_false).slice(0, tfCount),
          ...shuffleArray(poolByType.short_answer).slice(0, saCount),
          ...shuffleArray(poolByType.essay).slice(0, essayCount),
        ];
      }

      if (picked.length === 0) {
        alert("Số lượng câu cần bốc đang là 0. Hãy chọn ít nhất 1 câu!");
        return;
      }

      const normalizedQuestions: Question[] = picked.map((q, idx) => ({
        ...q,
        id: `draw-q-${idx + 1}-${Date.now()}`,
        number: idx + 1,
      }));

      const subjectLabel = activeSubject;

      const defaultTitle =
        selectedBanks.length === 1
          ? `Bốc đề ${subjectLabel}: ${selectedBanks[0].name} (${normalizedQuestions.length} câu)`
          : `Bốc đề ${subjectLabel} (${selectedBanks.length} chủ đề • ${normalizedQuestions.length} câu)`;

      const now = new Date().toISOString();
      const examId = `draw-${Date.now()}`;
      const generatedExam: Exam = {
        id: examId,
        title: customTitle.trim() || defaultTitle,
        description: `Đề bốc tự động từ các chủ đề: ${selectedBanks
          .map((b) => b.name)
          .join(", ")}`,
        category: "CHUYEN_DE",
        subject: subjectLabel,
        durationMinutes: Math.max(5, Number(durationMinutes) || 30),
        tags: selectedBanks.map((b) => b.name).slice(0, 6),
        questions: normalizedQuestions,
        createdAt: now,
        updatedAt: now,
      };

      await saveExam(generatedExam);
      router.push(`/exams/${examId}/take`);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <Layers className="w-7 h-7 text-indigo-600" />
            Luyện theo <span className="text-gradient">Chủ đề & Bốc đề</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Chọn 1 hoặc nhiều chủ đề phân ban bạn đang học, tùy chỉnh số câu / dạng thức và bốc đề ngẫu nhiên vào phòng thi thật ngay!
          </p>
        </div>

        <Link
          href="/manage?tab=topic"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:border-indigo-300 hover:text-indigo-700 transition"
        >
          <FolderKanban className="w-4 h-4 text-indigo-600" />
          Nhập thêm chủ đề (JSON)
        </Link>
      </div>

      {topicBanks.length === 0 ? (
        <div className="rounded-3xl bg-white border border-dashed border-slate-300 p-12 text-center space-y-3">
          <div className="text-4xl">📚</div>
          <h2 className="text-base font-extrabold text-slate-900">
            Chưa có ngân hàng chủ đề nào
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Hãy vào mục <strong>Quản lý đề → Nhập theo chủ đề</strong> để nhập câu hỏi phân ban theo từng chương/chuyên đề, sau đó quay lại đây bốc đề tự động!
          </p>
          <Link
            href="/manage?tab=topic"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
          >
            Nhập chủ đề đầu tiên
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Select Topic Banks — Tách riêng theo từng môn, không gom chung */}
          <section className="lg:col-span-7 space-y-4">
            {/* Thanh chọn môn (tách rõ 4 môn THPTQG 2027 & 4 môn trên trường) */}
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-500">
                  THPTQG 2027:
                </span>
                {THPTQG_2027_SUBJECTS.map((s) => {
                  const active = activeSubject === s;
                  const count = countBySubject[s] || 0;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => handleSwitchSubject(s)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer inline-flex items-center gap-1.5 ${
                        active
                          ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                          : "bg-indigo-50/50 text-indigo-800 border-indigo-200 hover:bg-indigo-100/70"
                      }`}
                    >
                      <span>{s}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-white text-indigo-700"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Môn trên trường:
                </span>
                {SCHOOL_SUBJECTS.map((s) => {
                  const active = activeSubject === s;
                  const count = countBySubject[s] || 0;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => handleSwitchSubject(s)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer inline-flex items-center gap-1.5 ${
                        active
                          ? "bg-slate-800 text-white border-slate-800 shadow-xs"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      <span>{s}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-white text-slate-600"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="text-xs font-extrabold text-slate-700">
                Chủ đề môn <span className="text-indigo-600">{activeSubject}</span> ({visibleBanks.length})
              </div>
              {visibleBanks.length > 0 && (
                <div className="flex items-center gap-2.5 text-xs font-bold">
                  <button
                    type="button"
                    onClick={selectAllVisible}
                    className="text-indigo-600 hover:underline cursor-pointer"
                  >
                    Chọn tất cả môn {activeSubject}
                  </button>
                  {selectedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      Bỏ chọn
                    </button>
                  )}
                </div>
              )}
            </div>

            {visibleBanks.length === 0 ? (
              <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-8 text-center space-y-2.5">
                <p className="text-sm font-bold text-slate-600">
                  Môn {activeSubject} chưa có chủ đề nào.
                </p>
                <Link
                  href="/manage?tab=topic"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100"
                >
                  <FolderKanban className="w-3.5 h-3.5" />
                  Thêm chủ đề môn {activeSubject}
                </Link>
              </div>
            ) : (
            <div className="space-y-3">
              {visibleBanks.map((bank) => {
                const selected = selectedIds.includes(bank.id);
                const mc = bank.questions.filter(
                  (q) => q.type === "multiple_choice"
                ).length;
                const tf = bank.questions.filter(
                  (q) => q.type === "true_false"
                ).length;
                const sa = bank.questions.filter(
                  (q) => q.type === "short_answer"
                ).length;
                const es = bank.questions.filter(
                  (q) => q.type === "essay"
                ).length;

                return (
                  <button
                    key={bank.id}
                    type="button"
                    onClick={() => toggleBank(bank.id)}
                    className={`w-full text-left rounded-2xl p-4 border-2 transition flex items-start gap-3.5 cursor-pointer ${
                      selected
                        ? "bg-indigo-50/70 border-indigo-500 shadow-xs"
                        : "bg-white border-slate-200 hover:border-indigo-300"
                    }`}
                  >
                    <div
                      className={`w-6 h-6 rounded-lg shrink-0 mt-0.5 flex items-center justify-center border transition ${
                        selected
                          ? "bg-indigo-600 border-indigo-600 text-white"
                          : "bg-slate-50 border-slate-300"
                      }`}
                    >
                      {selected && <Check className="w-4 h-4 stroke-[3]" />}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-700 text-[11px] font-bold">
                          {bank.subject}
                        </span>
                        <span className="text-xs font-extrabold text-slate-800">
                          {bank.questions.length} câu
                        </span>
                      </div>
                      <div className="text-sm font-extrabold text-slate-900">
                        {bank.name}
                      </div>
                      {bank.description && (
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                          {bank.description}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-2 mt-2 text-[11px] font-semibold text-slate-500">
                        {mc > 0 && <span>• {mc} Trắc nghiệm</span>}
                        {tf > 0 && <span>• {tf} Đúng/Sai</span>}
                        {sa > 0 && <span>• {sa} Trả lời ngắn</span>}
                        {es > 0 && <span>• {es} Tự luận</span>}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            )}
          </section>

          {/* Right: Auto-Draw Configuration Card */}
          <aside className="lg:col-span-5 rounded-3xl bg-white border border-slate-200 p-6 space-y-5 lg:sticky lg:top-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <SlidersHorizontal className="w-4.5 h-4.5 text-indigo-600" />
                Bốc đề môn {activeSubject}
              </h2>
              <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700">
                Kho khả dụng: {pool.length} câu
              </span>
            </div>

            {/* Draw Mode Switch */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100">
              <button
                type="button"
                onClick={() => setDrawMode("total")}
                className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                  drawMode === "total"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-500"
                }`}
              >
                Bốc theo tổng số câu
              </button>
              <button
                type="button"
                onClick={() => setDrawMode("by_type")}
                className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                  drawMode === "by_type"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-500"
                }`}
              >
                Chọn theo từng dạng
              </button>
            </div>

            {drawMode === "total" ? (
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">
                  Số câu muốn bốc ngẫu nhiên (tối đa {pool.length})
                </label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {[5, 10, 15, 20, 30].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setTotalCount(n)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                        totalCount === n
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-slate-50 text-slate-600 border-slate-200"
                      }`}
                    >
                      {n} câu
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, pool.length)}
                  value={totalCount}
                  onChange={(e) => setTotalCount(Number(e.target.value) || 1)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-bold"
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Trắc nghiệm (có {poolByType.multiple_choice.length})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={poolByType.multiple_choice.length}
                    value={mcCount}
                    onChange={(e) => setMcCount(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Đúng / Sai (có {poolByType.true_false.length})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={poolByType.true_false.length}
                    value={tfCount}
                    onChange={(e) => setTfCount(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Trả lời ngắn (có {poolByType.short_answer.length})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={poolByType.short_answer.length}
                    value={saCount}
                    onChange={(e) => setSaCount(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Tự luận (có {poolByType.essay.length})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={poolByType.essay.length}
                    value={essayCount}
                    onChange={(e) => setEssayCount(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Lọc độ khó
                </label>
                <select
                  value={difficulty}
                  onChange={(e) =>
                    setDifficulty(e.target.value as DifficultyLevel | "ALL")
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                >
                  <option value="ALL">Tất cả độ khó</option>
                  <option value="easy">Dễ (Nhận biết)</option>
                  <option value="medium">Trung bình (Thông hiểu)</option>
                  <option value="hard">Khó (Vận dụng)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-amber-500" />
                  Thời gian (phút)
                </label>
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={durationMinutes}
                  onChange={(e) =>
                    setDurationMinutes(Number(e.target.value) || 30)
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Tên đề bốc (tuỳ chọn)
              </label>
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Để trống sẽ tự đặt tên theo chủ đề..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <button
              type="button"
              onClick={handleAutoDrawAndStart}
              disabled={creating || pool.length === 0}
              className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-extrabold shadow-lg shadow-indigo-500/25 hover:opacity-95 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {creating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Shuffle className="w-4 h-4" />
              )}
              <Play className="w-3.5 h-3.5 fill-white" />
              Bốc đề {activeSubject} &amp; Vào thi ngay
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
