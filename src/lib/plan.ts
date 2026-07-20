import { getKnowledgeForProfile } from "./storage";
import type { Level, PlanTask, UserProfile } from "./types";
import { toSemesterKey } from "./types";

function addDays(base: Date, days: number): string {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function intensity(level: Level): { daily: number; weekly: number } {
  if (level === "薄弱") return { daily: 2, weekly: 4 };
  if (level === "优秀") return { daily: 4, weekly: 6 };
  return { daily: 3, weekly: 5 };
}

export function generatePlans(profile: UserProfile): PlanTask[] {
  const knowledge = getKnowledgeForProfile(profile);
  const current = toSemesterKey(profile.grade, profile.semester);
  const currentKps = knowledge.filter((k) => k.semesterKey === current);
  const focus = (currentKps.length ? currentKps : knowledge)
    .slice()
    .sort((a, b) => b.scoreWeight - a.scoreWeight);
  const { daily, weekly } = intensity(profile.level);
  const now = new Date();
  const tasks: PlanTask[] = [];

  tasks.push({
    id: `term-${profile.id}-${current}`,
    type: "学期",
    title: `${current}学期专属计划`,
    content: `阶段一夯实基础 → 阶段二突破重难点 → 阶段三真题演练。核心考点：${focus
      .slice(0, 5)
      .map((k) => k.name)
      .join("、")}。优先攻克高权重模块，文理已按「${profile.track}」过滤超纲内容。`,
    knowledgeIds: focus.slice(0, 8).map((k) => k.id),
    dueDate: addDays(now, 90),
    status: "未完成",
    weight: 10,
    createdAt: now.toISOString(),
  });

  for (let w = 0; w < 2; w++) {
    const weekFocus = focus.slice(w * 2, w * 2 + weekly);
    if (!weekFocus.length) break;
    tasks.push({
      id: `week-${profile.id}-${w}`,
      type: "每周",
      title: `第 ${w + 1} 周计划`,
      content: `本周学习：${weekFocus.map((k) => k.name).join("、")}。建议安排：知识点精读 + 专项刷题 + 错题复盘 + 公式默写。`,
      knowledgeIds: weekFocus.map((k) => k.id),
      dueDate: addDays(now, (w + 1) * 7),
      status: "未完成",
      weight: 7,
      createdAt: now.toISOString(),
    });
  }

  const dayFocus = focus.slice(0, daily);
  dayFocus.forEach((kp, index) => {
    tasks.push({
      id: `day-${profile.id}-${today()}-${index}`,
      type: "每日",
      title: `今日任务：${kp.name}`,
      content: `复习「${kp.name}」核心要点，完成 2-3 道${kp.difficulty}题，并记录易错点：${kp.pitfalls[0] || "注意审题"}。`,
      knowledgeIds: [kp.id],
      dueDate: today(),
      status: "未完成",
      weight: 5,
      createdAt: now.toISOString(),
    });
  });

  tasks.push({
    id: `day-${profile.id}-${today()}-review`,
    type: "每日",
    title: "今日错题复盘",
    content: "回顾错题本中未掌握题目，标记掌握状态，必要时重做错因相近题。",
    knowledgeIds: [],
    dueDate: today(),
    status: "未完成",
    weight: 6,
    createdAt: now.toISOString(),
  });

  return tasks;
}

export function rolloverIncomplete(plans: PlanTask[]): PlanTask[] {
  const todayStr = today();
  return plans.map((task) => {
    if (task.status === "未完成" && task.dueDate < todayStr && task.type === "每日") {
      return {
        ...task,
        status: "已顺延" as const,
        dueDate: todayStr,
        content: `${task.content}（已从 ${task.dueDate} 顺延）`,
      };
    }
    return task;
  });
}
