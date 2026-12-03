"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  Clock,
  FolderKanban,
  Play,
  Sparkles,
  Target,
  TrendingUp,
  Award,
  Check,
  Flag,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { CATEGORY_MAP, isMistakeDrillExam } from "@/lib/constants";
import {
  computeEffectiveStreak,
  formatMinutesLabel,
  getLocalDateKey,
} from "@/lib/scoring";
import { computeGoalProgress, daysUntil } from "@/lib/goals";
import {
  StreakFlameSvg,
  StudyHeroSvg,
} from "@/components/svg/StudyGraphics";
import {
  CustomBadgeSvg,
  computeAchievements,
} from "@/components/svg/BadgeIllustrations";
import { ProgressRingSvg } from "@/components/svg/AnalyticsCharts";
import { LumiDailyCard } from "@/components/lumi/LumiDailyCard";
import { GoalCard } from "@/components/goals/GoalCard";

function getGreetingByHour(): { text: string; emoji: string } {
  const h = new Date().getHours();
  if (h < 12) return { text: "Chào buổi sáng", emoji: "☀️" };
  if (h < 18) return { text: "Chào buổi chiều", emoji: "🌤️" };
  return { text: "Chào buổi tối", emoji: "🌙" };
}

export default function DashboardPage() {
  const { exams, attempts, goals, mistakes, profile, dataLoading } = useStudy();
  const [showAllBadges, setShowAllBadges] = React.useState(false);

  const effectiveStreak = computeEffectiveStreak(profile.streak);
  const todayKey = getLocalDateKey();
  const studiedToday = profile.streak.activeDates.includes(todayKey);
  const greeting = getGreetingByHour();

  const stats = useMemo(() => {
    const totalAttempts = attempts.length;
    const avgScore =
      totalAttempts > 0
        ? attempts.reduce((acc, a) => acc + a.score, 0) / totalAttempts
        : 0;
    const bestScore =
      totalAttempts > 0 ? Math.max(...attempts.map((a) => a.score)) : 0;
    const totalMinutes = Math.round(
      attempts.reduce((acc, a) => acc + a.durationSeconds, 0) / 60
    );
    const todayAttempts = attempts.filter(
      (a) => getLocalDateKey(new Date(a.completedAt)) === todayKey
    ).length;

    return {
      totalAttempts,
      avgScore,
      bestScore,
      totalMinutes,
      todayAttempts,
    };
  }, [attempts, todayKey]);

  const activeGoals = useMemo(
    () =>
      goals
        .filter(
          (g) => g.status === "active" && !computeGoalProgress(g, attempts).done
        )
        .sort((a, b) => a.deadline.localeCompare(b.deadline)),
    [goals, attempts]
  );

  // Last 7 days bubbles
  const last7Days = useMemo(() => {
    const dayNames = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
    const activeSet = new Set(profile.streak.activeDates);
    const arr = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = getLocalDateKey(d);
      arr.push({
        key,
        label: dayNames[d.getDay()],
        isToday: i === 0,
        active: activeSet.has(key),
      });
    }
    return arr;
  }, [profile.streak.activeDates]);

  const readyExams = useMemo(
    () =>
      exams
        .filter((e) => !isMistakeDrillExam(e))
        .sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || "")),
    [exams]
  );

  // Giữ chuỗi chỉ cần hoàn thành 1 đề bất kỳ mỗi ngày
  const streakDoneToday = studiedToday || stats.todayAttempts >= 1;
  const streakRingPct = streakDoneToday ? 100 : 0;

  const achievements = useMemo(
    () => computeAchievements(attempts, profile, goals, mistakes),
    [attempts, profile, goals, mistakes]
  );
  const unlockedBadgesCount = achievements.filter((a) => a.unlocked).length;
  const visibleBadges = showAllBadges ? achievements : achievements.slice(0, 6);

  if (dataLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-44 rounded-3xl bg-white border border-slate-200" />
        <div className="h-40 rounded-3xl bg-white border border-slate-200" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-2xl bg-white border border-slate-200" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7 stagger-children">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-[28px] glass border shadow-sm p-6 sm:p-8">
        <div className="absolute -right-16 -bottom-16 w-64 h-64 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />
        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 border border-indigo-200/80 text-indigo-700 text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Mục tiêu: {profile.targetGoal}</span>
              </div>
              {profile.upcomingExam ? (
                <Link
                  href="/goals"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-extrabold hover:bg-amber-100 transition"
                >
                  <span>
                    ⏳{" "}
                    {(() => {
                      const d = daysUntil(profile.upcomingExam.examDate);
                      return d > 0
                        ? `Còn ${d} ngày`
                        : d === 0
                        ? "Hôm nay thi"
                        : "Kỳ thi gần nhất";
                    })()}
                    : {profile.upcomingExam.title}
                  </span>
                </Link>
              ) : (
                <Link
                  href="/goals"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-dashed border-indigo-300 text-indigo-600 text-xs font-bold hover:bg-indigo-50 transition"
                >
                  + Đặt kỳ thi gần nhất
                </Link>
              )}
            </div>

            <div>
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 leading-tight">
                {greeting.emoji} {greeting.text},{" "}
                <span className="text-gradient">
                  {profile.nickname || profile.displayName}
                </span>
                !
              </h1>
              <p className="mt-2 text-sm text-slate-500 max-w-xl leading-relaxed">
                {studiedToday
                  ? `Tuyệt vời! Bạn đã hoàn thành ${stats.todayAttempts} đề hôm nay và giữ vững chuỗi ${effectiveStreak} ngày liên tiếp.`
                  : "Bắt đầu nhanh một đề thi thật hoặc nhận thử thách từ Lumi AI để nối dài chuỗi ngày học hôm nay nhé."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/exams"
                className="btn-shine group inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 animate-gradient-x text-white text-sm font-bold shadow-lg shadow-indigo-500/25 hover:opacity-95 transition active:scale-[0.98]"
              >
                <Play className="w-4 h-4 fill-white transition-transform group-hover:scale-110" />
                Vào phòng thi ngay
              </Link>
              <Link
                href="/manage"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-slate-700 border border-slate-200 text-sm font-bold hover:border-indigo-300 hover:text-indigo-700 transition"
              >
                <FolderKanban className="w-4 h-4" />
                Quản lý đề
              </Link>
              <Link
                href="/goals"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-50 text-violet-700 border border-violet-200 text-sm font-bold hover:bg-violet-100 transition"
              >
                <Target className="w-4 h-4" />
                Mục tiêu ({activeGoals.length})
              </Link>
            </div>
          </div>

          <div className="hidden lg:flex lg:col-span-4 justify-end">
            <StudyHeroSvg className="w-full max-w-[260px]" />
          </div>
        </div>
      </section>

      {/* Proactive Lumi AI Daily Suggestions + One-Click Goal Creation */}
      <LumiDailyCard />

      {/* Active Goals & Deadlines Strip */}
      {activeGoals.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Flag className="w-4.5 h-4.5 text-violet-600" />
              Mục tiêu & Deadline đang chạy
            </h2>
            <Link
              href="/goals"
              className="text-xs font-bold text-indigo-600 hover:underline inline-flex items-center gap-1"
            >
              Quản lý tất cả ({activeGoals.length})
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeGoals.slice(0, 3).map((g) => (
              <GoalCard key={g.id} goal={g} compact />
            ))}
          </div>
        </section>
      )}

      {/* Streak + Daily Goal + Quick Stats */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Streak Card */}
        <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200/90 shadow-xs p-6 flex flex-col justify-between gap-5 card-lift">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <StreakFlameSvg streak={effectiveStreak} size={58} />
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-slate-900">
                    {effectiveStreak}
                  </span>
                  <span className="text-sm font-bold text-orange-600">
                    ngày liên tiếp
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Kỷ lục cao nhất:{" "}
                  <strong className="text-slate-700">
                    {profile.streak.longest} ngày
                  </strong>{" "}
                  •{" "}
                  {streakDoneToday
                    ? "Đã giữ chuỗi hôm nay!"
                    : "Làm 1 đề bất kỳ hôm nay để giữ chuỗi!"}
                </p>
              </div>
            </div>

            <div className="hidden sm:block">
              <ProgressRingSvg
                percent={streakRingPct}
                size={76}
                stroke={7}
                color={streakDoneToday ? "#10B981" : "#F97316"}
                label={
                  streakDoneToday
                    ? `${Math.max(1, stats.todayAttempts)} đề`
                    : "0/1"
                }
                sublabel={streakDoneToday ? "Giữ chuỗi" : "Cần 1 đề"}
              />
            </div>
          </div>

          {/* 7-day bubbles */}
          <div className="grid grid-cols-7 gap-2 pt-3 border-t border-slate-100">
            {last7Days.map((d) => (
              <div key={d.key} className="flex flex-col items-center gap-1.5">
                <span
                  className={`text-[11px] font-bold ${
                    d.isToday ? "text-indigo-600" : "text-slate-400"
                  }`}
                >
                  {d.label}
                </span>
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition ${
                    d.active
                      ? "bg-gradient-to-br from-orange-400 to-amber-500 text-white shadow-sm shadow-orange-400/30"
                      : d.isToday
                      ? "bg-indigo-50 border-2 border-dashed border-indigo-300 text-indigo-400"
                      : "bg-slate-100 text-slate-300"
                  }`}
                >
                  {d.active ? (
                    <Check className="w-4.5 h-4.5 stroke-[3]" />
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-current" />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 4 Metric Tiles */}
        <div className="lg:col-span-5 grid grid-cols-2 gap-4 stagger-children">
          <div className="group rounded-2xl bg-white border border-slate-200/90 p-4 flex flex-col justify-between card-lift relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-500 to-violet-500 opacity-80" />
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center transition-transform duration-200 group-hover:scale-110">
              <BookOpenCheck className="w-5 h-5" />
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                {stats.totalAttempts}
              </div>
              <div className="text-xs font-semibold text-slate-500">
                Lượt giải đề
              </div>
            </div>
          </div>

          <div className="group rounded-2xl bg-white border border-slate-200/90 p-4 flex flex-col justify-between card-lift relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 to-teal-500 opacity-80" />
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center transition-transform duration-200 group-hover:scale-110">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                {stats.avgScore.toFixed(1)}
                <span className="text-sm font-semibold text-slate-400">/10</span>
              </div>
              <div className="text-xs font-semibold text-slate-500">
                Điểm trung bình
              </div>
            </div>
          </div>

          <div className="group rounded-2xl bg-white border border-slate-200/90 p-4 flex flex-col justify-between card-lift relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-400 to-orange-500 opacity-80" />
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center transition-transform duration-200 group-hover:scale-110">
              <Target className="w-5 h-5" />
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                {stats.bestScore.toFixed(1)}
                <span className="text-sm font-semibold text-slate-400">/10</span>
              </div>
              <div className="text-xs font-semibold text-slate-500">
                Điểm cao nhất
              </div>
            </div>
          </div>

          <div className="group rounded-2xl bg-white border border-slate-200/90 p-4 flex flex-col justify-between card-lift relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-400 to-indigo-500 opacity-80" />
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center transition-transform duration-200 group-hover:scale-110">
              <Clock className="w-5 h-5" />
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                {stats.totalMinutes}
                <span className="text-sm font-semibold text-slate-400">p</span>
              </div>
              <div className="text-xs font-semibold text-slate-500">
                Thời gian thi thật
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Grid: Recent Exams + Achievements */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Exams */}
        <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200/90 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-extrabold text-slate-900">
              Đề thi sẵn sàng luyện tập
            </h2>
            <Link
              href="/exams"
              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
            >
              Xem tất cả ({readyExams.length})
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {readyExams.length === 0 ? (
            <div className="text-center py-10 text-sm text-slate-500">
              Bạn chưa có đề nào. Hãy vào mục{" "}
              <Link
                href="/manage?tab=json"
                className="text-indigo-600 font-bold underline"
              >
                Quản lý đề
              </Link>{" "}
              để thêm đề đầu tiên!
            </div>
          ) : (
            <div className="space-y-3">
              {readyExams.slice(0, 4).map((exam) => {
                const cat = CATEGORY_MAP[exam.category] || CATEGORY_MAP.KHAC;
                const examAttempts = attempts.filter(
                  (a) => a.examId === exam.id
                );
                const best =
                  examAttempts.length > 0
                    ? Math.max(...examAttempts.map((a) => a.score))
                    : null;

                return (
                  <div
                    key={exam.id}
                    className="group p-4 rounded-2xl border border-slate-200/90 hover:border-indigo-300 hover:bg-indigo-50/30 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${cat.bg} ${cat.color} ${cat.border}`}
                        >
                          {cat.shortLabel}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                          {exam.subject}
                        </span>
                        <span className="text-xs text-slate-400">•</span>
                        <span className="text-xs text-slate-500">
                          {exam.questions.length} câu • {exam.durationMinutes}p
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 truncate">
                        {exam.title}
                      </h3>
                      <div className="text-xs text-slate-500 mt-1">
                        {examAttempts.length > 0 ? (
                          <span>
                            Đã làm{" "}
                            <strong className="text-slate-700">
                              {examAttempts.length} lần
                            </strong>{" "}
                            • Cao nhất:{" "}
                            <strong className="text-emerald-600">
                              {best?.toFixed(1)}đ
                            </strong>
                          </span>
                        ) : (
                          <span>Chưa làm lần nào — thử sức ngay!</span>
                        )}
                      </div>
                    </div>

                    <Link
                      href={`/exams/${exam.id}/take`}
                      className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" />
                      Thi ngay
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Achievements + Latest Attempts */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-3xl bg-white border border-slate-200/90 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="w-4.5 h-4.5 text-amber-500" />
                <h2 className="text-base font-extrabold text-slate-900">
                  Bộ sưu tập huy hiệu
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-extrabold tabular-nums">
                  {unlockedBadgesCount}/{achievements.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowAllBadges((v) => !v)}
                className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
              >
                {showAllBadges ? "Thu gọn" : `Xem đủ ${achievements.length}`}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {visibleBadges.map((b) => (
                <div
                  key={b.id}
                  className={`group p-3 rounded-2xl border transition flex flex-col gap-2 ${
                    b.unlocked
                      ? "bg-gradient-to-br from-white to-amber-50/40 border-amber-200/80 shadow-2xs card-lift"
                      : "bg-slate-50/70 border-slate-200/70"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <CustomBadgeSvg
                      kind={b.id}
                      unlocked={b.unlocked}
                      size={48}
                    />
                    <div className="min-w-0">
                      <span
                        className={`inline-block text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded ${
                          b.tier === "Kim cương"
                            ? "bg-fuchsia-100 text-fuchsia-700"
                            : b.tier === "Vàng"
                            ? "bg-amber-100 text-amber-800"
                            : b.tier === "Bạc"
                            ? "bg-sky-100 text-sky-700"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {b.tier}
                      </span>
                      <div className="text-xs font-extrabold text-slate-900 leading-tight mt-0.5 truncate">
                        {b.title}
                      </div>
                      <div className="text-[10px] text-slate-500 leading-snug line-clamp-1">
                        {b.desc}
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${
                          b.unlocked
                            ? "bg-gradient-to-r from-emerald-400 to-teal-500"
                            : "bg-indigo-400"
                        }`}
                        style={{ width: `${b.progressPct}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] font-bold text-slate-400 tabular-nums">
                      <span>{b.unlocked ? "Đã mở khóa ✨" : "Tiến độ"}</span>
                      <span>{b.progressText}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl bg-white border border-slate-200/90 p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-extrabold text-slate-900">
                Lịch sử thi gần nhất
              </h2>
              <Link
                href="/analytics"
                className="text-xs font-bold text-indigo-600 hover:underline"
              >
                Chi tiết
              </Link>
            </div>

            {attempts.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                Chưa có lượt làm bài nào.
              </p>
            ) : (
              <div className="space-y-2.5">
                {attempts.slice(0, 3).map((att) => (
                  <Link
                    key={att.id}
                    href={`/exams/${att.examId}/result/${att.id}`}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-indigo-50/60 transition"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="text-xs font-bold text-slate-800 truncate">
                        {att.examTitle}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Lần {att.attemptNumber} •{" "}
                        {formatMinutesLabel(att.durationSeconds)}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-extrabold ${
                        att.score >= 8
                          ? "bg-emerald-100 text-emerald-700"
                          : att.score >= 6.5
                          ? "bg-sky-100 text-sky-700"
                          : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {att.score.toFixed(1)}đ
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
