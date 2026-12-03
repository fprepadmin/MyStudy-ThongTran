"use client";

import React, { useRef, useState } from "react";
import {
  Check,
  Copy,
  Image as ImageIcon,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  MultipleChoiceOption,
  Question,
  QuestionType,
  TrueFalseStatement,
} from "@/types";

interface QuestionEditorCardProps {
  question: Question;
  folder?: string;
  onChange: (updated: Question) => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
}

const TYPE_TABS: {
  value: QuestionType;
  label: string;
  activeClass: string;
}[] = [
  {
    value: "multiple_choice",
    label: "4 Phương án",
    activeClass: "bg-white text-blue-600 shadow-xs",
  },
  {
    value: "true_false",
    label: "Đúng / Sai",
    activeClass: "bg-white text-emerald-600 shadow-xs",
  },
  {
    value: "short_answer",
    label: "Trả lời ngắn",
    activeClass: "bg-white text-amber-600 shadow-xs",
  },
  {
    value: "essay",
    label: "Tự luận / Ngữ văn",
    activeClass: "bg-white text-violet-600 shadow-xs",
  },
];

async function uploadToCloudinary(file: File, folder: string): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("folder", folder);
  const res = await fetch("/api/upload", { method: "POST", body: fd });
  const data = await res.json();
  if (!res.ok || !data.url) {
    throw new Error(data.error || "Tải ảnh lên thất bại");
  }
  return data.url as string;
}

