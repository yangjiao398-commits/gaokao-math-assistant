"use client";

import { useMemo, useState } from "react";
import { Chip, EmptyState, SectionTitle } from "@/components/ui";
import { useApp } from "@/lib/app-context";
import { getKnowledgeById, getQuestionsForProfile } from "@/lib/storage";
import type { Difficulty, Question } from "@/lib/types";

const DIFFS: Array<Difficulty | "全部"> = ["全部", "基础", "中档", "真题", "压轴"];

export default function PracticePage() {
  const { state, submitAnswer } = useApp();
  const profile = state.profile!;
  const knowledge = useMemo(() => {
    const ids = new Set(
      getQuestionsForProfile(profile).map((q) => q.knowledgeId),
    );
    return Array.from(ids)
      .map((id) => getKnowledgeById(id))
      .filter(Boolean);
  }, [profile]);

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

  const pool = useMemo(() => {
    return getQuestionsForProfile(profile, {
      knowledgeId: knowledgeId === "全部" ? undefined : knowledgeId,
      difficulty: difficulty === "全部" ? undefined : difficulty,
      gaokaoOnly,
    });
  }, [profile, knowledgeId, difficulty, gaokaoOnly]);

  function pickQuestion(q?: Question) {
    const next = q || pool[Math.floor(Math.random() * pool.length)];
    setCurrent(next || null);
    setAnswer("");
    setResult(null);
  }

  function onSubmit() {
    if (!current || !answer.trim()) return;
    const record = submitAnswer(current.id, answer);
    setResult({
      correct: record.correct,
      standard: current.answer,
      steps: current.steps,
    });
  }

  return (
    <div className="space-y-6">
      <SectionTitle
        title="刷题中心"
        desc="一期支持指定知识点专项出题与真题筛选；客观题自动批改，主观题提供分步解析。"
      />

      <div className="grid gap-3 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4 md:grid-cols-3">
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">知识点</span>
          <select
            value={knowledgeId}
            onChange={(e) => setKnowledgeId(e.target.value)}
            className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2"
          >
            <option value="全部">全部知识点</option>
            {knowledge.map((k) => (
              <option key={k!.id} value={k!.id}>
                {k!.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">难度</span>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as Difficulty | "全部")}
            className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2"
          >
            {DIFFS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-end gap-2 text-sm">
          <input
            type="checkbox"
            checked={gaokaoOnly}
            onChange={(e) => setGaokaoOnly(e.target.checked)}
            className="accent-[var(--brand)]"
          />
          <span>仅高考真题</span>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => pickQuestion()}
          disabled={pool.length === 0}
          className="rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
        >
          开始抽题（题池 {pool.length}）
        </button>
        {!current && pool.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {pool.slice(0, 6).map((q) => (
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
        <EmptyState text="请选择条件后抽题，或从上方快捷列表进入。" />
      ) : (
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5 shadow-[var(--shadow)]">
          <div className="flex flex-wrap gap-2">
            <Chip tone="brand">{getKnowledgeById(current.knowledgeId)?.name}</Chip>
            <Chip>{current.type}</Chip>
            <Chip>{current.difficulty}</Chip>
            {current.isGaokao ? <Chip tone="warn">{current.year} 真题</Chip> : null}
          </div>
          <p className="mt-4 text-base leading-8">{current.stem}</p>
          {current.options ? (
            <div className="mt-4 space-y-2">
              {current.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setAnswer(opt.slice(0, 1))}
                  className={`block w-full rounded-xl border px-3 py-2.5 text-left text-sm ${
                    answer === opt.slice(0, 1)
                      ? "border-[var(--brand)] bg-[var(--brand-soft)]"
                      : "border-[var(--line)] bg-white"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          ) : (
            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              rows={4}
              placeholder="请输入你的答案（填空可直接写结果，解答可写关键结论）"
              className="mt-4 w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2 outline-none focus:border-[var(--brand)]"
            />
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              onClick={onSubmit}
              className="rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-medium text-white"
            >
              提交批改
            </button>
            <button
              onClick={() => pickQuestion()}
              className="rounded-xl border border-[var(--line)] bg-white px-4 py-2.5 text-sm"
            >
              下一题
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
                标准答案：{result.standard}
              </div>
              <div className="mt-3 text-sm font-medium">分步解析</div>
              <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm leading-6 text-[var(--muted)]">
                {result.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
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
