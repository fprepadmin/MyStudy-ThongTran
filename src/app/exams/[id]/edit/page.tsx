"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Plus, Save } from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import {
  EXAM_CATEGORIES,
  EXAM_CATEGORY_GROUPS,
  SUBJECTS,
} from "@/lib/constants";
import { Exam, ExamCategory, Question } from "@/types";
import { QuestionEditorCard } from "@/components/questions/QuestionEditorCard";

export default function EditExamPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { exams, saveExam } = useStudy();

  const existing = exams.find((e) => e.id === id);
  const [draft, setDraft] = useState<Exam | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (existing && !draft) {
      setDraft(JSON.parse(JSON.stringify(existing)));
    }
  }, [existing, draft]);

  if (!draft) {
    return (
      <div className="rounded-3xl bg-white border border-slate-200 p-10 text-center space-y-3">
        <p className="text-slate-600 font-semibold">Không tìm thấy đề thi này.</p>
        <Link
          href="/manage"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-indigo-600 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại Quản lý đề
        </Link>
      </div>
    );
  }

  function replaceQuestion(qId: string, updatedQ: Question) {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            questions: prev.questions.map((q) => (q.id === qId ? updatedQ : q)),
          }
        : prev
    );
  }

  function duplicateQuestion(q: Question) {
    setDraft((prev) => {
      if (!prev) return prev;
      const clone: Question = {
        ...JSON.parse(JSON.stringify(q)),
        id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      };
      const idx = prev.questions.findIndex((x) => x.id === q.id);
      const next = [...prev.questions];
      next.splice(idx + 1, 0, clone);
      return {
        ...prev,
        questions: next.map((item, i) => ({ ...item, number: i + 1 })),
      };
    });
  }

  function deleteQuestion(qId: string) {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            questions: prev.questions
              .filter((q) => q.id !== qId)
              .map((item, i) => ({ ...item, number: i + 1 })),
          }
        : prev
    );
  }

  function addNewQuestion() {
    setDraft((prev) => {
      if (!prev) return prev;
      const num = prev.questions.length + 1;
      const newQ: Question = {
        id: `q-${Date.now()}`,
        number: num,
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
        topic: prev.subject,
        difficulty: "medium",
      };
      return { ...prev, questions: [...prev.questions, newQ] };
    });
  }

  async function handleSave() {
    if (!draft) return;
    setSaving(true);
    try {
      await saveExam({
        ...draft,
        updatedAt: new Date().toISOString(),
      });
      router.push("/manage");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/manage"
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-indigo-600"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              Chỉnh sửa đề & Tải ảnh minh họa
            </h1>
            <p className="text-xs text-slate-500">
              Chỉnh trực tiếp câu hỏi, đáp án đúng và tải ảnh Cloudinary cho đề bài, từng phương án hoặc lời giải.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 transition cursor-pointer disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          Lưu thay đổi
        </button>
      </div>

      {/* Exam Metadata */}
      <div className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="sm:col-span-2 lg:col-span-4">
          <label className="block text-xs font-bold text-slate-600 mb-1">
            Tên đề thi
          </label>
          <input
            type="text"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold outline-none focus:border-indigo-400"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">
            Phân mục
          </label>
          <select
            value={draft.category}
            onChange={(e) =>
              setDraft({ ...draft, category: e.target.value as ExamCategory })
            }
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
          >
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
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">
            Môn học
          </label>
          <select
            value={draft.subject}
            onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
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
            min={1}
            max={240}
            value={draft.durationMinutes}
            onChange={(e) =>
              setDraft({
                ...draft,
                durationMinutes: Number(e.target.value) || 45,
              })
            }
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">
            Mô tả ngắn
          </label>
          <input
            type="text"
            value={draft.description || ""}
            onChange={(e) =>
              setDraft({ ...draft, description: e.target.value })
            }
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
        </div>
      </div>

      {/* Question Editor Cards */}
      <div className="space-y-4">
        {draft.questions.map((q) => (
          <QuestionEditorCard
            key={q.id}
            question={q}
            folder="mystudy/exams"
            onChange={(updatedQ) => replaceQuestion(q.id, updatedQ)}
            onDuplicate={() => duplicateQuestion(q)}
            onDelete={
              draft.questions.length > 1
                ? () => deleteQuestion(q.id)
                : undefined
            }
          />
        ))}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={addNewQuestion}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-dashed border-indigo-300 text-indigo-700 text-xs font-bold hover:bg-indigo-50 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Thêm câu hỏi mới
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 transition cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            Lưu thay đổi
          </button>
        </div>
      </div>
    </div>
  );
}
