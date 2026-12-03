"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from "firebase/auth";
import {
  auth,
  googleProvider,
  isEmailAllowed,
  isFirebaseConfigured,
} from "@/lib/firebase";
import {
  createCleanProfile,
  loadGoals,
  loadMistakes,
  loadMoodLogs,
  loadStudyData,
  loadTopicBanks,
  persistAttempt,
  persistExam,
  persistGoal,
  persistMistake,
  persistMoodLog,
  persistProfile,
  persistTopicBank,
  removeExam,
  removeGoal,
  removeMistake,
  removeTopicBank,
} from "@/lib/storage";
import { recordActivityStreak } from "@/lib/scoring";
import { findDuplicateGoal } from "@/lib/goals";
import {
  AttemptAnswer,
  Exam,
  ExamAttempt,
  MistakeNote,
  MoodCheckIn,
  Question,
  ServiceStatus,
  StudyGoal,
  TopicBank,
  UserProfile,
} from "@/types";

function formatUserAnswerLabel(q: Question, ans?: AttemptAnswer): string {
  if (!ans) return "Bỏ trống";
  if (q.type === "multiple_choice") {
    return ans.selectedOption ? `Đáp án ${ans.selectedOption}` : "Bỏ trống";
  }
  if (q.type === "short_answer") {
    return ans.shortAnswer?.trim() || "Bỏ trống";
  }
  if (q.type === "true_false") {
    const tf = ans.trueFalseAnswers || {};
    const parts = (q.statements || []).map(
      (s) =>
        `${s.id}: ${
          tf[s.id] === true ? "Đúng" : tf[s.id] === false ? "Sai" : "Trống"
        }`
    );
    return parts.join(", ") || "Bỏ trống";
  }
  return ans.essayAnswer?.trim().slice(0, 120) || "Bỏ trống";
}

