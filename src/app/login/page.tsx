"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { ALLOWED_EMAILS } from "@/lib/firebase";
import { LumiMascot, StudyHeroSvg } from "@/components/svg/StudyGraphics";

function GoogleIcon() {
  return (
    <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const { signInWithGoogle, authError, clearAuthError } = useStudy();

  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const errorMessage = localError || authError;

  async function handleGoogleLogin() {
    setLocalError(null);
    clearAuthError();
    setLoading(true);
    try {
      await signInWithGoogle();
      router.replace("/");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Đăng nhập Google thất bại.";
      if (!msg.includes("popup-closed-by-user")) {
        setLocalError(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl rounded-[32px] bg-white border border-slate-200/90 shadow-xl shadow-indigo-100/60 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Visual Welcome Panel */}
        <div className="lg:col-span-5 bg-gradient-to-br from-indigo-600 via-indigo-500 to-violet-600 p-8 text-white flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              Không gian học tập cá nhân
            </div>

            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-xs flex items-center justify-center">
                <LumiMascot size={48} mood="cheering" />
              </div>
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight">
                  MyStudy
                </h1>
                <p className="text-xs text-indigo-100">
                  Luyện đề chuẩn • Gia sư Lumi AI
                </p>
              </div>
            </div>

            <p className="text-sm text-indigo-100 leading-relaxed">
              Chào mừng bạn quay trở lại! Đăng nhập bằng Google để đồng bộ kho đề KTGK, KTCK, THPTQG, lịch sử từng lần làm bài và giữ chuỗi học tập trên Firebase Cloud.
            </p>
          </div>

          <div className="hidden lg:block bg-white/10 rounded-3xl p-4 backdrop-blur-xs">
            <StudyHeroSvg className="w-full h-auto" />
          </div>

          <div className="flex items-start gap-2 text-[11px] text-indigo-100/90 bg-white/10 rounded-2xl p-3">
            <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-300 mt-0.5" />
            <div>
              <strong className="block text-white">Bảo vệ riêng tư tuyệt đối</strong>
              Chỉ chấp nhận đăng nhập Google chính chủ của bạn.
            </div>
          </div>
        </div>

        {/* Right Google-Only Login Panel */}
        <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-center space-y-6">
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Đăng nhập MyStudy
            </h2>
            <p className="text-sm text-slate-500 leading-relaxed">
              Sử dụng tài khoản Google được cấp phép để mở khóa phòng luyện đề và gia sư Lumi AI của riêng bạn.
            </p>
          </div>

          {errorMessage && (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-2.5 text-xs text-rose-700 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Google Sign-In Button */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full py-4 px-5 rounded-2xl bg-white border-2 border-slate-200 hover:border-indigo-500 hover:bg-indigo-50/40 text-slate-900 font-extrabold text-sm flex items-center justify-center gap-3 transition shadow-sm hover:shadow-md cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
            ) : (
              <GoogleIcon />
            )}
            <span>Đăng nhập với Google</span>
          </button>

          {/* Allowed Accounts Info */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2">
            <div className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Tài khoản Google được phép truy cập:
            </div>
            <div className="flex flex-wrap gap-2">
              {ALLOWED_EMAILS.map((allowed) => (
                <span
                  key={allowed}
                  className="text-xs font-semibold px-3 py-1 rounded-xl bg-white border border-slate-200 text-slate-700"
                >
                  {allowed}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
