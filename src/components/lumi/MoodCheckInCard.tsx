"use client";

import React, { useMemo, useState } from "react";
import {
  CalendarClock,
  HeartHandshake,
  Loader2,
  MoonStar,
  Send,
  Sparkles,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { computeGoalProgress, formatDeadline } from "@/lib/goals";
import { buildLumiContext } from "@/lib/lumiContext";
import { getLocalDateKey } from "@/lib/scoring";
import { MoodCheckIn, MoodLevel } from "@/types";
import { LumiMascot } from "@/components/svg/StudyGraphics";
import { MathText } from "@/components/ui/MathText";

const MOODS: {
  value: MoodLevel;
  emoji: string;
  label: string;
  ring: string;
}[] = [
  {
    value: "great",
    emoji: "🤩",
    label: "Tuyệt vời",
    ring: "border-emerald-300 bg-emerald-50 text-emerald-700",
  },
  {
    value: "good",
    emoji: "😊",
    label: "Ổn áp",
    ring: "border-sky-300 bg-sky-50 text-sky-700",
  },
  {
    value: "okay",
    emoji: "😌",
    label: "Bình thường",
    ring: "border-indigo-300 bg-indigo-50 text-indigo-700",
  },
  {
    value: "tired",
    emoji: "😮‍💨",
    label: "Hơi mệt",
    ring: "border-amber-300 bg-amber-50 text-amber-700",
  },
  {
    value: "stressed",
    emoji: "😣",
    label: "Áp lực",
    ring: "border-rose-300 bg-rose-50 text-rose-700",
  },
];

const MOOD_EMOJI_MAP = Object.fromEntries(
  MOODS.map((m) => [m.value, m.emoji])
) as Record<MoodLevel, string>;

export function MoodCheckInCard() {
  const {
    profile,
    exams,
    attempts,
    goals,
    topicBanks,
    moodLogs,
    saveMoodLog,
  } = useStudy();

  const todayKey = getLocalDateKey();
  const isEvening = new Date().getHours() >= 18;
  const todayLog = useMemo(
    () => moodLogs.find((m) => m.date === todayKey) || null,
    [moodLogs, todayKey]
  );

  const nearestGoal = useMemo(() => {
    const active = goals
      .filter((g) => g.status === "active")
      .map((g) => ({ goal: g, progress: computeGoalProgress(g, attempts) }))
      .filter((x) => !x.progress.done)
      .sort((a, b) => a.goal.deadline.localeCompare(b.goal.deadline));
    return active[0] || null;
  }, [goals, attempts]);

  const [selectedMood, setSelectedMood] = useState<MoodLevel | null>(
    todayLog?.mood || null
  );
  const [note, setNote] = useState(todayLog?.note || "");
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedMood || submitting) return;
    setSubmitting(true);

    try {
      let lumiReply = "";
      try {
        const res = await fetch("/api/ai/coach", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "mood_checkin",
            profile,
            context: {
              mood: selectedMood,
              note,
              lumi: buildLumiContext(
                profile,
                exams,
                attempts,
                goals,
                topicBanks,
                moodLogs
              ),
            },
          }),
        });
        const data = await res.json();
        if (data.reply) lumiReply = data.reply;
      } catch {
        lumiReply = `Cảm ơn ${profile.nickname || profile.displayName} đã chia sẻ cảm xúc hôm nay nhé! Nghỉ ngơi thật tốt để ngày mai bứt phá tiếp nha 🌟`;
      }

      const log: MoodCheckIn = {
        id: todayKey,
        date: todayKey,
        mood: selectedMood,
        createdAt: new Date().toISOString(),
      };
      if (note.trim()) log.note = note.trim();
      if (lumiReply) log.lumiReply = lumiReply;

      await saveMoodLog(log);
      setEditing(false);
    } finally {
      setSubmitting(false);
    }
  }

  const showForm = !todayLog || editing;

  return (
    <section
      className={`rounded-3xl border p-5 sm:p-6 transition ${
        isEvening
          ? "bg-gradient-to-br from-indigo-50/90 via-white to-amber-50/60 border-indigo-200/90 shadow-sm"
          : "bg-white border-slate-200/90"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
            {isEvening ? (
              <MoonStar className="w-5 h-5" />
            ) : (
              <HeartHandshake className="w-5 h-5" />
            )}
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              {isEvening
                ? "Check-in cảm xúc cuối ngày cùng Lumi"
                : "Nhật ký cảm xúc học tập hôm nay"}
            </h2>
            <p className="text-xs text-slate-500">
              Chia sẻ cảm giác của {profile.nickname || profile.displayName} hôm nay để Lumi lắng nghe & tiếp thêm năng lượng nhé!
            </p>
          </div>
        </div>

        {/* Nearest Deadline Highlight Pill */}
        {nearestGoal && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
            <CalendarClock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span className="truncate max-w-[200px]">
              Gần nhất: {nearestGoal.goal.title}
            </span>
            <span className="px-1.5 py-0.5 rounded-md bg-white/80 text-[10px] font-extrabold">
              {formatDeadline(nearestGoal.progress.daysLeft)}
            </span>
          </div>
        )}
      </div>

      {showForm ? (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-5 gap-2">
            {MOODS.map((m) => {
              const active = selectedMood === m.value;
              return (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setSelectedMood(m.value)}
                  className={`py-2.5 px-1.5 rounded-2xl border-2 transition flex flex-col items-center gap-1 cursor-pointer ${
                    active
                      ? `${m.ring} scale-[1.03] shadow-xs`
                      : "bg-slate-50/70 border-slate-200 text-slate-600 hover:border-indigo-300"
                  }`}
                >
                  <span className="text-2xl leading-none">{m.emoji}</span>
                  <span className="text-[11px] font-bold text-center leading-tight">
                    {m.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Hôm nay học có gì vui hay khó khăn không? (tuỳ chọn)..."
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-indigo-400 text-sm outline-none"
            />
            <button
              type="submit"
              disabled={!selectedMood || submitting}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-bold hover:opacity-95 transition cursor-pointer disabled:opacity-50 shrink-0"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Lumi đang lắng nghe...
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  Gửi check-in
                </>
              )}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          <div className="rounded-2xl bg-violet-50/60 border border-violet-200/80 p-4 flex items-start gap-3.5">
            <div className="shrink-0">
              <LumiMascot
                size={52}
                mood={
                  todayLog.mood === "great" || todayLog.mood === "good"
                    ? "cheering"
                    : "happy"
                }
              />
            </div>
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-violet-900">
                  <Sparkles className="w-3.5 h-3.5 text-violet-600" />
                  Lumi nhắn gửi {profile.nickname || profile.displayName} •{" "}
                  <span>
                    {MOOD_EMOJI_MAP[todayLog.mood]}{" "}
                    {MOODS.find((m) => m.value === todayLog.mood)?.label}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMood(todayLog.mood);
                    setNote(todayLog.note || "");
                    setEditing(true);
                  }}
                  className="text-[11px] font-bold text-slate-400 hover:text-indigo-600 cursor-pointer"
                >
                  Cập nhật lại
                </button>
              </div>
              {todayLog.note && (
                <p className="text-xs italic text-slate-500">
                  “{todayLog.note}”
                </p>
              )}
              {todayLog.lumiReply && (
                <MathText
                  content={todayLog.lumiReply}
                  className="text-sm text-slate-800"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* 7-day Mood History Strip */}
      {moodLogs.length > 0 && (
        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-400">
            Cảm xúc gần đây:
          </span>
          <div className="flex items-center gap-2">
            {moodLogs.slice(0, 7).map((log) => (
              <span
                key={log.id}
                title={`${log.date}${log.note ? `: ${log.note}` : ""}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 text-xs font-semibold text-slate-600"
              >
                <span>{MOOD_EMOJI_MAP[log.mood]}</span>
                <span className="text-[10px]">
                  {log.date.split("-").reverse().slice(0, 2).join("/")}
                </span>
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
