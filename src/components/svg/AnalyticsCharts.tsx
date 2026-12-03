"use client";

import React from "react";
import { getLocalDateKey } from "@/lib/scoring";

/**
 * Interactive SVG Line/Area Chart for Attempt Score Progression
 */
export function ScoreProgressionSvg({
  points,
}: {
  points: { label: string; score: number; date: string; durationLabel?: string }[];
}) {
  if (points.length === 0) {
    return (
      <div className="h-52 flex items-center justify-center text-sm text-slate-400">
        Chưa có dữ liệu làm bài để vẽ biểu đồ tiến bộ.
      </div>
    );
  }

  const width = 560;
  const height = 220;
  const padL = 38;
  const padR = 24;
  const padT = 22;
  const padB = 38;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;

  const coords = points.map((p, i) => {
    const x =
      points.length === 1
        ? padL + chartW / 2
        : padL + (i / (points.length - 1)) * chartW;
    const y = padT + chartH - (Math.min(10, Math.max(0, p.score)) / 10) * chartH;
    return { ...p, x, y };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
          padT + chartH
        ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + chartH).toFixed(1)} Z`
      : "";

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto min-w-[360px]"
        role="img"
        aria-label="Biểu đồ tiến bộ điểm số qua từng lần làm đề"
      >
        <defs>
          <linearGradient id="scoreAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6366F1" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {[0, 2.5, 5, 7.5, 10].map((val) => {
          const y = padT + chartH - (val / 10) * chartH;
          return (
            <g key={val}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray={val === 0 ? undefined : "4 4"}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="#94A3B8"
                fontWeight="600"
              >
                {val}
              </text>
            </g>
          );
        })}

        {/* Area */}
        {areaPath && <path d={areaPath} fill="url(#scoreAreaGrad)" />}

        {/* Line */}
        {coords.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="#4F46E5"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Dots & labels */}
        {coords.map((c, idx) => (
          <g key={idx}>
            <circle
              cx={c.x}
              cy={c.y}
              r="6"
              fill="#FFFFFF"
              stroke="#4F46E5"
              strokeWidth="3"
            />
            <rect
              x={c.x - 19}
              y={c.y - 26}
              width="38"
              height="18"
              rx="6"
              fill="#4F46E5"
            />
            <text
              x={c.x}
              y={c.y - 14}
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill="#FFFFFF"
            >
              {c.score.toFixed(1)}
            </text>
            <text
              x={c.x}
              y={height - 14}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="600"
              fill="#475569"
            >
              {c.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

/**
 * Circular Progress Ring SVG
 */
export function ProgressRingSvg({
  percent,
  size = 86,
  stroke = 8,
  color = "#4F46E5",
  label,
  sublabel,
}: {
  percent: number;
  size?: number;
  stroke?: number;
  color?: string;
  label: string;
  sublabel?: string;
}) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, percent));
  const offset = circ - (clamped / 100) * circ;

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-base font-extrabold text-slate-900 leading-none">
          {label}
        </span>
        {sublabel && (
          <span className="text-[10px] font-medium text-slate-500 mt-0.5">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * 12-Week Daily Study Streak Heatmap SVG
 */
export function StudyHeatmapSvg({
  activeDates,
  attemptDatesCount,
}: {
  activeDates: string[];
  attemptDatesCount: Record<string, number>;
}) {
  const weeks = 12;
  const today = new Date();
  const activeSet = new Set(activeDates);

  // Build 12 weeks ending today (84 days)
  const cells: { dateKey: string; count: number; col: number; row: number }[] = [];
  const totalDays = weeks * 7;

  for (let i = totalDays - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = getLocalDateKey(d);
    const index = totalDays - 1 - i;
    const col = Math.floor(index / 7);
    const row = index % 7;
    const count =
      attemptDatesCount[key] ?? (activeSet.has(key) ? 1 : 0);
    cells.push({ dateKey: key, count, col, row });
  }

  const getColor = (count: number) => {
    if (count <= 0) return "#F1F5F9";
    if (count === 1) return "#FED7AA";
    if (count === 2) return "#FB923C";
    return "#EA580C";
  };

  const cellSize = 15;
  const gap = 4;
  const w = weeks * (cellSize + gap);
  const h = 7 * (cellSize + gap);

  return (
    <div className="overflow-x-auto">
      <svg
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        className="block"
        role="img"
        aria-label="Lịch sử chuỗi ngày học 12 tuần gần nhất"
      >
        {cells.map((c) => (
          <rect
            key={c.dateKey}
            x={c.col * (cellSize + gap)}
            y={c.row * (cellSize + gap)}
            width={cellSize}
            height={cellSize}
            rx="4"
            fill={getColor(c.count)}
          >
            <title>
              {c.dateKey}: {c.count > 0 ? `${c.count} hoạt động học tập` : "Chưa học"}
            </title>
          </rect>
        ))}
      </svg>
    </div>
  );
}
