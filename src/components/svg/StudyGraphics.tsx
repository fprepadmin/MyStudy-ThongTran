"use client";

import React from "react";

/**
 * Lumi — Friendly AI Study Companion Mascot SVG
 */
export function LumiMascot({
  mood = "happy",
  size = 84,
  className = "",
}: {
  mood?: "happy" | "cheering" | "thinking" | "proud";
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Lumi AI Mascot"
    >
      <defs>
        <linearGradient id="lumiBody" x1="20" y1="15" x2="100" y2="105" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#818CF8" />
          <stop offset="55%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#4F46E5" />
        </linearGradient>
        <linearGradient id="lumiBelly" x1="60" y1="54" x2="60" y2="104" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EEF2FF" />
          <stop offset="100%" stopColor="#E0E7FF" />
        </linearGradient>
        <linearGradient id="lumiSpark" x1="60" y1="4" x2="60" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#FB923C" />
        </linearGradient>
        <filter id="lumiShadow" x="10" y="14" width="100" height="102" filterUnits="userSpaceOnUse">
          <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#4F46E5" floodOpacity="0.22" />
        </filter>
      </defs>

      {/* Floating spark crown */}
      <path
        d="M60 6L63.5 15.5L73 19L63.5 22.5L60 32L56.5 22.5L47 19L56.5 15.5L60 6Z"
        fill="url(#lumiSpark)"
      />
      <circle cx="93" cy="24" r="3.5" fill="#FBBF24" opacity="0.85" />
      <circle cx="26" cy="28" r="2.5" fill="#38BDF8" opacity="0.85" />

      {/* Main owl-star body */}
      <g filter="url(#lumiShadow)">
        <rect x="22" y="28" width="76" height="74" rx="34" fill="url(#lumiBody)" />
        {/* Cute ear tufts */}
        <path d="M29 36C24 26 30 20 39 27L42 32Z" fill="#6366F1" />
        <path d="M91 36C96 26 90 20 81 27L78 32Z" fill="#6366F1" />
        {/* Soft belly */}
        <ellipse cx="60" cy="76" rx="26" ry="22" fill="url(#lumiBelly)" />
      </g>

      {/* Cheeks */}
      <ellipse cx="36" cy="64" rx="6" ry="3.5" fill="#FDA4AF" opacity="0.7" />
      <ellipse cx="84" cy="64" rx="6" ry="3.5" fill="#FDA4AF" opacity="0.7" />

      {/* Eyes */}
      {mood === "cheering" || mood === "proud" ? (
        <>
          <path
            d="M40 56C42.5 51 48.5 51 51 56"
            stroke="#1E1B4B"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M69 56C71.5 51 77.5 51 80 56"
            stroke="#1E1B4B"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <circle cx="45.5" cy="55" r="7.5" fill="#FFFFFF" />
          <circle cx="74.5" cy="55" r="7.5" fill="#FFFFFF" />
          <circle cx={mood === "thinking" ? 47.5 : 46} cy={mood === "thinking" ? 53 : 55.5} r="4.2" fill="#1E1B4B" />
          <circle cx={mood === "thinking" ? 76.5 : 75} cy={mood === "thinking" ? 53 : 55.5} r="4.2" fill="#1E1B4B" />
          <circle cx="48" cy="53" r="1.6" fill="#FFFFFF" />
          <circle cx="77" cy="53" r="1.6" fill="#FFFFFF" />
        </>
      )}

      {/* Beak / Smile */}
      {mood === "thinking" ? (
        <path
          d="M56 64C58 62.5 62 62.5 64 64"
          stroke="#F59E0B"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M54 62C56 67 64 67 66 62"
          stroke="#F59E0B"
          strokeWidth="3.5"
          strokeLinecap="round"
          fill="#FDE68A"
        />
      )}

      {/* Wings */}
      {mood === "cheering" ? (
        <>
          <path
            d="M23 64C12 52 14 40 24 46"
            stroke="#4F46E5"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M97 64C108 52 106 40 96 46"
            stroke="#4F46E5"
            strokeWidth="10"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <ellipse cx="22" cy="70" rx="6" ry="13" transform="rotate(14 22 70)" fill="#4F46E5" />
          <ellipse cx="98" cy="70" rx="6" ry="13" transform="rotate(-14 98 70)" fill="#4F46E5" />
        </>
      )}

      {/* Little feet */}
      <ellipse cx="47" cy="102" rx="7" ry="4" fill="#F59E0B" />
      <ellipse cx="73" cy="102" rx="7" ry="4" fill="#F59E0B" />
    </svg>
  );
}

/**
 * Animated Streak Flame SVG — scales color intensity by streak days
 */
export function StreakFlameSvg({
  streak,
  size = 56,
  className = "",
}: {
  streak: number;
  size?: number;
  className?: string;
}) {
  const isDormant = streak <= 0;
  const isSuper = streak >= 14;
  const isHot = streak >= 7;

  const outerStart = isDormant
    ? "#CBD5E1"
    : isSuper
    ? "#8B5CF6"
    : isHot
    ? "#EF4444"
    : "#F97316";
  const outerEnd = isDormant
    ? "#94A3B8"
    : isSuper
    ? "#EC4899"
    : isHot
    ? "#F97316"
    : "#FB923C";
  const innerColor = isDormant
    ? "#E2E8F0"
    : isSuper
    ? "#FDE047"
    : "#FEF08A";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${!isDormant ? "animate-flame" : ""} ${className}`}
      aria-label={`Chuỗi ${streak} ngày`}
    >
      <defs>
        <linearGradient id={`flameGrad-${streak}`} x1="32" y1="6" x2="32" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={outerStart} />
          <stop offset="100%" stopColor={outerEnd} />
        </linearGradient>
      </defs>
      {!isDormant && (
        <circle cx="32" cy="36" r="24" fill={outerEnd} opacity="0.14" />
      )}
      <path
        d="M33.5 6C33.5 6 47 17.5 47 33.5C47 45.9 39.8 55 32 55C22.5 55 17 47.4 17 37.5C17 29.8 21.8 23.2 24.5 20.5C24.2 25 26 27.5 27.5 28.5C26.5 21 29.8 11.5 33.5 6Z"
        fill={`url(#flameGrad-${streak})`}
      />
      <path
        d="M33 25C33 25 40 31.8 40 40.5C40 46.8 36.2 51 32 51C27.2 51 24 46.8 24 41.5C24 37.2 26.8 33.5 28.5 32C28.3 34.8 29.5 36.5 30.8 37C30.2 33 31.5 28 33 25Z"
        fill={innerColor}
      />
    </svg>
  );
}