interface StudyContextValue {
  user: User | null;
  authLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  dataLoading: boolean;
  dataError: string | null;
  exams: Exam[];
  attempts: ExamAttempt[];
  goals: StudyGoal[];
  topicBanks: TopicBank[];
  moodLogs: MoodCheckIn[];
  mistakes: MistakeNote[];
  profile: UserProfile;
  serviceStatus: ServiceStatus;
  saveExam: (exam: Exam) => Promise<void>;
  deleteExam: (examId: string) => Promise<void>;
  saveAttempt: (attempt: ExamAttempt) => Promise<void>;
  updateAttemptFeedback: (attemptId: string, feedback: string) => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  saveGoal: (goal: StudyGoal) => Promise<void>;
  deleteGoal: (goalId: string) => Promise<void>;
  saveTopicBank: (bank: TopicBank) => Promise<void>;
  deleteTopicBank: (bankId: string) => Promise<void>;
  saveMoodLog: (log: MoodCheckIn) => Promise<void>;
  saveMistake: (note: MistakeNote) => Promise<void>;
  deleteMistake: (mistakeId: string) => Promise<void>;
  getAttemptsForExam: (examId: string) => ExamAttempt[];
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const StudyContext = createContext<StudyContextValue | null>(null);

export function StudyProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isFirebaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState<boolean>(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [exams, setExams] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [goals, setGoals] = useState<StudyGoal[]>([]);
  const [topicBanks, setTopicBanks] = useState<TopicBank[]>([]);
  const [moodLogs, setMoodLogs] = useState<MoodCheckIn[]>([]);
  const [mistakes, setMistakes] = useState<MistakeNote[]>([]);
  const [profile, setProfile] = useState<UserProfile>(() => createCleanProfile());
  const [serviceStatus, setServiceStatus] = useState<ServiceStatus>({
    firebase: isFirebaseConfigured,
    groq: false,
    cloudinary: false,
  });

  const clearAuthError = useCallback(() => setAuthError(null), []);

  // Check backend API status (Groq & Cloudinary)
  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((d) => {
        setServiceStatus({
          firebase: Boolean(d.firebase),
          groq: Boolean(d.groq),
          cloudinary: Boolean(d.cloudinary),
        });
      })
      .catch(() => {});
  }, []);

  // Listen to Firebase Auth and enforce allowed emails
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (u && !isEmailAllowed(u.email)) {
        setAuthError(
          `Tài khoản "${u.email}" không nằm trong danh sách được phép truy cập MyStudy.`
        );
        await firebaseSignOut(auth!);
        setUser(null);
        setAuthLoading(false);
        return;
      }
      setUser(u);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  // Load real Firestore data when authenticated (or local fallback if Firebase off)
  useEffect(() => {
    if (authLoading) return;
    if (isFirebaseConfigured && !user) {
      setExams([]);
      setAttempts([]);
      setGoals([]);
      setTopicBanks([]);
      setMoodLogs([]);
      setMistakes([]);
      setProfile(createCleanProfile());
      setDataLoading(false);
      return;
    }

    let active = true;
    setDataLoading(true);
    setDataError(null);
    loadGoals(user?.uid)
      .then((g) => active && setGoals(g))
      .catch((err) => console.error("Error loading goals:", err));
    loadTopicBanks(user?.uid)
      .then((tb) => active && setTopicBanks(tb))
      .catch((err) => console.error("Error loading topic banks:", err));
    loadMoodLogs(user?.uid)
      .then((ml) => active && setMoodLogs(ml))
      .catch((err) => console.error("Error loading mood logs:", err));
    loadMistakes(user?.uid)
      .then((ms) => active && setMistakes(ms))
      .catch((err) => console.error("Error loading mistakes:", err));
    loadStudyData(user?.uid, user?.displayName)
      .then((data) => {
        if (!active) return;
        setExams(data.exams);
        setAttempts(data.attempts);
        setProfile(data.profile);
      })
      .catch((err) => {
        console.error("Error loading Firestore data:", err);
        if (!active) return;
        setDataError(
          "Không thể tải dữ liệu từ Firestore. Hãy kiểm tra Cloud Firestore đã được tạo và deploy firestore.rules chưa."
        );
      })
      .finally(() => {
        if (active) setDataLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  const saveExam = useCallback(
    async (exam: Exam) => {
      const next = [exam, ...exams.filter((e) => e.id !== exam.id)];
      setExams(next);
      await persistExam(exam, next, user?.uid);
    },
    [exams, user?.uid]
  );

  const deleteExam = useCallback(
    async (examId: string) => {
      const next = exams.filter((e) => e.id !== examId);
      setExams(next);
      await removeExam(examId, next, user?.uid);
    },
    [exams, user?.uid]
  );

  const saveAttempt = useCallback(
    async (attempt: ExamAttempt) => {
      const nextAttempts = [attempt, ...attempts];
      setAttempts(nextAttempts);
      try {
        await persistAttempt(attempt, nextAttempts, user?.uid);
      } catch (err) {
        console.error("Failed to persist attempt to Firestore:", err);
        throw err;
      }

      // Update streak & XP (chạy độc lập, không chặn việc chuyển sang trang kết quả)
      const earnedXp = Math.round(30 + attempt.score * 10);
      const nextXp = (profile.xp || 0) + earnedXp;
      const nextLevel = Math.max(1, Math.floor(nextXp / 150) + 1);
      const nextProfile: UserProfile = {
        ...profile,
        streak: recordActivityStreak(profile.streak),
        xp: nextXp,
        level: nextLevel,
      };
      setProfile(nextProfile);
      await persistProfile(nextProfile, user?.uid).catch((err) =>
        console.error("Failed to persist profile after attempt:", err)
      );

      // Tự động lưu các câu làm sai vào Sổ tay lỗi sai & đánh dấu Đã nắm vững nếu làm lại đúng
      const sourceExam = exams.find((e) => e.id === attempt.examId);
      if (sourceExam) {
        const now = new Date().toISOString();
        const mistakeMap = new Map(mistakes.map((m) => [m.id, m]));
        const changedNotes: MistakeNote[] = [];

        for (const q of sourceExam.questions) {
          const ans = attempt.answers[q.id];
          const isCorrect = Boolean(ans?.isCorrect);
          const defaultKey = `${sourceExam.id}__${q.id}`.slice(0, 240);

          // Tìm lỗi sai đã có (ưu tiên q.id khi luyện từ Sổ tay, sau đó defaultKey, cuối cùng khớp nội dung)
          const existing =
            mistakeMap.get(q.id) ||
            mistakeMap.get(defaultKey) ||
            Array.from(mistakeMap.values()).find(
              (m) =>
                m.question.content.trim() === q.content.trim() &&
                (sourceExam.subject === "Tổng hợp" ||
                  m.subject === sourceExam.subject)
            );

          if (!isCorrect) {
            const noteId = existing ? existing.id : defaultKey;
            const updated: MistakeNote = existing
              ? {
                  ...existing,
                  question: q,
                  lastUserAnswer: formatUserAnswerLabel(q, ans),
                  wrongCount: (existing.wrongCount || 1) + 1,
                  status: "active",
                  lastWrongAt: now,
                }
              : {
                  id: noteId,
                  examId: sourceExam.id,
                  examTitle: sourceExam.title,
                  subject: sourceExam.subject,
                  topic: q.topic?.trim() || "Tổng hợp",
                  question: q,
                  lastUserAnswer: formatUserAnswerLabel(q, ans),
                  wrongCount: 1,
                  status: "active",
                  lastWrongAt: now,
                  createdAt: now,
                };
            mistakeMap.set(noteId, updated);
            changedNotes.push(updated);
          } else if (existing && existing.status === "active") {
            const mastered: MistakeNote = {
              ...existing,
              status: "mastered",
              masteredAt: now,
            };
            mistakeMap.set(existing.id, mastered);
            changedNotes.push(mastered);
          }
        }

        if (changedNotes.length > 0) {
          const nextMistakes = Array.from(mistakeMap.values()).sort((a, b) =>
            b.lastWrongAt.localeCompare(a.lastWrongAt)
          );
          setMistakes(nextMistakes);
          for (const note of changedNotes) {
            await persistMistake(note, nextMistakes, user?.uid).catch((err) =>
              console.error("Failed to save mistake note:", err)
            );
          }
        }
      }
    },
    [attempts, exams, mistakes, profile, user?.uid]
  );

  const updateAttemptFeedback = useCallback(
    async (attemptId: string, feedback: string) => {
      let target: ExamAttempt | undefined;
      const nextAttempts = attempts.map((a) => {
        if (a.id === attemptId) {
          target = { ...a, aiFeedback: feedback };
          return target;
        }
        return a;
      });
      setAttempts(nextAttempts);
      if (target) {
        await persistAttempt(target, nextAttempts, user?.uid);
      }
    },
    [attempts, user?.uid]
  );

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      const nextProfile = { ...profile, ...patch };
      setProfile(nextProfile);
      await persistProfile(nextProfile, user?.uid);
    },
    [profile, user?.uid]
  );

  const saveGoal = useCallback(
    async (goal: StudyGoal) => {
      const isExisting = goals.some((g) => g.id === goal.id);
      if (!isExisting && findDuplicateGoal(goal, goals)) {
        return;
      }
      const next = [goal, ...goals.filter((g) => g.id !== goal.id)];
      setGoals(next);
      await persistGoal(goal, next, user?.uid);
    },
    [goals, user?.uid]
  );

  const deleteGoal = useCallback(
    async (goalId: string) => {
      const next = goals.filter((g) => g.id !== goalId);
      setGoals(next);
      await removeGoal(goalId, next, user?.uid);
    },
    [goals, user?.uid]
  );

  const saveTopicBank = useCallback(
    async (bank: TopicBank) => {
      const next = [bank, ...topicBanks.filter((b) => b.id !== bank.id)];
      setTopicBanks(next);
      await persistTopicBank(bank, next, user?.uid);
    },
    [topicBanks, user?.uid]
  );

  const deleteTopicBank = useCallback(
    async (bankId: string) => {
      const next = topicBanks.filter((b) => b.id !== bankId);
      setTopicBanks(next);
      await removeTopicBank(bankId, next, user?.uid);
    },
    [topicBanks, user?.uid]
  );

  const saveMoodLog = useCallback(
    async (log: MoodCheckIn) => {
      const next = [log, ...moodLogs.filter((m) => m.id !== log.id)].sort((a, b) =>
        b.date.localeCompare(a.date)
      );
      setMoodLogs(next);
      await persistMoodLog(log, next, user?.uid);
    },
    [moodLogs, user?.uid]
  );

  const saveMistake = useCallback(
    async (note: MistakeNote) => {
      const next = [note, ...mistakes.filter((m) => m.id !== note.id)];
      setMistakes(next);
      await persistMistake(note, next, user?.uid);
    },
    [mistakes, user?.uid]
  );

  const deleteMistake = useCallback(
    async (mistakeId: string) => {
      const next = mistakes.filter((m) => m.id !== mistakeId);
      setMistakes(next);
      await removeMistake(mistakeId, next, user?.uid);
    },
    [mistakes, user?.uid]
  );

  const getAttemptsForExam = useCallback(
    (examId: string) =>
      attempts
        .filter((a) => a.examId === examId)
        .sort(
          (a, b) =>
            new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime()
        ),
    [attempts]
  );

  const signInWithGoogle = useCallback(async () => {
    if (!auth || !googleProvider) {
      throw new Error("Firebase chưa được cấu hình trong .env.local");
    }
    setAuthError(null);
    const cred = await signInWithPopup(auth, googleProvider);
    if (!isEmailAllowed(cred.user.email)) {
      await firebaseSignOut(auth);
      const msg = `Tài khoản "${cred.user.email}" không có quyền truy cập không gian riêng MyStudy này.`;
      setAuthError(msg);
      throw new Error(msg);
    }
  }, []);

  const signOut = useCallback(async () => {
    if (!auth) return;
    setAuthError(null);
    await firebaseSignOut(auth);
  }, []);

  const value = useMemo(
    () => ({
      user,
      authLoading,
      authError,
      clearAuthError,
      dataLoading,
      dataError,
      exams,
      attempts,
      goals,
      topicBanks,
      moodLogs,
      mistakes,
      profile,
      serviceStatus,
      saveExam,
      deleteExam,
      saveAttempt,
      updateAttemptFeedback,
      updateProfile,
      saveGoal,
      deleteGoal,
      saveTopicBank,
      deleteTopicBank,
      saveMoodLog,
      saveMistake,
      deleteMistake,
      getAttemptsForExam,
      signInWithGoogle,
      signOut,
    }),
    [
      user,
      authLoading,
      authError,
      clearAuthError,
      dataLoading,
      dataError,
      exams,
      attempts,
      goals,
      topicBanks,
      moodLogs,
      mistakes,
      profile,
      serviceStatus,
      saveExam,
      deleteExam,
      saveAttempt,
      updateAttemptFeedback,
      updateProfile,
      saveGoal,
      deleteGoal,
      saveTopicBank,
      deleteTopicBank,
      saveMoodLog,
      saveMistake,
      deleteMistake,
      getAttemptsForExam,
      signInWithGoogle,
      signOut,
    ]
  );

  return (
    <StudyContext.Provider value={value}>{children}</StudyContext.Provider>
  );
}

export function useStudy() {
  const ctx = useContext(StudyContext);
  if (!ctx) {
    throw new Error("useStudy must be used within StudyProvider");
  }
  return ctx;
}
