"use client";

import React, { useRef, useState } from "react";
import { Heart, Loader2, Send, Sparkles, Trash2 } from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { buildLumiContext } from "@/lib/lumiContext";
import { LumiMascot } from "@/components/svg/StudyGraphics";
import { MathText } from "@/components/ui/MathText";
import { SuggestionCards } from "@/components/lumi/SuggestionCards";
import { ChatMessage } from "@/types";

const QUICK_PROMPTS = [
  "Hôm nay mình hơi nản, tâm sự chút đi Lumi",
  "Gợi ý nhẹ hôm nay nên học môn nào trước cho đỡ ngợp",
  "Đặt giúp mình 1 mục tiêu vừa sức trong tuần này nha",
  "Phân tích xem gần đây mình hay sai phần nào nhất",
];

export default function AiTutorPage() {
  const { profile, attempts, exams, goals, topicBanks, moodLogs } = useStudy();
  const studentName = profile.nickname || profile.displayName || "Minh Thông";

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content: `Chào **${studentName}**! Ngồi xuống nghỉ một nhịp rồi nói chuyện với mình nha 💛\n\nMình là **Lumi** — vừa là bạn đồng hành ôn thi TN THPTQG 2027, vừa là chỗ để cậu thoải mái tâm sự mỗi khi mệt, bí bài hay cần người cổ vũ. Hôm nay trong lòng cậu đang thế nào, hay muốn cùng mình gỡ bài nào nào?`,
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);

    setTimeout(() => {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 50);

    try {
      const res = await fetch("/api/ai/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "chat",
          profile,
          context: {
            lumi: buildLumiContext(
              profile,
              exams,
              attempts,
              goals,
              topicBanks,
              moodLogs
            ),
          },
          messages: nextHistory.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });
      const data = await res.json();
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content:
          data.reply || data.error || "Xin lỗi, Lumi đang bị gián đoạn kết nối.",
        timestamp: new Date().toISOString(),
        suggestions: Array.isArray(data.suggestions) ? data.suggestions : [],
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: "Không thể kết nối tới GroqAI. Vui lòng thử lại sau nhé!",
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 50);
    }
  }

  return (
    <div className="flex flex-col h-full w-full bg-white/75 backdrop-blur-md">
      {/* Full-width Clean Top Bar */}
      <header className="shrink-0 px-5 sm:px-8 py-3.5 glass border-b flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <LumiMascot size={42} mood={loading ? "thinking" : "happy"} />
          <div>
            <h1 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              Lumi AI
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-600 text-[10px] font-bold">
                <Heart className="w-3 h-3 fill-rose-500" />
                Bạn đồng hành & Tâm sự
              </span>
            </h1>
            <p className="text-xs text-slate-500">
              Luôn lắng nghe {studentName} • Có thể tự tạo mục tiêu khi cậu đồng ý
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMessages(messages.slice(0, 1))}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Cuộc trò chuyện mới
        </button>
      </header>

      {/* Full-frame Scrollable Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 lg:px-14 py-6 space-y-5">
        <div className="max-w-4xl mx-auto space-y-5">
          {messages.map((m) => (
            <div key={m.id} className="space-y-3">
              <div
                className={`flex items-start gap-3 ${
                  m.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {m.role === "assistant" && (
                  <div className="shrink-0 mt-1">
                    <LumiMascot size={36} mood="happy" />
                  </div>
                )}
                <div
                  className={`max-w-[88%] sm:max-w-[82%] rounded-2xl px-4.5 py-3.5 text-[15px] leading-relaxed ${
                    m.role === "user"
                      ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-tr-sm shadow-sm"
                      : "bg-white border border-slate-200/90 text-slate-800 rounded-tl-sm shadow-2xs"
                  }`}
                >
                  {m.role === "user" ? (
                    <p className="whitespace-pre-wrap">{m.content}</p>
                  ) : (
                    <MathText content={m.content} />
                  )}
                </div>
              </div>

              {/* Interactive Lumi Suggestion Cards */}
              {m.role === "assistant" &&
                m.suggestions &&
                m.suggestions.length > 0 && (
                  <div className="pl-12">
                    <SuggestionCards suggestions={m.suggestions} />
                  </div>
                )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <LumiMascot size={34} mood="thinking" />
              <span className="inline-flex items-center gap-2 bg-white border border-slate-200 px-4 py-2.5 rounded-2xl">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                Lumi đang gõ tin nhắn cho {studentName}...
              </span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Bottom Composer Dock */}
      <div className="shrink-0 px-4 sm:px-8 lg:px-14 py-4 glass border-t">
        <div className="max-w-4xl mx-auto space-y-2.5">
          {messages.length <= 2 && (
            <div className="flex flex-wrap gap-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 transition cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  {q}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Nhắn gì đó cho Lumi đi ${studentName}... (tâm sự, hỏi bài, hay lên kế hoạch học đều được!)`}
              className="flex-1 px-4.5 py-3.5 rounded-2xl border border-slate-200 bg-white focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 text-sm outline-none shadow-2xs"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="px-5 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-bold hover:opacity-95 transition disabled:opacity-50 cursor-pointer shadow-sm"
              aria-label="Gửi tin nhắn"
            >
              <Send className="w-4.5 h-4.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
