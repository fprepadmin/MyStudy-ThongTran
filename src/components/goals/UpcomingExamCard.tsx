"use client";

import React, { useState } from "react";
import {
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Loader2,
  Pencil,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import {
  CATEGORY_MAP,
  EXAM_CATEGORY_GROUPS,
  SUBJECTS,
  THPTQG_2027_SUBJECTS,
} from "@/lib/constants";
import { addDaysKey, daysUntil } from "@/lib/goals";
import { ExamCategory, UpcomingExam, UpcomingExamDay } from "@/types";
import { getLocalDateKey } from "@/lib/scoring";

function enumerateDates(startKey: string, endKey: string, maxDays = 10): string[] {
  if (!startKey) return [];
  const end = endKey && endKey >= startKey ? endKey : startKey;
  const [sy, sm, sd] = startKey.split("-").map(Number);
  const [ey, em, ed] = end.split("-").map(Number);
  const cur = new Date(sy, (sm || 1) - 1, sd || 1);
  const last = new Date(ey, (em || 1) - 1, ed || 1);
  const res: string[] = [];
  while (cur <= last && res.length < maxDays) {
    res.push(getLocalDateKey(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return res;
}

function fmtShortDate(dateKey: string): string {
  const parts = dateKey.split("-");
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : dateKey;
}

/** Chuẩn hóa chuỗi ngày DD/MM/YYYY hoặc YYYY-MM-DD -> YYYY-MM-DD */
function normalizeDateKey(raw: string): string | null {
  const s = (raw || "").trim();
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
  }
  const vn = s.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (vn) {
    return `${vn[3]}-${vn[2].padStart(2, "0")}-${vn[1].padStart(2, "0")}`;
  }
  return null;
}

const SUBJECT_MATCH_RULES: [RegExp, string][] = [
  [/toán/i, "Toán"],
  [/ngữ\s*văn|\bvăn\b/i, "Ngữ Văn"],
  [/vật\s*l[ýí]|\bl[ýí]\b/i, "Vật Lý"],
  [/tin\s*học|\btin\b/i, "Tin Học"],
  [/sinh\s*học|\bsinh\b/i, "Sinh Học"],
  [/lịch\s*sử|\bsử\b/i, "Lịch Sử"],
  [/tiếng\s*anh|ielts/i, "Tiếng Anh"],
  [/h[oó]a\s*học|\bh[oó]a\b/i, "Hóa Học"],
];

const SCHEDULE_PROMPT = `Chuyển ảnh/bảng lịch thi này sang đúng JSON lịch thi cho MyStudy (CHỈ trả về JSON, không giải thích):
{
  "title": "Kiểm tra Cuối học kỳ I",
  "category": "KTCK",
  "schedule": [
    {
      "date": "2026-12-28",
      "sessions": [
        { "session": "Sáng", "subject": "Ngữ Văn", "duration": "90 phút" },
        { "session": "Sáng", "subject": "Vật Lý", "duration": "45 phút" },
        { "session": "Chiều", "subject": "Toán", "duration": "90 phút" }
      ]
    }
  ]
}`;

const SAMPLE_SCHEDULE_JSON = JSON.stringify(
  {
    title: "Kiểm tra Cuối học kỳ I",
    category: "KTCK",
    schedule: [
      {
        date: "2026-12-28",
        sessions: [
          { session: "Sáng", subject: "Ngữ Văn", duration: "90 phút" },
          { session: "Sáng", subject: "Vật Lý", duration: "45 phút" },
          { session: "Chiều", subject: "Toán", duration: "90 phút" },
        ],
      },
      {
        date: "2026-12-29",
        sessions: [
          { session: "Sáng", subject: "Tiếng Anh", duration: "60 phút" },
          { session: "Sáng", subject: "Tin Học", duration: "45 phút" },
          { session: "Chiều", subject: "Lịch Sử", duration: "45 phút" },
        ],
      },
      {
        date: "2026-12-30",
        sessions: [
          { session: "Sáng", subject: "Sinh Học", duration: "45 phút" },
          { session: "Sáng", subject: "Hóa Học", duration: "45 phút" },
        ],
      },
    ],
  },
  null,
  2
);

function parseScheduleJson(raw: string): {
  title?: string;
  category?: ExamCategory;
  days: UpcomingExamDay[];
  detectedSubjects: string[];
  error?: string;
} {
  try {
    const cleaned = raw
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const parsed: any = JSON.parse(cleaned);
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed.schedule)
      ? parsed.schedule
      : Array.isArray(parsed.dailySchedule)
      ? parsed.dailySchedule
      : null;

    if (!list || list.length === 0) {
      return {
        days: [],
        detectedSubjects: [],
        error: 'JSON cần có mảng "schedule" (hoặc mảng trực tiếp các ngày thi).',
      };
    }

    const dayMap = new Map<string, string[]>();
    const detected = new Set<string>();

    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const dateKey = normalizeDateKey(
        String(item.date || item.ngay || item.day || "")
      );
      if (!dateKey) continue;

      let summary = "";
      if (typeof item.subjects === "string" && item.subjects.trim()) {
        summary = item.subjects.trim();
      } else if (Array.isArray(item.sessions)) {
        // Gom các môn theo Buổi (Sáng / Chiều)
        const bySession = new Map<string, string[]>();
        for (const s of item.sessions) {
          if (!s || typeof s !== "object") continue;
          const sess = String(s.session || s.buoi || "").trim() || "Thi";
          const subj = String(s.subject || s.mon || "").trim();
          const dur = String(s.duration || s.thoiLuong || "").trim();
          if (!subj) continue;
          const label = dur ? `${subj} (${dur})` : subj;
          const arr = bySession.get(sess) || [];
          arr.push(label);
          bySession.set(sess, arr);
        }
        summary = Array.from(bySession.entries())
          .map(([sess, items]) => `${sess}: ${items.join(", ")}`)
          .join(" • ");
      } else if (item.subject || item.mon) {
        const sess = String(item.session || item.buoi || "").trim();
        const subj = String(item.subject || item.mon || "").trim();
        const dur = String(item.duration || item.thoiLuong || "").trim();
        summary = `${sess ? `${sess}: ` : ""}${subj}${dur ? ` (${dur})` : ""}`;
      }

      if (!summary) continue;
      const existing = dayMap.get(dateKey) || [];
      existing.push(summary);
      dayMap.set(dateKey, existing);

      for (const [re, canonical] of SUBJECT_MATCH_RULES) {
        if (re.test(summary)) detected.add(canonical);
      }
    }

    const days: UpcomingExamDay[] = Array.from(dayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(0, 14)
      .map(([date, parts]) => ({ date, subjects: parts.join(" • ") }));

    if (days.length === 0) {
      return {
        days: [],
        detectedSubjects: [],
        error: "Không tìm thấy ngày thi hợp lệ (định dạng YYYY-MM-DD hoặc DD/MM/YYYY).",
      };
    }

    const validCats = new Set<string>([
      "KTGK",
      "KTCK",
      "THPTQG",
      "ON_TAP",
      "THI_THU",
      "DE_CUONG",
      "CHUYEN_DE",
      "KHAC",
    ]);
    const cat =
      typeof parsed?.category === "string" && validCats.has(parsed.category)
        ? (parsed.category as ExamCategory)
        : undefined;

    return {
      title: typeof parsed?.title === "string" ? parsed.title.trim() : undefined,
      category: cat,
      days,
      detectedSubjects: Array.from(detected),
    };
  } catch {
    return {
      days: [],
      detectedSubjects: [],
      error: "JSON không hợp lệ — vui lòng kiểm tra lại dấu ngoặc/dấu phẩy.",
    };
  }
}

export function UpcomingExamCard({
  onAskLumiForExam,
  lumiLoading = false,
}: {
  onAskLumiForExam?: () => void;
  lumiLoading?: boolean;
}) {
  const { profile, updateProfile, serviceStatus } = useStudy();
  const current = profile.upcomingExam || null;

  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(current?.title || "");
  const [examDate, setExamDate] = useState(
    current?.examDate || addDaysKey(14)
  );
  const [examEndDate, setExamEndDate] = useState(
    current?.examEndDate || ""
  );
  const [scheduleMap, setScheduleMap] = useState<Record<string, string>>(() => {
    const m: Record<string, string> = {};
    for (const d of current?.dailySchedule || []) m[d.date] = d.subjects;
    return m;
  });
  const [category, setCategory] = useState<ExamCategory>(
    current?.category || "KTCK"
  );
  const [subjects, setSubjects] = useState<string[]>(
    current?.subjects?.length ? current.subjects : [...THPTQG_2027_SUBJECTS]
  );
  const [scoreGoal, setScoreGoal] = useState(current?.scoreGoal || "");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showJsonBox, setShowJsonBox] = useState(false);
  const [jsonInput, setJsonInput] = useState("");
  const [jsonMsg, setJsonMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [showSchedulePreview, setShowSchedulePreview] = useState(false);

  const dateRangeList = enumerateDates(
    examDate,
    examEndDate && examEndDate >= examDate ? examEndDate : examDate,
    14
  );

  function handleApplyScheduleJson() {
    if (!jsonInput.trim()) return;
    const res = parseScheduleJson(jsonInput);
    if (res.error) {
      setJsonMsg({ type: "err", text: res.error });
      return;
    }
    const firstDate = res.days[0].date;
    const lastDate = res.days[res.days.length - 1].date;
    setExamDate(firstDate);
    setExamEndDate(lastDate > firstDate ? lastDate : "");
    const nextMap: Record<string, string> = {};
    for (const d of res.days) nextMap[d.date] = d.subjects;
    setScheduleMap(nextMap);
    if (res.title && !title.trim()) setTitle(res.title);
    if (res.category) setCategory(res.category);
    if (res.detectedSubjects.length > 0) setSubjects(res.detectedSubjects);
    setJsonMsg({
      type: "ok",
      text: `Đã nhập lịch thi ${res.days.length} ngày (${fmtShortDate(firstDate)}${lastDate > firstDate ? ` → ${fmtShortDate(lastDate)}` : ""}) và tự điền môn học!`,
    });
    setShowJsonBox(false);
  }

  async function handleCopySchedulePrompt() {
    await navigator.clipboard.writeText(SCHEDULE_PROMPT);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2500);
  }

  function openEditor() {
    setTitle(current?.title || "");
    setExamDate(current?.examDate || addDaysKey(14));
    setExamEndDate(current?.examEndDate || "");
    const m: Record<string, string> = {};
    for (const d of current?.dailySchedule || []) m[d.date] = d.subjects;
    setScheduleMap(m);
    setCategory(current?.category || "KTCK");
    setSubjects(
      current?.subjects?.length ? current.subjects : [...THPTQG_2027_SUBJECTS]
    );
    setScoreGoal(current?.scoreGoal || "");
    setEditing(true);
  }

  function toggleSubject(s: string) {
    setSubjects((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !examDate) return;
    setSaving(true);
    setSaveError(null);
    try {
      const normalizedEnd =
        examEndDate && examEndDate > examDate ? examEndDate : "";
      const range = enumerateDates(examDate, normalizedEnd || examDate, 10);
      const dailySchedule: UpcomingExamDay[] = range
        .map((date) => ({ date, subjects: (scheduleMap[date] || "").trim() }))
        .filter((item) => item.subjects.length > 0);

      const next: UpcomingExam = {
        title: title.trim(),
        examDate,
        category,
        subjects: subjects.length ? subjects : [...THPTQG_2027_SUBJECTS],
      };
      if (normalizedEnd) next.examEndDate = normalizedEnd;
      if (dailySchedule.length > 0) next.dailySchedule = dailySchedule;
      if (scoreGoal.trim()) next.scoreGoal = scoreGoal.trim();
      await updateProfile({ upcomingExam: next });
      setEditing(false);
    } catch (err) {
      setSaveError(
        err instanceof Error && err.message.includes("permission")
          ? "Thiếu quyền ghi Firestore! Hãy copy file firestore.rules mới nhất và bấm Publish trên Firebase Console rồi thử lưu lại."
          : err instanceof Error
          ? err.message
          : "Không thể lưu kỳ thi gần nhất."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleClear() {
    if (!window.confirm("Xóa mốc kỳ thi gần nhất hiện tại?")) return;
    await updateProfile({ upcomingExam: null });
    setEditing(false);
  }

  // ===== FORM VIEW =====
  if (editing) {
    return (
      <form
        onSubmit={handleSave}
        className="rounded-3xl bg-white border-2 border-indigo-200 p-5 sm:p-6 space-y-4 shadow-xs animate-fade-up"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-indigo-600" />
            Cài đặt Kỳ thi / Mốc mục tiêu gần nhất
          </h2>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Tên kỳ thi / mục tiêu gần nhất *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Kiểm tra Cuối học kỳ I hoặc Thi thử THPTQG Đợt 1"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-400 text-sm font-semibold outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Ngày bắt đầu thi *
            </label>
            <input
              type="date"
              required
              value={examDate}
              onChange={(e) => {
                const nextStart = e.target.value;
                setExamDate(nextStart);
                if (examEndDate && examEndDate < nextStart) {
                  setExamEndDate(nextStart);
                }
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold outline-none focus:border-indigo-400"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Ngày kết thúc (nếu thi nhiều ngày)
            </label>
            <input
              type="date"
              value={examEndDate}
              min={examDate}
              onChange={(e) => setExamEndDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold outline-none focus:border-indigo-400"
            />
            <p className="text-[10px] text-slate-400 mt-1">
              Để trống nếu chỉ thi 1 ngày. Lumi sẽ tự động cổ vũ đúng từng ngày thi!
            </p>
          </div>
        </div>

        {/* Lịch thi chi tiết từng ngày (tuỳ chọn) + Nhập JSON lịch thi */}
        {dateRangeList.length > 0 && (
          <div className="rounded-2xl bg-indigo-50/60 border border-indigo-200/80 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-indigo-900">
                Lịch thi từng ngày (tuỳ chọn — {dateRangeList.length} ngày)
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowJsonBox((v) => !v);
                    setJsonMsg(null);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    showJsonBox
                      ? "bg-indigo-600 text-white"
                      : "bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-100/70"
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  {showJsonBox ? "Đóng nhập JSON" : "Nhập JSON lịch thi"}
                </button>
                <button
                  type="button"
                  onClick={handleCopySchedulePrompt}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    copiedPrompt
                      ? "bg-emerald-600 text-white"
                      : "bg-white border border-slate-200 text-slate-600 hover:border-indigo-300"
                  }`}
                  title="Copy prompt để gửi ảnh lịch thi cho AI chuyển sang JSON"
                >
                  {copiedPrompt ? (
                    <>
                      <Check className="w-3 h-3" />
                      Đã copy Prompt!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      Copy Prompt ảnh → JSON
                    </>
                  )}
                </button>
              </div>
            </div>

            {showJsonBox && (
              <div className="rounded-xl bg-white border border-indigo-200 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-600">
                    Dán JSON lịch thi (hỗ trợ ngày <code className="font-mono">YYYY-MM-DD</code> hoặc <code className="font-mono">DD/MM/YYYY</code>, tự điền khoảng ngày &amp; môn):
                  </span>
                  <button
                    type="button"
                    onClick={() => setJsonInput(SAMPLE_SCHEDULE_JSON)}
                    className="text-[11px] font-bold text-indigo-600 hover:underline shrink-0 cursor-pointer"
                  >
                    Điền JSON mẫu
                  </button>
                </div>
                <textarea
                  rows={6}
                  value={jsonInput}
                  onChange={(e) => setJsonInput(e.target.value)}
                  placeholder='{"title":"KTCK I","category":"KTCK","schedule":[{"date":"28/12/2026","sessions":[{"session":"Sáng","subject":"Ngữ Văn","duration":"90 phút"}]}]}'
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-mono text-[11px] text-slate-800 outline-none focus:bg-white focus:border-indigo-400"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowJsonBox(false)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold hover:bg-slate-200 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyScheduleJson}
                    disabled={!jsonInput.trim()}
                    className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white text-[11px] font-bold hover:bg-indigo-700 cursor-pointer disabled:opacity-50"
                  >
                    Áp dụng lịch thi JSON
                  </button>
                </div>
              </div>
            )}

            {jsonMsg && (
              <div
                className={`px-3 py-2 rounded-xl text-[11px] font-bold ${
                  jsonMsg.type === "ok"
                    ? "bg-emerald-50 border border-emerald-200 text-emerald-700"
                    : "bg-rose-50 border border-rose-200 text-rose-700"
                }`}
              >
                {jsonMsg.text}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {dateRangeList.map((d, idx) => (
                <div key={d} className="flex items-center gap-2">
                  <span className="text-[11px] font-extrabold text-indigo-700 bg-white border border-indigo-200 px-2 py-1.5 rounded-lg shrink-0 tabular-nums">
                    N{idx + 1} ({fmtShortDate(d)})
                  </span>
                  <input
                    type="text"
                    value={scheduleMap[d] || ""}
                    onChange={(e) =>
                      setScheduleMap((prev) => ({ ...prev, [d]: e.target.value }))
                    }
                    placeholder="VD: Sáng Toán, Chiều Văn..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs outline-none focus:border-indigo-400"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Loại kỳ thi
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExamCategory)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold"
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
              Mục tiêu điểm số (tuỳ chọn)
            </label>
            <input
              type="text"
              value={scoreGoal}
              onChange={(e) => setScoreGoal(e.target.value)}
              placeholder="VD: Toán 9+, Lý 8.5+, Văn 8+, Tin 9+"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm outline-none focus:border-indigo-400"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-bold text-slate-600">
              Các môn trọng tâm của kỳ thi này
            </label>
            <button
              type="button"
              onClick={() => setSubjects([...THPTQG_2027_SUBJECTS])}
              className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
            >
              Chọn nhanh 4 môn THPTQG 2027
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SUBJECTS.map((s) => {
              const active = subjects.includes(s);
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggleSubject(s)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    active
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:border-indigo-300"
                  }`}
                >
                  {active && <Check className="w-3 h-3 stroke-[3]" />}
                  {s}
                </button>
              );
            })}
          </div>
        </div>

        {saveError && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
            {saveError}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold hover:bg-slate-200 cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={saving || !title.trim()}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            Lưu kỳ thi gần nhất
          </button>
        </div>
      </form>
    );
  }

  // ===== EMPTY PROMPT VIEW =====
  if (!current) {
    return (
      <div className="rounded-3xl bg-gradient-to-r from-indigo-50/80 via-white to-amber-50/70 border border-dashed border-indigo-300 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
            <CalendarClock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              Cài đặt Kỳ thi / Mốc mục tiêu gần nhất
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Cho Lumi biết ngày thi KTGK, KTCK hay thi thử sắp tới để Lumi tự đếm ngược và tạo mục tiêu + deadline bám sát trước ngày thi!
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openEditor}
          className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 shadow-sm shadow-indigo-500/20 transition cursor-pointer"
        >
          <CalendarClock className="w-4 h-4" />
          Thiết lập kỳ thi gần nhất
        </button>
      </div>
    );
  }

  // ===== ACTIVE COUNTDOWN VIEW =====
  const todayKey = getLocalDateKey();
  const endDate =
    current.examEndDate && current.examEndDate >= current.examDate
      ? current.examEndDate
      : current.examDate;
  const isMultiDay = endDate > current.examDate;
  const allDays = enumerateDates(current.examDate, endDate, 14);
  const totalExamDays = allDays.length || 1;
  const examDayIdx = allDays.indexOf(todayKey); // >= 0 nếu hôm nay là ngày thi
  const isExamDay = examDayIdx !== -1;
  const isFinished = todayKey > endDate;
  const daysLeft = daysUntil(current.examDate);
  const cat = CATEGORY_MAP[current.category] || CATEGORY_MAP.KHAC;
  const formattedDate = current.examDate.split("-").reverse().join("/");
  const formattedEndDate = endDate.split("-").reverse().join("/");
  const todaySchedule = (current.dailySchedule || []).find(
    (d) => d.date === todayKey
  );

  return (
    <div
      className={`rounded-3xl text-white p-5 sm:p-6 shadow-lg relative overflow-hidden ${
        isExamDay
          ? "bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 shadow-orange-500/25"
          : "bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-700 shadow-indigo-500/20"
      }`}
    >
      <div className="absolute -right-12 -top-12 w-44 h-44 rounded-full bg-white/10 blur-2xl pointer-events-none" />
      <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-4 min-w-0">
          {/* Countdown Box */}
          <div className="shrink-0 w-20 h-20 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/25 flex flex-col items-center justify-center text-center px-1">
            {isExamDay ? (
              <>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-yellow-100">
                  Ngày thi
                </span>
                <span className="text-xl font-extrabold leading-none my-0.5 tabular-nums">
                  🍀 {examDayIdx + 1}/{totalExamDays}
                </span>
                <span className="text-[10px] font-bold text-white/90">
                  Cố lên!
                </span>
              </>
            ) : isFinished ? (
              <>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-200">
                  Hoàn tất
                </span>
                <span className="text-2xl font-extrabold leading-none my-0.5">
                  🏁
                </span>
              </>
            ) : (
              <>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-200">
                  Còn
                </span>
                <span className="text-2xl font-extrabold leading-none my-0.5 tabular-nums">
                  {daysLeft}
                </span>
                <span className="text-[10px] font-semibold text-indigo-100">
                  ngày
                </span>
              </>
            )}
          </div>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold">
                {cat.label}
              </span>
              <span className="text-xs font-semibold text-white/90">
                {isMultiDay ? (
                  <>
                    Lịch thi:{" "}
                    <strong className="text-white">
                      {formattedDate} → {formattedEndDate} ({totalExamDays} ngày)
                    </strong>
                  </>
                ) : (
                  <>
                    Ngày thi:{" "}
                    <strong className="text-white">{formattedDate}</strong>
                  </>
                )}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold leading-tight">
              {current.title}
            </h2>
            {isExamDay && (
              <p className="text-xs sm:text-sm text-yellow-50 font-extrabold bg-white/15 px-3 py-1.5 rounded-xl inline-block">
                🍀 Chúc {profile.nickname || "bạn"} bình tĩnh, tự tin và làm bài thật xuất sắc hôm nay!
                {todaySchedule?.subjects ? ` — Môn hôm nay: ${todaySchedule.subjects}` : ""}
              </p>
            )}
            {current.scoreGoal && (
              <p className="text-xs text-amber-100 font-bold">
                🎯 Mục tiêu: {current.scoreGoal}
              </p>
            )}
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {(current.subjects || []).map((s) => (
                <span
                  key={s}
                  className="px-2 py-0.5 rounded-md bg-white/15 text-[11px] font-semibold"
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onAskLumiForExam && (
            <button
              type="button"
              onClick={onAskLumiForExam}
              disabled={lumiLoading || !serviceStatus.groq}
              className="btn-shine inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold hover:bg-amber-300 transition cursor-pointer disabled:opacity-60"
            >
              {lumiLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              Lumi tạo mục tiêu theo kỳ thi này
            </button>
          )}
          {(current.dailySchedule?.length || 0) > 0 && (
            <button
              type="button"
              onClick={() => setShowSchedulePreview((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition cursor-pointer"
            >
              Lịch thi ({current.dailySchedule!.length} ngày)
              {showSchedulePreview ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={openEditor}
            className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            Sửa
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="p-2.5 rounded-xl bg-white/10 hover:bg-rose-500/80 text-white transition cursor-pointer"
            title="Xóa kỳ thi gần nhất"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Lịch thi từng ngày (mở rộng khi bấm) */}
      {showSchedulePreview && (current.dailySchedule?.length || 0) > 0 && (
        <div className="relative mt-4 pt-4 border-t border-white/20 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {current.dailySchedule!.map((d, idx) => {
            const isToday = d.date === todayKey;
            return (
              <div
                key={d.date}
                className={`px-3 py-2 rounded-xl border text-xs flex items-start gap-2 ${
                  isToday
                    ? "bg-amber-300 text-slate-950 border-amber-200 font-extrabold"
                    : "bg-white/10 text-white border-white/15"
                }`}
              >
                <span className="shrink-0 font-extrabold tabular-nums">
                  N{idx + 1} ({fmtShortDate(d.date)}):
                </span>
                <span className="leading-snug">{d.subjects}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
