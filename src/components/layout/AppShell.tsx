"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  BookOpenCheck,
  BookMarked,
  Layers,
  FolderKanban,
  BarChart3,
  Sparkles,
  Settings,
  Menu,
  X,
  Flame,
  Trophy,
  LogOut,
  Loader2,
  AlertTriangle,
  Target,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { isFirebaseConfigured } from "@/lib/firebase";
import { computeEffectiveStreak } from "@/lib/scoring";
import { computeGoalProgress } from "@/lib/goals";
import { LumiMascot } from "@/components/svg/StudyGraphics";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import {
  NightlyRecapModal,
  useNightlyRecapTrigger,
} from "@/components/lumi/NightlyRecapModal";

const NAV_ITEMS = [
  { href: "/", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/exams", label: "Kho đề thi", icon: BookOpenCheck },
  { href: "/topics", label: "Chủ đề & Bốc đề", icon: Layers },
  { href: "/mistakes", label: "Sổ tay lỗi sai", icon: BookMarked, badgeType: "mistakes" as const },
  { href: "/goals", label: "Mục tiêu & Deadline", icon: Target, badgeType: "goals" as const },
  { href: "/manage", label: "Quản lý đề", icon: FolderKanban },
  { href: "/analytics", label: "Năng lực & Lịch sử", icon: BarChart3 },
  { href: "/ai-tutor", label: "Gia sư Lumi AI", icon: Sparkles },
  { href: "/settings", label: "Cá nhân hóa", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    profile,
    user,
    authLoading,
    dataError,
    signOut,
    goals,
    attempts,
    mistakes,
  } = useStudy();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isLoginPage = pathname === "/login";
  const isExamTakingMode = /^\/exams\/[^/]+\/take/.test(pathname || "");
  const isFullFramePage = pathname === "/ai-tutor";
  const nightly = useNightlyRecapTrigger(!isLoginPage && !isExamTakingMode);

  const activeGoalCount = useMemo(
    () =>
      goals.filter(
        (g) => g.status === "active" && !computeGoalProgress(g, attempts).done
      ).length,
    [goals, attempts]
  );

  const activeMistakeCount = useMemo(
    () => mistakes.filter((m) => m.status === "active").length,
    [mistakes]
  );

  // Enforce login when Firebase is configured
  useEffect(() => {
    if (!isFirebaseConfigured || authLoading) return;
    if (!user && !isLoginPage) {
      router.replace("/login");
    } else if (user && isLoginPage) {
      router.replace("/");
    }
  }, [authLoading, isLoginPage, router, user]);

  // Ambient mesh background
  const ambientBg = (
    <div
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none"
      aria-hidden="true"
    >
      <div
        className="app-blob w-[420px] h-[420px] -top-28 -left-24"
        style={{ background: "var(--app-blob-1)" }}
      />
      <div
        className="app-blob w-[380px] h-[380px] top-12 -right-24"
        style={{ background: "var(--app-blob-2)", animationDelay: "-5s" }}
      />
      <div
        className="app-blob w-[340px] h-[340px] bottom-0 left-1/3"
        style={{ background: "var(--app-blob-3)", animationDelay: "-10s" }}
      />
    </div>
  );

  // Render standalone Login page without sidebar
  if (isLoginPage) {
    return (
      <div className="min-h-screen relative">
        {ambientBg}
        <div className="fixed top-4 right-4 z-30">
          <ThemeToggle compact />
        </div>
        {children}
      </div>
    );
  }

  // While verifying Firebase Auth session or redirecting to /login
  if (isFirebaseConfigured && (authLoading || !user)) {
    return (
      <div className="min-h-screen relative flex flex-col items-center justify-center gap-4 p-6">
        {ambientBg}
        <LumiMascot size={76} mood="happy" className="animate-float-slow" />
        <div className="flex items-center gap-2 text-sm font-bold text-slate-600">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
          Đang kiểm tra phiên đăng nhập MyStudy...
        </div>
      </div>
    );
  }

  // Distraction-free full-screen mode when taking a real exam
  if (isExamTakingMode) {
    return <div className="min-h-screen">{children}</div>;
  }

  const streak = computeEffectiveStreak(profile.streak);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row relative">
      {ambientBg}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-72 lg:fixed lg:inset-y-0 glass border-r z-30">
        {/* Brand */}
        <div className="px-6 pt-6 pb-4 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-indigo-500/25">
            <LumiMascot size={36} mood="happy" />
          </div>
          <div>
            <Link
              href="/"
              className="text-lg font-extrabold tracking-tight text-slate-900 block leading-none"
            >
              My<span className="text-gradient">Study</span>
            </Link>
            <span className="text-[11px] font-semibold text-slate-400">
              Luyện đề & Gia sư AI
            </span>
          </div>
        </div>

        {/* Streak & Level Mini Card + XP Progress */}
        <div className="mx-4 mb-4 p-3.5 rounded-2xl bg-gradient-to-br from-amber-50 via-orange-50/70 to-white border border-amber-200/80 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-xl bg-orange-100 flex items-center justify-center text-orange-600 ${
                  streak > 0 ? "animate-pulse-ring" : ""
                }`}
              >
                <Flame className="w-5 h-5 fill-orange-500" />
              </div>
              <div>
                <div className="text-sm font-extrabold text-slate-900 leading-tight tabular-nums">
                  {streak} ngày
                </div>
                <div className="text-[11px] text-orange-700 font-semibold">
                  Chuỗi học tập
                </div>
              </div>
            </div>
            <div className="text-right">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[11px] font-extrabold">
                <Trophy className="w-3 h-3" />
                Lv.{profile.level}
              </span>
              <div className="text-[10px] text-slate-400 mt-0.5 font-semibold tabular-nums">
                {profile.xp} XP
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <div className="h-1.5 rounded-full bg-amber-100/90 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-indigo-500 transition-all duration-700"
                style={{ width: `${Math.max(6, ((profile.xp % 150) / 150) * 100)}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] font-semibold text-slate-400 tabular-nums">
              <span>Tiến độ cấp {profile.level}</span>
              <span>{profile.xp % 150}/150 XP</span>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${
                  active
                    ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25"
                    : "text-slate-600 hover:bg-slate-100/90 hover:text-slate-900 hover:translate-x-0.5"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`w-4.5 h-4.5 transition-transform duration-200 group-hover:scale-110 ${
                      active ? "text-white" : "text-slate-400 group-hover:text-indigo-500"
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.badgeType === "goals" && activeGoalCount > 0 && (
                  <span
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-violet-100 text-violet-700"
                    }`}
                  >
                    {activeGoalCount}
                  </span>
                )}
                {item.badgeType === "mistakes" && activeMistakeCount > 0 && (
                  <span
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {activeMistakeCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Theme Switcher */}
        <div className="px-4 py-3 border-t border-slate-200/70">
          <ThemeToggle />
        </div>

        {/* Bottom User Profile Pill */}
        <div className="p-3.5 border-t border-slate-200/70 flex items-center gap-2">
          <Link
            href="/settings"
            className="flex items-center gap-3 p-2 rounded-xl hover:bg-slate-100/70 transition flex-1 min-w-0"
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white font-extrabold text-sm shrink-0 shadow-xs">
              {(profile.nickname || profile.displayName || "M")
                .charAt(0)
                .toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-extrabold text-slate-900 truncate">
                {profile.displayName}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {user ? user.email : "Chế độ Local"}
              </div>
            </div>
          </Link>

          {user && (
            <button
              type="button"
              onClick={() => signOut()}
              title="Đăng xuất"
              className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 glass border-b px-4 py-3 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center">
            <LumiMascot size={30} />
          </div>
          <span className="text-base font-extrabold text-slate-900">
            My<span className="text-gradient">Study</span>
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-orange-50 border border-orange-200 text-orange-700 text-xs font-bold">
            <Flame className="w-3.5 h-3.5 fill-orange-500" />
            {streak}
          </span>
          <ThemeToggle compact />
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="p-2 rounded-xl bg-slate-100 text-slate-700"
            aria-label="Mở menu"
          >
            {mobileOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="lg:hidden fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-76 h-full bg-white p-4 flex flex-col shadow-2xl border-r border-slate-200 animate-slide-in-left"
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <span className="font-extrabold text-slate-900">
                Menu MyStudy
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="mt-4 space-y-1 flex-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname?.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold ${
                      active
                        ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4.5 h-4.5" />
                      <span>{item.label}</span>
                    </span>
                    {item.badgeType === "goals" && activeGoalCount > 0 && (
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-violet-100 text-violet-700">
                        {activeGoalCount}
                      </span>
                    )}
                    {item.badgeType === "mistakes" && activeMistakeCount > 0 && (
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                        {activeMistakeCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
            <div className="pt-3 border-t border-slate-200">
              <ThemeToggle />
            </div>
            {user && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  signOut();
                }}
                className="mt-3 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold"
              >
                <LogOut className="w-4 h-4" />
                Đăng xuất ({user.email})
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 lg:pl-72">
        {isFullFramePage ? (
          <div className="h-[calc(100vh-57px)] lg:h-screen flex flex-col">
            {children}
          </div>
        ) : (
          <div
            key={pathname}
            className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 animate-fade-up"
          >
            {dataError && (
              <div className="mb-6 rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3 text-xs text-amber-800">
                <AlertTriangle className="w-4.5 h-4.5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-bold mb-0.5">
                    Lưu ý kết nối Cloud Firestore
                  </strong>
                  {dataError}
                </div>
              </div>
            )}
            {children}
          </div>
        )}
      </main>

      {/* 23:00 Animated Nightly Review & Mood Check-In Modal */}
      <NightlyRecapModal
        open={nightly.open}
        onClose={nightly.handleClose}
      />
    </div>
  );
}
