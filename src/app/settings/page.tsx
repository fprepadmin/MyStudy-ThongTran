"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Cloud,
  Database,
  LogIn,
  LogOut,
  Save,
  Sparkles,
  UserCheck,
  AlertCircle,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { UpcomingExamCard } from "@/components/goals/UpcomingExamCard";
import { AiTone } from "@/types";

export default function SettingsPage() {
  const {
    profile,
    updateProfile,
    user,
    serviceStatus,
    signInWithGoogle,
    signOut,
  } = useStudy();

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [nickname, setNickname] = useState(profile.nickname);
  const [targetGoal, setTargetGoal] = useState(profile.targetGoal);
  const [dailyGoalExams, setDailyGoalExams] = useState(profile.dailyGoalExams);
  const [aiTone, setAiTone] = useState<AiTone>(profile.aiTone);
  const [savedNotice, setSavedNotice] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setNickname(profile.nickname);
    setTargetGoal(profile.targetGoal);
    setDailyGoalExams(profile.dailyGoalExams);
    setAiTone(profile.aiTone);
  }, [profile]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    await updateProfile({
      displayName: displayName.trim() || "Bạn học chăm chỉ",
      nickname: nickname.trim() || "Bạn",
      targetGoal: targetGoal.trim() || "Chinh phục điểm cao",
      dailyGoalExams: Math.max(1, Number(dailyGoalExams) || 1),
      aiTone,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Cá nhân hóa & Kết nối hệ thống
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Thiết lập tên gọi, mục tiêu học tập, phong cách gia sư Lumi AI và đồng bộ đám mây Firebase.
        </p>
      </div>

      {/* System Service Status Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              serviceStatus.firebase
                ? "bg-emerald-50 text-emerald-600"
                : "bg-amber-50 text-amber-600"
            }`}
          >
            <Database className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-extrabold text-slate-900">Firebase</div>
            <div className="text-[11px] text-slate-500">
              {serviceStatus.firebase
                ? "Đã kết nối Firestore"
                : "Chế độ Local (chưa điền .env)"}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              serviceStatus.groq
                ? "bg-emerald-50 text-emerald-600"
                : "bg-amber-50 text-amber-600"
            }`}
          >
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-extrabold text-slate-900">Groq AI</div>
            <div className="text-[11px] text-slate-500">
              {serviceStatus.groq ? "Lumi AI sẵn sàng" : "Chưa có GROQ_API_KEY"}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              serviceStatus.cloudinary
                ? "bg-emerald-50 text-emerald-600"
                : "bg-amber-50 text-amber-600"
            }`}
          >
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-extrabold text-slate-900">
              Cloudinary
            </div>
            <div className="text-[11px] text-slate-500">
              {serviceStatus.cloudinary
                ? "Lưu ảnh trên Cloud"
                : "Đang dùng lưu ảnh tạm"}
            </div>
          </div>
        </div>
      </section>

      {/* Appearance / Auto Light-Dark Theme */}
      <section className="rounded-3xl bg-white border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-extrabold text-slate-900">
            Giao diện Sáng / Tối tự động theo thời gian
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Chế độ Tự động sẽ chuyển sang Sáng từ 06:00 và Tối dịu mắt từ 18:00 mỗi ngày.
          </p>
        </div>
        <div className="w-full sm:w-72 shrink-0">
          <ThemeToggle />
        </div>
      </section>

      {/* Upcoming Exam Milestone (Multi-day supported) */}
      <UpcomingExamCard />

      {/* Personalization Form */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-3xl bg-white border border-slate-200 p-6 space-y-5"
      >
        <div className="flex items-center gap-2">
          <UserCheck className="w-5 h-5 text-indigo-600" />
          <h2 className="text-base font-extrabold text-slate-900">
            Hồ sơ cá nhân hóa & Gia sư Lumi
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Tên đầy đủ của bạn
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-400"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Tên gọi thân mật để Lumi gọi bạn
            </label>
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Ví dụ: Minh, Linh, Bảo..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-400"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Mục tiêu học tập của bạn
            </label>
            <input
              type="text"
              value={targetGoal}
              onChange={(e) => setTargetGoal(e.target.value)}
              placeholder="Ví dụ: Đạt 27+ điểm khối A00 THPTQG & 9.0 KTCK"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-400"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Mục tiêu số đề mỗi ngày (để giữ chuỗi)
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={dailyGoalExams}
              onChange={(e) => setDailyGoalExams(Number(e.target.value) || 1)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-400"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Phong cách trò chuyện của Lumi AI
            </label>
            <select
              value={aiTone}
              onChange={(e) => setAiTone(e.target.value as AiTone)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white outline-none focus:border-indigo-400"
            >
              <option value="friendly">Thân thiện, ấm áp & cổ vũ</option>
              <option value="humorous">Hài hước, trẻ trung tạo động lực</option>
              <option value="strict">Nghiêm túc, súc tích chuẩn luyện thi</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <div>
            {savedNotice && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600">
                <CheckCircle2 className="w-4 h-4" />
                Đã lưu thiết lập cá nhân!
              </span>
            )}
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 transition cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Lưu thay đổi
          </button>
        </div>
      </form>

      {/* Firebase Auth Sync Panel */}
      <section className="rounded-3xl bg-white border border-slate-200 p-6 space-y-4">
        <h2 className="text-base font-extrabold text-slate-900">
          Tài khoản đồng bộ Firebase Cloud
        </h2>

        {!serviceStatus.firebase ? (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800 leading-relaxed flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <div>
              Hiện ứng dụng đang lưu dữ liệu trực tiếp trên trình duyệt (LocalStorage) để bạn dùng thử ngay lập tức. Khi bạn tạo file{" "}
              <code className="font-mono bg-white px-1.5 py-0.5 rounded">
                .env.local
              </code>{" "}
              từ{" "}
              <code className="font-mono bg-white px-1.5 py-0.5 rounded">
                .env.local.example
              </code>{" "}
              và điền cấu hình Firebase, nút đăng nhập đồng bộ đám mây sẽ tự động kích hoạt!
            </div>
          </div>
        ) : user ? (
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
            <div>
              <div className="text-sm font-bold text-emerald-900">
                Đã đăng nhập: {user.email}
              </div>
              <div className="text-xs text-emerald-700">
                Toàn bộ kho đề, lịch sử làm bài và chuỗi ngày học đang được đồng bộ an toàn trên Cloud Firestore.
              </div>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-bold hover:bg-emerald-100 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Đăng xuất
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() =>
                signInWithGoogle().catch((e) =>
                  setAuthError(e instanceof Error ? e.message : "Lỗi Google")
                )
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Đăng nhập bằng Google
            </button>

            {authError && (
              <p className="text-xs text-rose-600 font-medium">{authError}</p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
