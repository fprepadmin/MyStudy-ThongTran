import { Exam, ExamAttempt, UserProfile } from "@/types";
import { getLocalDateKey, getYesterdayDateKey } from "./scoring";

export const DEFAULT_PROFILE: UserProfile = {
  displayName: "Minh Thông",
  nickname: "Minh Thông",
  targetGoal: "Chinh phục TN THPTQG 2027 (Toán, Ngữ Văn, Vật Lý, Tin Học)",
  dailyGoalExams: 1,
  dailyGoalMinutes: 45,
  aiTone: "friendly",
  favoriteSubjects: ["Toán", "Ngữ Văn", "Vật Lý", "Tin Học"],
  streak: {
    current: 3,
    longest: 5,
    lastActiveDate: getYesterdayDateKey(),
    activeDates: (() => {
      const dates: string[] = [];
      for (let i = 3; i >= 1; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        dates.push(getLocalDateKey(d));
      }
      return dates;
    })(),
  },
  xp: 240,
  level: 3,
};

export const SAMPLE_EXAMS: Exam[] = [
  {
    id: "sample-thptqg-toan-01",
    title: "Đề Luyện THPTQG Môn Toán - Chuẩn Cấu Trúc Mới (Mini Test)",
    description:
      "Đề mẫu đầy đủ 3 định dạng: Trắc nghiệm 4 đáp án, Đúng/Sai 4 ý và Trả lời ngắn kèm công thức LaTeX & giải thích chi tiết.",
    category: "THPTQG",
    subject: "Toán",
    durationMinutes: 20,
    tags: ["THPTQG", "Hàm số", "Tích phân", "Logarit"],
    createdAt: "2026-11-28T08:00:00.000Z",
    updatedAt: "2026-11-28T08:00:00.000Z",
    questions: [
      {
        id: "q-1",
        number: 1,
        type: "multiple_choice",
        topic: "Hàm số",
        difficulty: "easy",
        content:
          "Cho hàm số $y = x^3 - 3x + 2$. Tọa độ điểm cực đại của đồ thị hàm số là:",
        options: [
          { id: "A", text: "$(-1; 4)$" },
          { id: "B", text: "$(1; 0)$" },
          { id: "C", text: "$(0; 2)$" },
          { id: "D", text: "$(-1; 0)$" },
        ],
        correctAnswer: "A",
        explanation:
          "Ta có $y' = 3x^2 - 3$. Giải $y' = 0 \\Leftrightarrow x = -1$ hoặc $x = 1$.\nLập bảng biến thiên thấy $y'$ đổi dấu từ dương sang âm khi đi qua $x = -1$.\nKhi đó $y(-1) = (-1)^3 - 3(-1) + 2 = 4$. Vậy điểm cực đại là $(-1; 4)$.",
      },
      {
        id: "q-2",
        number: 2,
        type: "multiple_choice",
        topic: "Logarit",
        difficulty: "easy",
        content:
          "Tập nghiệm của phương trình $\\log_2(x - 1) = 3$ là:",
        options: [
          { id: "A", text: "$S = \\{7\\}$" },
          { id: "B", text: "$S = \\{8\\}$" },
          { id: "C", text: "$S = \\{9\\}$" },
          { id: "D", text: "$S = \\{10\\}$" },
        ],
        correctAnswer: "C",
        explanation:
          "Điều kiện: $x - 1 > 0 \\Leftrightarrow x > 1$.\nPhương trình tương đương với $x - 1 = 2^3 = 8 \\Leftrightarrow x = 9$ (thỏa mãn điều kiện). Vậy $S = \\{9\\}$.",
      },
      {
        id: "q-3",
        number: 3,
        type: "multiple_choice",
        topic: "Tích phân",
        difficulty: "medium",
        content:
          "Biết $\\int_1^3 f(x)\\,dx = 5$ và $\\int_1^3 g(x)\\,dx = -2$. Tính $I = \\int_1^3 [2f(x) - g(x)]\\,dx$.",
        options: [
          { id: "A", text: "$I = 8$" },
          { id: "B", text: "$I = 12$" },
          { id: "C", text: "$I = 10$" },
          { id: "D", text: "$I = 7$" },
        ],
        correctAnswer: "B",
        explanation:
          "Áp dụng tính chất tuyến tính của tích phân:\n$$I = 2\\int_1^3 f(x)\\,dx - \\int_1^3 g(x)\\,dx = 2(5) - (-2) = 12.$$",
      },
      {
        id: "q-4",
        number: 4,
        type: "true_false",
        topic: "Hàm số",
        difficulty: "medium",
        content:
          "Cho hàm số $f(x) = \\frac{2x - 1}{x + 1}$. Xét tính đúng sai của các mệnh đề sau:",
        statements: [
          {
            id: "a",
            text: "Tập xác định của hàm số là $D = \\mathbb{R} \\setminus \\{-1\\}$.",
            isTrue: true,
          },
          {
            id: "b",
            text: "Đồ thị hàm số có đường tiệm cận ngang là $y = 2$.",
            isTrue: true,
          },
          {
            id: "c",
            text: "Hàm số nghịch biến trên từng khoảng xác định.",
            isTrue: false,
          },
          {
            id: "d",
            text: "Đồ thị hàm số cắt trục tung tại điểm $(0; -1)$.",
            isTrue: true,
          },
        ],
        explanation:
          "- **a) Đúng**: Mẫu số $x + 1 \\neq 0 \\Leftrightarrow x \\neq -1$.\n- **b) Đúng**: $\\lim_{x \\to \\pm\\infty} \\frac{2x-1}{x+1} = 2$.\n- **c) Sai**: Đạo hàm $f'(x) = \\frac{2(1) - (-1)(1)}{(x+1)^2} = \\frac{3}{(x+1)^2} > 0$, nên hàm số **đồng biến** trên từng khoảng xác định.\n- **d) Đúng**: Thay $x = 0 \\Rightarrow y = -1$.",
      },
      {
        id: "q-5",
        number: 5,
        type: "short_answer",
        topic: "Tích phân",
        difficulty: "medium",
        content:
          "Tính diện tích hình phẳng giới hạn bởi đồ thị hàm số $y = 3x^2$, trục hoành $Ox$ và hai đường thẳng $x = 0, x = 2$.",
        correctAnswer: "8",
        acceptedAnswers: ["8", "8.0"],
        explanation:
          "Vì $3x^2 \\ge 0$ với mọi $x \\in [0; 2]$ nên diện tích hình phẳng là:\n$$S = \\int_0^2 3x^2\\,dx = \\left. x^3 \\right|_0^2 = 2^3 - 0^3 = 8.$$",
      },
    ],
  },
  {
    id: "sample-ktgk-anh-01",
    title: "Đề Kiểm Tra Giữa Kỳ Tiếng Anh 12 - Unit 1-3",
    description:
      "Ôn tập trọng tâm Ngữ pháp (Thì, Mệnh đề quan hệ), Từ vựng và Đọc hiểu chuẩn chương trình mới.",
    category: "KTGK",
    subject: "Tiếng Anh",
    durationMinutes: 15,
    tags: ["KTGK", "Ngữ pháp", "Từ vựng"],
    createdAt: "2026-11-29T09:30:00.000Z",
    updatedAt: "2026-11-29T09:30:00.000Z",
    questions: [
      {
        id: "en-1",
        number: 1,
        type: "multiple_choice",
        topic: "Ngữ pháp",
        difficulty: "easy",
        content:
          "While I ______ for the bus yesterday morning, I met my old primary school teacher.",
        options: [
          { id: "A", text: "waited" },
          { id: "B", text: "was waiting" },
          { id: "C", text: "have waited" },
          { id: "D", text: "am waiting" },
        ],
        correctAnswer: "B",
        explanation:
          "Diễn tả một hành động đang diễn ra trong quá khứ (`was waiting`) thì một hành động khác xen vào (`met`) -> dùng thì **Quá khứ tiếp diễn**.",
      },
      {
        id: "en-2",
        number: 2,
        type: "multiple_choice",
        topic: "Từ vựng",
        difficulty: "medium",
        content:
          "Using reusable bottles instead of single-use plastic helps reduce our carbon ______.",
        options: [
          { id: "A", text: "footprint" },
          { id: "B", text: "handprint" },
          { id: "C", text: "blueprint" },
          { id: "D", text: "imprint" },
        ],
        correctAnswer: "A",
        explanation:
          "Cụm từ cố định (collocation): **carbon footprint** = lượng khí thải carbon.",
      },
      {
        id: "en-3",
        number: 3,
        type: "multiple_choice",
        topic: "Ngữ pháp",
        difficulty: "medium",
        content:
          "Marie Curie, ______ discovered polonium and radium, was the first person to win two Nobel Prizes.",
        options: [
          { id: "A", text: "that" },
          { id: "B", text: "which" },
          { id: "C", text: "who" },
          { id: "D", text: "whom" },
        ],
        correctAnswer: "C",
        explanation:
          "Mệnh đề quan hệ không xác định (có dấu phẩy), thay cho danh từ chỉ người đóng vai trò chủ ngữ -> dùng **who** (không dùng `that` sau dấu phẩy).",
      },
      {
        id: "en-4",
        number: 4,
        type: "multiple_choice",
        topic: "Từ vựng",
        difficulty: "easy",
        content:
          "She is deeply ______ to protecting endangered wildlife in Southeast Asia.",
        options: [
          { id: "A", text: "dedicated" },
          { id: "B", text: "interested" },
          { id: "C", text: "fond" },
          { id: "D", text: "keen" },
        ],
        correctAnswer: "A",
        explanation:
          "Cấu trúc **be dedicated to + V-ing/N**: tận tâm, cống hiến cho việc gì. (`interested in`, `fond of`, `keen on`).",
      },
    ],
  },
];

