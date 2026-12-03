"use client";

import React from "react";
import { ExamAttempt, MistakeNote, StudyGoal, UserProfile } from "@/types";
import { THPTQG_2027_SUBJECTS } from "@/lib/constants";
import { computeGoalProgress } from "@/lib/goals";

export type BadgeKind =
  | "first_exam"
  | "streak_3"
  | "streak_7"
  | "streak_14"
  | "score_8"
  | "score_9"
  | "score_10"
  | "exams_5"
  | "exams_15"
  | "mistake_slayer"
  | "goal_crusher"
  | "thptqg_quad";

export interface AchievementItem {
  id: BadgeKind;
  title: string;
  desc: string;
  tier: "Đồng" | "Bạc" | "Vàng" | "Kim cương";
  unlocked: boolean;
  progressText: string;
  progressPct: number;
}

export function computeAchievements(
  attempts: ExamAttempt[],
  profile: UserProfile,
  goals: StudyGoal[],
  mistakes: MistakeNote[]
): AchievementItem[] {
  const totalAttempts = attempts.length;
  const bestScore =
    totalAttempts > 0 ? Math.max(...attempts.map((a) => a.score)) : 0;
  const longestStreak = Math.max(
    profile.streak.longest || 0,
    profile.streak.current || 0
  );
  const masteredMistakes = mistakes.filter(
    (m) => m.status === "mastered"
  ).length;
  const completedGoals = goals.filter(
    (g) => computeGoalProgress(g, attempts).done
  ).length;
  const doneSubjects = new Set(attempts.map((a) => a.examSubject));
  const thptqgDoneCount = THPTQG_2027_SUBJECTS.filter((s) =>
    doneSubjects.has(s)
  ).length;

  const pct = (cur: number, max: number) =>
    Math.min(100, Math.round((cur / Math.max(1, max)) * 100));

  return [
    {
      id: "first_exam",
      title: "Khởi đầu rực rỡ",
      desc: "Hoàn thành đề thi đầu tiên",
      tier: "Đồng",
      unlocked: totalAttempts >= 1,
      progressText: `${Math.min(totalAttempts, 1)}/1 đề`,
      progressPct: pct(totalAttempts, 1),
    },
    {
      id: "streak_3",
      title: "Giữ lửa 3 ngày",
      desc: "Chuỗi học 3 ngày liên tiếp",
      tier: "Đồng",
      unlocked: longestStreak >= 3,
      progressText: `${Math.min(longestStreak, 3)}/3 ngày`,
      progressPct: pct(longestStreak, 3),
    },
    {
      id: "score_8",
      title: "Chinh phục 8+",
      desc: "Đạt từ 8.0 điểm trở lên",
      tier: "Đồng",
      unlocked: bestScore >= 8,
      progressText: `${bestScore.toFixed(1)}/8.0đ`,
      progressPct: pct(bestScore, 8),
    },
    {
      id: "exams_5",
      title: "Chăm chỉ 5 đề",
      desc: "Hoàn thành 5 lượt thi thật",
      tier: "Bạc",
      unlocked: totalAttempts >= 5,
      progressText: `${Math.min(totalAttempts, 5)}/5 đề`,
      progressPct: pct(totalAttempts, 5),
    },
    {
      id: "streak_7",
      title: "Bền bỉ 7 ngày",
      desc: "Chuỗi học 7 ngày liên tiếp",
      tier: "Bạc",
      unlocked: longestStreak >= 7,
      progressText: `${Math.min(longestStreak, 7)}/7 ngày`,
      progressPct: pct(longestStreak, 7),
    },
    {
      id: "score_9",
      title: "Bậc thầy 9+",
      desc: "Đạt từ 9.0 điểm trở lên",
      tier: "Vàng",
      unlocked: bestScore >= 9,
      progressText: `${bestScore.toFixed(1)}/9.0đ`,
      progressPct: pct(bestScore, 9),
    },
    {
      id: "mistake_slayer",
      title: "Vá sạch lỗ hổng",
      desc: "Nắm vững 3 câu từ Sổ tay lỗi sai",
      tier: "Bạc",
      unlocked: masteredMistakes >= 3,
      progressText: `${Math.min(masteredMistakes, 3)}/3 câu`,
      progressPct: pct(masteredMistakes, 3),
    },
    {
      id: "goal_crusher",
      title: "Kỷ luật mục tiêu",
      desc: "Chinh phục mục tiêu đầu tiên",
      tier: "Bạc",
      unlocked: completedGoals >= 1,
      progressText: `${Math.min(completedGoals, 1)}/1 mục tiêu`,
      progressPct: pct(completedGoals, 1),
    },
    {
      id: "thptqg_quad",
      title: "Tứ trụ 2027",
      desc: "Luyện đủ Toán, Văn, Lý, Tin",
      tier: "Vàng",
      unlocked: thptqgDoneCount >= 4,
      progressText: `${thptqgDoneCount}/4 môn`,
      progressPct: pct(thptqgDoneCount, 4),
    },
    {
      id: "exams_15",
      title: "Chiến thần 15 đề",
      desc: "Hoàn thành 15 lượt giải đề",
      tier: "Vàng",
      unlocked: totalAttempts >= 15,
      progressText: `${Math.min(totalAttempts, 15)}/15 đề`,
      progressPct: pct(totalAttempts, 15),
    },
    {
      id: "streak_14",
      title: "Ngọn lửa bất diệt",
      desc: "Chuỗi học 14 ngày liên tiếp",
      tier: "Kim cương",
      unlocked: longestStreak >= 14,
      progressText: `${Math.min(longestStreak, 14)}/14 ngày`,
      progressPct: pct(longestStreak, 14),
    },
    {
      id: "score_10",
      title: "Tuyệt đối 10/10",
      desc: "Chạm đỉnh 10 điểm tròn trĩnh",
      tier: "Kim cương",
      unlocked: bestScore >= 10,
      progressText: `${bestScore.toFixed(1)}/10đ`,
      progressPct: pct(bestScore, 10),
    },
  ];
}

