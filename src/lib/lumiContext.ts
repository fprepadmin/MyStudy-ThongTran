import {
  Exam,
  ExamAttempt,
  MoodCheckIn,
  StudyGoal,
  TopicBank,
  UserProfile,
} from "@/types";
import { computeGoalProgress, daysUntil } from "./goals";
import { computeEffectiveStreak, getLocalDateKey } from "./scoring";
import { isMistakeDrillExam } from "./constants";

/** Ngữ cảnh hệ thống gửi cho Lumi AI để gợi ý chính xác, cá nhân hóa */
export function buildLumiContext(
  profile: UserProfile,
  exams: Exam[],
  attempts: ExamAttempt[],
  goals: StudyGoal[],
  topicBanks: TopicBank[] = [],
  moodLogs: MoodCheckIn[] = []
) {
  const avg =
    attempts.length > 0
      ? Number(
          (attempts.reduce((s, a) => s + a.score, 0) / attempts.length).toFixed(2)
        )
      : null;

  const topicMap: Record<string, { correct: number; total: number }> = {};
  for (const a of attempts) {
    for (const [t, st] of Object.entries(a.topicStats || {})) {
      topicMap[t] = topicMap[t] || { correct: 0, total: 0 };
      topicMap[t].correct += st.correct;
      topicMap[t].total += st.total;
    }
  }
  const weakTopics = Object.entries(topicMap)
    .map(([topic, s]) => ({
      topic,
      pct: s.total ? Math.round((s.correct / s.total) * 100) : 0,
      total: s.total,
    }))
    .sort((a, b) => a.pct - b.pct)
    .slice(0, 6);

  const today = getLocalDateKey();
  const attemptsToday = attempts.filter(
    (a) => getLocalDateKey(new Date(a.completedAt)) === today
  ).length;

  const activeGoalsSorted = goals
    .filter((g) => g.status === "active")
    .map((g) => {
      const p = computeGoalProgress(g, attempts);
      return {
        title: g.title,
        type: g.type,
        progress: `${Number(p.current.toFixed(2))}/${p.target}`,
        pct: p.pct,
        deadline: g.deadline,
        daysLeft: p.daysLeft,
        done: p.done,
      };
    })
    .filter((g) => !g.done)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));

  const nearestDeadline = activeGoalsSorted[0] || null;
  const todayMood = moodLogs.find((m) => m.date === today) || null;
  const upcomingExam = profile.upcomingExam
    ? (() => {
        const start = profile.upcomingExam.examDate;
        const end = profile.upcomingExam.examEndDate || start;
        const isDuringExam = today >= start && today <= end;
        const todaySchedule = (profile.upcomingExam.dailySchedule || []).find(
          (d) => d.date === today
        );
        return {
          ...profile.upcomingExam,
          daysLeft: daysUntil(start),
          isDuringExam,
          todayExamSubjects: todaySchedule?.subjects || null,
        };
      })()
    : null;

  return {
    today,
    currentHour: new Date().getHours(),
    streak: computeEffectiveStreak(profile.streak),
    attemptsToday,
    dailyGoalExams: profile.dailyGoalExams,
    totalAttempts: attempts.length,
    averageScore: avg,
    weakTopics,
    recentAttempts: attempts.slice(0, 6).map((a) => ({
      examId: a.examId,
      title: a.examTitle,
      subject: a.examSubject,
      score: a.score,
      attemptNumber: a.attemptNumber,
      date: a.completedAt.slice(0, 10),
    })),
    exams: exams
      .filter((e) => !isMistakeDrillExam(e))
      .slice(0, 30)
      .map((e) => {
      const ea = attempts.filter((a) => a.examId === e.id);
      return {
        id: e.id,
        title: e.title,
        subject: e.subject,
        category: e.category,
        questions: e.questions.length,
        minutes: e.durationMinutes,
        timesDone: ea.length,
        bestScore: ea.length ? Math.max(...ea.map((a) => a.score)) : null,
      };
    }),
    topicBanks: topicBanks.slice(0, 20).map((b) => ({
      name: b.name,
      subject: b.subject,
      questions: b.questions.length,
    })),
    upcomingExam,
    nearestDeadline,
    activeGoals: activeGoalsSorted.slice(0, 10),
    todayMood: todayMood
      ? { mood: todayMood.mood, note: todayMood.note || "" }
      : null,
    recentMoods: moodLogs.slice(0, 5).map((m) => ({
      date: m.date,
      mood: m.mood,
      note: m.note || "",
    })),
  };
}

export type LumiContext = ReturnType<typeof buildLumiContext>;
