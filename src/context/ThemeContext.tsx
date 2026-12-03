"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export type ThemeMode = "auto" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

/** Giờ bắt đầu chế độ tối & giờ quay lại chế độ sáng ở chế độ Tự động */
export const AUTO_DARK_FROM_HOUR = 18;
export const AUTO_LIGHT_FROM_HOUR = 6;
const STORAGE_KEY = "mystudy_theme_mode";

export function resolveThemeByTime(date: Date = new Date()): ResolvedTheme {
  const h = date.getHours();
  return h >= AUTO_DARK_FROM_HOUR || h < AUTO_LIGHT_FROM_HOUR ? "dark" : "light";
}

/** Inline script chạy trước khi render để tránh nháy sáng/tối */
export const THEME_INIT_SCRIPT = `(function(){try{var m=localStorage.getItem('${STORAGE_KEY}')||'auto';var h=new Date().getHours();var d=m==='dark'||(m==='auto'&&(h>=${AUTO_DARK_FROM_HOUR}||h<${AUTO_LIGHT_FROM_HOUR}));var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

interface ThemeContextValue {
  mode: ThemeMode;
  resolved: ResolvedTheme;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyTheme(theme: ResolvedTheme) {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("auto");
  const [resolved, setResolved] = useState<ResolvedTheme>("light");

  // Load saved mode
  useEffect(() => {
    const saved = (localStorage.getItem(STORAGE_KEY) as ThemeMode) || "auto";
    setModeState(saved);
  }, []);

  // Resolve + re-check every minute when in auto mode
  useEffect(() => {
    const compute = () => {
      const next: ResolvedTheme = mode === "auto" ? resolveThemeByTime() : mode;
      setResolved(next);
      applyTheme(next);
    };
    compute();
    if (mode !== "auto") return;
    const timer = setInterval(compute, 60_000);
    const onVisible = () => document.visibilityState === "visible" && compute();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [mode]);

  const setMode = useCallback((next: ThemeMode) => {
    localStorage.setItem(STORAGE_KEY, next);
    setModeState(next);
  }, []);

  return (
    <ThemeContext.Provider value={{ mode, resolved, setMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
