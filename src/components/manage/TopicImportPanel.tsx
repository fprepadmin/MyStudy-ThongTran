"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FolderPlus,
  ImagePlus,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Save,
  Shuffle,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import {
  AI_TOPIC_CONVERSION_PROMPT,
  SCHOOL_SUBJECTS,
  SUBJECTS,
  THPTQG_2027_SUBJECTS,
} from "@/lib/constants";
import { validateAndNormalizeTopicBankJson } from "@/lib/scoring";
import { Question, TopicBank } from "@/types";
import { QuestionEditorCard } from "@/components/questions/QuestionEditorCard";

const SAMPLE_TOPIC_JSON = JSON.stringify(
  {
    name: "Chương 1: Ứng dụng đạo hàm & Khảo sát hàm số",
    subject: "Toán",
    description:
      "Ngân hàng câu hỏi phân ban Tự nhiên — dùng để bốc đề luyện tập tự động",
    questions: [
      {
        number: 1,
        type: "multiple_choice",
        topic: "Cực trị hàm số",
        difficulty: "easy",
        content:
          "Cho hàm số $y = x^3 - 3x + 2$. Số điểm cực trị của hàm số là:",
        imageUrl: "",
        imageCaption: "Có thể tải ảnh bảng biến thiên hoặc đồ thị lên tại đây",
        options: [
          { id: "A", text: "$0$" },
          { id: "B", text: "$1$" },
          { id: "C", text: "$2$" },
          { id: "D", text: "$3$" },
        ],
        correctAnswer: "C",
        explanation:
          "Ta có $y' = 3x^2 - 3 = 0 \\Leftrightarrow x = \\pm 1$ (2 nghiệm đơn) nên hàm số có 2 điểm cực trị.",
        explanationImageUrl: "",
      },
      {
        number: 2,
        type: "short_answer",
        topic: "Giá trị lớn nhất - nhỏ nhất",
        difficulty: "medium",
        content:
          "Tìm giá trị lớn nhất của hàm số $y = -x^2 + 4x + 1$ trên đoạn $[0; 3]$.",
        correctAnswer: "5",
        acceptedAnswers: ["5", "5.0"],
        explanation:
          "Đỉnh parabol có hoành độ $x = 2 \\in [0; 3]$, giá trị lớn nhất là $y(2) = 5$.",
        explanationImageUrl: "",
      },
    ],
  },
  null,
  2
);

