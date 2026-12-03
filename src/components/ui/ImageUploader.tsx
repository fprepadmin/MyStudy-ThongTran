"use client";

import React, { useRef, useState } from "react";
import {
  ImagePlus,
  Loader2,
  Trash2,
  Link2,
  CheckCircle2,
  ClipboardPaste,
} from "lucide-react";

interface ImageUploaderProps {
  label: string;
  value?: string;
  onChange: (url: string) => void;
  folder?: string;
  placeholderHint?: string;
  compact?: boolean;
}

export function ImageUploader({
  label,
  value,
  onChange,
  folder = "mystudy/exams",
  placeholderHint,
  compact = false,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlDraft, setUrlDraft] = useState("");

  async function uploadFile(file: File) {
    setError(null);
    setNotice(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", folder);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Tải ảnh lên thất bại");
      }
      onChange(data.url);
      if (data.notice) {
        setNotice(data.notice);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải ảnh");
    } finally {
      setUploading(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
    e.target.value = "";
  }

  function handlePaste(e: React.ClipboardEvent) {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          uploadFile(file);
          break;
        }
      }
    }
  }

  async function handleClipboardButton() {
    setError(null);
    try {
      const clipItems = await navigator.clipboard.read();
      for (const item of clipItems) {
        const imgType = item.types.find((t) => t.startsWith("image/"));
        if (imgType) {
          const blob = await item.getType(imgType);
          const ext = imgType.split("/")[1] || "png";
          const file = new File([blob], `pasted-${Date.now()}.${ext}`, {
            type: imgType,
          });
          await uploadFile(file);
          return;
        }
      }
      setError("Trong clipboard hiện không có ảnh nào.");
    } catch {
      setError("Trình duyệt chặn đọc clipboard — hãy chọn file trực tiếp.");
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      uploadFile(file);
    }
  }

  // ===== COMPACT MODE (cho Preview gọn gàng) =====
  if (compact) {
    return (
      <div
        onPaste={handlePaste}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        className="space-y-2"
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {value ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 space-y-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value}
              alt={label}
              className="max-h-44 mx-auto rounded-lg object-contain"
            />
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 font-bold text-emerald-700 truncate">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                {label}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="font-bold text-indigo-600 hover:underline cursor-pointer"
                >
                  Đổi ảnh
                </button>
                <button
                  type="button"
                  onClick={() => onChange("")}
                  className="font-bold text-rose-600 hover:underline cursor-pointer"
                >
                  Xóa
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer disabled:opacity-60 ${
                placeholderHint
                  ? "bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100"
                  : "bg-slate-50 border-slate-200 text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
              }`}
              title={placeholderHint || label}
            >
              {uploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
              ) : (
                <ImagePlus className="w-3.5 h-3.5 text-indigo-600" />
              )}
              <span>{uploading ? "Đang tải..." : label}</span>
            </button>

            <button
              type="button"
              onClick={handleClipboardButton}
              disabled={uploading}
              className="p-1.5 rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-indigo-600 hover:border-indigo-300 transition cursor-pointer"
              title="Dán ảnh từ clipboard"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
            </button>

            {placeholderHint && (
              <span className="text-[11px] text-amber-700 font-medium">
                ({placeholderHint})
              </span>
            )}
          </div>
        )}

        {error && (
          <p className="text-[11px] text-rose-600 font-medium">{error}</p>
        )}
      </div>
    );
  }

  // ===== FULL MODE (cho trang Edit chi tiết) =====
  return (
    <div
      onPaste={handlePaste}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3 transition hover:border-indigo-400"
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
          <ImagePlus className="w-3.5 h-3.5 text-indigo-600" />
          {label}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowUrlInput((s) => !s)}
            className="text-[11px] font-medium text-slate-500 hover:text-indigo-600 flex items-center gap-1 px-2 py-0.5 rounded-md hover:bg-white cursor-pointer"
          >
            <Link2 className="w-3 h-3" />
            Dán URL
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange("")}
              className="text-[11px] font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-1 px-2 py-0.5 rounded-md cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              Xóa ảnh
            </button>
          )}
        </div>
      </div>

      {placeholderHint && !value && (
        <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1 mb-2">
          Gợi ý vị trí ảnh từ đề: {placeholderHint}
        </p>
      )}

      {showUrlInput && (
        <div className="flex gap-1.5 mb-2">
          <input
            type="url"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="https://res.cloudinary.com/..."
            className="flex-1 text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 outline-none focus:border-indigo-400"
          />
          <button
            type="button"
            onClick={() => {
              if (urlDraft.trim()) {
                onChange(urlDraft.trim());
                setUrlDraft("");
                setShowUrlInput(false);
              }
            }}
            className="px-3 py-1.5 text-xs font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 cursor-pointer"
          >
            Áp dụng
          </button>
        </div>
      )}

      {value ? (
        <div className="relative group rounded-lg overflow-hidden bg-white border border-slate-200 p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt={label}
            className="max-h-52 mx-auto rounded object-contain"
          />
          <div className="mt-2 flex items-center justify-between text-[11px] text-emerald-700">
            <span className="flex items-center gap-1 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Đã gắn ảnh
            </span>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="text-indigo-600 hover:underline font-medium cursor-pointer"
            >
              Thay ảnh khác
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="w-full py-4 px-3 rounded-lg bg-white border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/30 transition flex flex-col items-center justify-center gap-1 text-center cursor-pointer"
        >
          {uploading ? (
            <>
              <Loader2 className="w-5 h-5 text-indigo-600 animate-spin" />
              <span className="text-xs font-medium text-indigo-700">
                Đang tải ảnh lên Cloudinary...
              </span>
            </>
          ) : (
            <>
              <span className="text-xs font-semibold text-slate-700">
                Nhấn để chọn ảnh, kéo thả hoặc{" "}
                <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border text-[10px]">
                  Ctrl+V
                </kbd>{" "}
                dán ảnh chụp màn hình
              </span>
              <span className="text-[11px] text-slate-400">
                Hỗ trợ PNG, JPG, WEBP (tối đa 10MB)
              </span>
            </>
          )}
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {error && (
        <p className="mt-2 text-xs text-rose-600 font-medium">{error}</p>
      )}
      {notice && (
        <p className="mt-2 text-[11px] text-amber-700">{notice}</p>
      )}
    </div>
  );
}
