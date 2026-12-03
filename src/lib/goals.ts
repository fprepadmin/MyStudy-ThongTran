import {
  Exam,
  ExamAttempt,
  ExamCategory,
  GoalType,
  LumiSuggestion,
  StudyGoal,
} from "@/types";
import { getLocalDateKey } from "./scoring";

const VALID_GOAL_TYPES: GoalType[] = [
  "exam_count",
  "score_target",
  "topic_practice",
  "custom",
];
const VALID_CATEGORIES: ExamCategory[] = [
  "KTGK",
  "KTCK",
  "THPTQG",
  "ON_TAP",
  "THI_THU",
  "DE_CUONG",
  "CHUYEN_DE",
  "KHAC",
];

export const GOAL_TYPE_META: Record<
  GoalType,
  { label: string; unit: string; emoji: string }
> = {
  exam_count: { label: "Số lượt làm đề", unit: "đề", emoji: "📝" },
  score_target: { label: "Mục tiêu điểm", unit: "điểm", emoji: "🎯" },
  topic_practice: { label: "Luyện chuyên đề", unit: "câu", emoji: "🧩" },
  custom: { label: "Nhiệm vụ tự do", unit: "", emoji: "✨" },
};

export function addDaysKey(days: number, base = new Date()): string {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return getLocalDateKey(d);
}

