"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  BookOpenCheck,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FilePlus2,
  FolderKanban,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import {
  AI_CONVERSION_PROMPT,
  AI_TOPIC_CONVERSION_PROMPT,
  CATEGORY_MAP,
  EXAM_CATEGORIES,
  EXAM_CATEGORY_GROUPS,
  SCHOOL_SUBJECTS,
  SUBJECTS,
  THPTQG_2027_SUBJECTS,
  isMistakeDrillExam,
} from "@/lib/constants";
import { validateAndNormalizeExamJson } from "@/lib/scoring";
import { Exam, ExamCategory, Question } from "@/types";
import { QuestionEditorCard } from "@/components/questions/QuestionEditorCard";
import { TopicImportPanel } from "@/components/manage/TopicImportPanel";

type ManageGroup = "exams" | "topics" | "ai";

const SAMPLE_IMPORT_JSON = JSON.stringify(
  {
    title: "Đề Thi Thử Vật Lý 12 - Chương Dao Động Cơ",
    description:
      "Đề mẫu JSON để bạn xem cấu trúc và thử chỉnh sửa / chèn ảnh.",
    category: "THI_THU",
    subject: "Vật Lý",
    durationMinutes: 30,
    tags: ["Dao động cơ", "Con lắc lò xo"],
    questions: [
      {
        number: 1,
        type: "multiple_choice",
        topic: "Dao động điều hòa",
        difficulty: "easy",
        content:
          "Một vật dao động điều hòa với phương trình $x = 4\\cos(2\\pi t + \\frac{\\pi}{3})$ (cm). Biên độ dao động của vật là:",
        imageUrl: "",
        imageCaption: "Ảnh đồ thị x-t (nếu có)",
        options: [
          { id: "A", text: "$4\\text{ cm}$" },
          { id: "B", text: "$2\\pi\\text{ cm}$" },
          { id: "C", text: "$8\\text{ cm}$" },
          { id: "D", text: "$2\\text{ cm}$" },
        ],
        correctAnswer: "A",
        explanation:
          "Phương trình dao động điều hòa có dạng $x = A\\cos(\\omega t + \\varphi)$ nên biên độ $A = 4\\text{ cm}$.",
        explanationImageUrl: "",
      },
      {
        number: 2,
        type: "short_answer",
        topic: "Con lắc lò xo",
        difficulty: "medium",
        content:
          "Một con lắc lò xo có độ cứng $k = 100\\text{ N/m}$ và khối lượng $m = 0.25\\text{ kg}$. Tính tần số góc $\\omega$ (rad/s).",
        correctAnswer: "20",
        acceptedAnswers: ["20", "20.0"],
        explanation:
          "Ta có $\\omega = \\sqrt{\\frac{k}{m}} = \\sqrt{\\frac{100}{0.25}} = \\sqrt{400} = 20\\text{ rad/s}$.",
        explanationImageUrl: "",
      },
    ],
  },
  null,
  2
);

function resolveInitialGroup(param: string | null): ManageGroup {
  if (param === "topic" || param === "topics") return "topics";
  if (param === "prompt" || param === "ai") return "ai";
  return "exams";
}

function ManageExamsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get("tab");
  const { exams, attempts, topicBanks, saveExam, deleteExam, serviceStatus } =
    useStudy();

  const [group, setGroup] = useState<ManageGroup>(() =>
    resolveInitialGroup(initialTabParam)
  );

  // ===== GROUP 1: QUẢN LÝ ĐỀ THI (FULL CRUD) =====
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<ExamCategory | "ALL">("ALL");
  const [subjectFilter, setSubjectFilter] = useState<string>("ALL");
  const [showJsonImporter, setShowJsonImporter] = useState<boolean>(
    initialTabParam === "json"
  );
  const [jsonText, setJsonText] = useState("");
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [draftExam, setDraftExam] = useState<Omit<
    Exam,
    "id" | "createdAt" | "updatedAt"
  > | null>(null);
  const [savingExam, setSavingExam] = useState(false);

  // ===== GROUP 3: PROMPT & AI =====
  const [promptType, setPromptType] = useState<"exam" | "topic">("exam");
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [rawDocText, setRawDocText] = useState("");
  const [groqCategory, setGroqCategory] = useState<ExamCategory>("THPTQG");
  const [groqSubject, setGroqSubject] = useState("Toán");
  const [groqDuration, setGroqDuration] = useState(45);
  const [converting, setConverting] = useState(false);
  const [groqError, setGroqError] = useState<string | null>(null);

  const libraryExams = useMemo(
    () => exams.filter((e) => !isMistakeDrillExam(e)),
    [exams]
  );

  const examCountBySubject = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of SUBJECTS) map[s] = 0;
    for (const e of libraryExams) {
      map[e.subject] = (map[e.subject] || 0) + 1;
    }
    return map;
  }, [libraryExams]);

  const filteredExams = useMemo(() => {
    return libraryExams
      .filter((e) => {
        if (catFilter !== "ALL" && e.category !== catFilter) return false;
        if (subjectFilter !== "ALL" && e.subject !== subjectFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            e.title.toLowerCase().includes(q) ||
            e.subject.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || ""));
  }, [libraryExams, catFilter, subjectFilter, search]);

  const groupedExamsBySubject = useMemo(() => {
    const map = new Map<string, Exam[]>();
    for (const e of filteredExams) {
      const list = map.get(e.subject) || [];
      list.push(e);
      map.set(e.subject, list);
    }
    const ordered: { subject: string; isThptqg: boolean; items: Exam[] }[] = [];
    const thptSet = new Set<string>(THPTQG_2027_SUBJECTS);
    for (const s of SUBJECTS) {
      const items = map.get(s);
      if (items && items.length > 0) {
        ordered.push({ subject: s, isThptqg: thptSet.has(s), items });
        map.delete(s);
      }
    }
    for (const [s, items] of map.entries()) {
      ordered.push({ subject: s, isThptqg: false, items });
    }
    return ordered;
  }, [filteredExams]);

  // Create manual blank exam and jump to full editor
  async function handleCreateManualExam(overrideSubject?: string) {
    const chosenSubject =
      overrideSubject || (subjectFilter !== "ALL" ? subjectFilter : "Toán");
    const chosenCategory: ExamCategory =
      catFilter !== "ALL" ? catFilter : "THPTQG";
    const now = new Date().toISOString();
    const id = `exam-${Date.now()}`;
    const blank: Exam = {
      id,
      title: `Đề ${chosenSubject} mới (chưa đặt tên)`,
      description: "",
      category: chosenCategory,
      subject: chosenSubject,
      durationMinutes: 45,
      tags: [],
      questions: [
        {
          id: `q-${Date.now()}`,
          number: 1,
          type: "multiple_choice",
          content: "",
          options: [
            { id: "A", text: "" },
            { id: "B", text: "" },
            { id: "C", text: "" },
            { id: "D", text: "" },
          ],
          correctAnswer: "A",
          explanation: "",
          topic: chosenSubject,
          difficulty: "medium",
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    await saveExam(blank);
    router.push(`/exams/${id}/edit`);
  }

  async function handleDuplicateExam(exam: Exam) {
    const now = new Date().toISOString();
    const copy: Exam = {
      ...JSON.parse(JSON.stringify(exam)),
      id: `exam-${Date.now()}`,
      title: `${exam.title} (Bản sao)`,
      createdAt: now,
      updatedAt: now,
    };
    await saveExam(copy);
  }

  function handleExportJson(exam: Exam) {
    const blob = new Blob([JSON.stringify(exam, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${exam.title.replace(/[^\p{L}\p{N}\-_]+/gu, "_").slice(0, 60)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleParseJson(text: string) {
    setJsonText(text);
    if (!text.trim()) {
      setDraftExam(null);
      setParseErrors([]);
      return;
    }
    const { exam, errors } = validateAndNormalizeExamJson(text);
    setParseErrors(errors);
    setDraftExam(exam);
  }

  function replaceDraftQuestion(qId: string, updatedQ: Question) {
    if (!draftExam) return;
    const updated = {
      ...draftExam,
      questions: draftExam.questions.map((q) => (q.id === qId ? updatedQ : q)),
    };
    setDraftExam(updated);
    setJsonText(JSON.stringify(updated, null, 2));
  }

  function duplicateDraftQuestion(q: Question) {
    if (!draftExam) return;
    const clone: Question = {
      ...JSON.parse(JSON.stringify(q)),
      id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    const idx = draftExam.questions.findIndex((x) => x.id === q.id);
    const nextList = [...draftExam.questions];
    nextList.splice(idx + 1, 0, clone);
    const updated = {
      ...draftExam,
      questions: nextList.map((item, i) => ({ ...item, number: i + 1 })),
    };
    setDraftExam(updated);
    setJsonText(JSON.stringify(updated, null, 2));
  }

  function deleteDraftQuestion(qId: string) {
    if (!draftExam) return;
    const updated = {
      ...draftExam,
      questions: draftExam.questions
        .filter((q) => q.id !== qId)
        .map((item, i) => ({ ...item, number: i + 1 })),
    };
    setDraftExam(updated);
    setJsonText(JSON.stringify(updated, null, 2));
  }

  function addDraftQuestion() {
    if (!draftExam) return;
    const newQ: Question = {
      id: `q-${Date.now()}`,
      number: draftExam.questions.length + 1,
      type: "multiple_choice",
      content: "",
      options: [
        { id: "A", text: "" },
        { id: "B", text: "" },
        { id: "C", text: "" },
        { id: "D", text: "" },
      ],
      correctAnswer: "A",
      explanation: "",
      topic: draftExam.subject,
      difficulty: "medium",
    };
    const updated = {
      ...draftExam,
      questions: [...draftExam.questions, newQ],
    };
    setDraftExam(updated);
    setJsonText(JSON.stringify(updated, null, 2));
  }

  async function handleSaveImportedExam() {
    if (!draftExam) return;
    setSavingExam(true);
    try {
      const now = new Date().toISOString();
      const newExam: Exam = {
        ...draftExam,
        id: `exam-${Date.now()}`,
        createdAt: now,
        updatedAt: now,
      };
      await saveExam(newExam);
      setJsonText("");
      setDraftExam(null);
      setShowJsonImporter(false);
    } finally {
      setSavingExam(false);
    }
  }

  async function handleCopyPrompt() {
    const content =
      promptType === "exam" ? AI_CONVERSION_PROMPT : AI_TOPIC_CONVERSION_PROMPT;
    await navigator.clipboard.writeText(content);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2500);
  }

  async function handleGroqConvertExam() {
    setGroqError(null);
    setConverting(true);
    try {
      const res = await fetch("/api/ai/convert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "exam",
          rawText: rawDocText,
          category: groqCategory,
          subject: groqSubject,
          durationMinutes: groqDuration,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Chuyển đổi thất bại");
      handleParseJson(JSON.stringify(data.exam, null, 2));
      setGroup("exams");
      setShowJsonImporter(true);
    } catch (err) {
      setGroqError(err instanceof Error ? err.message : "Lỗi GroqAI");
    } finally {
      setConverting(false);
    }
  }

  const GROUPS: {
    id: ManageGroup;
    label: string;
    desc: string;
    icon: typeof BookOpenCheck;
  }[] = [
    {
      id: "exams",
      label: `Quản lý Đề thi (${libraryExams.length})`,
      desc: "Tạo mới, nhập JSON, chỉnh sửa câu hỏi & ảnh, nhân bản, xuất hoặc xóa đề",
      icon: BookOpenCheck,
    },
    {
      id: "topics",
      label: `Quản lý Chủ đề (${topicBanks.length})`,
      desc: "Tạo/sửa/xóa chủ đề phân ban, nhập JSON & chỉnh câu hỏi để bốc đề tự động",
      icon: Layers,
    },
    {
      id: "ai",
      label: "Prompt & AI tách đề",
      desc: "Sao chép Prompt chuẩn (Đề thi / Chủ đề) hoặc dùng GroqAI tách văn bản thô",
      icon: Sparkles,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <FolderKanban className="w-7 h-7 text-indigo-600" />
            Quản lý <span className="text-gradient">đề & chủ đề</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Gom gọn thành 3 nhóm chức năng rõ ràng với đầy đủ thêm, sửa, nhân bản, gắn ảnh Cloudinary và xóa.
          </p>
        </div>
        <Link
          href="/exams"
          className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:border-indigo-300 hover:text-indigo-600 transition"
        >
          Sang Kho đề thi →
        </Link>
      </div>

      {/* 3 Clean Grouped Tabs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {GROUPS.map((g) => {
          const Icon = g.icon;
          const active = group === g.id;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => setGroup(g.id)}
              className={`p-4.5 rounded-2xl border text-left transition cursor-pointer ${
                active
                  ? "bg-gradient-to-br from-indigo-600 to-violet-600 text-white border-indigo-600 shadow-md shadow-indigo-500/20"
                  : "bg-white text-slate-700 border-slate-200 hover:border-indigo-300"
              }`}
            >
              <div className="flex items-center gap-2 font-extrabold text-sm">
                <Icon className="w-4.5 h-4.5 shrink-0" />
                <span>{g.label}</span>
              </div>
              <p
                className={`text-xs mt-1.5 leading-relaxed ${
                  active ? "text-indigo-100" : "text-slate-500"
                }`}
              >
                {g.desc}
              </p>
            </button>
          );
        })}
      </div>

      {/* ================= GROUP 1: QUẢN LÝ ĐỀ THI (FULL CRUD) ================= */}
      {group === "exams" && (
        <div className="space-y-5">
          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleCreateManualExam()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 shadow-sm shadow-indigo-500/20 transition cursor-pointer"
              >
                <FilePlus2 className="w-4 h-4" />
                {subjectFilter !== "ALL"
                  ? `Tạo đề ${subjectFilter} thủ công`
                  : "Tạo đề thủ công"}
              </button>
              <button
                type="button"
                onClick={() => setShowJsonImporter((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  showJsonImporter
                    ? "bg-violet-600 text-white border-violet-600"
                    : "bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:text-indigo-700"
                }`}
              >
                {showJsonImporter ? (
                  <>
                    <X className="w-4 h-4" />
                    Đóng khung nhập JSON
                  </>
                ) : (
                  <>
                    <Code2 className="w-4 h-4 text-indigo-600" />
                    Nhập đề bằng JSON
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setGroup("ai")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-violet-50 text-violet-700 text-xs font-bold hover:bg-violet-100 transition cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                Tách đề bằng AI
              </button>
            </div>
          </div>

          {/* Expandable JSON Import + Live QuestionEditorCard */}
          {showJsonImporter && (
            <div className="space-y-5 rounded-3xl bg-white border border-indigo-200 p-5 sm:p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Code2 className="w-4.5 h-4.5 text-indigo-600" />
                  Nhập đề thi từ JSON & Chỉnh sửa trực tiếp
                </h2>
                <button
                  type="button"
                  onClick={() => handleParseJson(SAMPLE_IMPORT_JSON)}
                  className="text-xs font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg transition cursor-pointer"
                >
                  Điền JSON mẫu
                </button>
              </div>

              <textarea
                value={jsonText}
                onChange={(e) => handleParseJson(e.target.value)}
                rows={9}
                placeholder='Dán khối JSON đề thi vào đây... Ví dụ: { "title": "Đề KTCK Toán", "category": "KTCK", ... }'
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 p-4 font-mono text-xs text-slate-800 outline-none focus:bg-white focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
              />

              {parseErrors.length > 0 && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700">
                    <AlertCircle className="w-4 h-4" />
                    Cần sửa lỗi JSON trước khi lưu:
                  </div>
                  <ul className="list-disc pl-5 text-xs text-rose-600 space-y-0.5">
                    {parseErrors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {draftExam && (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-emerald-800">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      <div className="text-xs">
                        <strong className="text-sm block">
                          {draftExam.title}
                        </strong>
                        <span>
                          {draftExam.questions.length} câu • Môn{" "}
                          {draftExam.subject} • {draftExam.durationMinutes}p •{" "}
                          {draftExam.category}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveImportedExam}
                      disabled={savingExam}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition cursor-pointer disabled:opacity-60"
                    >
                      {savingExam ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      Lưu đề vào kho
                    </button>
                  </div>

                  {draftExam.questions.map((q) => (
                    <QuestionEditorCard
                      key={q.id}
                      question={q}
                      folder="mystudy/questions"
                      onChange={(updatedQ) =>
                        replaceDraftQuestion(q.id, updatedQ)
                      }
                      onDuplicate={() => duplicateDraftQuestion(q)}
                      onDelete={
                        draftExam.questions.length > 1
                          ? () => deleteDraftQuestion(q.id)
                          : undefined
                      }
                    />
                  ))}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      onClick={addDraftQuestion}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-50 border border-dashed border-indigo-300 text-indigo-700 text-xs font-bold hover:bg-indigo-50 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Thêm câu hỏi
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveImportedExam}
                      disabled={savingExam}
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      Hoàn tất & Lưu đề thi
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Exam List — Tách rõ theo từng môn & phân loại đề */}
          <section className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 space-y-5">
            {/* Subject Tabs Bar (Tách rõ 4 môn TN THPTQG 2027 & 4 môn trên trường) */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSubjectFilter("ALL")}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer inline-flex items-center gap-1.5 ${
                    subjectFilter === "ALL"
                      ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  Tất cả môn
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] ${
                      subjectFilter === "ALL"
                        ? "bg-white/20 text-white"
                        : "bg-white text-slate-600"
                    }`}
                  >
                    {libraryExams.length}
                  </span>
                </button>

                <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-500 pl-1">
                  THPTQG 2027:
                </span>
                {THPTQG_2027_SUBJECTS.map((s) => {
                  const active = subjectFilter === s;
                  const count = examCountBySubject[s] || 0;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSubjectFilter(s)}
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
                  const active = subjectFilter === s;
                  const count = examCountBySubject[s] || 0;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSubjectFilter(s)}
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

            {/* Search + Category Filter Pills */}
            <div className="space-y-3 pt-1 border-t border-slate-100">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    subjectFilter === "ALL"
                      ? "Tìm đề thi theo tên hoặc môn học..."
                      : `Tìm trong môn ${subjectFilter}...`
                  }
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm outline-none focus:bg-white focus:border-indigo-400"
                />
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCatFilter("ALL")}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                      catFilter === "ALL"
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    Tất cả
                  </button>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-teal-600 pl-1">
                    Loại đề:
                  </span>
                  {EXAM_CATEGORY_GROUPS[0].items.map((c) => {
                    const active = catFilter === c.value;
                    return (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => setCatFilter(c.value)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                          active
                            ? `${c.bg} ${c.color} ${c.border} ring-2 ring-indigo-300/60`
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-500">
                    Kì thi:
                  </span>
                  {EXAM_CATEGORY_GROUPS[1].items.map((c) => {
                    const active = catFilter === c.value;
                    return (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => setCatFilter(c.value)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                          active
                            ? `${c.bg} ${c.color} ${c.border} ring-2 ring-indigo-300/60`
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {groupedExamsBySubject.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <p className="text-sm font-semibold text-slate-500">
                  Chưa có đề nào phù hợp
                  {subjectFilter !== "ALL" ? ` trong môn ${subjectFilter}` : ""}.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCreateManualExam()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
                  >
                    <FilePlus2 className="w-4 h-4" />
                    Tạo đề {subjectFilter !== "ALL" ? subjectFilter : "mới"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowJsonImporter(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 cursor-pointer"
                  >
                    <Code2 className="w-4 h-4" />
                    Nhập đề bằng JSON
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {groupedExamsBySubject.map((grp) => (
                  <div
                    key={grp.subject}
                    className="rounded-2xl border border-slate-200/90 overflow-hidden bg-slate-50/30"
                  >
                    {/* Subject Section Header */}
                    <div className="px-4 py-3 bg-gradient-to-r from-slate-50 to-white border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900">
                          {grp.subject}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            grp.isThptqg
                              ? "bg-indigo-100 text-indigo-700"
                              : "bg-slate-200/80 text-slate-600"
                          }`}
                        >
                          {grp.isThptqg ? "TN THPTQG 2027" : "Môn trên trường"}
                        </span>
                        <span className="text-xs font-bold text-slate-500">
                          • {grp.items.length} đề
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCreateManualExam(grp.subject)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-[11px] font-bold hover:bg-indigo-100 transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Thêm đề {grp.subject}
                      </button>
                    </div>

                    {/* Subject's Exams */}
                    <div className="divide-y divide-slate-100 bg-white px-4">
                      {grp.items.map((exam) => {
                        const cat =
                          CATEGORY_MAP[exam.category] || CATEGORY_MAP.KHAC;
                        const imgCount = exam.questions.filter(
                          (q) => q.imageUrl || q.explanationImageUrl
                        ).length;
                        const countAttempts = attempts.filter(
                          (a) => a.examId === exam.id
                        ).length;

                        return (
                          <div
                            key={exam.id}
                            className="py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${cat.bg} ${cat.color} ${cat.border}`}
                                >
                                  {cat.label}
                                </span>
                                <span className="text-xs text-slate-500">
                                  {exam.questions.length} câu •{" "}
                                  {exam.durationMinutes}p
                                </span>
                                <span className="text-xs text-slate-300">•</span>
                                <span className="text-xs text-slate-500">
                                  {imgCount} câu có ảnh • {countAttempts} lượt
                                  thi
                                </span>
                              </div>
                              <div className="text-sm font-extrabold text-slate-900 truncate">
                                {exam.title}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <Link
                                href={`/exams/${exam.id}/edit`}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 transition"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                Sửa & Tải ảnh
                              </Link>
                              <button
                                type="button"
                                onClick={() => handleDuplicateExam(exam)}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 transition cursor-pointer"
                                title="Nhân bản đề này"
                              >
                                <Copy className="w-3.5 h-3.5" />
                                Nhân bản
                              </button>
                              <button
                                type="button"
                                onClick={() => handleExportJson(exam)}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 transition cursor-pointer"
                                title="Tải file JSON sao lưu"
                              >
                                <Download className="w-3.5 h-3.5" />
                                JSON
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `Bạn có chắc muốn xóa đề "${exam.title}"?`
                                    )
                                  ) {
                                    deleteExam(exam.id);
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold hover:bg-rose-100 transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Xóa
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================= GROUP 2: QUẢN LÝ CHỦ ĐỀ (FULL CRUD) ================= */}
      {group === "topics" && <TopicImportPanel />}

      {/* ================= GROUP 3: PROMPT & AI TÁCH ĐỀ ================= */}
      {group === "ai" && (
        <div className="space-y-6">
          {/* Prompt chuẩn (Đề thi / Chủ đề) */}
          <section className="rounded-3xl bg-white border border-slate-200 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Prompt chuẩn hóa tài liệu sang JSON MyStudy
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Sao chép gửi kèm PDF/Word/ảnh sang Gemini, ChatGPT hoặc Claude, rồi dán JSON vào nhóm Quản lý Đề thi hoặc Quản lý Chủ đề.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setPromptType("exam")}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                      promptType === "exam"
                        ? "bg-white text-indigo-700 shadow-2xs"
                        : "text-slate-500"
                    }`}
                  >
                    Prompt Đề thi
                  </button>
                  <button
                    type="button"
                    onClick={() => setPromptType("topic")}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                      promptType === "topic"
                        ? "bg-white text-indigo-700 shadow-2xs"
                        : "text-slate-500"
                    }`}
                  >
                    Prompt Chủ đề
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    copiedPrompt
                      ? "bg-emerald-600 text-white"
                      : "bg-indigo-600 text-white hover:bg-indigo-700"
                  }`}
                >
                  {copiedPrompt ? (
                    <>
                      <Check className="w-4 h-4" />
                      Đã sao chép!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      Sao chép Prompt
                    </>
                  )}
                </button>
              </div>
            </div>

            <pre className="p-4 rounded-2xl bg-slate-900 text-slate-100 text-xs leading-relaxed overflow-x-auto max-h-96 whitespace-pre-wrap font-mono">
              {promptType === "exam"
                ? AI_CONVERSION_PROMPT
                : AI_TOPIC_CONVERSION_PROMPT}
            </pre>
          </section>

          {/* GroqAI tách đề trực tiếp */}
          <section className="rounded-3xl bg-white border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Wand2 className="w-4.5 h-4.5 text-indigo-600" />
                  GroqAI tách văn bản đề thô sang JSON tự động
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Dán nội dung đề thô vào đây — GroqAI sẽ tự chuyển sang JSON và mở thẳng trình chỉnh sửa câu hỏi để bạn kiểm tra & gắn ảnh.
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                  serviceStatus.groq
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-amber-50 text-amber-700 border border-amber-200"
                }`}
              >
                {serviceStatus.groq ? "GroqAI sẵn sàng" : "Chưa có key"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Phân mục đề
                </label>
                <select
                  value={groqCategory}
                  onChange={(e) =>
                    setGroqCategory(e.target.value as ExamCategory)
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {EXAM_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Môn học
                </label>
                <select
                  value={groqSubject}
                  onChange={(e) => setGroqSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Thời gian (phút)
                </label>
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={groqDuration}
                  onChange={(e) =>
                    setGroqDuration(Number(e.target.value) || 45)
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                />
              </div>
            </div>

            <textarea
              value={rawDocText}
              onChange={(e) => setRawDocText(e.target.value)}
              rows={8}
              placeholder="Dán nội dung đề thi thô vào đây..."
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-800 outline-none focus:bg-white focus:border-indigo-400"
            />

            {groqError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {groqError}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleGroqConvertExam}
                disabled={converting || rawDocText.trim().length < 20}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 transition disabled:opacity-50 cursor-pointer"
              >
                {converting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    GroqAI đang tách đề...
                  </>
                ) : (
                  <>
                    <Wand2 className="w-4 h-4" />
                    Chuyển sang JSON bằng GroqAI
                  </>
                )}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default function ManageExamsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-3xl bg-white border border-slate-200 animate-pulse" />
      }
    >
      <ManageExamsContent />
    </Suspense>
  );
}