export function TopicImportPanel() {
  const { topicBanks, saveTopicBank, deleteTopicBank, serviceStatus } =
    useStudy();

  // Subject Filter (Tách quản lý chủ đề theo từng môn)
  const [subjectFilter, setSubjectFilter] = useState<string>("ALL");

  // Step 1: Create & Select Topic
  const [newName, setNewName] = useState("");
  const [newSubject, setNewSubject] = useState("Toán");
  const [newDesc, setNewDesc] = useState("");
  const [creatingTopic, setCreatingTopic] = useState(false);
  const [selectedBankId, setSelectedBankId] = useState<string>("");
  const [editingSavedImages, setEditingSavedImages] = useState(false);

  const topicCountBySubject = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of SUBJECTS) map[s] = 0;
    for (const b of topicBanks) {
      map[b.subject] = (map[b.subject] || 0) + 1;
    }
    return map;
  }, [topicBanks]);

  const filteredTopicBanks = useMemo(() => {
    const list =
      subjectFilter === "ALL"
        ? topicBanks
        : topicBanks.filter((b) => b.subject === subjectFilter);
    return [...list].sort((a, b) =>
      (a.createdAt || "").localeCompare(b.createdAt || "")
    );
  }, [topicBanks, subjectFilter]);

  const groupedTopicBanks = useMemo(() => {
    const map = new Map<string, TopicBank[]>();
    for (const b of filteredTopicBanks) {
      const list = map.get(b.subject) || [];
      list.push(b);
      map.set(b.subject, list);
    }
    const ordered: { subject: string; isThptqg: boolean; items: TopicBank[] }[] =
      [];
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
  }, [filteredTopicBanks]);

  function handleSelectSubjectTab(subj: string) {
    setSubjectFilter(subj);
    if (subj !== "ALL") {
      setNewSubject(subj);
    }
  }
  // Inline edit Topic Bank metadata (Update CRUD)
  const [editingMetaId, setEditingMetaId] = useState<string | null>(null);
  const [editMetaName, setEditMetaName] = useState("");
  const [editMetaSubject, setEditMetaSubject] = useState("Toán");
  const [editMetaDesc, setEditMetaDesc] = useState("");

  // Step 2: Import JSON into selected Topic
  const [jsonText, setJsonText] = useState("");
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [draftBank, setDraftBank] = useState<{
    name: string;
    subject: string;
    description: string;
    questions: Question[];
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);

  // GroqAI auto-convert raw topic handout
  const [showAiBox, setShowAiBox] = useState(false);
  const [rawTopicText, setRawTopicText] = useState("");
  const [convertingAi, setConvertingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const selectedBank = useMemo(
    () => topicBanks.find((b) => b.id === selectedBankId) || null,
    [topicBanks, selectedBankId]
  );

  async function handleCreateTopic(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreatingTopic(true);
    try {
      const now = new Date().toISOString();
      const id = `topic-${Date.now()}`;
      const bank: TopicBank = {
        id,
        name: newName.trim(),
        subject: newSubject,
        description: newDesc.trim(),
        questions: [],
        createdAt: now,
        updatedAt: now,
      };
      await saveTopicBank(bank);
      setSelectedBankId(id);
      setNewName("");
      setNewDesc("");
      setSavedToast(`Đã tạo chủ đề "${bank.name}" — giờ bạn có thể nhập JSON bên dưới!`);
      setTimeout(() => setSavedToast(null), 3500);
    } finally {
      setCreatingTopic(false);
    }
  }

  function handleParse(text: string) {
    setJsonText(text);
    if (!text.trim()) {
      setDraftBank(null);
      setParseErrors([]);
      return;
    }
    const { bank, errors } = validateAndNormalizeTopicBankJson(text, {
      name: selectedBank?.name,
      subject: selectedBank?.subject,
    });
    setParseErrors(errors);
    setDraftBank(bank);
  }

  function replaceDraftQuestion(qId: string, updatedQ: Question) {
    if (!draftBank) return;
    const updated = {
      ...draftBank,
      questions: draftBank.questions.map((q) => (q.id === qId ? updatedQ : q)),
    };
    setDraftBank(updated);
    setJsonText(JSON.stringify(updated, null, 2));
  }

  function duplicateDraftQuestion(q: Question) {
    if (!draftBank) return;
    const clone: Question = {
      ...JSON.parse(JSON.stringify(q)),
      id: `tq-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    const idx = draftBank.questions.findIndex((x) => x.id === q.id);
    const nextList = [...draftBank.questions];
    nextList.splice(idx + 1, 0, clone);
    const updated = {
      ...draftBank,
      questions: nextList.map((item, i) => ({ ...item, number: i + 1 })),
    };
    setDraftBank(updated);
    setJsonText(JSON.stringify(updated, null, 2));
  }

  function deleteDraftQuestion(qId: string) {
    if (!draftBank) return;
    const updated = {
      ...draftBank,
      questions: draftBank.questions
        .filter((q) => q.id !== qId)
        .map((item, i) => ({ ...item, number: i + 1 })),
    };
    setDraftBank(updated);
    setJsonText(JSON.stringify(updated, null, 2));
  }

  async function replaceSavedQuestion(
    bank: TopicBank,
    qId: string,
    updatedQ: Question
  ) {
    await saveTopicBank({
      ...bank,
      questions: bank.questions.map((q) => (q.id === qId ? updatedQ : q)),
      updatedAt: new Date().toISOString(),
    });
  }

  async function deleteSavedQuestion(bank: TopicBank, qId: string) {
    await saveTopicBank({
      ...bank,
      questions: bank.questions
        .filter((q) => q.id !== qId)
        .map((item, i) => ({ ...item, number: i + 1 })),
      updatedAt: new Date().toISOString(),
    });
  }

  async function addManualQuestionToBank(bank: TopicBank) {
    const newQ: Question = {
      id: `tq-${Date.now()}`,
      number: bank.questions.length + 1,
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
      topic: bank.name,
      difficulty: "medium",
    };
    await saveTopicBank({
      ...bank,
      questions: [...bank.questions, newQ],
      updatedAt: new Date().toISOString(),
    });
  }

  async function duplicateSavedQuestion(bank: TopicBank, q: Question) {
    const clone: Question = {
      ...JSON.parse(JSON.stringify(q)),
      id: `tq-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    const idx = bank.questions.findIndex((x) => x.id === q.id);
    const next = [...bank.questions];
    next.splice(idx + 1, 0, clone);
    await saveTopicBank({
      ...bank,
      questions: next.map((item, i) => ({ ...item, number: i + 1 })),
      updatedAt: new Date().toISOString(),
    });
  }

  async function handleSaveTopicMeta(bank: TopicBank) {
    if (!editMetaName.trim()) return;
    await saveTopicBank({
      ...bank,
      name: editMetaName.trim(),
      subject: editMetaSubject,
      description: editMetaDesc.trim(),
      updatedAt: new Date().toISOString(),
    });
    setEditingMetaId(null);
    setSavedToast(`Đã cập nhật thông tin chủ đề "${editMetaName.trim()}"!`);
    setTimeout(() => setSavedToast(null), 3000);
  }

  async function handleSaveImportedQuestions() {
    if (!draftBank) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      if (selectedBank) {
        const mergedQuestions = [
          ...selectedBank.questions,
          ...draftBank.questions.map((q) => ({
            ...q,
            topic:
              !q.topic || q.topic === "Tổng hợp" ? selectedBank.name : q.topic,
          })),
        ].map((q, idx) => ({ ...q, number: idx + 1 }));

        await saveTopicBank({
          ...selectedBank,
          questions: mergedQuestions,
          updatedAt: now,
        });
        setSavedToast(
          `Đã thêm ${draftBank.questions.length} câu vào chủ đề "${selectedBank.name}"!`
        );
      } else {
        const id = `topic-${Date.now()}`;
        await saveTopicBank({
          id,
          name: draftBank.name,
          subject: draftBank.subject,
          description: draftBank.description,
          questions: draftBank.questions,
          createdAt: now,
          updatedAt: now,
        });
        setSelectedBankId(id);
        setSavedToast(
          `Đã tạo chủ đề "${draftBank.name}" với ${draftBank.questions.length} câu!`
        );
      }

      setJsonText("");
      setDraftBank(null);
      setTimeout(() => setSavedToast(null), 4000);
    } finally {
      setSaving(false);
    }
  }

  async function handleAiConvertTopic() {
    setAiError(null);
    setConvertingAi(true);
    try {
      const res = await fetch("/api/ai/convert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "topic",
          rawText: rawTopicText,
          topicName: selectedBank?.name || newName,
          subject: selectedBank?.subject || newSubject,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Chuyển đổi thất bại");
      handleParse(JSON.stringify(data.bank, null, 2));
      setShowAiBox(false);
      setRawTopicText("");
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Lỗi GroqAI");
    } finally {
      setConvertingAi(false);
    }
  }

  async function handleCopyPrompt() {
    await navigator.clipboard.writeText(AI_TOPIC_CONVERSION_PROMPT);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2500);
  }

  function handleExportBank(bank: TopicBank) {
    const blob = new Blob([JSON.stringify(bank, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chude_${bank.name.replace(/[^\p{L}\p{N}\-_]+/gu, "_").slice(0, 50)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {savedToast && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-bold text-emerald-700 flex items-center gap-2 animate-fade-up">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedToast}</span>
        </div>
      )}

      {/* ================= THANH TÁCH CHỦ ĐỀ THEO MÔN ================= */}
      <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSelectSubjectTab("ALL")}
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
              {topicBanks.length}
            </span>
          </button>

          <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-500 pl-1">
            THPTQG 2027:
          </span>
          {THPTQG_2027_SUBJECTS.map((s) => {
            const active = subjectFilter === s;
            const count = topicCountBySubject[s] || 0;
            return (
              <button
                key={s}
                type="button"
                onClick={() => handleSelectSubjectTab(s)}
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
            const count = topicCountBySubject[s] || 0;
            return (
              <button
                key={s}
                type="button"
                onClick={() => handleSelectSubjectTab(s)}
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

      {/* ================= BƯỚC 1: TẠO & CHỌN CHỦ ĐỀ ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Form tạo chủ đề mới */}
        <form
          onSubmit={handleCreateTopic}
          className="lg:col-span-5 rounded-3xl bg-white border border-slate-200 p-5 space-y-3.5"
        >
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-extrabold flex items-center justify-center">
              1
            </span>
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <FolderPlus className="w-4 h-4 text-indigo-600" />
              Tạo chủ đề mới
            </h2>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Tên chủ đề / Chương học
            </label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="VD: Chương 1 - Hàm số & Đạo hàm"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-400 text-sm outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Môn học
              </label>
              <select
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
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
                Mô tả (tuỳ chọn)
              </label>
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Phân ban Tự nhiên..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={creatingTopic || !newName.trim()}
            className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {creatingTopic ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FolderPlus className="w-3.5 h-3.5" />
            )}
            Tạo chủ đề & Chọn ngay
          </button>
        </form>

        {/* Danh sách chủ đề để chọn — Tách theo từng môn */}
        <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200 p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-indigo-600" />
              {subjectFilter === "ALL"
                ? `Chủ đề theo từng môn (${filteredTopicBanks.length})`
                : `Chủ đề môn ${subjectFilter} (${filteredTopicBanks.length})`}
            </h2>
            <Link
              href="/topics"
              className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Bốc đề tự động →
            </Link>
          </div>

          {groupedTopicBanks.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              {subjectFilter === "ALL"
                ? "Chưa có chủ đề nào. Tạo chủ đề đầu tiên ở khung bên trái nhé!"
                : `Chưa có chủ đề nào cho môn ${subjectFilter}. Tạo ngay ở khung bên trái nhé!`}
            </p>
          ) : (
            <div className="space-y-3.5 max-h-80 overflow-y-auto pr-1">
              {groupedTopicBanks.map((grp) => (
                <div key={grp.subject} className="space-y-2">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-extrabold text-slate-800">
                        {grp.subject}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold ${
                          grp.isThptqg
                            ? "bg-indigo-100 text-indigo-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {grp.isThptqg ? "THPTQG" : "Trên trường"}
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-slate-400">
                      {grp.items.length} chủ đề •{" "}
                      {grp.items.reduce((s, b) => s + b.questions.length, 0)}{" "}
                      câu
                    </span>
                  </div>

                  <div className="space-y-2">
                    {grp.items.map((bank) => {
                      const active = selectedBankId === bank.id;
                      return (
                        <div
                          key={bank.id}
                          onClick={() => {
                            setSelectedBankId(bank.id);
                            setEditingSavedImages(false);
                          }}
                          className={`p-3 rounded-2xl border-2 transition flex items-center justify-between gap-3 cursor-pointer ${
                            active
                              ? "border-indigo-500 bg-indigo-50/70"
                              : "border-slate-200 hover:border-indigo-300 bg-slate-50/40"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-700 text-[10px] font-bold">
                                {bank.subject}
                              </span>
                              <span className="text-xs font-bold text-slate-700">
                                {bank.questions.length} câu
                              </span>
                            </div>
                            <div className="text-sm font-extrabold text-slate-900 truncate mt-0.5">
                              {bank.name}
                            </div>
                          </div>

                          <div
                            className="flex items-center gap-1.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedBankId(bank.id);
                                setEditingSavedImages((v) =>
                                  selectedBankId === bank.id ? !v : true
                                );
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-indigo-700 hover:border-indigo-300 cursor-pointer"
                              title="Quản lý câu hỏi & tải ảnh trong chủ đề"
                            >
                              <ImagePlus className="w-3.5 h-3.5" />
                              Câu hỏi ({bank.questions.length})
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMetaId(bank.id);
                                setEditMetaName(bank.name);
                                setEditMetaSubject(bank.subject);
                                setEditMetaDesc(bank.description || "");
                              }}
                              className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-indigo-600 cursor-pointer"
                              title="Sửa tên / môn chủ đề"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExportBank(bank)}
                              className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-indigo-600 cursor-pointer"
                              title="Xuất JSON"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Xóa ngân hàng chủ đề "${bank.name}"?`
                                  )
                                ) {
                                  deleteTopicBank(bank.id);
                                  if (selectedBankId === bank.id) {
                                    setSelectedBankId("");
                                  }
                                }
                              }}
                              className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-rose-600 cursor-pointer"
                              title="Xóa chủ đề"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
        </div>
      </div>

      {/* Form sửa thông tin chủ đề (Update metadata CRUD) */}
      {editingMetaId &&
        (() => {
          const targetBank = topicBanks.find((b) => b.id === editingMetaId);
          if (!targetBank) return null;
          return (
            <div className="rounded-3xl bg-white border border-indigo-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-indigo-900">
                  Chỉnh sửa thông tin chủ đề
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingMetaId(null)}
                  className="text-xs font-bold text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  Hủy
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={editMetaName}
                  onChange={(e) => setEditMetaName(e.target.value)}
                  placeholder="Tên chủ đề"
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                />
                <select
                  value={editMetaSubject}
                  onChange={(e) => setEditMetaSubject(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={editMetaDesc}
                  onChange={(e) => setEditMetaDesc(e.target.value)}
                  placeholder="Mô tả ngắn"
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => handleSaveTopicMeta(targetBank)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Lưu thay đổi
                </button>
              </div>
            </div>
          );
        })()}

      {/* Chế độ chỉnh sửa câu hỏi & ảnh trong chủ đề (Full Question CRUD) */}
      {selectedBank && editingSavedImages && (
        <div className="rounded-3xl bg-white border border-indigo-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-indigo-900 flex items-center gap-2">
              <ImagePlus className="w-4 h-4 text-indigo-600" />
              Quản lý {selectedBank.questions.length} câu hỏi trong “
              {selectedBank.name}”
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => addManualQuestionToBank(selectedBank)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm câu hỏi
              </button>
              <button
                type="button"
                onClick={() => setEditingSavedImages(false)}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Đóng lại
              </button>
            </div>
          </div>
          {selectedBank.questions.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-6">
              Chủ đề chưa có câu nào. Bấm “+ Thêm câu hỏi” hoặc nhập JSON bên dưới!
            </p>
          ) : (
            <div className="space-y-4">
              {selectedBank.questions.map((q) => (
                <QuestionEditorCard
                  key={q.id}
                  question={q}
                  folder="mystudy/topics"
                  onChange={(updatedQ) =>
                    replaceSavedQuestion(selectedBank, q.id, updatedQ)
                  }
                  onDuplicate={() => duplicateSavedQuestion(selectedBank, q)}
                  onDelete={() => deleteSavedQuestion(selectedBank, q.id)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================= BƯỚC 2: NHẬP JSON VÀO CHỦ ĐỀ ĐÃ CHỌN ================= */}
      <div className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
              2
            </span>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {selectedBank ? (
                  <>
                    Nhập JSON vào chủ đề:{" "}
                    <span className="text-indigo-600">
                      [{selectedBank.subject}] {selectedBank.name}
                    </span>
                  </>
                ) : (
                  "Nhập JSON câu hỏi theo chủ đề"
                )}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {selectedBank
                  ? "Dán JSON (object hoặc mảng câu hỏi [...]) để xem trước và gắn ảnh trước khi thêm vào chủ đề này."
                  : "Chọn 1 chủ đề ở Bước 1 ở trên (hoặc dán JSON có sẵn trường 'name' để tự tạo mới)."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAiBox((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-bold hover:opacity-95 cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" />
              {showAiBox ? "Đóng GroqAI" : "GroqAI tách từ văn bản"}
            </button>
            <button
              type="button"
              onClick={handleCopyPrompt}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                copiedPrompt
                  ? "bg-emerald-600 text-white"
                  : "bg-violet-50 text-violet-700 hover:bg-violet-100"
              }`}
            >
              {copiedPrompt ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Đã chép Prompt!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Prompt chủ đề
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowPrompt((v) => !v)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold hover:bg-slate-200 cursor-pointer"
            >
              {showPrompt ? "Ẩn Prompt" : "Xem Prompt"}
            </button>
            <button
              type="button"
              onClick={() => handleParse(SAMPLE_TOPIC_JSON)}
              className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 cursor-pointer"
            >
              JSON mẫu
            </button>
          </div>
        </div>

        {showAiBox && (
          <div className="rounded-2xl border border-violet-200 bg-violet-50/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-violet-900 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-violet-600" />
                Dán tài liệu thô của chủ đề → GroqAI tự chuyển sang JSON
              </span>
              <span className="text-[11px] font-bold text-emerald-700">
                {serviceStatus.groq ? "GroqAI sẵn sàng" : "Chưa có key"}
              </span>
            </div>
            <textarea
              rows={6}
              value={rawTopicText}
              onChange={(e) => setRawTopicText(e.target.value)}
              placeholder="Dán nội dung câu hỏi phân ban của chủ đề này vào đây..."
              className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-indigo-400"
            />
            {aiError && (
              <p className="text-xs text-rose-600 font-medium">{aiError}</p>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleAiConvertTopic}
                disabled={convertingAi || rawTopicText.trim().length < 20}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold hover:bg-violet-700 cursor-pointer disabled:opacity-50"
              >
                {convertingAi ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    GroqAI đang tách...
                  </>
                ) : (
                  <>
                    <Wand2 className="w-3.5 h-3.5" />
                    Tạo JSON ngay
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {showPrompt && (
          <pre className="p-4 rounded-2xl bg-slate-900 text-slate-100 text-xs leading-relaxed overflow-x-auto max-h-80 whitespace-pre-wrap font-mono">
            {AI_TOPIC_CONVERSION_PROMPT}
          </pre>
        )}

        <textarea
          value={jsonText}
          onChange={(e) => handleParse(e.target.value)}
          rows={9}
          placeholder='Dán JSON câu hỏi vào đây (có thể dán cả object { "questions": [...] } hoặc mảng [...] trực tiếp)...'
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

        {draftBank && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-emerald-800">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div className="text-xs">
                <strong className="text-sm block">
                  Đã đọc {draftBank.questions.length} câu hỏi hợp lệ
                </strong>
                <span>
                  Đích lưu:{" "}
                  <strong>
                    {selectedBank
                      ? `[${selectedBank.subject}] ${selectedBank.name} (gộp thêm)`
                      : `[${draftBank.subject}] ${draftBank.name} (tạo mới)`}
                  </strong>
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveImportedQuestions}
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Lưu vào chủ đề
            </button>
          </div>
        )}
      </div>

      {/* ================= BƯỚC 3: PREVIEW & TẢI ẢNH (ĐỀ BÀI / ĐÁP ÁN) ================= */}
      {draftBank && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-extrabold flex items-center justify-center">
                3
              </span>
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <ImagePlus className="w-5 h-5 text-indigo-600" />
                Preview câu hỏi & Tải ảnh (ảnh trên đề hoặc ảnh trong đáp án)
              </h3>
            </div>
            <span className="text-xs text-slate-500">
              Bấm khung ảnh rồi nhấn{" "}
              <kbd className="px-1.5 py-0.5 bg-white border rounded">Ctrl+V</kbd>{" "}
              để dán ảnh chụp màn hình!
            </span>
          </div>

          {draftBank.questions.map((q) => (
            <QuestionEditorCard
              key={q.id}
              question={q}
              folder="mystudy/topics"
              onChange={(updatedQ) => replaceDraftQuestion(q.id, updatedQ)}
              onDuplicate={() => duplicateDraftQuestion(q)}
              onDelete={
                draftBank.questions.length > 1
                  ? () => deleteDraftQuestion(q.id)
                  : undefined
              }
            />
          ))}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveImportedQuestions}
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-bold shadow-md shadow-indigo-500/20 hover:opacity-95 transition cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Hoàn tất & Lưu {draftBank.questions.length} câu vào chủ đề
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
