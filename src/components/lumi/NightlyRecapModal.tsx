"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpenCheck,
  CalendarClock,
  Clock,
  Flame,
  Loader2,
  MoonStar,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { computeGoalProgress, formatDeadline } from "@/lib/goals";
import { buildLumiContext } from "@/lib/lumiContext";
import { computeEffectiveStreak, getLocalDateKey } from "@/lib/scoring";
import { MoodCheckIn, MoodLevel } from "@/types";
import { LumiMascot } from "@/components/svg/StudyGraphics";
import { MathText } from "@/components/ui/MathText";

const NIGHTLY_HOUR = 23; // Tự động hiện vào lúc 23:00 mỗi ngày

const MOODS: { value: MoodLevel; emoji: string; label: string }[] = [
  { value: "great", emoji: "🤩", label: "Tuyệt vời" },
  { value: "good", emoji: "😊", label: "Ổn áp" },
  { value: "okay", emoji: "😌", label: "Bình thường" },
  { value: "tired", emoji: "😮‍💨", label: "Hơi mệt" },
  { value: "stressed", emoji: "😣", label: "Áp lực" },
];

const STARS = [
  { top: "10%", left: "12%", delay: "0s", size: 6 },
  { top: "18%", left: "82%", delay: "0.7s", size: 8 },
  { top: "30%", left: "24%", delay: "1.4s", size: 5 },
  { top: "14%", left: "58%", delay: "0.3s", size: 6 },
  { top: "42%", left: "88%", delay: "1.1s", size: 5 },
  { top: "68%", left: "10%", delay: "1.8s", size: 7 },
  { top: "76%", left: "84%", delay: "0.5s", size: 6 },
];