/**
 * 12 Handcrafted Custom SVG Medal / Shield / Emblem Illustrations
 */
export function CustomBadgeSvg({
  kind,
  unlocked,
  size = 56,
}: {
  kind: BadgeKind;
  unlocked: boolean;
  size?: number;
}) {
  const uid = `${kind}-${unlocked ? "on" : "off"}`;

  // Palette per badge when unlocked
  const palettes: Record<
    BadgeKind,
    { c1: string; c2: string; accent: string; ribbon: string }
  > = {
    first_exam: { c1: "#6366F1", c2: "#4F46E5", accent: "#FDE047", ribbon: "#818CF8" },
    streak_3: { c1: "#FB923C", c2: "#EA580C", accent: "#FEF08A", ribbon: "#FDBA74" },
    streak_7: { c1: "#F43F5E", c2: "#E11D48", accent: "#FDE047", ribbon: "#FB7185" },
    streak_14: { c1: "#A855F7", c2: "#6D28D9", accent: "#67E8F9", ribbon: "#C084FC" },
    score_8: { c1: "#10B981", c2: "#059669", accent: "#FEF08A", ribbon: "#34D399" },
    score_9: { c1: "#F59E0B", c2: "#D97706", accent: "#FEF9C3", ribbon: "#FBBF24" },
    score_10: { c1: "#EC4899", c2: "#8B5CF6", accent: "#FEF08A", ribbon: "#F472B6" },
    exams_5: { c1: "#0EA5E9", c2: "#0284C7", accent: "#FEF08A", ribbon: "#38BDF8" },
    exams_15: { c1: "#3B82F6", c2: "#1D4ED8", accent: "#FDE047", ribbon: "#60A5FA" },
    mistake_slayer: { c1: "#14B8A6", c2: "#0F766E", accent: "#CCFBF1", ribbon: "#2DD4BF" },
    goal_crusher: { c1: "#F97316", c2: "#DC2626", accent: "#FEF08A", ribbon: "#FB923C" },
    thptqg_quad: { c1: "#4F46E5", c2: "#9333EA", accent: "#FDE047", ribbon: "#A5B4FC" },
  };

  const p = unlocked
    ? palettes[kind]
    : { c1: "#CBD5E1", c2: "#94A3B8", accent: "#E2E8F0", ribbon: "#CBD5E1" };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 transition-transform duration-300 ${
        unlocked ? "drop-shadow-sm group-hover:scale-110" : "opacity-55 grayscale"
      }`}
    >
      <defs>
        <linearGradient id={`g-${uid}`} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.c1} />
          <stop offset="100%" stopColor={p.c2} />
        </linearGradient>
      </defs>

      {/* Shape 1: Ribbon Medal (score_8, score_9, first_exam) */}
      {(kind === "first_exam" || kind === "score_8" || kind === "score_9") && (
        <>
          <path d="M22 40L16 58L25 53L30 59L33 43Z" fill={p.ribbon} opacity="0.85" />
          <path d="M42 40L48 58L39 53L34 59L31 43Z" fill={p.c2} opacity="0.9" />
          <circle cx="32" cy="27" r="20" fill={`url(#g-${uid})`} stroke={p.accent} strokeWidth="2.5" />
          <circle cx="32" cy="27" r="15.5" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="3 2" />
          {kind === "first_exam" && (
            <path
              d="M32 15L35.4 22L43 23.1L37.5 28.4L38.8 36L32 32.4L25.2 36L26.5 28.4L21 23.1L28.6 22L32 15Z"
              fill={p.accent}
            />
          )}
          {kind === "score_8" && (
            <text x="32" y="33" textAnchor="middle" fill="#FFFFFF" fontSize="16" fontWeight="900" fontFamily="sans-serif">
              8+
            </text>
          )}
          {kind === "score_9" && (
            <text x="32" y="33" textAnchor="middle" fill="#FFFFFF" fontSize="16" fontWeight="900" fontFamily="sans-serif">
              9+
            </text>
          )}
        </>
      )}

      {/* Shape 2: Heraldic Shield (exams_5, exams_15, mistake_slayer) */}
      {(kind === "exams_5" || kind === "exams_15" || kind === "mistake_slayer") && (
        <>
          <path
            d="M32 6L52 13V30C52 44 43.2 53.5 32 58C20.8 53.5 12 44 12 30V13L32 6Z"
            fill={`url(#g-${uid})`}
            stroke={p.accent}
            strokeWidth="2.5"
          />
          <path
            d="M32 11L47 16.5V29.5C47 40.5 40.2 48.2 32 52C23.8 48.2 17 40.5 17 29.5V16.5L32 11Z"
            stroke="#FFFFFF"
            strokeOpacity="0.3"
            strokeWidth="1.5"
          />
          {kind === "exams_5" && (
            <path d="M34 18L23 33H31L29 46L41 30H33L34 18Z" fill={p.accent} />
          )}
          {kind === "exams_15" && (
            <text x="32" y="37" textAnchor="middle" fill={p.accent} fontSize="16" fontWeight="900" fontFamily="sans-serif">
              15
            </text>
          )}
          {kind === "mistake_slayer" && (
            <path
              d="M23 32L29.5 38.5L42 25"
              stroke={p.accent}
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </>
      )}

      {/* Shape 3: Blazing Flame Crest (streak_3, streak_7, streak_14) */}
      {(kind === "streak_3" || kind === "streak_7" || kind === "streak_14") && (
        <>
          <polygon
            points="32,4 54,17 54,47 32,60 10,47 10,17"
            fill={`url(#g-${uid})`}
            stroke={p.accent}
            strokeWidth="2.5"
          />
          <path
            d="M33.5 14C33.5 14 44 22.5 44 34C44 42.5 38.8 48 32 48C24.5 48 20 42.5 20 35.5C20 29.5 23.8 24.8 26 23C25.8 26.5 27.5 28.5 28.8 29.2C28 23.5 30.8 17.5 33.5 14Z"
            fill={p.accent}
          />
          <text x="32" y="42" textAnchor="middle" fill={p.c2} fontSize="12" fontWeight="900" fontFamily="sans-serif">
            {kind === "streak_3" ? "3" : kind === "streak_7" ? "7" : "14"}
          </text>
        </>
      )}

      {/* Shape 4: Bullseye Target (goal_crusher) */}
      {kind === "goal_crusher" && (
        <>
          <circle cx="32" cy="32" r="24" fill={`url(#g-${uid})`} />
          <circle cx="32" cy="32" r="16" fill="#FFFFFF" fillOpacity="0.22" />
          <circle cx="32" cy="32" r="9" fill={p.accent} />
          <circle cx="32" cy="32" r="3.5" fill={p.c2} />
          <path d="M48 14L34 28" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
          <path d="M44 12L50 12L50 18" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}

      {/* Shape 5: 4-Star Diamond Emblem (thptqg_quad) */}
      {kind === "thptqg_quad" && (
        <>
          <rect
            x="14"
            y="14"
            width="36"
            height="36"
            rx="8"
            transform="rotate(45 32 32)"
            fill={`url(#g-${uid})`}
            stroke={p.accent}
            strokeWidth="2.5"
          />
          <circle cx="32" cy="21" r="3" fill={p.accent} />
          <circle cx="32" cy="43" r="3" fill={p.accent} />
          <circle cx="21" cy="32" r="3" fill={p.accent} />
          <circle cx="43" cy="32" r="3" fill={p.accent} />
          <text x="32" y="36" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="900" fontFamily="sans-serif">
            27
          </text>
        </>
      )}

      {/* Shape 6: Royal Crown 10/10 (score_10) */}
      {kind === "score_10" && (
        <>
          <circle cx="32" cy="32" r="25" fill={`url(#g-${uid})`} stroke={p.accent} strokeWidth="2.5" />
          <path
            d="M17 39L20 23L27.5 30L32 19L36.5 30L44 23L47 39H17Z"
            fill={p.accent}
          />
          <rect x="19" y="41" width="26" height="4" rx="2" fill="#FFFFFF" />
        </>
      )}
    </svg>
  );
}
