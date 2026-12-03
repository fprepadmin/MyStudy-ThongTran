export type ExamCategory =
  | "KTGK"
  | "KTCK"
  | "THPTQG"
  | "ON_TAP"
  | "THI_THU"
  | "DE_CUONG"
  | "CHUYEN_DE"
  | "KHAC";

export type QuestionType =
  | "multiple_choice"
  | "true_false"
  | "short_answer"
  | "essay";

export type DifficultyLevel = "easy" | "medium" | "hard";

export interface MultipleChoiceOption {
  id: string; // 'A', 'B', 'C', 'D'
  text: string;
  imageUrl?: string;
}

export interface TrueFalseStatement {
  id: string; // 'a', 'b', 'c', 'd'
  text: string;
  isTrue: boolean;
  imageUrl?: string;
}

export interface Question {
  id: string;
  number: number;
  type: QuestionType;
  /** Đoạn văn / ngữ liệu đi kèm phía trên câu hỏi (Đọc hiểu Tiếng Anh, Ngữ liệu Ngữ Văn, dữ kiện chung) */
  passageTitle?: string;
  passage?: string;
  content: string;
  imageUrl?: string;
  imageCaption?: string;
  options?: MultipleChoiceOption[];
  statements?: TrueFalseStatement[];
  correctAnswer?: string;
  acceptedAnswers?: string[];
  /** Dàn ý chấm điểm / đáp án tham khảo cho câu Tự luận */
  rubric?: string;
  explanation: string;
  explanationImageUrl?: string;
  topic?: string;
  difficulty?: DifficultyLevel;
}

export interface Exam {
  id: string;
  title: string;
  description?: string;
  category: ExamCategory;
  subject: string;
  durationMinutes: number;
  questions: Question[];
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

/** Ngân hàng câu hỏi chia theo chủ đề / phân ban để bốc đề tự động */
export interface TopicBank {
  id: string;
  name: string;
  subject: string;
  description?: string;
  questions: Question[];
  createdAt: string;
  updatedAt: string;
}

export interface AttemptAnswer {
  questionId: string;
  selectedOption?: string;
  trueFalseAnswers?: Record<string, boolean | null>;
  shortAnswer?: string;
  essayAnswer?: string;
  isCorrect: boolean;
  earnedRatio: number; // 0..1
  flagged?: boolean;
}

export interface TopicStat {
  correct: number;
  total: number;
}

export interface ExamAttempt {
  id: string;
  examId: string;
  examTitle: string;
  examCategory: ExamCategory;
  examSubject: string;
  attemptNumber: number;
  score: number; // 0..10
  correctCount: number;
  totalQuestions: number;
  durationSeconds: number;
  allowedSeconds: number;
  answers: Record<string, AttemptAnswer>;
  topicStats: Record<string, TopicStat>;
  aiFeedback?: string;
  startedAt: string;
  completedAt: string;
}

export interface StreakData {
  current: number;
  longest: number;
  lastActiveDate: string | null; // YYYY-MM-DD
  activeDates: string[]; // unique YYYY-MM-DD list
}

export type AiTone = "friendly" | "strict" | "humorous";

export interface UpcomingExamDay {
  date: string; // YYYY-MM-DD
  subjects: string; // VD: "Sáng: Toán • Chiều: Ngữ Văn"
}

export interface UpcomingExam {
  title: string;
  examDate: string; // YYYY-MM-DD (ngày bắt đầu)
  examEndDate?: string; // YYYY-MM-DD (ngày kết thúc nếu thi nhiều ngày)
  category: ExamCategory;
  subjects: string[];
  scoreGoal?: string;
  dailySchedule?: UpcomingExamDay[];
}

export interface UserProfile {
  displayName: string;
  nickname: string;
  targetGoal: string;
  dailyGoalExams: number;
  dailyGoalMinutes: number;
  aiTone: AiTone;
  favoriteSubjects: string[];
  streak: StreakData;
  xp: number;
  level: number;
  upcomingExam?: UpcomingExam | null;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  suggestions?: LumiSuggestion[];
}

export type GoalType = "exam_count" | "score_target" | "topic_practice" | "custom";
export type GoalStatus = "active" | "completed" | "archived";

export interface StudyGoal {
  id: string;
  title: string;
  description?: string;
  reason?: string;
  type: GoalType;
  /** exam_count: số lượt làm đề • score_target: điểm cần đạt (0-10) • topic_practice: số câu luyện • custom: 1 */
  target: number;
  subject?: string;
  topic?: string;
  examId?: string;
  /** Danh sách nhiều đề cụ thể được gán vào mục tiêu/deadline này */
  examIds?: string[];
  category?: ExamCategory;
  deadline: string; // YYYY-MM-DD
  createdAt: string;
  createdBy: "lumi" | "user";
  status: GoalStatus;
  completedAt?: string;
}

/** Hành động Lumi AI đề xuất — chỉ thực thi khi người dùng bấm Đồng ý */
export interface LumiSuggestion {
  id: string;
  kind: "goal" | "practice";
  title: string;
  reason?: string;
  goalType?: GoalType;
  target?: number;
  deadlineDays?: number;
  subject?: string;
  topic?: string;
  examId?: string;
  /** Danh sách nhiều đề cụ thể được gán vào mục tiêu/deadline này */
  examIds?: string[];
  category?: ExamCategory;
}

export type MoodLevel = "great" | "good" | "okay" | "tired" | "stressed";

export interface MoodCheckIn {
  id: string; // YYYY-MM-DD
  date: string; // YYYY-MM-DD
  mood: MoodLevel;
  note?: string;
  lumiReply?: string;
  createdAt: string;
}

export type MistakeStatus = "active" | "mastered";

export interface MistakeNote {
  id: string; // `${examId}__${question.id}`
  examId: string;
  examTitle: string;
  subject: string;
  topic: string;
  question: Question;
  lastUserAnswer: string;
  wrongCount: number;
  status: MistakeStatus;
  personalNote?: string;
  lastWrongAt: string;
  createdAt: string;
  masteredAt?: string;
}

export interface ServiceStatus {
  firebase: boolean;
  groq: boolean;
  cloudinary: boolean;
}