export function QuestionEditorCard({
  question,
  folder = "mystudy/exams",
  onChange,
  onDuplicate,
  onDelete,
}: QuestionEditorCardProps) {
  const qImgRef = useRef<HTMLInputElement>(null);
  const expImgRef = useRef<HTMLInputElement>(null);
  const itemImgRef = useRef<HTMLInputElement>(null);

  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [pendingItemTarget, setPendingItemTarget] = useState<{
    kind: "option" | "statement";
    id: string;
  } | null>(null);
  const [showPassage, setShowPassage] = useState(Boolean(question.passage));

  function switchType(nextType: QuestionType) {
    if (nextType === question.type) return;
    const base: Question = { ...question, type: nextType };
    if (nextType === "multiple_choice" && (!base.options || base.options.length === 0)) {
      base.options = [
        { id: "A", text: "" },
        { id: "B", text: "" },
        { id: "C", text: "" },
        { id: "D", text: "" },
      ];
      base.correctAnswer = base.correctAnswer || "A";
    }
    if (
      nextType === "true_false" &&
      (!base.statements || base.statements.length === 0)
    ) {
      base.statements = [
        { id: "a", text: "", isTrue: true },
        { id: "b", text: "", isTrue: false },
        { id: "c", text: "", isTrue: true },
        { id: "d", text: "", isTrue: false },
      ];
    }
    onChange(base);
  }

  async function handleUpload(
    file: File,
    key: string,
    apply: (url: string) => void
  ) {
    setUploadErr(null);
    setUploadingKey(key);
    try {
      const url = await uploadToCloudinary(file, folder);
      apply(url);
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : "Lỗi tải ảnh");
    } finally {
      setUploadingKey(null);
    }
  }

  /** Dán thẳng ảnh (Ctrl+V) trong ô nhập đề, phương án, mệnh đề hoặc lời giải */
  function handlePasteImage(
    e: React.ClipboardEvent,
    key: string,
    apply: (url: string) => void
  ) {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          handleUpload(file, key, apply);
          return;
        }
      }
    }
  }

  // Option helpers
  function updateOption(optId: string, patch: Partial<MultipleChoiceOption>) {
    const next = (question.options || []).map((o) =>
      o.id === optId ? { ...o, ...patch } : o
    );
    onChange({ ...question, options: next });
  }

  function addOption() {
    const opts = question.options || [];
    const nextChar = String.fromCharCode(65 + opts.length);
    onChange({
      ...question,
      options: [...opts, { id: nextChar, text: "" }],
    });
  }

  function removeOption(optId: string) {
    const remaining = (question.options || [])
      .filter((o) => o.id !== optId)
      .map((o, idx) => ({ ...o, id: String.fromCharCode(65 + idx) }));
    onChange({
      ...question,
      options: remaining,
      correctAnswer:
        question.correctAnswer === optId
          ? remaining[0]?.id || "A"
          : question.correctAnswer,
    });
  }

  // Statement helpers
  function updateStatement(stId: string, patch: Partial<TrueFalseStatement>) {
    const next = (question.statements || []).map((s) =>
      s.id === stId ? { ...s, ...patch } : s
    );
    onChange({ ...question, statements: next });
  }

  function addStatement() {
    const sts = question.statements || [];
    const nextChar = String.fromCharCode(97 + sts.length);
    onChange({
      ...question,
      statements: [...sts, { id: nextChar, text: "", isTrue: true }],
    });
  }

  function removeStatement(stId: string) {
    const remaining = (question.statements || [])
      .filter((s) => s.id !== stId)
      .map((s, idx) => ({ ...s, id: String.fromCharCode(97 + idx) }));
    onChange({ ...question, statements: remaining });
  }

  return (
    <div className="rounded-3xl bg-white border border-slate-200/90 shadow-2xs p-5 sm:p-6 space-y-5">
      {/* Hidden File Inputs */}
      <input
        ref={qImgRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            handleUpload(f, "question", (url) =>
              onChange({ ...question, imageUrl: url })
            );
          }
          e.target.value = "";
        }}
      />
      <input
        ref={expImgRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            handleUpload(f, "explanation", (url) =>
              onChange({ ...question, explanationImageUrl: url })
            );
          }
          e.target.value = "";
        }}
      />
      <input
        ref={itemImgRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && pendingItemTarget) {
            const { kind, id } = pendingItemTarget;
            handleUpload(f, `${kind}-${id}`, (url) => {
              if (kind === "option") updateOption(id, { imageUrl: url });
              else updateStatement(id, { imageUrl: url });
            });
          }
          e.target.value = "";
        }}
      />

      {/* TOP BAR: Number circle + Type segmented pills + Duplicate/Delete */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="w-8 h-8 rounded-full bg-slate-900 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
            {question.number}
          </span>

          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
            {TYPE_TABS.map((t) => {
              const active = question.type === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => switchType(t.value)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    active
                      ? t.activeClass
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-1">
          {!showPassage && (
            <button
              type="button"
              onClick={() => setShowPassage(true)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-slate-500 hover:text-indigo-600 hover:bg-slate-100 transition cursor-pointer"
              title="Thêm đoạn văn đọc hiểu / ngữ liệu"
            >
              + Ngữ liệu
            </button>
          )}
          {onDuplicate && (
            <button
              type="button"
              onClick={onDuplicate}
              className="p-2 rounded-xl text-slate-400 hover:text-indigo-600 hover:bg-slate-100 transition cursor-pointer"
              title="Nhân bản câu này"
            >
              <Copy className="w-4 h-4" />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
              title="Xóa câu này"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* OPTIONAL READING PASSAGE (Tiếng Anh / Ngữ Văn) */}
      {showPassage && (
        <div className="space-y-2 rounded-2xl bg-indigo-50/40 border border-indigo-200/70 p-3.5">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-extrabold tracking-wider uppercase text-indigo-700">
              Đoạn văn đọc hiểu / Ngữ liệu đi kèm
            </label>
            <button
              type="button"
              onClick={() => {
                setShowPassage(false);
                onChange({ ...question, passage: "", passageTitle: "" });
              }}
              className="text-[11px] font-bold text-slate-400 hover:text-rose-600 cursor-pointer"
            >
              Bỏ ngữ liệu
            </button>
          </div>
          <input
            type="text"
            value={question.passageTitle || ""}
            onChange={(e) =>
              onChange({ ...question, passageTitle: e.target.value })
            }
            placeholder="Tiêu đề đoạn văn (tuỳ chọn, vd: Read the following passage...)"
            className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold outline-none focus:border-indigo-400"
          />
          <textarea
            rows={3}
            value={question.passage || ""}
            onChange={(e) => onChange({ ...question, passage: e.target.value })}
            placeholder="Dán đoạn văn Tiếng Anh hoặc ngữ liệu Ngữ Văn..."
            className="w-full p-3 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:border-indigo-400"
          />
        </div>
      )}

      {/* SECTION 1: NỘI DUNG CÂU HỎI / ĐỀ BÀI * */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label className="block text-[11px] font-extrabold tracking-wider uppercase text-slate-500">
            Nội dung câu hỏi / Đề bài <span className="text-rose-500">*</span>
          </label>
          <span className="text-[10px] font-semibold text-slate-400">
            Hỗ trợ Ctrl+V dán thẳng ảnh vào ô
          </span>
        </div>
        <textarea
          rows={3}
          value={question.content}
          onChange={(e) => onChange({ ...question, content: e.target.value })}
          onPaste={(e) =>
            handlePasteImage(e, "question", (url) =>
              onChange({ ...question, imageUrl: url })
            )
          }
          placeholder="Nhập nội dung câu hỏi (hỗ trợ LaTeX $...$, bảng Markdown, hoặc nhấn Ctrl+V dán thẳng ảnh đề bài)..."
          className="w-full rounded-2xl border border-slate-200 bg-white p-3.5 text-sm text-slate-900 leading-relaxed outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
        />
      </div>

      {/* SECTION 2: HÌNH ẢNH MINH HỌA ĐỀ BÀI (CLOUDINARY) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px] font-extrabold tracking-wider uppercase text-slate-500">
            <ImageIcon className="w-3.5 h-3.5 text-slate-400" />
            <span>Hình ảnh minh họa đề bài (Cloudinary)</span>
            {question.imageCaption && !question.imageUrl && (
              <span className="normal-case tracking-normal font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                {question.imageCaption}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => qImgRef.current?.click()}
            disabled={uploadingKey === "question"}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:border-indigo-400 hover:text-indigo-700 text-xs font-bold text-slate-700 transition cursor-pointer disabled:opacity-60"
          >
            {uploadingKey === "question" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            {question.imageUrl ? "Đổi ảnh đề bài" : "Tải ảnh đề bài"}
          </button>
        </div>

        {question.imageUrl && (
          <div className="relative inline-block rounded-2xl border border-slate-200 bg-slate-50 p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={question.imageUrl}
              alt={`Ảnh đề bài câu ${question.number}`}
              className="max-h-52 rounded-xl object-contain"
            />
            <button
              type="button"
              onClick={() => onChange({ ...question, imageUrl: "" })}
              className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center shadow cursor-pointer"
              title="Xóa ảnh đề bài"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* SECTION 3A: 4 PHƯƠNG ÁN (MULTIPLE CHOICE) */}
      {question.type === "multiple_choice" && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[11px] font-extrabold tracking-wider uppercase text-slate-500">
              Các phương án trả lời (nhấn chọn để đặt đáp án đúng){" "}
              <span className="text-rose-500">*</span>
            </label>
            <button
              type="button"
              onClick={addOption}
              className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Thêm phương án
            </button>
          </div>

          <div className="space-y-2.5">
            {(question.options || []).map((opt) => {
              const isCorrect =
                (question.correctAnswer || "").toUpperCase() ===
                opt.id.toUpperCase();
              const isUploadingThis = uploadingKey === `option-${opt.id}`;

              return (
                <div
                  key={opt.id}
                  className={`rounded-2xl border p-2.5 transition space-y-2 ${
                    isCorrect
                      ? "bg-blue-50/50 border-blue-300"
                      : "bg-slate-50/40 border-slate-200"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        onChange({ ...question, correctAnswer: opt.id })
                      }
                      className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-xs font-extrabold transition cursor-pointer ${
                        isCorrect
                          ? "bg-blue-600 text-white shadow-sm shadow-blue-500/30"
                          : "bg-white border border-slate-200 text-slate-600 hover:border-blue-400"
                      }`}
                      title="Đặt làm đáp án đúng"
                    >
                      {isCorrect ? (
                        <Check className="w-4 h-4 stroke-[3]" />
                      ) : (
                        opt.id
                      )}
                    </button>

                    <input
                      type="text"
                      value={opt.text}
                      onChange={(e) =>
                        updateOption(opt.id, { text: e.target.value })
                      }
                      onPaste={(e) =>
                        handlePasteImage(e, `option-${opt.id}`, (url) =>
                          updateOption(opt.id, { imageUrl: url })
                        )
                      }
                      placeholder={`Nội dung phương án ${opt.id} (Ctrl+V để dán ảnh)...`}
                      className={`flex-1 px-3.5 py-2 rounded-xl border text-sm outline-none transition ${
                        isCorrect
                          ? "bg-white border-blue-400 text-slate-900 font-medium"
                          : "bg-white border-slate-200 text-slate-800 focus:border-indigo-400"
                      }`}
                    />

                    <button
                      type="button"
                      onClick={() => {
                        setPendingItemTarget({ kind: "option", id: opt.id });
                        itemImgRef.current?.click();
                      }}
                      disabled={isUploadingThis}
                      className="p-2 rounded-xl text-slate-400 hover:text-indigo-600 hover:bg-white transition cursor-pointer"
                      title={`Tải ảnh cho phương án ${opt.id}`}
                    >
                      {isUploadingThis ? (
                        <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                      ) : (
                        <ImageIcon className="w-4 h-4" />
                      )}
                    </button>

                    {(question.options || []).length > 2 && (
                      <button
                        type="button"
                        onClick={() => removeOption(opt.id)}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-white transition cursor-pointer"
                        title="Xóa phương án"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {opt.imageUrl && (
                    <div className="pl-10">
                      <div className="relative inline-block rounded-xl border border-slate-200 bg-white p-1.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={opt.imageUrl}
                          alt={`Ảnh phương án ${opt.id}`}
                          className="max-h-28 rounded-lg object-contain"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateOption(opt.id, { imageUrl: "" })
                          }
                          className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 3B: ĐÚNG / SAI (TRUE / FALSE) */}
      {question.type === "true_false" && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[11px] font-extrabold tracking-wider uppercase text-slate-500">
              Danh sách các ý mệnh đề (chọn Đúng hoặc Sai cho từng ý){" "}
              <span className="text-rose-500">*</span>
            </label>
            <button
              type="button"
              onClick={addStatement}
              className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:text-emerald-700 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Thêm ý mệnh đề
            </button>
          </div>

          <div className="space-y-2.5">
            {(question.statements || []).map((st) => {
              const isUploadingThis = uploadingKey === `statement-${st.id}`;
              return (
                <div
                  key={st.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/40 p-2.5 space-y-2"
                >
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
                    <span className="w-7 h-7 rounded-lg bg-white border border-slate-200 text-xs font-extrabold text-slate-700 flex items-center justify-center shrink-0">
                      {st.id})
                    </span>

                    <input
                      type="text"
                      value={st.text}
                      onChange={(e) =>
                        updateStatement(st.id, { text: e.target.value })
                      }
                      onPaste={(e) =>
                        handlePasteImage(e, `statement-${st.id}`, (url) =>
                          updateStatement(st.id, { imageUrl: url })
                        )
                      }
                      placeholder={`Nội dung mệnh đề ${st.id} (Ctrl+V để dán ảnh)...`}
                      className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 outline-none focus:border-indigo-400"
                    />

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateStatement(st.id, { isTrue: true })}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold transition cursor-pointer ${
                          st.isTrue
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "bg-white border border-slate-200 text-slate-500 hover:border-emerald-400"
                        }`}
                      >
                        ĐÚNG
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateStatement(st.id, { isTrue: false })
                        }
                        className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold transition cursor-pointer ${
                          !st.isTrue
                            ? "bg-rose-600 text-white shadow-xs"
                            : "bg-white border border-slate-200 text-slate-500 hover:border-rose-400"
                        }`}
                      >
                        SAI
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPendingItemTarget({
                            kind: "statement",
                            id: st.id,
                          });
                          itemImgRef.current?.click();
                        }}
                        disabled={isUploadingThis}
                        className="p-2 rounded-xl text-slate-400 hover:text-indigo-600 hover:bg-white transition cursor-pointer"
                        title={`Tải ảnh cho ý ${st.id})`}
                      >
                        {isUploadingThis ? (
                          <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                        ) : (
                          <ImageIcon className="w-4 h-4" />
                        )}
                      </button>

                      {(question.statements || []).length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeStatement(st.id)}
                          className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-white transition cursor-pointer"
                          title="Xóa ý mệnh đề"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {st.imageUrl && (
                    <div className="pl-9">
                      <div className="relative inline-block rounded-xl border border-slate-200 bg-white p-1.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={st.imageUrl}
                          alt={`Ảnh ý ${st.id}`}
                          className="max-h-28 rounded-lg object-contain"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateStatement(st.id, { imageUrl: "" })
                          }
                          className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 3C: TRẢ LỜI NGẮN */}
      {question.type === "short_answer" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-extrabold tracking-wider uppercase text-slate-500 mb-1.5">
              Đáp án đúng <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={question.correctAnswer || ""}
              onChange={(e) =>
                onChange({ ...question, correctAnswer: e.target.value })
              }
              placeholder="VD: 12.5"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold outline-none focus:border-indigo-400"
            />
          </div>
          <div>
            <label className="block text-[11px] font-extrabold tracking-wider uppercase text-slate-500 mb-1.5">
              Các đáp án chấp nhận khác (cách nhau dấu ;)
            </label>
            <input
              type="text"
              value={(question.acceptedAnswers || []).join("; ")}
              onChange={(e) =>
                onChange({
                  ...question,
                  acceptedAnswers: e.target.value
                    .split(";")
                    .map((x) => x.trim())
                    .filter(Boolean),
                })
              }
              placeholder="VD: 12,5; 25/2"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:border-indigo-400"
            />
          </div>
        </div>
      )}

      {/* SECTION 3D: TỰ LUẬN / NGỮ VĂN */}
      {question.type === "essay" && (
        <div className="space-y-1.5">
          <label className="block text-[11px] font-extrabold tracking-wider uppercase text-slate-500">
            Dàn ý & Biểu điểm chấm (Rubric — hỗ trợ bảng Markdown)
          </label>
          <textarea
            rows={3}
            value={question.rubric || ""}
            onChange={(e) => onChange({ ...question, rubric: e.target.value })}
            placeholder="Nhập dàn ý và phân bố điểm chấm bài tự luận..."
            className="w-full rounded-2xl border border-slate-200 bg-white p-3.5 text-sm outline-none focus:border-indigo-400"
          />
        </div>
      )}

      {/* SECTION 4: GIẢI THÍCH ĐÁP ÁN & LỜI GIẢI CHI TIẾT */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="text-[11px] font-extrabold tracking-wider uppercase text-slate-500">
            Giải thích đáp án & Lời giải chi tiết
          </label>
          <button
            type="button"
            onClick={() => expImgRef.current?.click()}
            disabled={uploadingKey === "explanation"}
            className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 cursor-pointer disabled:opacity-60"
          >
            {uploadingKey === "explanation" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            {question.explanationImageUrl ? "Đổi ảnh lời giải" : "Tải ảnh lời giải"}
          </button>
        </div>

        <textarea
          rows={3}
          value={question.explanation}
          onChange={(e) =>
            onChange({ ...question, explanation: e.target.value })
          }
          onPaste={(e) =>
            handlePasteImage(e, "explanation", (url) =>
              onChange({ ...question, explanationImageUrl: url })
            )
          }
          placeholder="Nhập lời giải chi tiết từng bước (hoặc nhấn Ctrl+V dán thẳng ảnh lời giải)..."
          className="w-full rounded-2xl border border-slate-200 bg-white p-3.5 text-sm text-slate-800 leading-relaxed outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
        />

        {question.explanationImageUrl && (
          <div className="relative inline-block rounded-2xl border border-slate-200 bg-slate-50 p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={question.explanationImageUrl}
              alt={`Ảnh lời giải câu ${question.number}`}
              className="max-h-52 rounded-xl object-contain"
            />
            <button
              type="button"
              onClick={() =>
                onChange({ ...question, explanationImageUrl: "" })
              }
              className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center shadow cursor-pointer"
              title="Xóa ảnh lời giải"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {uploadErr && (
        <p className="text-xs font-semibold text-rose-600">{uploadErr}</p>
      )}
    </div>
  );
}