export function daysUntil(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  const target = new Date(y, (m || 1) - 1, d || 1);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

function normalizeSubjectName(s?: string): string {
  const v = (s || "").trim().toLowerCase().normalize("NFC");
  if (!v) return "";
  if (v === "lý" || v === "ly" || v === "vật lý" || v === "vat ly") return "vật lý";
  if (v === "hóa" || v === "hoa" || v === "hóa học" || v === "hoá học") return "hóa học";
  if (v === "văn" || v === "van" || v === "ngữ văn") return "ngữ văn";
  if (v === "anh" || v === "tiếng anh") return "tiếng anh";
  if (v === "tin" || v === "tin học") return "tin học";
  if (v === "sinh" || v === "sinh học") return "sinh học";
  if (v === "sử" || v === "lịch sử") return "lịch sử";
  if (v === "toán" || v === "toan") return "toán";
  return v;
}

function titleExplicitlyMentionsCategory(title: string, cat: ExamCategory): boolean {
  const t = title.toLowerCase();
  if (cat === "KTGK") return t.includes("ktgk") || t.includes("giữa kỳ") || t.includes("giữa kì");
  if (cat === "KTCK") return t.includes("ktck") || t.includes("cuối kỳ") || t.includes("cuối kì");
  if (cat === "THPTQG") return t.includes("thpt");
  if (cat === "ON_TAP") return t.includes("ôn tập");
  if (cat === "THI_THU") return t.includes("thi thử");
  if (cat === "DE_CUONG") return t.includes("đề cương");
  if (cat === "CHUYEN_DE") return t.includes("chuyên đề");
  return false;
}

/** Lấy danh sách examIds chuẩn hóa của một mục tiêu (gộp cả examId đơn & examIds mảng) */
export function getGoalExamIds(goal: Pick<StudyGoal, "examId" | "examIds">): string[] {
  const set = new Set<string>();
  if (goal.examId) set.add(goal.examId);
  for (const id of goal.examIds || []) {
    if (id) set.add(id);
  }
  return Array.from(set);
}

/**
 * Tự động tìm các đề phù hợp trong kho từ tên mục tiêu (vd: "Làm đề Toán 2 & 3" -> tìm Đề 2 và Đề 3 môn Toán)
 */
export function matchExamsFromGoalText(
  title: string,
  subjectHint: string | undefined,
  exams: Exam[]
): Exam[] {
  if (!title.trim() || exams.length === 0) return [];
  const lower = title.toLowerCase().normalize("NFC");

  // 1. Xác định môn học từ gợi ý hoặc từ chính tiêu đề
  let targetSubject = normalizeSubjectName(subjectHint);
  if (!targetSubject) {
    const subjectKeywords: [string, string][] = [
      ["toán", "toán"],
      ["ngữ văn", "ngữ văn"],
      ["văn", "ngữ văn"],
      ["vật lý", "vật lý"],
      ["vật lí", "vật lý"],
      ["lý", "vật lý"],
      ["tin học", "tin học"],
      ["tin", "tin học"],
      ["sinh học", "sinh học"],
      ["sinh", "sinh học"],
      ["lịch sử", "lịch sử"],
      ["sử", "lịch sử"],
      ["tiếng anh", "tiếng anh"],
      ["anh", "tiếng anh"],
      ["hóa học", "hóa học"],
      ["hoá học", "hóa học"],
      ["hóa", "hóa học"],
      ["hoá", "hóa học"],
    ];
    for (const [kw, norm] of subjectKeywords) {
      const re = new RegExp(`(^|[^\\p{L}])${kw}([^\\p{L}]|$)`, "u");
      if (re.test(lower)) {
        targetSubject = norm;
        break;
      }
    }
  }

  const subjectPool = targetSubject
    ? exams.filter((e) => normalizeSubjectName(e.subject) === targetSubject)
    : exams;
  if (subjectPool.length === 0) return [];

  // 2. Bắt các số đề trong tiêu đề (vd: "đề Toán 2 & 3", "đề 01, 02", "đề số 2 và 3")
  // Loại bỏ các số là năm (2025..2030), lớp (10, 11, 12), điểm (8+, 9+) hoặc thời gian (ngày, tuần, phút)
  const cleaned = lower
    .replace(/\b20\d{2}\b/g, " ")
    .replace(/\b(lớp|khối)\s*\d+\b/g, " ")
    .replace(/\b\d+\s*(ngày|tuần|tháng|phút|điểm|câu)\b/g, " ")
    .replace(/\b\d+(\.\d+)?\+/g, " ");

  // Tìm cụm liệt kê số đề sau từ "đề" (vd: "đề toán 2 & 3", "đề số 1, 2, 3", "đề 2 và 3")
  const examNums = new Set<number>();
  const listMatch = cleaned.match(
    /đề(?:\s+(?:số|ôn|thi|luyện|toán|văn|lý|lí|tin|sinh|sử|anh|hóa|hoá|ktgk|ktck|thptqg|thử))*\s+(\d+(?:\s*(?:&|,|và|\+|\/|-)\s*\d+)*)/u
  );
  if (listMatch) {
    const nums = listMatch[1].match(/\d+/g) || [];
    for (const n of nums) {
      const val = parseInt(n, 10);
      if (val > 0 && val <= 99) examNums.add(val);
    }
  }

  if (examNums.size > 0) {
    const matched = subjectPool.filter((e) => {
      const t = e.title.toLowerCase().normalize("NFC");
      for (const num of examNums) {
        // Khớp "đề 2", "đề 02", "đề số 2", "đề số 02", hoặc số 2 đứng cuối tên đề
        const re = new RegExp(
          `(đề\\s*(?:số\\s*)?0?${num}(?!\\d)|(?<!\\d)0?${num}\\s*$)`,
          "u"
        );
        if (re.test(t)) return true;
      }
      return false;
    });
    if (matched.length > 0) return matched;
  }

  // 3. Khớp trực tiếp nếu tiêu đề chứa tên 1 đề cụ thể trong kho
  const direct = subjectPool.filter((e) => {
    const et = e.title.toLowerCase().normalize("NFC");
    return lower.includes(et) || (lower.length >= 12 && et.includes(lower));
  });
  return direct;
}

function attemptMatchesGoal(goal: StudyGoal, a: ExamAttempt): boolean {
  // Đề ôn tập tạm từ Sổ tay lỗi sai không tính vào chỉ tiêu đề thi chính thức
  if (a.examId.startsWith("mistake-drill-")) {
    return false;
  }
  // Tính theo ngày lịch (cùng ngày tạo mục tiêu vẫn được tính, không bị trượt vì lệch vài phút)
  const attemptDay = getLocalDateKey(new Date(a.completedAt));
  const goalCreatedDay = getLocalDateKey(new Date(goal.createdAt));
  if (attemptDay < goalCreatedDay) {
    return false;
  }
  const linkedIds = getGoalExamIds(goal);
  if (linkedIds.length > 0) {
    return linkedIds.includes(a.examId);
  }
  if (
    goal.subject &&
    normalizeSubjectName(a.examSubject) !== normalizeSubjectName(goal.subject)
  ) {
    return false;
  }
  if (goal.category) {
    // Với mục tiêu do Lumi đề xuất, chỉ lọc cứng phân mục nếu tiêu đề thật sự yêu cầu phân mục đó
    const enforceCategory =
      goal.createdBy !== "lumi" ||
      titleExplicitlyMentionsCategory(goal.title, goal.category);
    if (enforceCategory && a.examCategory !== goal.category) return false;
  }
  return true;
}

export interface GoalProgress {
  current: number;
  target: number;
  pct: number;
  done: boolean;
  daysLeft: number;
  state: "done" | "active" | "urgent" | "overdue" | "archived";
}

export function computeGoalProgress(
  goal: StudyGoal,
  attempts: ExamAttempt[]
): GoalProgress {
  const related = attempts.filter((a) => attemptMatchesGoal(goal, a));
  const linkedIds = getGoalExamIds(goal);
  let current = 0;

  switch (goal.type) {
    case "exam_count":
      // Nếu gán danh sách đề cụ thể (vd: Đề 2 & Đề 3), đếm số đề khác nhau đã hoàn thành
      current =
        linkedIds.length > 1
          ? new Set(related.map((a) => a.examId)).size
          : related.length;
      break;
    case "score_target":
      current = related.length ? Math.max(...related.map((a) => a.score)) : 0;
      break;
    case "topic_practice": {
      const topic = (goal.topic || "").toLowerCase();
      current = related.reduce((acc, a) => {
        for (const [t, st] of Object.entries(a.topicStats || {})) {
          if (!topic || t.toLowerCase().includes(topic)) acc += st.total;
        }
        return acc;
      }, 0);
      break;
    }
    case "custom":
      current = goal.status === "completed" ? 1 : 0;
      break;
  }

  const target = Math.max(goal.type === "custom" ? 1 : goal.target, 0.01);
  const done = goal.status === "completed" || current >= target;
  const pct = Math.min(100, Math.round((current / target) * 100));
  const daysLeft = daysUntil(goal.deadline);

  let state: GoalProgress["state"] = "active";
  if (goal.status === "archived") state = "archived";
  else if (done) state = "done";
  else if (daysLeft < 0) state = "overdue";
  else if (daysLeft <= 1) state = "urgent";

  return { current, target, pct, done, daysLeft, state };
}

export function formatDeadline(daysLeft: number): string {
  if (daysLeft < 0) return `Quá hạn ${Math.abs(daysLeft)} ngày`;
  if (daysLeft === 0) return "Hạn chót hôm nay";
  if (daysLeft === 1) return "Còn 1 ngày";
  return `Còn ${daysLeft} ngày`;
}

function normalizeTitle(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFC")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Kiểm tra xem mục tiêu / gợi ý đã tồn tại trong danh sách mục tiêu đang hoạt động chưa */
export function findDuplicateGoal(
  candidate: {
    title: string;
    type?: GoalType;
    goalType?: GoalType;
    examId?: string;
    subject?: string;
    topic?: string;
    target?: number;
  },
  existingGoals: StudyGoal[]
): StudyGoal | undefined {
  const candTitle = normalizeTitle(candidate.title);
  const candType = candidate.type || candidate.goalType || "custom";

  return existingGoals.find((g) => {
    if (g.status === "archived") return false;
    const gTitle = normalizeTitle(g.title);
    if (candTitle && gTitle && (candTitle === gTitle || candTitle.includes(gTitle) || gTitle.includes(candTitle))) {
      return true;
    }
    if (candidate.examId && g.examId === candidate.examId && g.type === candType) {
      return true;
    }
    if (
      g.type === candType &&
      candidate.subject &&
      g.subject === candidate.subject &&
      candidate.topic &&
      g.topic === candidate.topic
    ) {
      return true;
    }
    return false;
  });
}

/** Chuyển gợi ý của Lumi thành mục tiêu thật (tự tìm & gán đúng đề trong kho nếu có) */
export function goalFromSuggestion(
  s: LumiSuggestion,
  exams: Exam[] = []
): StudyGoal {
  const type: GoalType = s.goalType || "custom";

  // Gộp examId/examIds do Lumi trả về + tự động khớp thêm từ tên mục tiêu (vd: "Làm đề Toán 2 & 3")
  const linkedSet = new Set<string>();
  if (s.examId) linkedSet.add(s.examId);
  for (const id of s.examIds || []) {
    if (id) linkedSet.add(id);
  }
  if (linkedSet.size === 0 && exams.length > 0) {
    const autoMatched = matchExamsFromGoalText(s.title, s.subject, exams);
    for (const e of autoMatched) linkedSet.add(e.id);
  }
  const linkedIds = Array.from(linkedSet);

  const fallbackTarget =
    type === "score_target"
      ? 8
      : type === "topic_practice"
      ? 10
      : linkedIds.length > 0
      ? linkedIds.length
      : 1;

  const goal: StudyGoal = {
    id: `goal-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: s.title.slice(0, 200),
    type,
    target: Math.min(1000, Math.max(0.5, Number(s.target) || fallbackTarget)),
    deadline: addDaysKey(Math.min(60, Math.max(0, Math.round(s.deadlineDays ?? 3)))),
    createdAt: new Date().toISOString(),
    createdBy: "lumi",
    status: "active",
  };
  if (s.reason) goal.reason = s.reason.slice(0, 1000);
  if (s.subject) goal.subject = s.subject;
  if (s.topic) goal.topic = s.topic;
  if (linkedIds.length === 1) {
    goal.examId = linkedIds[0];
    goal.examIds = linkedIds;
  } else if (linkedIds.length > 1) {
    goal.examIds = linkedIds;
  }
  if (s.category) goal.category = s.category;
  return goal;
}

/** Làm sạch gợi ý trả về từ AI (dùng chung client & server) */
export function sanitizeSuggestions(
  raw: unknown,
  validExamIds: Set<string> = new Set()
): LumiSuggestion[] {
  if (!Array.isArray(raw)) return [];
  const out: LumiSuggestion[] = [];
  for (const item of raw.slice(0, 4)) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const title = typeof r.title === "string" ? r.title.trim() : "";
    if (!title) continue;
    const kind = r.kind === "practice" ? "practice" : "goal";
    const s: LumiSuggestion = {
      id: `sug-${Date.now()}-${out.length}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      title: title.slice(0, 160),
    };
    if (typeof r.reason === "string") s.reason = r.reason.slice(0, 400);
    if (VALID_GOAL_TYPES.includes(r.goalType as GoalType)) {
      s.goalType = r.goalType as GoalType;
    } else if (kind === "goal") {
      s.goalType = "custom";
    }
    if (typeof r.target === "number" && r.target > 0) s.target = r.target;
    if (typeof r.deadlineDays === "number") s.deadlineDays = r.deadlineDays;
    if (typeof r.subject === "string" && r.subject) s.subject = r.subject;
    if (typeof r.topic === "string" && r.topic) s.topic = r.topic;
    if (typeof r.examId === "string" && validExamIds.has(r.examId)) {
      s.examId = r.examId;
    }
    if (Array.isArray(r.examIds)) {
      const validList = r.examIds.filter(
        (id): id is string => typeof id === "string" && validExamIds.has(id)
      );
      if (validList.length > 0) s.examIds = validList;
    }
    if (VALID_CATEGORIES.includes(r.category as ExamCategory)) {
      s.category = r.category as ExamCategory;
    }
    if (kind === "practice" && !s.examId) continue;
    out.push(s);
  }
  return out;
}
