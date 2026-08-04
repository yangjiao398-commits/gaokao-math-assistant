import { getKnowledgeById, getQuestionById } from "./storage";
import type { AnswerRecord, UserProfile } from "./types";

export type MasteryBand = "精通" | "熟练" | "薄弱" | "未掌握";

export function masteryBand(score: number | undefined): MasteryBand {
  if (score === undefined) return "未掌握";
  if (score >= 85) return "精通";
  if (score >= 70) return "熟练";
  if (score >= 40) return "薄弱";
  return "未掌握";
}

export function computeAnalytics(
  profile: UserProfile,
  answers: AnswerRecord[],
  mastery: Record<string, number>,
  planDoneRate: number,
) {
  const total = answers.length;
  const correct = answers.filter((a) => a.correct).length;
  const wrong = answers.filter((a) => !a.correct);
  const accuracy = total ? Math.round((correct / total) * 100) : 0;

  const moduleStats: Record<string, { correct: number; total: number }> = {};
  for (const a of answers) {
    const kp = getKnowledgeById(a.knowledgeId);
    const mod = kp?.module || "其他";
    if (!moduleStats[mod]) moduleStats[mod] = { correct: 0, total: 0 };
    moduleStats[mod].total += 1;
    if (a.correct) moduleStats[mod].correct += 1;
  }

  const modules = Object.entries(moduleStats).map(([name, s]) => ({
    name,
    accuracy: Math.round((s.correct / s.total) * 100),
    lossRate: Math.round(((s.total - s.correct) / s.total) * 100),
    total: s.total,
  }));

  const errorTypeCount: Record<string, number> = {};
  for (const w of wrong) {
    const t = w.errorType || "其他";
    errorTypeCount[t] = (errorTypeCount[t] || 0) + 1;
  }

  const masteryList = Object.entries(mastery).map(([id, score]) => {
    const kp = getKnowledgeById(id);
    return {
      id,
      name: kp?.name || id,
      module: kp?.module || "其他",
      score,
      band: masteryBand(score),
      weight: kp?.scoreWeight || 0,
    };
  });

  const weakPoints = masteryList
    .filter((m) => m.score < 70)
    .sort((a, b) => b.weight - a.weight || a.score - b.score)
    .slice(0, 5);

  const improvePlan = weakPoints.map((w, i) => ({
    rank: i + 1,
    title: w.name,
    reason: `掌握度 ${w.score}%（${w.band}），考纲权重 ${w.weight}，优先专项突破可快速提分。`,
  }));

  const recent = [...answers]
    .sort((a, b) => b.answeredAt.localeCompare(a.answeredAt))
    .slice(0, 10)
    .map((a) => {
      const q = getQuestionById(a.questionId);
      return {
        ...a,
        stem: q?.stem || a.questionId,
      };
    });

  return {
    total,
    correct,
    wrongCount: wrong.length,
    accuracy,
    modules,
    errorTypeCount,
    masteryList,
    weakPoints,
    improvePlan,
    planDoneRate,
    checkInDays: profile.checkInDates.length,
    recent,
  };
}

export function normalizeAnswer(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, "")
    .replace(/（/g, "(")
    .replace(/）/g, ")")
    .replace(/【/g, "[")
    .replace(/】/g, "]")
    .replace(/，/g, ",")
    .replace(/；/g, ";")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/π/gi, "PI")
    .replace(/∞/g, "INF")
    .replace(/\+∞/g, "+INF")
    .replace(/-∞/g, "-INF")
    .replace(/∪/g, "U")
    .replace(/∩/g, "N")
    .toUpperCase();
}

export function isAnswerCorrect(userAnswer: string, standard: string): boolean {
  const u = normalizeAnswer(userAnswer);
  const s = normalizeAnswer(standard);
  if (!u) return false;
  if (u === s) return true;
  if (s.startsWith(u) && u.length >= 1 && /^[A-D]$/.test(u)) return s.startsWith(u);
  // allow answers like "D. xxx" vs "D"
  if (/^[A-D]/.test(u) && /^[A-D]/.test(s) && u[0] === s[0]) return true;
  return false;
}
