import { normalizeAnswer } from "./analytics";
import type { Question } from "./types";

/**
 * 根据答案形态给出写法示例（故意不是本题正确答案）。
 */
export function getFormatExamples(question: Question): string[] {
  const answer = question.answer.trim();
  const normalized = normalizeAnswer(answer);
  const examples: string[] = [];

  const add = (sample: string) => {
    if (!sample.trim()) return;
    if (normalizeAnswer(sample) === normalized) return;
    if (examples.includes(sample)) return;
    examples.push(sample);
  };

  // 若题库自定义了示例，先采用（并过滤掉等于答案的）
  for (const h of question.answerHints ?? []) {
    add(h);
  }

  // 按答案形态补充通用示例
  if (/^[A-D]$/i.test(answer)) {
    // 选择题不用示例
    return [];
  }

  if (/^\{.+\}$/.test(answer)) {
    add("{1,3}");
    add("{a,b}");
  } else if (/^\(.*\)$/.test(answer) && !answer.includes("∪") && !answer.includes("U")) {
    add("(1,4)");
    add("(a,b)");
  } else if (/^\[.*,.*\]$/.test(answer) || /^\[.*,.*\)$/.test(answer) || /^\(.*.,.*\]$/.test(answer)) {
    add("[1,2]");
    add("[0,1)");
  } else if (answer.includes("∪") || /U/.test(answer)) {
    add("(-∞,0)∪(1,+∞)");
    add("[1,2)∪(2,3]");
  } else if (/^[+-]?∞|[+\-]∞/.test(answer) || answer.includes("∞") || answer.includes("INF")) {
    add("(0,+∞)");
    add("(-∞,1]");
  } else if (/^\d+\/\d+$/.test(answer)) {
    add("2/3");
    add("5/7");
  } else if (/^√/.test(answer) || answer.includes("√")) {
    add("√3");
    add("2√2");
  } else if (/π|PI/i.test(answer)) {
    add("2π");
    add("π/2");
  } else if (/^[+-]?\d+(\.\d+)?$/.test(answer)) {
    add("5");
    add("-2");
  } else if (/i/.test(answer) && /\d/.test(answer)) {
    add("2+3i");
    add("1-i");
  } else if (/^y\s*=/.test(answer) || /^[a-z]\s*=/.test(answer)) {
    add("y=2x+1");
    add("a=2");
  } else if (answer.includes("；") || answer.includes(";")) {
    add("2；3");
    add("递增；递减");
  } else if (/[<>≤≥]/.test(answer)) {
    add("a>0");
    add("x≤2");
  } else if (answer.includes("最大值") || answer.includes("最小值")) {
    add("最大值1，最小值0");
  } else if (answer.includes("递减") || answer.includes("递增")) {
    add("先减后增");
  } else {
    add("示例：写成最简形式");
  }

  return examples.slice(0, 2);
}
