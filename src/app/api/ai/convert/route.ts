import { NextRequest, NextResponse } from "next/server";
import Groq from "groq-sdk";
import {
  AI_CONVERSION_PROMPT,
  AI_TOPIC_CONVERSION_PROMPT,
} from "@/lib/constants";

function extractJsonObject(raw: string): Record<string, unknown> {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");
  try {
    return JSON.parse(cleaned);
  } catch {
    const first = cleaned.indexOf("{");
    const last = cleaned.lastIndexOf("}");
    if (first !== -1 && last > first) {
      return JSON.parse(cleaned.slice(first, last + 1));
    }
    throw new Error("Groq AI trả về dữ liệu không phải JSON hợp lệ. Hãy thử rút gọn đoạn văn bản và chuyển lại.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const { mode = "exam", rawText, category, subject, durationMinutes, topicName } =
      await request.json();

    if (!rawText || typeof rawText !== "string" || rawText.trim().length < 20) {
      return NextResponse.json(
        { error: "Vui lòng dán nội dung tài liệu (ít nhất 20 ký tự)." },
        { status: 400 }
      );
    }

    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json(
        {
          error:
            "Chưa cấu hình GROQ_API_KEY trong file .env.local. Bạn vẫn có thể dùng Prompt chuẩn để chuyển bằng ChatGPT/Gemini!",
          missingKey: true,
        },
        { status: 503 }
      );
    }

    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
    const model = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
    const isReasoning = model.startsWith("openai/gpt-oss");

    const isTopic = mode === "topic";
    const hintLines = isTopic
      ? [
          topicName ? `Tên chủ đề gợi ý: ${topicName}` : "",
          subject ? `Môn học gợi ý: ${subject}` : "",
        ]
          .filter(Boolean)
          .join("\n")
      : [
          category ? `Phân mục gợi ý: ${category}` : "",
          subject ? `Môn học gợi ý: ${subject}` : "",
          durationMinutes ? `Thời gian làm bài gợi ý: ${durationMinutes} phút` : "",
        ]
          .filter(Boolean)
          .join("\n");

    const promptBody = isTopic
      ? AI_TOPIC_CONVERSION_PROMPT.replace(
          "[Dán tài liệu / câu hỏi theo chủ đề vào đây]",
          `${hintLines ? hintLines + "\n\n" : ""}${rawText.trim()}`
        )
      : AI_CONVERSION_PROMPT.replace(
          "[Dán nội dung đề thi của bạn vào đây]",
          `${hintLines ? hintLines + "\n\n" : ""}${rawText.trim()}`
        );

    const completion = await groq.chat.completions.create({
      model,
      temperature: 0.2,
      max_completion_tokens: 8000,
      ...(isReasoning ? { reasoning_effort: "low" as const } : {}),
      messages: [
        {
          role: "system",
          content:
            "Bạn là trợ lý số hóa đề thi & tài liệu học tập chính xác tuyệt đối. Luôn trả về duy nhất 1 đối tượng JSON hợp lệ đúng schema, không markdown fence, không text thừa bên ngoài.",
        },
        {
          role: "user",
          content: promptBody,
        },
      ],
    });

    const content = completion.choices?.[0]?.message?.content;
    if (!content) {
      return NextResponse.json(
        { error: "Groq AI không trả về kết quả. Vui lòng thử lại." },
        { status: 500 }
      );
    }

    const parsed = extractJsonObject(content);
    return NextResponse.json(isTopic ? { bank: parsed } : { exam: parsed });
  } catch (error: unknown) {
    console.error("Groq convert error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Lỗi khi chuyển đổi tài liệu bằng Groq AI.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