export const SAMPLE_ATTEMPTS: ExamAttempt[] = [
  {
    id: "sample-attempt-1",
    examId: "sample-thptqg-toan-01",
    examTitle: "Đề Luyện THPTQG Môn Toán - Chuẩn Cấu Trúc Mới (Mini Test)",
    examCategory: "THPTQG",
    examSubject: "Toán",
    attemptNumber: 1,
    score: 7.0,
    correctCount: 3,
    totalQuestions: 5,
    durationSeconds: 780,
    allowedSeconds: 1200,
    answers: {
      "q-1": { questionId: "q-1", selectedOption: "A", isCorrect: true, earnedRatio: 1 },
      "q-2": { questionId: "q-2", selectedOption: "C", isCorrect: true, earnedRatio: 1 },
      "q-3": { questionId: "q-3", selectedOption: "A", isCorrect: false, earnedRatio: 0 },
      "q-4": {
        questionId: "q-4",
        trueFalseAnswers: { a: true, b: true, c: true, d: true },
        isCorrect: false,
        earnedRatio: 0.5,
      },
      "q-5": { questionId: "q-5", shortAnswer: "8", isCorrect: true, earnedRatio: 1 },
    },
    topicStats: {
      "Hàm số": { correct: 1.5, total: 2 },
      Logarit: { correct: 1, total: 1 },
      "Tích phân": { correct: 1, total: 2 },
    },
    startedAt: "2026-11-30T14:00:00.000Z",
    completedAt: "2026-11-30T14:13:00.000Z",
  },
  {
    id: "sample-attempt-2",
    examId: "sample-thptqg-toan-01",
    examTitle: "Đề Luyện THPTQG Môn Toán - Chuẩn Cấu Trúc Mới (Mini Test)",
    examCategory: "THPTQG",
    examSubject: "Toán",
    attemptNumber: 2,
    score: 9.0,
    correctCount: 4,
    totalQuestions: 5,
    durationSeconds: 640,
    allowedSeconds: 1200,
    answers: {
      "q-1": { questionId: "q-1", selectedOption: "A", isCorrect: true, earnedRatio: 1 },
      "q-2": { questionId: "q-2", selectedOption: "C", isCorrect: true, earnedRatio: 1 },
      "q-3": { questionId: "q-3", selectedOption: "B", isCorrect: true, earnedRatio: 1 },
      "q-4": {
        questionId: "q-4",
        trueFalseAnswers: { a: true, b: true, c: true, d: true },
        isCorrect: false,
        earnedRatio: 0.5,
      },
      "q-5": { questionId: "q-5", shortAnswer: "8", isCorrect: true, earnedRatio: 1 },
    },
    topicStats: {
      "Hàm số": { correct: 1.5, total: 2 },
      Logarit: { correct: 1, total: 1 },
      "Tích phân": { correct: 2, total: 2 },
    },
    startedAt: "2026-12-01T15:10:00.000Z",
    completedAt: "2026-12-01T15:20:40.000Z",
  },
];
