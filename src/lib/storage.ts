import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "./firebase";
import {
  Exam,
  ExamAttempt,
  MistakeNote,
  MoodCheckIn,
  StudyGoal,
  TopicBank,
  UserProfile,
} from "@/types";
import { DEFAULT_PROFILE, SAMPLE_ATTEMPTS, SAMPLE_EXAMS } from "./sampleExams";

const LS_KEYS = {
  exams: "mystudy_exams_v1",
  attempts: "mystudy_attempts_v1",
  profile: "mystudy_profile_v1",
  initialized: "mystudy_seeded_v1",
};

export function createCleanProfile(): UserProfile {
  return {
    displayName: "Minh Thông",
    nickname: "Minh Thông",
    targetGoal: "Chinh phục TN THPTQG 2027 (Toán, Ngữ Văn, Vật Lý, Tin Học)",
    dailyGoalExams: 1,
    dailyGoalMinutes: 45,
    aiTone: "friendly",
    favoriteSubjects: ["Toán", "Ngữ Văn", "Vật Lý", "Tin Học"],
    streak: {
      current: 0,
      longest: 0,
      lastActiveDate: null,
      activeDates: [],
    },
    xp: 0,
    level: 1,
  };
}

function safeReadLS<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteLS<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

function canUseCloud(uid?: string | null): boolean {
  return Boolean(isFirebaseConfigured && db && uid);
}

/** Loại bỏ đệ quy mọi giá trị undefined để Firestore setDoc không bao giờ báo lỗi */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

// ---------- Load all data ----------
export async function loadStudyData(
  uid?: string | null,
  gmailDisplayName?: string | null
): Promise<{
  exams: Exam[];
  attempts: ExamAttempt[];
  profile: UserProfile;
}> {
  if (canUseCloud(uid) && db && uid) {
    const profileRef = doc(db, "users", uid, "profile", "main");
    const profileSnap = await getDoc(profileRef);

    let profile: UserProfile;
    if (profileSnap.exists()) {
      const saved = profileSnap.data() as UserProfile;
      profile = {
        ...createCleanProfile(),
        ...saved,
      };
      // Nếu hồ sơ cũ từng tự lấy tên từ tài khoản Gmail thì chuyển về mặc định "Minh Thông"
      const isLegacyGmailName =
        (Boolean(gmailDisplayName) &&
          (saved.displayName === gmailDisplayName ||
            saved.nickname === gmailDisplayName?.split(/\s+/).pop())) ||
        saved.displayName === "Thông Trần" ||
        saved.displayName === "Bạn học chăm chỉ" ||
        saved.nickname === "CT)";
      const isLegacyGoal =
        saved.targetGoal ===
        "Chinh phục 9+ kỳ thi THPTQG & điểm cao KTGK/KTCK";
      if (isLegacyGmailName || isLegacyGoal) {
        profile = {
          ...profile,
          ...(isLegacyGmailName
            ? { displayName: "Minh Thông", nickname: "Minh Thông" }
            : {}),
          ...(isLegacyGoal
            ? {
                targetGoal:
                  "Chinh phục TN THPTQG 2027 (Toán, Ngữ Văn, Vật Lý, Tin Học)",
                favoriteSubjects: ["Toán", "Ngữ Văn", "Vật Lý", "Tin Học"],
              }
            : {}),
        };
        await setDoc(profileRef, profile, { merge: true });
      }
    } else {
      profile = createCleanProfile();
      await setDoc(profileRef, profile);
    }

    const examsSnap = await getDocs(
      query(collection(db, "users", uid, "exams"), orderBy("createdAt", "desc"))
    );
    const exams: Exam[] = examsSnap.docs.map((d) => d.data() as Exam);

    const attemptsSnap = await getDocs(
      query(
        collection(db, "users", uid, "attempts"),
        orderBy("completedAt", "desc")
      )
    );
    const attempts: ExamAttempt[] = attemptsSnap.docs.map(
      (d) => d.data() as ExamAttempt
    );

    return { exams, attempts, profile };
  }

  // Fallback local mode when Firebase is not configured
  const isSeeded = safeReadLS<boolean>(LS_KEYS.initialized, false);
  if (!isSeeded) {
    safeWriteLS(LS_KEYS.exams, SAMPLE_EXAMS);
    safeWriteLS(LS_KEYS.attempts, SAMPLE_ATTEMPTS);
    safeWriteLS(LS_KEYS.profile, DEFAULT_PROFILE);
    safeWriteLS(LS_KEYS.initialized, true);
    return {
      exams: SAMPLE_EXAMS,
      attempts: SAMPLE_ATTEMPTS,
      profile: DEFAULT_PROFILE,
    };
  }

  return {
    exams: safeReadLS<Exam[]>(LS_KEYS.exams, SAMPLE_EXAMS),
    attempts: safeReadLS<ExamAttempt[]>(LS_KEYS.attempts, []),
    profile: {
      ...DEFAULT_PROFILE,
      ...safeReadLS<Partial<UserProfile>>(LS_KEYS.profile, DEFAULT_PROFILE),
    },
  };
}

