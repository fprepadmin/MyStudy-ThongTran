import { NextRequest, NextResponse } from "next/server";
import Groq from "groq-sdk";
import { sanitizeSuggestions } from "@/lib/goals";
import type { LumiSuggestion } from "@/types";

type ChatMsg = { role: "system" | "user" | "assistant"; content: string };

function getToneInstruction(tone?: string) {
  switch (tone) {
    case "strict":
      return "Phong cách: Thẳng thắn, súc tích, đi vào trọng tâm như người anh/chị kèm học nghiêm túc nhưng vẫn chân thành và tôn trọng.";
    case "humorous":
      return "Phong cách: Hài hước, dí dỏm, lầy lội có duyên như bạn thân cùng lớp, nói chuyện tự nhiên để việc học nhẹ nhàng hơn.";
    default:
      return "Phong cách: Như một người bạn thân, người tâm sự thật sự — ấm áp, chân thật, tự nhiên, biết lắng nghe và đồng cảm. Xưng 'mình' và gọi tên học sinh (hoặc 'cậu'/'bạn'), trò chuyện gần gũi như nhắn tin đời thường, KHÔNG sáo rỗng, KHÔNG nói kiểu máy móc hay báo cáo công sở.";
  }
}

const ACTIONS_INSTRUCTION = `
=== KHẢ NĂNG TƯƠNG TÁC VỚI HỆ THỐNG ===
Bạn có thể ĐỀ XUẤT hành động để hệ thống MyStudy tự tạo giúp học sinh khi họ bấm "Đồng ý".
QUY TẮC TRÌNH BÀY (RẤT QUAN TRỌNG):
- Trong phần chữ trò chuyện: nói chuyện tự nhiên như người bạn (vd: "Hay là tối nay làm nhẹ 1 đề Vật Lý cho nhớ bài nhé, nếu ổn thì cậu bấm nút bên dưới để mình lưu mục tiêu cho!").
- TUYỆT ĐỐI KHÔNG kẻ bảng đề xuất mục tiêu, KHÔNG nhắc tên biến kỹ thuật như "exam_count", "score_target", "deadlineDays", KHÔNG viết tiêu đề kiểu "### Đề xuất mục tiêu mới" hay "### Hành động đề xuất" hay đường kẻ "---" trước thẻ hành động! Giao diện đã tự hiển thị thẻ nút bấm đẹp mắt từ khối <lumi_actions>.
- Chỉ khi thật sự phù hợp (học sinh muốn đặt mục tiêu, cần gợi ý học, vừa thi xong...), đặt âm thầm ở CUỐI CÙNG câu trả lời đúng 1 khối:
<lumi_actions>[ ...tối đa 2-3 phần tử JSON... ]</lumi_actions>
Mỗi phần tử có dạng:
- Tạo mục tiêu/deadline: {"kind":"goal","title":"...ngắn gọn, truyền động lực...","reason":"...vì sao...","goalType":"exam_count|score_target|topic_practice|custom","target":<số>,"deadlineDays":<số ngày từ hôm nay, 0-30>,"subject":"<tên môn chuẩn: Toán|Ngữ Văn|Vật Lý|Tin Học|Sinh Học|Lịch Sử|Tiếng Anh|Hóa Học>","topic":"<chuyên đề, tuỳ chọn>","examId":"<id 1 đề trong danh sách, tuỳ chọn>","examIds":["<id đề 1>","<id đề 2>", ...nếu mục tiêu gồm nhiều đề cụ thể trong danh sách]}
   + CHỈ thêm "category" nếu mục tiêu bắt buộc đúng loại đề đó (vd: chỉ KTGK hoặc chỉ KTCK); nếu là mục tiêu chung theo môn (vd: "Làm 1 đề Toán") thì KHÔNG gắn "category" để mọi đề Toán đều được tính!
   + exam_count: target = số lượt làm đề (lọc theo subject/category/examId nếu có)
   + score_target: target = điểm cần đạt thang 10 (nên kèm examId hoặc subject)
   + topic_practice: target = số câu cần luyện của topic
   + custom: nhiệm vụ tự do, target = 1
- Gợi ý làm 1 đề cụ thể ngay: {"kind":"practice","title":"...","reason":"...","examId":"<id có trong danh sách đề>"}
QUAN TRỌNG:
- CHỈ dùng examId có thật trong danh sách "exams" được cung cấp. Nếu danh sách "exams" đang rỗng ([]), TUYỆT ĐỐI KHÔNG tự bịa examId và KHÔNG tạo hành động kind:"practice".
- BẮT BUỘC đóng thẻ </lumi_actions> đầy đủ sau mảng JSON.
- Nếu học sinh chỉ đang tâm sự, chia sẻ mệt mỏi hay trò chuyện bình thường thì KHÔNG cần ép thêm <lumi_actions> — hãy lắng nghe và trò chuyện thật chân thành trước!`;

