"use client";

import React from "react";
import { Moon, Sun, SunMoon } from "lucide-react";
import {
  AUTO_DARK_FROM_HOUR,
  AUTO_LIGHT_FROM_HOUR,
  ThemeMode,
  useTheme,
} from "@/context/ThemeContext";

const OPTIONS: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: "auto", label: "Tự động", icon: SunMoon },
  { value: "light", label: "Sáng", icon: Sun },
  { value: "dark", label: "Tối", icon: Moon },
];

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { mode, resolved, setMode } = useTheme();

  if (compact) {
    const order: ThemeMode[] = ["auto", "light", "dark"];
    const current = OPTIONS.find((o) => o.value === mode) || OPTIONS[0];
    const Icon = current.icon;
    return (
      <button
        type="button"
        onClick={() => setMode(order[(order.indexOf(mode) + 1) % order.length])}
        className="p-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 transition cursor-pointer"
        title={`Giao diện: ${current.label}`}
        aria-label={`Đổi giao diện (hiện tại: ${current.label})`}
      >
        <Icon className="w-4.5 h-4.5" />
      </button>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
        {OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = mode === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setMode(opt.value)}
              className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                active
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {opt.label}
            </button>
          );
        })}
      </div>
      {mode === "auto" && (
        <p className="text-[10px] text-slate-400 text-center font-medium">
          {resolved === "dark" ? "🌙 Đang tối" : "☀️ Đang sáng"} • Tối từ{" "}
          {AUTO_DARK_FROM_HOUR}h, sáng từ {AUTO_LIGHT_FROM_HOUR}h
        </p>
      )}
    </div>
  );
}
