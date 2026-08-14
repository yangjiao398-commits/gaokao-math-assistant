export type Grade = "高一" | "高二" | "高三";
export type Semester = "上学期" | "下学期";
export type Track = "文科数学" | "理科数学";
export type Level = "薄弱" | "中等" | "优秀";
export type Difficulty = "基础" | "中档" | "真题" | "压轴";
export type QuestionType = "选择" | "填空" | "解答" | "压轴";
export type TrackFit = "文理共用" | "仅理科" | "仅文科";
export type MasteryStatus = "已掌握" | "未掌握";
export type ErrorType =
  | "概念混淆"
  | "公式错误"
  | "计算失误"
  | "审题错误"
  | "知识点盲区"
  | "其他";
export type PlanType = "学期" | "每周" | "每日";
export type TaskStatus = "未完成" | "已完成" | "已顺延";

export type SemesterKey =
  | "高一上"
  | "高一下"
  | "高二上"
  | "高二下"
  | "高三上"
  | "高三下";

export interface UserProfile {
  id: string;
  nickname: string;
  grade: Grade;
  semester: Semester;
  track: Track;
  level: Level;
  setupCompleted: boolean;
  createdAt: string;
  updatedAt: string;
  checkInDates: string[];
}

export interface KnowledgePoint {
  id: string;
  name: string;
  semesterKey: SemesterKey;
  module: string;
  trackFit: TrackFit;
  outlineLevel: "了解" | "理解" | "掌握" | "灵活运用";
  scoreWeight: number;
  difficulty: Difficulty;
  pitfalls: string[];
  summary: string;
  relatedTypes: QuestionType[];
  keyPoints: string[];
  examFocus: string;
}

/** 解析区可视化：函数图像 / 数轴 */
export interface GraphCurve {
  expr: string;
  label?: string;
  color?: string;
  dashed?: boolean;
}

export interface GraphVisual {
  kind: "function";
  title?: string;
  caption?: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  curves: GraphCurve[];
  points?: Array<{ x: number; y: number; label?: string; color?: string }>;
  shadeX?: { from: number; to: number; color?: string };
}

export interface NumberLineVisual {
  kind: "numberline";
  title?: string;
  caption?: string;
  min: number;
  max: number;
  /** 高亮区间，open/closed 控制端点空心实心 */
  intervals?: Array<{
    from: number;
    to: number;
    openLeft?: boolean;
    openRight?: boolean;
    color?: string;
  }>;
  marks?: Array<{ value: number; label?: string }>;
}

export type QuestionVisual = GraphVisual | NumberLineVisual;

export interface Question {
  id: string;
  knowledgeId: string;
  type: QuestionType;
  difficulty: Difficulty;
  trackFit: TrackFit;
  stem: string;
  options?: string[];
  answer: string;
  steps: string[];
  commonMistakes: string[];
  isGaokao: boolean;
  year?: number;
  /** 图形化解析（函数图像、数轴等） */
  visual?: QuestionVisual;
  /** 填空写法示例（非正确答案；展示前还会再过滤掉与答案相同的项） */
  answerHints?: string[];
}

export interface AnswerRecord {
  id: string;
  questionId: string;
  knowledgeId: string;
  userAnswer: string;
  correct: boolean;
  errorType?: ErrorType;
  answeredAt: string;
  reviewNote?: string;
  masteryStatus: MasteryStatus;
}

export interface PlanTask {
  id: string;
  type: PlanType;
  title: string;
  content: string;
  knowledgeIds: string[];
  dueDate: string;
  status: TaskStatus;
  weight: number;
  createdAt: string;
}

export interface AppState {
  profile: UserProfile | null;
  answers: AnswerRecord[];
  plans: PlanTask[];
  mastery: Record<string, number>;
}

/** 从 Markdown 试卷导入的单题（题干/答案等可为含公式与图片的 HTML） */
export interface ImportedQuestion {
  id: string;
  index: number;
  stemHtml: string;
  answerHtml: string;
  analysisHtml: string;
  detailHtml: string;
  /** 纯文本摘要，便于检索 */
  stemText: string;
}

/** 一次导入的整份试卷 */
export interface ImportedPaper {
  id: string;
  fileName: string;
  importedAt: string;
  questions: ImportedQuestion[];
}

export const GRADE_ORDER: Grade[] = ["高一", "高二", "高三"];
export const SEMESTER_KEYS: SemesterKey[] = [
  "高一上",
  "高一下",
  "高二上",
  "高二下",
  "高三上",
  "高三下",
];

export function toSemesterKey(grade: Grade, semester: Semester): SemesterKey {
  return `${grade}${semester === "上学期" ? "上" : "下"}` as SemesterKey;
}

export function isTrackAllowed(trackFit: TrackFit, track: Track): boolean {
  if (trackFit === "文理共用") return true;
  if (trackFit === "仅理科") return track === "理科数学";
  return track === "文科数学";
}

export function semesterRank(key: SemesterKey): number {
  return SEMESTER_KEYS.indexOf(key);
}
