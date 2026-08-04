"use client";

import { useMemo, useState } from "react";
import { MathInputPad } from "@/components/MathInputPad";
import { MathText } from "@/components/MathText";
import { SolutionVisual } from "@/components/SolutionVisual";
import { Chip, EmptyState, SectionTitle } from "@/components/ui";
import { useApp } from "@/lib/app-context";
import { getFormatExamples } from "@/lib/format-examples";
import {
  getKnowledgeById,
  getKnowledgeForProfile,
  getQuestionsForProfile,
} from "@/lib/storage";
import type { Difficulty, Question, SemesterKey } from "@/lib/types";
import { SEMESTER_KEYS, toSemesterKey } from "@/lib/types";

const DIFFS: Array<Difficulty | "全部"> = ["全部", "基础", "中档", "真题", "压轴"];

export default function PracticePage() {
  const { state, submitAnswer } = useApp();
  const profile = state.profile!;
  const currentSemester = toSemesterKey(profile.grade, profile.semester);
  // 刷题中心可选全部学期，不按档案年级锁定
  const availableSemesters = SEMESTER_KEYS;

  const [semesterKey, setSemesterKey] = useState<SemesterKey | "全部">("全部");
  const [knowledgeId, setKnowledgeId] = useState<string>("全部");
  const [difficulty, setDifficulty] = useState<Difficulty | "全部">("全部");
  const [gaokaoOnly, setGaokaoOnly] = useState(false);
  const [current, setCurrent] = useState<Question | null>(null);
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<{
    correct: boolean;
    standard: string;
    steps: string[];
  } | null>(null);
  const [usedIds, setUsedIds] = useState<string[]>([]);

  const knowledge = useMemo(() => {
    const countMap = new Map<string, number>();
    for (const q of getQuestionsForProfile(profile, {
      semesterKey: semesterKey === "全部" ? undefined : semesterKey,
      unlockAll: true,
    })) {
      countMap.set(q.knowledgeId, (countMap.get(q.knowledgeId) || 0) + 1);
    }

    return getKnowledgeForProfile(profile, { unlockAll: true })
      .filter((kp) => semesterKey === "全部" || kp.semesterKey === semesterKey)
      .filter((kp) => countMap.has(kp.id))
      .map((kp) => ({ ...kp, questionCount: countMap.get(kp.id) || 0 }));
  }, [profile, semesterKey]);

  const pool = useMemo(() => {
    return getQuestionsForProfile(profile, {
      knowledgeId: knowledgeId === "全部" ? undefined : knowledgeId,
      semesterKey: semesterKey === "全部" ? undefined : semesterKey,
      difficulty: difficulty === "全部" ? undefined : difficulty,
      gaokaoOnly,
      unlockAll: true,
    });
  }, [profile, knowledgeId, semesterKey, difficulty, gaokaoOnly]);

  const semesterAllCount = useMemo(() => {
    if (semesterKey === "全部") return 0;
    return getQuestionsForProfile(profile, {
      semesterKey,
      difficulty: difficulty === "全部" ? undefined : difficulty,
      gaokaoOnly,
      unlockAll: true,
    }).length;
  }, [profile, semesterKey, difficulty, gaokaoOnly]);

  const unusedPool = useMemo(
    () => pool.filter((q) => !usedIds.includes(q.id)),
    [pool, usedIds],
  );

  function resetRound() {
    setUsedIds([]);
    setCurrent(null);
    setAnswer("");
    setResult(null);
  }

  function markUsed(id: string) {
    setUsedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }

  function pickQuestion(q?: Question) {
    let next = q;
    if (!next) {
      const source = unusedPool.length > 0 ? unusedPool : pool;
      if (unusedPool.length === 0 && pool.length > 0) {
        const refreshed =
          current && pool.length > 1
            ? pool.filter((item) => item.id !== current.id)
            : pool;
        next = refreshed[Math.floor(Math.random() * refreshed.length)];
        setUsedIds(next ? [next.id] : []);
      } else if (source.length > 0) {
        next = source[Math.floor(Math.random() * source.length)];
        if (next) markUsed(next.id);
      }
    } else {
      markUsed(next.id);
    }

    setCurrent(next || null);
    setAnswer("");
    setResult(null);
  }

  function onFilterChange<T>(setter: (v: T) => void, value: T) {
    setter(value);
    setUsedIds(current ? [current.id] : []);
  }

  function onSemesterChange(value: SemesterKey | "全部") {
    setSemesterKey(value);
    setKnowledgeId("全部");
    setUsedIds(current ? [current.id] : []);
  }

  function gradeAnswer(userAnswer: string, question: Question = current!) {
    if (!question || !userAnswer.trim() || result) return;
    const record = submitAnswer(question.id, userAnswer);
    setAnswer(userAnswer);
    setResult({
      correct: record.correct,
      standard: question.answer,
      steps: question.steps,
    });
  }

  function onSelectOption(choice: string) {
    if (!current || result) return;
    gradeAnswer(choice, current);
  }

  function onSubmitText() {
    if (!current || !answer.trim() || result) return;
    gradeAnswer(answer, current);
  }

  const isChoice = Boolean(current?.options?.length);
  const remain = unusedPool.length;
  const formatExamples = current && !isChoice ? getFormatExamples(current) : [];

  return (
    <div className="space-y-6">
      <SectionTitle
        title="刷题中心"
        desc="可按学期选题（覆盖该学期全部知识点），也可再细化到单个知识点。同一轮内不重复抽题。"
      />

      <div className="grid gap-3 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4 md:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">学期</span>
          <select
            value={semesterKey}
            onChange={(e) => onSemesterChange(e.target.value as SemesterKey | "全部")}
            className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2"
          >
            <option value="全部">全部学期</option>
            {availableSemesters.map((s) => (
              <option key={s} value={s}>
                {s}
                {s === currentSemester ? "（当前）" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">知识点</span>
          <select
            value={knowledgeId}
            onChange={(e) => onFilterChange(setKnowledgeId, e.target.value)}
            className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2"
          >
            <option value="全部">
              {semesterKey === "全部"
                ? "全部知识点"
                : `${semesterKey}全部知识点（${semesterAllCount}题）`}
            </option>
            {knowledge.map((k) => (
              <option key={k.id} value={k.id}>
                [{k.semesterKey}] {k.name}（{k.questionCount}题）
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">难度</span>
          <select
            value={difficulty}
            onChange={(e) =>
              onFilterChange(setDifficulty, e.target.value as Difficulty | "全部")
            }
            className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2"
          >
            {DIFFS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-end gap-2 pb-2 text-sm">
          <input
            type="checkbox"
            checked={gaokaoOnly}
            onChange={(e) => onFilterChange(setGaokaoOnly, e.target.checked)}
            className="accent-[var(--brand)]"
          />
          <span>仅高考真题</span>
        </label>
      </div>

      {semesterKey !== "全部" && knowledgeId === "全部" ? (
        <div className="rounded-xl bg-[var(--brand-soft)] px-3 py-2 text-sm text-[var(--brand)]">
          已选择「{semesterKey}」：将从该学期全部知识点共 {pool.length} 道题中抽题
          {knowledge.length > 0
            ? `（含 ${knowledge.map((k) => k.name).join("、")}）`
            : ""}
          。
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => pickQuestion()}
          disabled={pool.length === 0}
          className="rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {current ? "下一题" : "开始抽题"}（剩余 {remain}/{pool.length}）
        </button>
        <button
          onClick={resetRound}
          className="rounded-xl border border-[var(--line)] bg-white px-4 py-2.5 text-sm hover:border-[var(--brand)]"
        >
          重新开一轮
        </button>
        {!current && unusedPool.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {unusedPool.slice(0, 6).map((q) => (
              <button
                key={q.id}
                onClick={() => pickQuestion(q)}
                className="rounded-lg border border-[var(--line)] bg-white px-3 py-1.5 text-xs hover:border-[var(--brand)]"
              >
                {q.type} · {q.difficulty}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {!current ? (
        <EmptyState text="请先选学期或知识点后抽题。选择学期时可练习该学期全部知识点。" />
      ) : (
        <div
          key={current.id}
          className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5 shadow-[var(--shadow)]"
        >
          <div className="flex flex-wrap gap-2">
            <Chip tone="brand">{getKnowledgeById(current.knowledgeId)?.name}</Chip>
            <Chip>{getKnowledgeById(current.knowledgeId)?.semesterKey}</Chip>
            <Chip>{current.type}</Chip>
            <Chip>{current.difficulty}</Chip>
            {current.isGaokao ? <Chip tone="warn">{current.year} 真题</Chip> : null}
            <Chip>
              本轮进度 {usedIds.length}/{pool.length}
            </Chip>
          </div>
          <p className="mt-4 text-base leading-8">
            <MathText text={current.stem} />
          </p>
          {isChoice ? (
            <div className="mt-4 space-y-2">
              {current.options!.map((opt) => {
                const choice = opt.slice(0, 1);
                const selected = answer === choice;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={Boolean(result)}
                    onClick={() => onSelectOption(choice)}
                    className={`block w-full rounded-xl border px-3 py-2.5 text-left text-sm transition disabled:cursor-default ${
                      selected
                        ? "border-[var(--brand)] bg-[var(--brand-soft)]"
                        : "border-[var(--line)] bg-white hover:border-[var(--brand)]"
                    }`}
                  >
                    <MathText text={opt} />
                  </button>
                );
              })}
              {!result ? (
                <p className="pt-1 text-xs text-[var(--muted)]">点击选项后自动批改</p>
              ) : null}
            </div>
          ) : (
            <MathInputPad
              value={answer}
              onChange={setAnswer}
              disabled={Boolean(result)}
              hints={formatExamples}
              rows={current.type === "填空" ? 2 : 4}
              placeholder={
                current.type === "填空"
                  ? "用符号板输入答案；上方示例仅为格式参考，不是本题答案"
                  : "可写关键结论，符号板辅助录入数学符号"
              }
            />
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            {!isChoice && !result ? (
              <button
                onClick={onSubmitText}
                disabled={!answer.trim()}
                className="rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
              >
                提交批改
              </button>
            ) : null}
            <button
              onClick={() => pickQuestion()}
              className="rounded-xl border border-[var(--line)] bg-white px-4 py-2.5 text-sm hover:border-[var(--brand)]"
            >
              下一题（不重复）
            </button>
          </div>

          {result ? (
            <div className="mt-5 rounded-xl bg-[var(--chip)] p-4">
              <div
                className={`text-sm font-semibold ${
                  result.correct ? "text-[var(--brand)]" : "text-[#B85C38]"
                }`}
              >
                {result.correct ? "回答正确" : "回答有误，已自动归入错题本"}
              </div>
              <div className="mt-2 text-sm text-[var(--muted)]">
                标准答案：<MathText text={result.standard} />
              </div>
              <div className="mt-3 text-sm font-medium">分步解析</div>
              <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm leading-6 text-[var(--muted)]">
                {result.steps.map((s) => (
                  <li key={s}>
                    <MathText text={s} />
                  </li>
                ))}
              </ol>
              {current.visual ? <SolutionVisual visual={current.visual} /> : null}
              {current.commonMistakes.length ? (
                <div className="mt-3 text-xs text-[var(--muted)]">
                  错误高发点：{current.commonMistakes.join("、")}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
