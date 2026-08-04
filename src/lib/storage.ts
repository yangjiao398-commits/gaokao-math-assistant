import { KNOWLEDGE_POINTS } from "./data/knowledge";
import { QUESTIONS } from "./data/questions";
import type {
  AnswerRecord,
  AppState,
  Difficulty,
  KnowledgePoint,
  PlanTask,
  Question,
  SemesterKey,
  Track,
  UserProfile,
} from "./types";
import { isTrackAllowed, semesterRank, toSemesterKey } from "./types";

const STORAGE_KEY = "gaokao-math-assistant-v1";

export function createDefaultState(): AppState {
  return {
    profile: null,
    answers: [],
    plans: [],
    mastery: {},
  };
}

export function loadState(): AppState {
  if (typeof window === "undefined") return createDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    return { ...createDefaultState(), ...JSON.parse(raw) } as AppState;
  } catch {
    return createDefaultState();
  }
}

export function saveState(state: AppState): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function clearState(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}

export function getVisibleKnowledge(
  track: Track,
  upTo?: SemesterKey,
): KnowledgePoint[] {
  return KNOWLEDGE_POINTS.filter((kp) => {
    if (!isTrackAllowed(kp.trackFit, track)) return false;
    if (upTo && semesterRank(kp.semesterKey) > semesterRank(upTo)) return false;
    return true;
  });
}

export function getKnowledgeForProfile(
  profile: UserProfile,
  options?: { unlockAll?: boolean },
): KnowledgePoint[] {
  const current = toSemesterKey(profile.grade, profile.semester);
  return getVisibleKnowledge(
    profile.track,
    options?.unlockAll ? undefined : current,
  );
}

export function getQuestionsForProfile(
  profile: UserProfile,
  options?: {
    knowledgeId?: string;
    semesterKey?: SemesterKey;
    difficulty?: Difficulty;
    gaokaoOnly?: boolean;
    /** 刷题中心等场景：不按档案年级锁定学期，可选题库全部学期 */
    unlockAll?: boolean;
  },
): Question[] {
  const visible = getKnowledgeForProfile(profile, {
    unlockAll: options?.unlockAll,
  });
  const visibleIds = new Set(
    visible
      .filter((k) => !options?.semesterKey || k.semesterKey === options.semesterKey)
      .map((k) => k.id),
  );
  return QUESTIONS.filter((q) => {
    if (!visibleIds.has(q.knowledgeId)) return false;
    if (!isTrackAllowed(q.trackFit, profile.track)) return false;
    if (options?.knowledgeId && q.knowledgeId !== options.knowledgeId) return false;
    if (options?.difficulty && q.difficulty !== options.difficulty) return false;
    if (options?.gaokaoOnly && !q.isGaokao) return false;
    return true;
  });
}

export function getKnowledgeById(id: string): KnowledgePoint | undefined {
  return KNOWLEDGE_POINTS.find((k) => k.id === id);
}

export function getQuestionById(id: string): Question | undefined {
  return QUESTIONS.find((q) => q.id === id);
}

export function updateMasteryFromAnswers(
  answers: AnswerRecord[],
): Record<string, number> {
  const grouped: Record<string, { correct: number; total: number }> = {};
  for (const a of answers) {
    if (!grouped[a.knowledgeId]) grouped[a.knowledgeId] = { correct: 0, total: 0 };
    grouped[a.knowledgeId].total += 1;
    if (a.correct) grouped[a.knowledgeId].correct += 1;
  }
  const mastery: Record<string, number> = {};
  for (const [id, stat] of Object.entries(grouped)) {
    mastery[id] = Math.round((stat.correct / stat.total) * 100);
  }
  return mastery;
}

export function inferErrorType(
  question: Question,
  userAnswer: string,
): AnswerRecord["errorType"] {
  const normalized = userAnswer.trim().toUpperCase();
  const correct = question.answer.trim().toUpperCase();
  if (!normalized) return "审题错误";
  if (normalized.length > 0 && normalized[0] !== correct[0] && question.type === "选择") {
    return (question.commonMistakes[0] as AnswerRecord["errorType"]) || "概念混淆";
  }
  if (question.commonMistakes.includes("计算失误")) return "计算失误";
  if (question.commonMistakes.includes("公式错误")) return "公式错误";
  if (question.commonMistakes.includes("知识点盲区")) return "知识点盲区";
  return "概念混淆";
}

export function upsertPlan(plans: PlanTask[], next: PlanTask[]): PlanTask[] {
  const map = new Map(plans.map((p) => [p.id, p]));
  for (const task of next) {
    const existing = map.get(task.id);
    if (existing?.status === "已完成") continue;
    map.set(task.id, existing ? { ...task, status: existing.status } : task);
  }
  return Array.from(map.values());
}