function extractActions(
  text: string,
  validExamIds: Set<string>
): { reply: string; suggestions: LumiSuggestion[] } {
  let suggestions: LumiSuggestion[] = [];
  let reply = text;
  // Hỗ trợ cả khi model đóng thẻ </lumi_actions> lẫn khi model quên đóng thẻ cuối
  const match =
    text.match(/<lumi_actions>([\s\S]*?)<\/lumi_actions>/i) ||
    text.match(/<lumi_actions>([\s\S]*)$/i);
  if (match) {
    reply = text
      .replace(match[0], "")
      .replace(/(?:\n|\r)*(?:---+\s*\n*)?(?:#{1,4}\s*(?:Hành động đề xuất|Đề xuất hành động|Hành động gợi ý)[^\n]*\s*)*$/i, "")
      .replace(/\n*---+\s*$/, "")
      .trim();
    try {
      const rawBlock = match[1]
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "");
      const arrMatch = rawBlock.match(/\[[\s\S]*\]/);
      if (arrMatch) {
        suggestions = sanitizeSuggestions(JSON.parse(arrMatch[0]), validExamIds);
      }
    } catch {
      suggestions = [];
    }
  }
  return { reply, suggestions };
}

async function callGroq(
  messages: ChatMsg[],
  opts: { maxTokens?: number; temperature?: number } = {}
): Promise<string> {
  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  const model = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
  const isReasoning = model.startsWith("openai/gpt-oss");
  const completion = await groq.chat.completions.create({
    model,
    temperature: opts.temperature ?? 0.7,
    max_completion_tokens: opts.maxTokens ?? 2500,
    ...(isReasoning ? { reasoning_effort: "low" as const } : {}),
    messages,
  });
  return completion.choices?.[0]?.message?.content?.trim() || "";
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { mode, profile, context, messages, question } = body;

    const studentName = profile?.nickname || profile?.displayName || "Minh Thông";
    const targetGoal = profile?.targetGoal || "đạt điểm cao trong kỳ thi sắp tới";
    const validExamIds = new Set<string>(
      Array.isArray(context?.lumi?.exams)
        ? context.lumi.exams.map((e: { id: string }) => e.id)
        : []
    );

    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json({
        reply: `Chào ${studentName}! Hệ thống chưa có \`GROQ_API_KEY\` trong \`.env.local\` nên Lumi tạm thời chưa trả lời thông minh được. Thêm key rồi khởi động lại server là mình sẵn sàng ngay!`,
        suggestions: [],
        offline: true,
      });
    }

    const upcoming = context?.lumi?.upcomingExam;
    const upcomingLine = upcoming
      ? `\nKỲ THI / MỐC MỤC TIÊU GẦN NHẤT HỌC SINH ĐÃ CÀI ĐẶT: "${upcoming.title}" (loại: ${upcoming.category}, ngày thi: ${upcoming.examDate}, còn ${upcoming.daysLeft} ngày, các môn trọng tâm: ${(upcoming.subjects || []).join(", ")}${upcoming.scoreGoal ? `, mục tiêu điểm: ${upcoming.scoreGoal}` : ""}).
QUY TẮC BẮT BUỘC KHI TẠO MỤC TIÊU / DEADLINE: Mọi mục tiêu & deadline bạn đề xuất trong <lumi_actions> PHẢI bám sát kỳ thi gần nhất này (ưu tiên đúng các môn trong kỳ thi, và "deadlineDays" PHẢI nhỏ hơn hoặc bằng ${Math.max(1, upcoming.daysLeft)} ngày để hoàn thành TRƯỚC ngày thi!).`
      : "";

    const baseSystem = `Bạn là Lumi — gia sư học tập AI cá nhân hóa của học sinh tên "${studentName}".
Mục tiêu dài hạn của ${studentName}: "${targetGoal}".
4 môn thi TN THPTQG 2027 trọng tâm: Toán, Ngữ Văn, Vật Lý, Tin Học.
4 môn học trên trường khác: Sinh Học, Lịch Sử, Tiếng Anh, Hóa Học.${upcomingLine}
${getToneInstruction(profile?.aiTone)}
Luôn trả lời bằng tiếng Việt tự nhiên, Markdown gọn gàng (dùng **in đậm**, gạch đầu dòng), công thức viết LaTeX trong $...$ hoặc $$...$$. Chỉ phân tích dựa trên dữ liệu thật được cung cấp, không bịa số liệu.`;

    const lumiData = context?.lumi
      ? `\n\n=== DỮ LIỆU HỌC TẬP THỰC TẾ (JSON) ===\n${JSON.stringify(context.lumi)}`
      : "";

    // ---------- 1. Gợi ý hằng ngày trên Dashboard ----------
    if (mode === "daily_suggest") {
      const nearest = context?.lumi?.nearestDeadline;
      const upcomingExam = context?.lumi?.upcomingExam;
      const focusParts: string[] = [];
      if (upcomingExam) {
        focusParts.push(
          `KỲ THI GẦN NHẤT: "${upcomingExam.title}" (${upcomingExam.examDate}, còn ${upcomingExam.daysLeft} ngày, môn: ${(upcomingExam.subjects || []).join(", ")}${upcomingExam.scoreGoal ? `, mục tiêu: ${upcomingExam.scoreGoal}` : ""}). Hãy bám sát kỳ thi này để tạo mục tiêu & deadline hoàn thành TRƯỚC ngày thi!`
        );
      }
      if (nearest) {
        focusParts.push(
          `DEADLINE MỤC TIÊU GẦN NHẤT: "${nearest.title}" (hạn ${nearest.deadline}, còn ${nearest.daysLeft} ngày, tiến độ ${nearest.progress}).`
        );
      }
      const deadlinePrompt =
        focusParts.length > 0
          ? `${focusParts.join(" ")} Hãy cổ vũ ${studentName} thật chân thành, ấm áp như người bạn thân!`
          : `Động viên, cổ vũ ${studentName} thật ấm áp và gợi ý đặt 1 mục tiêu có deadline để tạo động lực!`;
      const text = await callGroq(
        [
          { role: "system", content: baseSystem + ACTIONS_INSTRUCTION + lumiData },
          {
            role: "user",
            content: `Hôm nay là ${context?.lumi?.today}. ${deadlinePrompt}
Hãy viết 2-3 câu chào, động viên & cổ vũ chân thành theo dữ liệu (kỳ thi gần nhất, deadline gần nhất, streak, số đề hôm nay).
Sau đó đề xuất 1-2 hành động mới KHÔNG trùng với "activeGoals" trong khối <lumi_actions>...</lumi_actions>.`,
          },
        ],
        { maxTokens: 2000, temperature: 0.8 }
      );
      return NextResponse.json(extractActions(text, validExamIds));
    }

    // ---------- 1b. Check-in cảm xúc cuối ngày ----------
    if (mode === "mood_checkin") {
      const moodLabels: Record<string, string> = {
        great: "Tuyệt vời, tràn đầy năng lượng",
        good: "Ổn áp, vui vẻ",
        okay: "Bình thường",
        tired: "Hơi mệt mỏi",
        stressed: "Áp lực, căng thẳng",
      };
      const moodDesc = moodLabels[context?.mood] || context?.mood || "Bình thường";
      const nearest = context?.lumi?.nearestDeadline;
      const noteText = context?.note?.trim()
        ? `Chia sẻ của ${studentName}: "${context.note.trim()}"`
        : "(Không ghi chú thêm)";
      const nearestText = nearest
        ? `Deadline gần nhất: "${nearest.title}" (hạn ${nearest.deadline}, còn ${nearest.daysLeft} ngày, tiến độ ${nearest.progress}).`
        : "Hiện chưa có deadline gấp nào.";

      const reply = await callGroq(
        [
          { role: "system", content: baseSystem + lumiData },
          {
            role: "user",
            content: `${studentName} vừa thực hiện **Check-in cảm xúc cuối ngày**:
- Cảm xúc hôm nay: ${moodDesc}
- ${noteText}
- Hôm nay đã làm: ${context?.lumi?.attemptsToday ?? 0} đề • Chuỗi streak: ${context?.lumi?.streak ?? 0} ngày
- ${nearestText}

Hãy viết lời hồi đáp cuối ngày thật ấm áp, đồng cảm và truyền động lực (khoảng 80-130 từ):
1. Thấu hiểu cảm xúc của ${studentName} (nếu mệt/áp lực thì an ủi dịu dàng, nhắc nghỉ ngơi ngủ đủ giấc; nếu vui/ổn áp thì chúc mừng và khen ngợi nỗ lực).
2. Nhắc nhẹ nhàng về deadline gần nhất (nếu có) với tinh thần cổ vũ tích cực, không gây áp lực.
3. Chúc ${studentName} buổi tối thư giãn và hẹn gặp lại ngày mai!`,
          },
        ],
        { maxTokens: 1200, temperature: 0.8 }
      );
      return NextResponse.json({ reply, suggestions: [] });
    }

    // ---------- 2. Nhận xét sau khi nộp bài ----------
    if (mode === "exam_review") {
      const prompt = `${studentName} vừa hoàn thành bài thi:
- Đề: ${context.examTitle} (${context.examCategory} - Môn ${context.examSubject}), examId: ${context.examId}
- Lần làm thứ: ${context.attemptNumber}
- Điểm: ${context.score}/10 (Đúng ${context.correctCount}/${context.totalQuestions} câu)
- Thời gian: ${Math.round(context.durationSeconds / 60)}/${Math.round(context.allowedSeconds / 60)} phút
- Điểm lần trước: ${context.previousScore ?? "Đây là lần đầu"}
- Thống kê chuyên đề: ${JSON.stringify(context.topicStats || {})}
- Một số câu sai: ${JSON.stringify((context.wrongQuestions || []).slice(0, 6))}

Viết nhận xét cá nhân hóa 150-220 từ: (1) lời khen/động viên đúng kết quả & tiến bộ, (2) điểm mạnh + 1-2 chuyên đề cần ôn nhất, (3) 2 bước hành động cụ thể. Cuối cùng đề xuất 1-2 mục tiêu có deadline (vd: làm lại đề này đạt điểm cao hơn trong 3 ngày) trong khối <lumi_actions>.`;

      const text = await callGroq(
        [
          { role: "system", content: baseSystem + ACTIONS_INSTRUCTION + lumiData },
          { role: "user", content: prompt },
        ],
        { maxTokens: 2200 }
      );
      return NextResponse.json(extractActions(text, validExamIds));
    }

    // ---------- 3. Giải thích 1 câu hỏi / Chấm bài Tự luận ----------
    if (mode === "explain_question") {
      const isEssay = question.type === "essay";
      const prompt = isEssay
        ? `Bạn là giám khảo chấm thi Ngữ Văn / Tự luận THPTQG giàu kinh nghiệm, thân thiện và chi tiết.
Hãy chấm và nhận xét bài viết tự luận của ${studentName}:
- Đề bài: ${question.content}
- Ngữ liệu (nếu có): ${question.passage || "(không có)"}
- Dàn ý / Biểu điểm chuẩn: ${question.correctAnswer || "(theo tiêu chí THPTQG)"}
- Bài viết của ${studentName}:
"""
${question.userAnswer || "(chưa viết bài)"}
"""

Hãy phản hồi theo cấu trúc rõ ràng:
1. **Điểm ước lượng** (thang 10) và nhận xét tổng quan ngắn gọn.
2. **Điểm sáng trong bài viết** (lập luận, dẫn chứng, diễn đạt).
3. **Điểm cần bổ sung / khắc phục** so với dàn ý biểu điểm.
4. **Gợi ý viết nâng cấp** (viết mẫu 2–3 câu thật hay giúp nâng điểm lên 9+).`
        : `${studentName} muốn được giải thích thật dễ hiểu câu hỏi sau:
- Câu hỏi: ${question.content}
- Đáp án đúng: ${question.correctAnswer}
- Học sinh đã chọn: ${question.userAnswer || "(chưa trả lời)"}
- Lời giải gốc: ${question.explanation || "(không có)"}

Giải thích từng bước rõ ràng, chỉ ra lỗi sai thường gặp (nếu chọn sai) và mẹo nhớ nhanh cho dạng bài này.`;
      const reply = await callGroq(
        [
          { role: "system", content: baseSystem },
          { role: "user", content: prompt },
        ],
        { maxTokens: 2200, temperature: isEssay ? 0.6 : 0.5 }
      );
      return NextResponse.json({ reply, suggestions: [] });
    }

    // ---------- 4. Kế hoạch 7 ngày ----------
    if (mode === "study_plan") {
      const text = await callGroq(
        [
          { role: "system", content: baseSystem + ACTIONS_INSTRUCTION + lumiData },
          {
            role: "user",
            content: `Lập **Kế hoạch ôn tập 7 ngày** thực tế, truyền cảm hứng cho ${studentName} hướng tới "${targetGoal}", dựa trên chuyên đề yếu và các đề có sẵn. Trình bày ngắn gọn theo từng ngày dạng checklist. Cuối cùng đề xuất 2-3 mục tiêu/deadline then chốt của tuần trong khối <lumi_actions>.`,
          },
        ],
        { maxTokens: 3000, temperature: 0.65 }
      );
      return NextResponse.json(extractActions(text, validExamIds));
    }

    // ---------- 5. Chat tự do ----------
    const history: ChatMsg[] = Array.isArray(messages)
      ? messages
          .slice(-12)
          .filter(
            (m: ChatMsg) =>
              (m.role === "user" || m.role === "assistant") &&
              typeof m.content === "string"
          )
          .map((m: ChatMsg) => ({ role: m.role, content: m.content }))
      : [];

    const text = await callGroq(
      [
        { role: "system", content: baseSystem + ACTIONS_INSTRUCTION + lumiData },
        ...history,
      ],
      { maxTokens: 2500 }
    );
    return NextResponse.json(extractActions(text, validExamIds));
  } catch (error: unknown) {
    console.error("Groq coach error:", error);
    const message =
      error instanceof Error ? error.message : "Lỗi kết nối Groq AI.";
    return NextResponse.json({ error: message, suggestions: [] }, { status: 500 });
  }
}