// ---------- Save Exam ----------
export async function persistExam(
  exam: Exam,
  allExams: Exam[],
  uid?: string | null
): Promise<void> {
  if (canUseCloud(uid) && db && uid) {
    await setDoc(doc(db, "users", uid, "exams", exam.id), stripUndefined(exam));
  } else {
    safeWriteLS(LS_KEYS.exams, allExams);
  }
}

export async function removeExam(
  examId: string,
  remainingExams: Exam[],
  uid?: string | null
): Promise<void> {
  if (canUseCloud(uid) && db && uid) {
    await deleteDoc(doc(db, "users", uid, "exams", examId));
  } else {
    safeWriteLS(LS_KEYS.exams, remainingExams);
  }
}

// ---------- Save Attempt ----------
export async function persistAttempt(
  attempt: ExamAttempt,
  allAttempts: ExamAttempt[],
  uid?: string | null
): Promise<void> {
  if (canUseCloud(uid) && db && uid) {
    await setDoc(
      doc(db, "users", uid, "attempts", attempt.id),
      stripUndefined(attempt)
    );
  } else {
    safeWriteLS(LS_KEYS.attempts, allAttempts);
  }
}

// ---------- Goals & Deadlines ----------
const LS_GOALS = "mystudy_goals_v1";

export async function loadGoals(uid?: string | null): Promise<StudyGoal[]> {
  if (canUseCloud(uid) && db && uid) {
    const snap = await getDocs(
      query(collection(db, "users", uid, "goals"), orderBy("createdAt", "desc"))
    );
    return snap.docs.map((d) => d.data() as StudyGoal);
  }
  return safeReadLS<StudyGoal[]>(LS_GOALS, []);
}

export async function persistGoal(
  goal: StudyGoal,
  allGoals: StudyGoal[],
  uid?: string | null
): Promise<void> {
  if (canUseCloud(uid) && db && uid) {
    await setDoc(doc(db, "users", uid, "goals", goal.id), stripUndefined(goal));
  } else {
    safeWriteLS(LS_GOALS, allGoals);
  }
}

export async function removeGoal(
  goalId: string,
  remaining: StudyGoal[],
  uid?: string | null
): Promise<void> {
  if (canUseCloud(uid) && db && uid) {
    await deleteDoc(doc(db, "users", uid, "goals", goalId));
  } else {
    safeWriteLS(LS_GOALS, remaining);
  }
}

// ---------- Topic Banks (Ngân hàng theo chủ đề) ----------
const LS_TOPIC_BANKS = "mystudy_topic_banks_v1";

