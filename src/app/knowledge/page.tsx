"use client";

import { useMemo, useState } from "react";
import { Chip, EmptyState, SectionTitle } from "@/components/ui";
import { useApp } from "@/lib/app-context";
import { getKnowledgeForProfile } from "@/lib/storage";
import type { SemesterKey } from "@/lib/types";
import { SEMESTER_KEYS, semesterRank, toSemesterKey } from "@/lib/types";

export default function KnowledgePage() {
  const { state } = useApp();
  const profile = state.profile!;
  const current = toSemesterKey(profile.grade, profile.semester);
  const list = useMemo(() => getKnowledgeForProfile(profile), [profile]);
  const modules = useMemo(
    () => Array.from(new Set(list.map((k) => k.module))),
    [list],
  );
  const [module, setModule] = useState<string>("全部");
  const [semester, setSemester] = useState<SemesterKey | "全部">("全部");
  const [activeId, setActiveId] = useState<string | null>(list[0]?.id || null);

  const filtered = list.filter((k) => {
    if (module !== "全部" && k.module !== module) return false;
    if (semester !== "全部" && k.semesterKey !== semester) return false;
    return true;
  });

  const active = filtered.find((k) => k.id === activeId) || filtered[0];
  const availableSemesters = SEMESTER_KEYS.filter(
    (s) => semesterRank(s) <= semesterRank(current),
  );

  return (
    <div className="space-y-6">
      <SectionTitle
        title="考纲知识点体系"
        desc={`已按「${profile.track}」与学段自动隐藏超纲内容，当前可见 ${list.length} 个知识点。`}
      />

      <div className="flex flex-wrap gap-2">
        <FilterChip active={module === "全部"} onClick={() => setModule("全部")}>
          全部模块
        </FilterChip>
        {modules.map((m) => (
          <FilterChip key={m} active={module === m} onClick={() => setModule(m)}>
            {m}
          </FilterChip>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <FilterChip active={semester === "全部"} onClick={() => setSemester("全部")}>
          全部学期
        </FilterChip>
        {availableSemesters.map((s) => (
          <FilterChip key={s} active={semester === s} onClick={() => setSemester(s)}>
            {s}
          </FilterChip>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState text="当前筛选下暂无知识点" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1.1fr_1.4fr]">
          <div className="space-y-2 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3">
            {filtered.map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setActiveId(k.id)}
                className={`w-full rounded-xl px-3 py-3 text-left transition ${
                  active?.id === k.id
                    ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                    : "hover:bg-[var(--chip)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{k.name}</span>
                  <Chip>{k.semesterKey}</Chip>
                </div>
                <div className="mt-1 text-xs text-[var(--muted)]">
                  {k.module} · {k.outlineLevel} · 权重 {k.scoreWeight}
                </div>
              </button>
            ))}
          </div>

          {active ? (
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5 shadow-[var(--shadow)]">
              <div className="flex flex-wrap gap-2">
                <Chip tone="brand">{active.module}</Chip>
                <Chip>{active.semesterKey}</Chip>
                <Chip>{active.difficulty}</Chip>
                <Chip>{active.trackFit}</Chip>
              </div>
              <h2 className="mt-4 text-2xl font-semibold">{active.name}</h2>
              <p className="mt-3 text-sm leading-7 text-[var(--muted)]">{active.summary}</p>

              <Block title="考纲要求">{active.outlineLevel} · 分值权重 {active.scoreWeight}</Block>
              <Block title="考试侧重点">{active.examFocus}</Block>
              <Block title="核心要点">
                <ul className="list-disc space-y-1 pl-5">
                  {active.keyPoints.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </Block>
              <Block title="易错点">
                <ul className="list-disc space-y-1 pl-5">
                  {active.pitfalls.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </Block>
              <Block title="关联题型">{active.relatedTypes.join(" / ")}</Block>
              <div className="mt-4 text-sm">
                当前掌握度：
                <span className="font-semibold text-[var(--brand)]">
                  {state.mastery[active.id] ?? 0}%
                </span>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

function FilterChip({
  children,
  active,
  onClick,
}: {
  children: React.ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1.5 text-xs ${
        active
          ? "bg-[var(--brand)] text-white"
          : "bg-[var(--chip)] text-[var(--muted)] hover:text-[var(--ink)]"
      }`}
    >
      {children}
    </button>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-5">
      <div className="text-sm font-medium text-[var(--ink)]">{title}</div>
      <div className="mt-1 text-sm leading-7 text-[var(--muted)]">{children}</div>
    </div>
  );
}