/**
 * Bright Hero Study Illustration SVG
 */
export function StudyHeroSvg({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 280 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="heroCard" x1="40" y1="30" x2="240" y2="170" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#EEF2FF" />
        </linearGradient>
        <linearGradient id="heroBar1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#818CF8" />
          <stop offset="100%" stopColor="#4F46E5" />
        </linearGradient>
        <linearGradient id="heroBar2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
      </defs>

      {/* Soft ambient blobs */}
      <circle cx="215" cy="52" r="44" fill="#FEF3C7" opacity="0.8" />
      <circle cx="65" cy="148" r="38" fill="#E0E7FF" opacity="0.8" />
      <circle cx="235" cy="152" r="24" fill="#D1FAE5" opacity="0.85" />

      {/* Main notebook / dashboard card */}
      <rect
        x="42"
        y="34"
        width="184"
        height="132"
        rx="20"
        fill="url(#heroCard)"
        stroke="#C7D2FE"
        strokeWidth="2"
      />
      {/* Top dots */}
      <circle cx="62" cy="52" r="4" fill="#FB7185" />
      <circle cx="76" cy="52" r="4" fill="#FBBF24" />
      <circle cx="90" cy="52" r="4" fill="#34D399" />

      {/* Rising chart bars */}
      <rect x="64" y="114" width="18" height="32" rx="6" fill="#C7D2FE" />
      <rect x="92" y="98" width="18" height="48" rx="6" fill="#A5B4FC" />
      <rect x="120" y="84" width="18" height="62" rx="6" fill="url(#heroBar1)" />
      <rect x="148" y="68" width="18" height="78" rx="6" fill="url(#heroBar2)" />

      {/* Trend arrow */}
      <path
        d="M66 104L98 88L128 76L158 58"
        stroke="#F97316"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="158" cy="58" r="5" fill="#F97316" stroke="#FFFFFF" strokeWidth="2" />

      {/* Floating A+ badge */}
      <g className="animate-float-slow">
        <rect
          x="182"
          y="74"
          width="66"
          height="54"
          rx="16"
          fill="#FFFFFF"
          stroke="#FDE68A"
          strokeWidth="2"
        />
        <text
          x="215"
          y="102"
          textAnchor="middle"
          fill="#4F46E5"
          fontSize="20"
          fontWeight="800"
          fontFamily="sans-serif"
        >
          9.5+
        </text>
        <text
          x="215"
          y="118"
          textAnchor="middle"
          fill="#64748B"
          fontSize="9"
          fontWeight="600"
          fontFamily="sans-serif"
        >
          MỤC TIÊU
        </text>
      </g>

      {/* Sparkles */}
      <path
        d="M32 62L34.5 68.5L41 71L34.5 73.5L32 80L29.5 73.5L23 71L29.5 68.5L32 62Z"
        fill="#FBBF24"
      />
      <path
        d="M248 34L250 39L255 41L250 43L248 48L246 43L241 41L246 39L248 34Z"
        fill="#6366F1"
      />
    </svg>
  );
}

/**
 * Achievement Badge SVG
 */
export function AchievementBadgeSvg({
  unlocked,
  color = "#4F46E5",
  icon = "star",
}: {
  unlocked: boolean;
  color?: string;
  icon?: "star" | "flame" | "trophy" | "bolt";
}) {
  const fill = unlocked ? color : "#CBD5E1";
  const bg = unlocked ? `${color}1A` : "#F1F5F9";

  return (
    <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
      <circle cx="24" cy="24" r="22" fill={bg} stroke={fill} strokeWidth="2" />
      {icon === "star" && (
        <path
          d="M24 12L27.5 19.2L35.5 20.3L29.7 25.9L31.1 33.8L24 30L16.9 33.8L18.3 25.9L12.5 20.3L20.5 19.2L24 12Z"
          fill={fill}
        />
      )}
      {icon === "flame" && (
        <path
          d="M25 11C25 11 33 17.5 33 25.5C33 31.8 29 36 24 36C18.8 36 15.5 32 15.5 26.8C15.5 22.5 18.2 19 20 17.5C19.8 20.2 21 21.8 22 22.2C21.4 18.2 23 13.8 25 11Z"
          fill={fill}
        />
      )}
      {icon === "trophy" && (
        <path
          d="M17 14H31V21C31 24.9 27.9 28 24 28C20.1 28 17 24.9 17 21V14ZM21 32H27V35H21V32ZM22.5 28H25.5V32H22.5V28Z"
          fill={fill}
        />
      )}
      {icon === "bolt" && (
        <path d="M26 11L15 26H23L21 37L33 21H25L26 11Z" fill={fill} />
      )}
    </svg>
  );
}