export function NightlyRecapModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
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
  const todayLog = useMemo(
    () => moodLogs.find((m) => m.date === todayKey) || null,
    [moodLogs, todayKey]
  );

  // Slide 0: Intro animation -> Slide 1: Today's animated recap -> Slide 2: Mood check-in + Lumi reply
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [selectedMood, setSelectedMood] = useState<MoodLevel | null>(
    todayLog?.mood || null
  );
  const [note, setNote] = useState(todayLog?.note || "");
  const [submitting, setSubmitting] = useState(false);

  const todayStats = useMemo(() => {
    const todayAtts = attempts.filter(
      (a) => getLocalDateKey(new Date(a.completedAt)) === todayKey
    );
    const totalMinutes = Math.round(
      todayAtts.reduce((s, a) => s + a.durationSeconds, 0) / 60
    );
    const bestScore =
      todayAtts.length > 0 ? Math.max(...todayAtts.map((a) => a.score)) : null;
    const streak = computeEffectiveStreak(profile.streak);
    const activeGoals = goals
      .filter((g) => g.status === "active")
      .map((g) => ({ goal: g, p: computeGoalProgress(g, attempts) }))
      .filter((x) => !x.p.done)
      .sort((a, b) => a.goal.deadline.localeCompare(b.goal.deadline));

    return {
      count: todayAtts.length,
      totalMinutes,
      bestScore,
      streak,
      nearest: activeGoals[0] || null,
    };
  }, [attempts, goals, profile.streak, todayKey]);

  // Reset to slide 0 when modal opens & auto-advance slide 0 -> 1 after 2.4s
  useEffect(() => {
    if (!open) return;
    setStep(0);
    setSelectedMood(todayLog?.mood || null);
    setNote(todayLog?.note || "");
    const t = setTimeout(() => {
      setStep((s) => (s === 0 ? 1 : s));
    }, 2400);
    return () => clearTimeout(t);
  }, [open, todayLog?.mood, todayLog?.note]);

  if (!open) return null;

  const studentName = profile.nickname || profile.displayName || "Minh Thông";

  async function handleSubmitMood(e: React.FormEvent) {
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
        lumiReply = `Cảm ơn ${studentName} đã cố gắng suốt hôm nay nhé! Nghỉ ngơi thật ngon giấc để ngày mai tiếp tục bứt phá nha 🌙`;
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
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md">
      <div className="relative w-full max-w-lg rounded-[32px] overflow-hidden border border-indigo-400/30 bg-gradient-to-b from-[#131836] via-[#181e44] to-[#0f142d] text-white shadow-2xl shadow-indigo-950/80 animate-pop-in">
        {/* Twinkling night stars */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {STARS.map((st, idx) => (
            <span
              key={idx}
              className="absolute rounded-full bg-amber-200 animate-twinkle"
              style={{
                top: st.top,
                left: st.left,
                width: st.size,
                height: st.size,
                animationDelay: st.delay,
              }}
            />
          ))}
          <div className="absolute -top-20 -right-20 w-56 h-56 rounded-full bg-violet-500/20 blur-3xl" />
          <div className="absolute -bottom-20 -left-20 w-56 h-56 rounded-full bg-indigo-500/20 blur-3xl" />
        </div>

        {/* Top Progress Dots + Close */}
        <div className="relative z-10 px-6 pt-5 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {[0, 1, 2].map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setStep(idx as 0 | 1 | 2)}
                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                  step === idx
                    ? "w-8 bg-amber-300"
                    : step > idx
                    ? "w-4 bg-indigo-400"
                    : "w-4 bg-white/20"
                }`}
                aria-label={`Bước ${idx + 1}`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/80 transition cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="relative z-10 p-6 sm:p-8 min-h-[380px] flex flex-col justify-center">
          {/* SLIDE 0: Cozy Night Intro */}
          {step === 0 && (
            <div className="text-center space-y-5 animate-pop-in">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-amber-200 text-xs font-bold">
                <MoonStar className="w-3.5 h-3.5" />
                Nhìn lại ngày {todayKey.split("-").reverse().join("/")}
              </div>
              <div className="flex justify-center">
                <LumiMascot
                  size={104}
                  mood="happy"
                  className="animate-float-slow"
                />
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-extrabold tracking-tight text-white">
                  Một ngày nữa lại khép lại 🌙
                </h2>
                <p className="text-sm text-indigo-200 max-w-sm mx-auto leading-relaxed">
                  Chào {studentName}, cùng Lumi điểm lại thành quả hôm nay và gửi gắm cảm xúc trước khi nghỉ ngơi nhé!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition cursor-pointer"
              >
                Xem tổng kết hôm nay
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* SLIDE 1: Animated Day Recap */}
          {step === 1 && (
            <div className="space-y-5 animate-pop-in">
              <div className="text-center space-y-1">
                <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Tổng kết hôm nay của {studentName}
                </div>
                <h2 className="text-xl font-extrabold text-white">
                  {todayStats.count > 0
                    ? "Hôm nay bạn đã rất nỗ lực! ✨"
                    : "Hôm nay nghỉ ngơi một chút cũng không sao 💙"}
                </h2>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div
                  className="rounded-2xl bg-white/10 border border-white/15 p-3.5 text-center animate-pop-in"
                  style={{ animationDelay: "0.08s" }}
                >
                  <BookOpenCheck className="w-5 h-5 text-sky-300 mx-auto mb-1.5" />
                  <div className="text-2xl font-extrabold text-white">
                    {todayStats.count}
                  </div>
                  <div className="text-[11px] text-indigo-200 font-medium">
                    Đề đã làm
                  </div>
                </div>

                <div
                  className="rounded-2xl bg-white/10 border border-white/15 p-3.5 text-center animate-pop-in"
                  style={{ animationDelay: "0.18s" }}
                >
                  <Clock className="w-5 h-5 text-emerald-300 mx-auto mb-1.5" />
                  <div className="text-2xl font-extrabold text-white">
                    {todayStats.totalMinutes}p
                  </div>
                  <div className="text-[11px] text-indigo-200 font-medium">
                    Thi thật
                  </div>
                </div>

                <div
                  className="rounded-2xl bg-white/10 border border-white/15 p-3.5 text-center animate-pop-in"
                  style={{ animationDelay: "0.28s" }}
                >
                  <Flame className="w-5 h-5 text-orange-400 fill-orange-400 mx-auto mb-1.5" />
                  <div className="text-2xl font-extrabold text-white">
                    {todayStats.streak}
                  </div>
                  <div className="text-[11px] text-indigo-200 font-medium">
                    Chuỗi ngày
                  </div>
                </div>
              </div>

              {todayStats.nearest && (
                <div
                  className="rounded-2xl bg-amber-400/15 border border-amber-300/30 p-3.5 flex items-center gap-3 animate-pop-in"
                  style={{ animationDelay: "0.36s" }}
                >
                  <CalendarClock className="w-5 h-5 text-amber-300 shrink-0" />
                  <div className="min-w-0 text-xs">
                    <div className="font-bold text-amber-200">
                      Deadline gần nhất ({formatDeadline(todayStats.nearest.p.daysLeft)})
                    </div>
                    <div className="text-white font-semibold truncate">
                      {todayStats.nearest.goal.title} — đạt{" "}
                      {todayStats.nearest.p.pct}%
                    </div>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 font-extrabold text-sm hover:opacity-95 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                Check-in cảm xúc cuối ngày
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* SLIDE 2: Mood Check-In + Lumi AI Goodnight Reply */}
          {step === 2 && (
            <div className="space-y-4 animate-pop-in">
              {todayLog && !submitting ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <LumiMascot size={54} mood="cheering" />
                    <div>
                      <div className="text-xs font-bold text-amber-300 flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" />
                        Lumi chúc ngủ ngon {studentName}
                      </div>
                      <div className="text-xs text-indigo-200 mt-0.5">
                        Cảm xúc hôm nay:{" "}
                        {MOODS.find((m) => m.value === todayLog.mood)?.emoji}{" "}
                        {MOODS.find((m) => m.value === todayLog.mood)?.label}
                      </div>
                    </div>
                  </div>

                  {todayLog.lumiReply && (
                    <div className="rounded-2xl bg-white/10 border border-white/15 p-4 text-sm text-indigo-50 leading-relaxed max-h-56 overflow-y-auto">
                      <MathText
                        content={todayLog.lumiReply}
                        className="text-white"
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-500 text-white font-extrabold text-sm hover:opacity-95 transition cursor-pointer"
                  >
                    Chúc ngủ ngon, hẹn gặp lại ngày mai! 🌙
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitMood} className="space-y-4">
                  <div className="text-center space-y-1">
                    <h2 className="text-lg font-extrabold text-white">
                      Hôm nay {studentName} thấy thế nào? 💛
                    </h2>
                    <p className="text-xs text-indigo-200">
                      Chọn cảm xúc của bạn để Lumi gửi lời cổ vũ & lưu nhật ký nhé
                    </p>
                  </div>

                  <div className="grid grid-cols-5 gap-2">
                    {MOODS.map((m) => {
                      const active = selectedMood === m.value;
                      return (
                        <button
                          key={m.value}
                          type="button"
                          onClick={() => setSelectedMood(m.value)}
                          className={`py-2.5 px-1 rounded-2xl border transition flex flex-col items-center gap-1 cursor-pointer ${
                            active
                              ? "bg-amber-400/25 border-amber-300 scale-105 text-white"
                              : "bg-white/5 border-white/15 text-indigo-200 hover:bg-white/10"
                          }`}
                        >
                          <span className="text-2xl leading-none">{m.emoji}</span>
                          <span className="text-[10px] font-bold text-center leading-tight">
                            {m.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Ghi lại 1 dòng về ngày hôm nay (tuỳ chọn)..."
                    className="w-full px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-sm text-white placeholder:text-indigo-200/60 outline-none focus:border-amber-300"
                  />

                  <button
                    type="submit"
                    disabled={!selectedMood || submitting}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 font-extrabold text-sm hover:opacity-95 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Lumi đang viết lời nhắn cho bạn...
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        Gửi cho Lumi
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Hook tự động bật NightlyRecapModal lúc 23:00 mỗi ngày (1 lần/ngày nếu chưa check-in) */
export function useNightlyRecapTrigger(enabled: boolean) {
  const { moodLogs, dataLoading } = useStudy();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!enabled || dataLoading) return;

    const checkTime = () => {
      const now = new Date();
      const hour = now.getHours();
      // Kích hoạt vào khung 23:00 - 23:59 mỗi ngày
      if (hour < NIGHTLY_HOUR) return;

      const todayKey = getLocalDateKey(now);
      const alreadyCheckedIn = moodLogs.some((m) => m.date === todayKey);
      const dismissedKey = `mystudy_nightly_dismissed_${todayKey}`;
      const alreadyDismissed =
        typeof window !== "undefined" &&
        window.localStorage.getItem(dismissedKey) === "1";

      if (!alreadyCheckedIn && !alreadyDismissed) {
        setOpen(true);
      }
    };

    checkTime();
    const timer = setInterval(checkTime, 60_000);
    return () => clearInterval(timer);
  }, [enabled, dataLoading, moodLogs]);

  function handleClose() {
    setOpen(false);
    try {
      window.localStorage.setItem(
        `mystudy_nightly_dismissed_${getLocalDateKey()}`,
        "1"
      );
    } catch {}
  }

  return { open, setOpen, handleClose };
}
