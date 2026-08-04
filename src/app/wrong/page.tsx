"use client";

import { useMemo, useState } from "react";
import { Chip, EmptyState, SectionTitle } from "@/components/ui";
import { MathText } from "@/components/MathText";
import { SolutionVisual } from "@/components/SolutionVisual";
import { useApp } from "@/lib/app-context";
import { getKnowledgeById, getQuestionById } from "@/lib/storage";
import type { ErrorType, MasteryStatus } from "@/lib/types";

const ERROR_TYPES: Array<ErrorType | "全部"> = [
  "全部",
  "概念混淆",
  "公式错误",
  "计算失误",
  "审题错误",
  "知识点盲区",
  "其他",
];

export default function WrongPage() {
  const { state, updateWrong } = useApp();
  const [errorType, setErrorType] = useState<ErrorType | "全部">("全部");
  const [mastery, setMastery] = useState<MasteryStatus | "全部">("全部");
  const [module, setModule] = useState("全部");

  const wrongs = useMemo(
    () => state.answers.filter((a) => !a.correct),
    [state.answers],
  );

  const modules = useMemo(() => {
    const set = new Set(
      wrongs.map((w) => getKnowledgeById(w.knowledgeId)?.module || "其他"),
    );
    return Array.from(set);
  }, [wrongs]);

  const filtered = wrongs
    .filter((w) => {
      if (errorType !== "全部" && w.errorType !== errorType) return false;
      if (mastery !== "全部" && w.masteryStatus !== mastery) return false;
      const mod = getKnowledgeById(w.knowledgeId)?.module || "其他";
      if (module !== "全部" && mod !== module) return false;
      return true;
    })
    .sort((a, b) => b.answeredAt.localeCompare(a.answeredAt));

  return (
    <div className="space-y-6">
      <SectionTitle
        title="智能错题本"
        desc="自动归集错题，支持错误类型、掌握状态与知识模块筛选；可写复盘笔记并标记掌握。"
      />

      <div className="grid gap-3 md:grid-cols-3">
        <Select
          label="错误类型"
          value={errorType}
          onChange={(v) => setErrorType(v as ErrorType | "全部")}
          options={ERROR_TYPES}
        />
        <Select
          label="掌握状态"
          value={mastery}
          onChange={(v) => setMastery(v as MasteryStatus | "全部")}
          options={["全部", "未掌握", "已掌握"]}
        />
        <Select
          label="知识模块"
          value={module}
          onChange={setModule}
          options={["全部", ...modules]}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState text="暂无符合条件的错题，去刷题中心练一练吧。" />
      ) : (
        <div className="space-y-4">
          {filtered.map((w) => {
            const q = getQuestionById(w.questionId);
            const kp = getKnowledgeById(w.knowledgeId);
            return (
              <div
                key={w.id}
                className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4"
              >
                <div className="flex flex-wrap gap-2">
                  <Chip tone="brand">{kp?.name || "未知知识点"}</Chip>
                  <Chip tone="warn">{w.errorType || "其他"}</Chip>
                  <Chip tone={w.masteryStatus === "已掌握" ? "ok" : "default"}>
                    {w.masteryStatus}
                  </Chip>
                  <Chip>{new Date(w.answeredAt).toLocaleString()}</Chip>
                </div>
                <p className="mt-3 text-sm leading-7">
                  <MathText text={q?.stem || ""} />
                </p>
                <div className="mt-2 grid gap-1 text-sm text-[var(--muted)] md:grid-cols-2">
                  <div>
                    你的作答：
                    <MathText text={w.userAnswer || "（空）"} />
                  </div>
                  <div>
                    标准答案：
                    <MathText text={q?.answer || ""} />
                  </div>
                </div>
                {q?.steps?.length ? (
                  <details className="mt-3 text-sm">
                    <summary className="cursor-pointer text-[var(--brand)]">查看解析</summary>
                    <ol className="mt-2 list-decimal space-y-1 pl-5 text-[var(--muted)]">
                      {q.steps.map((s) => (
                        <li key={s}>
                          <MathText text={s} />
                        </li>
                      ))}
                    </ol>
                    {q.visual ? <SolutionVisual visual={q.visual} /> : null}
                  </details>
                ) : null}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    onClick={() =>
                      updateWrong(w.id, {
                        masteryStatus:
                          w.masteryStatus === "已掌握" ? "未掌握" : "已掌握",
                      })
                    }
                    className="rounded-lg border border-[var(--line)] bg-white px-3 py-1.5 text-xs"
                  >
                    标记为{w.masteryStatus === "已掌握" ? "未掌握" : "已掌握"}
                  </button>
                </div>
                <textarea
                  className="mt-3 w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--brand)]"
                  rows={2}
                  placeholder="自定义复盘笔记…"
                  value={w.reviewNote || ""}
                  onChange={(e) => updateWrong(w.id, { reviewNote: e.target.value })}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  return (
    <label className="text-sm">
      <span className="mb-1 block text-[var(--muted)]">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-[var(--line)] bg-[var(--panel)] px-3 py-2"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}
