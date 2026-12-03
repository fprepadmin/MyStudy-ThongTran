import {
  AttemptAnswer,
  Exam,
  ExamCategory,
  Question,
  StreakData,
  TopicStat,
} from "@/types";
import { EXAM_CATEGORIES } from "./constants";

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(baseDate: Date = new Date()): string {
  const prev = new Date(baseDate);
  prev.setDate(prev.getDate() - 1);
  return getLocalDateKey(prev);
}

export function computeEffectiveStreak(streak: StreakData): number {
  if (!streak.lastActiveDate || streak.current === 0) return 0;
  const today = getLocalDateKey();
  const yesterday = getYesterdayDateKey();
  if (streak.lastActiveDate === today || streak.lastActiveDate === yesterday) {
    return streak.current;
  }
  return 0;
}

export function recordActivityStreak(streak: StreakData): StreakData {
  const today = getLocalDateKey();
  const yesterday = getYesterdayDateKey();
  const activeSet = new Set(streak.activeDates || []);
  activeSet.add(today);

  if (streak.lastActiveDate === today) {
    return {
      ...streak,
      activeDates: Array.from(activeSet).sort(),
    };
  }

  const nextCurrent =
    streak.lastActiveDate === yesterday ? streak.current + 1 : 1;
  const nextLongest = Math.max(streak.longest || 0, nextCurrent);

  return {
    current: nextCurrent,
    longest: nextLongest,
    lastActiveDate: today,
    activeDates: Array.from(activeSet).sort(),
  };
}

function normalizeShortAnswer(val: string): string {
  return val
    .trim()
    .toLowerCase()
    .replace(/,/g, ".")
    .replace(/\s+/g, " ");
}

export interface DraftAnswers {
  multipleChoice: Record<string, string>;
  trueFalse: Record<string, Record<string, boolean | null>>;
  shortAnswer: Record<string, string>;
  essay: Record<string, string>;
}