export async function loadTopicBanks(uid?: string | null): Promise<TopicBank[]> {
  if (canUseCloud(uid) && db && uid) {
    const snap = await getDocs(
      query(
        collection(db, "users", uid, "topicBanks"),
        orderBy("updatedAt", "desc")
      )
    );
    return snap.docs.map((d) => d.data() as TopicBank);
  }
  return safeReadLS<TopicBank[]>(LS_TOPIC_BANKS, []);
}

export async function persistTopicBank(
  bank: TopicBank,
  allBanks: TopicBank[],
  uid?: string | null
): Promise<void> {
  if (canUseCloud(uid) && db && uid) {
    await setDoc(
      doc(db, "users", uid, "topicBanks", bank.id),
      stripUndefined(bank)
    );
  } else {
    safeWriteLS(LS_TOPIC_BANKS, allBanks);
  }
}

export async function removeTopicBank(
  bankId: string,
  remaining: TopicBank[],
  uid?: string | null
): Promise<void> {
  if (canUseCloud(uid) && db && uid) {
    await deleteDoc(doc(db, "users", uid, "topicBanks", bankId));
  } else {
    safeWriteLS(LS_TOPIC_BANKS, remaining);
  }
}

// ---------- Mood Check-In Logs (Check-in cảm xúc cuối ngày) ----------
const LS_MOOD_LOGS = "mystudy_mood_logs_v1";

export async function loadMoodLogs(uid?: string | null): Promise<MoodCheckIn[]> {
  if (canUseCloud(uid) && db && uid) {
    const snap = await getDocs(
      query(collection(db, "users", uid, "moodLogs"), orderBy("date", "desc"))
    );
    return snap.docs.map((d) => d.data() as MoodCheckIn);
  }
  return safeReadLS<MoodCheckIn[]>(LS_MOOD_LOGS, []);
}

export async function persistMoodLog(
  log: MoodCheckIn,
  allLogs: MoodCheckIn[],
  uid?: string | null
): Promise<void> {
  if (canUseCloud(uid) && db && uid) {
    await setDoc(
      doc(db, "users", uid, "moodLogs", log.id),
      stripUndefined(log)
    );
  } else {
    safeWriteLS(LS_MOOD_LOGS, allLogs);
  }
}

// ---------- Mistake Notebook (Sổ tay lỗi sai) ----------
const LS_MISTAKES = "mystudy_mistakes_v1";

export async function loadMistakes(uid?: string | null): Promise<MistakeNote[]> {
  if (canUseCloud(uid) && db && uid) {
    const snap = await getDocs(
      query(
        collection(db, "users", uid, "mistakes"),
        orderBy("lastWrongAt", "desc")
      )
    );
    return snap.docs.map((d) => d.data() as MistakeNote);
  }
  return safeReadLS<MistakeNote[]>(LS_MISTAKES, []);
}

export async function persistMistake(
  note: MistakeNote,
  allNotes: MistakeNote[],
  uid?: string | null
): Promise<void> {
  if (canUseCloud(uid) && db && uid) {
    await setDoc(
      doc(db, "users", uid, "mistakes", note.id),
      stripUndefined(note)
    );
  } else {
    safeWriteLS(LS_MISTAKES, allNotes);
  }
}

export async function removeMistake(
  mistakeId: string,
  remaining: MistakeNote[],
  uid?: string | null
): Promise<void> {
  if (canUseCloud(uid) && db && uid) {
    await deleteDoc(doc(db, "users", uid, "mistakes", mistakeId));
  } else {
    safeWriteLS(LS_MISTAKES, remaining);
  }
}

// ---------- Save Profile ----------
export async function persistProfile(
  profile: UserProfile,
  uid?: string | null
): Promise<void> {
  if (canUseCloud(uid) && db && uid) {
    await setDoc(
      doc(db, "users", uid, "profile", "main"),
      stripUndefined(profile),
      {
        merge: true,
      }
    );
  } else {
    safeWriteLS(LS_KEYS.profile, profile);
  }
}