export function gradeExam(
  exam: Exam,
  draft: DraftAnswers,
  flaggedIds: Set<string>
): {
  answers: Record<string, AttemptAnswer>;
  score: number;
  correctCount: number;
  topicStats: Record<string, TopicStat>;
} {
  const answers: Record<string, AttemptAnswer> = {};
  const topicStats: Record<string, TopicStat> = {};

  let totalEarned = 0;
  let correctCount = 0;

  for (const q of exam.questions) {
    const topic = q.topic?.trim() || "Tổng hợp";
    if (!topicStats[topic]) {
      topicStats[topic] = { correct: 0, total: 0 };
    }
    topicStats[topic].total += 1;

    let earnedRatio = 0;
    let isCorrect = false;
    const flagged = flaggedIds.has(q.id);

    if (q.type === "multiple_choice") {
      const selected = draft.multipleChoice[q.id];
      isCorrect =
        Boolean(selected) &&
        selected.trim().toUpperCase() ===
          (q.correctAnswer || "").trim().toUpperCase();
      earnedRatio = isCorrect ? 1 : 0;
      answers[q.id] = {
        questionId: q.id,
        ...(selected ? { selectedOption: selected } : {}),
        isCorrect,
        earnedRatio,
        flagged,
      };
    } else if (q.type === "true_false") {
      const tf = draft.trueFalse[q.id] || {};
      const statements = q.statements || [];
      let rightStatements = 0;
      for (const st of statements) {
        if (tf[st.id] === st.isTrue) {
          rightStatements += 1;
        }
      }
      // Thang điểm chuẩn THPTQG 2025 cho câu Đúng/Sai 4 ý
      if (statements.length === 4) {
        if (rightStatements === 4) earnedRatio = 1.0;
        else if (rightStatements === 3) earnedRatio = 0.5;
        else if (rightStatements === 2) earnedRatio = 0.25;
        else if (rightStatements === 1) earnedRatio = 0.1;
        else earnedRatio = 0;
      } else if (statements.length > 0) {
        earnedRatio = rightStatements / statements.length;
      }
      isCorrect = statements.length > 0 && rightStatements === statements.length;
      answers[q.id] = {
        questionId: q.id,
        trueFalseAnswers: tf,
        isCorrect,
        earnedRatio,
        flagged,
      };
    } else if (q.type === "essay") {
      const essayText = (draft.essay?.[q.id] || "").trim();
      // Tự luận được đánh dấu đã làm (AI hoặc học sinh tự đối chiếu dàn ý); tạm tính 1 nếu đã viết bài có nội dung để đối chiếu
      isCorrect = essayText.length >= 20;
      earnedRatio = essayText.length >= 20 ? 1 : 0;
      answers[q.id] = {
        questionId: q.id,
        essayAnswer: draft.essay?.[q.id] || "",
        isCorrect,
        earnedRatio,
        flagged,
      };
    } else {
      const rawAns = draft.shortAnswer[q.id] || "";
      const normUser = normalizeShortAnswer(rawAns);
      const validPool = [
        q.correctAnswer || "",
        ...(q.acceptedAnswers || []),
      ]
        .filter(Boolean)
        .map(normalizeShortAnswer);
      isCorrect = Boolean(normUser) && validPool.includes(normUser);
      earnedRatio = isCorrect ? 1 : 0;
      answers[q.id] = {
        questionId: q.id,
        shortAnswer: rawAns,
        isCorrect,
        earnedRatio,
        flagged,
      };
    }

    totalEarned += earnedRatio;
    if (isCorrect) {
      correctCount += 1;
    }
    topicStats[topic].correct += earnedRatio;
  }

  const totalQuestions = Math.max(exam.questions.length, 1);
  const score = Math.round(((totalEarned / totalQuestions) * 10) * 100) / 100;

  return { answers, score, correctCount, topicStats };
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatMinutesLabel(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs} giây`;
  if (secs === 0) return `${mins} phút`;
  return `${mins}p ${secs}s`;
}

const VALID_CATEGORIES = new Set<ExamCategory>(
  EXAM_CATEGORIES.map((c) => c.value)
);

export function validateAndNormalizeExamJson(
  input: string | Record<string, unknown>
): { exam: Omit<Exam, "id" | "createdAt" | "updatedAt"> | null; errors: string[] } {
  const errors: string[] = [];
  let parsed: Record<string, unknown>;

  if (typeof input === "string") {
    try {
      // Strip optional markdown code fences if user pasted ```json ... ```
      const cleaned = input
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "");
      parsed = JSON.parse(cleaned);
    } catch (e) {
      return {
        exam: null,
        errors: [
          `JSON không hợp lệ: ${e instanceof Error ? e.message : "Lỗi cú pháp"}`,
        ],
      };
    }
  } else {
    parsed = input;
  }

  if (!parsed || typeof parsed !== "object") {
    return { exam: null, errors: ["Dữ liệu gốc phải là một đối tượng JSON."] };
  }

  const title =
    typeof parsed.title === "string" && parsed.title.trim()
      ? parsed.title.trim()
      : "";
  if (!title) errors.push("Thiếu trường 'title' (tên đề thi).");

  const rawCategory = String(parsed.category || "THPTQG").toUpperCase() as ExamCategory;
  const category: ExamCategory = VALID_CATEGORIES.has(rawCategory)
    ? rawCategory
    : "KHAC";

  const subject =
    typeof parsed.subject === "string" && parsed.subject.trim()
      ? parsed.subject.trim()
      : "Toán";

  const durationMinutes =
    typeof parsed.durationMinutes === "number" && parsed.durationMinutes > 0
      ? Math.round(parsed.durationMinutes)
      : 45;

  const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions : [];
  if (rawQuestions.length === 0) {
    errors.push("Đề thi cần có ít nhất 1 câu hỏi trong mảng 'questions'.");
  }

  const questions: Question[] = rawQuestions.map((item, idx) => {
    const q = (item || {}) as Record<string, unknown>;
    const rawType = String(q.type || "multiple_choice");
    const type: Question["type"] =
      rawType === "true_false" ||
      rawType === "short_answer" ||
      rawType === "essay"
        ? rawType
        : "multiple_choice";

    const content = typeof q.content === "string" ? q.content.trim() : "";
    if (!content) {
      errors.push(`Câu ${idx + 1}: thiếu nội dung 'content'.`);
    }

    const base: Question = {
      id: typeof q.id === "string" && q.id.trim() ? q.id : `q-${idx + 1}`,
      number: typeof q.number === "number" ? q.number : idx + 1,
      type,
      passageTitle:
        typeof q.passageTitle === "string" ? q.passageTitle.trim() : "",
      passage: typeof q.passage === "string" ? q.passage.trim() : "",
      content,
      imageUrl: typeof q.imageUrl === "string" ? q.imageUrl.trim() : "",
      imageCaption:
        typeof q.imageCaption === "string" ? q.imageCaption.trim() : "",
      rubric: typeof q.rubric === "string" ? q.rubric.trim() : "",
      explanation:
        typeof q.explanation === "string"
          ? q.explanation.trim()
          : "Chưa có giải thích chi tiết.",
      explanationImageUrl:
        typeof q.explanationImageUrl === "string"
          ? q.explanationImageUrl.trim()
          : "",
      topic: typeof q.topic === "string" && q.topic.trim() ? q.topic.trim() : "Tổng hợp",
      difficulty:
        q.difficulty === "easy" ||
        q.difficulty === "medium" ||
        q.difficulty === "hard"
          ? q.difficulty
          : "medium",
    };

    if (type === "multiple_choice") {
      const opts = Array.isArray(q.options)
        ? q.options.map((o: unknown, oi: number) => {
            const obj = (o || {}) as Record<string, unknown>;
            const fallbackId = String.fromCharCode(65 + oi);
            return {
              id: typeof obj.id === "string" ? obj.id.toUpperCase() : fallbackId,
              text: typeof obj.text === "string" ? obj.text : String(o ?? ""),
              ...(typeof obj.imageUrl === "string" && obj.imageUrl.trim()
                ? { imageUrl: obj.imageUrl.trim() }
                : {}),
            };
          })
        : [];
      if (opts.length < 2) {
        errors.push(`Câu ${idx + 1}: trắc nghiệm cần ít nhất 2 đáp án trong 'options'.`);
      }
      base.options = opts;
      base.correctAnswer =
        typeof q.correctAnswer === "string"
          ? q.correctAnswer.trim().toUpperCase()
          : "A";
    } else if (type === "true_false") {
      const sts = Array.isArray(q.statements)
        ? q.statements.map((s: unknown, si: number) => {
            const obj = (s || {}) as Record<string, unknown>;
            return {
              id:
                typeof obj.id === "string"
                  ? obj.id.toLowerCase()
                  : String.fromCharCode(97 + si),
              text: typeof obj.text === "string" ? obj.text : "",
              isTrue: Boolean(obj.isTrue),
              ...(typeof obj.imageUrl === "string" && obj.imageUrl.trim()
                ? { imageUrl: obj.imageUrl.trim() }
                : {}),
            };
          })
        : [];
      if (sts.length === 0) {
        errors.push(`Câu ${idx + 1}: câu Đúng/Sai cần mảng 'statements'.`);
      }
      base.statements = sts;
    } else if (type === "essay") {
      base.correctAnswer =
        typeof q.correctAnswer === "string" ? q.correctAnswer.trim() : "";
    } else {
      base.correctAnswer =
        q.correctAnswer !== undefined ? String(q.correctAnswer).trim() : "";
      base.acceptedAnswers = Array.isArray(q.acceptedAnswers)
        ? q.acceptedAnswers.map((a) => String(a).trim()).filter(Boolean)
        : [];
      if (!base.correctAnswer) {
        errors.push(`Câu ${idx + 1}: câu trả lời ngắn cần 'correctAnswer'.`);
      }
    }

    return base;
  });

  if (errors.length > 0) {
    return { exam: null, errors };
  }

  return {
    exam: {
      title,
      description:
        typeof parsed.description === "string" ? parsed.description.trim() : "",
      category,
      subject,
      durationMinutes,
      tags: Array.isArray(parsed.tags)
        ? parsed.tags.map((t) => String(t).trim()).filter(Boolean)
        : [],
      questions,
    },
    errors: [],
  };
}

export function validateAndNormalizeTopicBankJson(
  input: string | Record<string, unknown>,
  defaults?: { name?: string; subject?: string }
): {
  bank: {
    name: string;
    subject: string;
    description: string;
    questions: Question[];
  } | null;
  errors: string[];
} {
  let rawParsed: unknown;
  if (typeof input === "string") {
    try {
      const cleaned = input
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "");
      rawParsed = JSON.parse(cleaned);
    } catch (e) {
      return {
        bank: null,
        errors: [
          `JSON không hợp lệ: ${e instanceof Error ? e.message : "Lỗi cú pháp"}`,
        ],
      };
    }
  } else {
    rawParsed = input;
  }

  // Hỗ trợ cả mảng câu hỏi [...] trực tiếp khi đã chọn chủ đề sẵn
  const parsed: Record<string, unknown> = Array.isArray(rawParsed)
    ? { questions: rawParsed }
    : (rawParsed as Record<string, unknown>);

  if (!parsed || typeof parsed !== "object") {
    return {
      bank: null,
      errors: ["Dữ liệu gốc phải là đối tượng JSON hoặc mảng câu hỏi [...]."],
    };
  }

  const name =
    (typeof parsed.name === "string" && parsed.name.trim()) ||
    (typeof parsed.topic === "string" && parsed.topic.trim()) ||
    (typeof parsed.title === "string" && parsed.title.trim()) ||
    defaults?.name?.trim() ||
    "";

  if (!name) {
    return {
      bank: null,
      errors: ["Hãy chọn một chủ đề ở Bước 1 hoặc thêm trường 'name' trong JSON."],
    };
  }

  const subject =
    (typeof parsed.subject === "string" && parsed.subject.trim()) ||
    defaults?.subject?.trim() ||
    "Toán";

  // Reuse question validation via validateAndNormalizeExamJson
  const { exam, errors } = validateAndNormalizeExamJson({
    ...parsed,
    title: name,
    subject,
    category: "CHUYEN_DE",
    durationMinutes: 45,
  });

  if (!exam || errors.length > 0) {
    return { bank: null, errors };
  }

  // Ensure every question inherits the topic bank's name if its topic is generic
  const questions = exam.questions.map((q, idx) => ({
    ...q,
    id: `tq-${Date.now()}-${idx + 1}`,
    number: idx + 1,
    topic: !q.topic || q.topic === "Tổng hợp" ? name : q.topic,
  }));

  return {
    bank: {
      name,
      subject: exam.subject,
      description: exam.description || "",
      questions,
    },
    errors: [],
  };
}
