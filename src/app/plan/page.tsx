"use client";

import { Chip, EmptyState, ProgressBar, SectionTitle } from "@/components/ui";
import { useApp } from "@/lib/app-context";
import type { PlanType } from "@/lib/types";

const TYPES: PlanType[] = ["学期", "每周", "每日"];

export default function PlanPage() {
  const { state, toggleTask, refreshPlans } = useApp();
  const plans = state.plans;
  const doneRate = plans.length
    ? Math.round((plans.filter((p) => p.status === "已完成").length / plans.length) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <SectionTitle
        title="个性化分层学习计划"
        desc="根据学段、科类与基础水平自动生成学期 / 每周 / 每日三级计划，支持打卡与顺延。"
        action={
          <button
            onClick={refreshPlans}
            className="rounded-xl border border-[var(--line)] bg-white px-3 py-2 text-sm hover:border-[var(--brand)]"
          >
            重新生成计划
          </button>
        }
      />

      <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="text-[var(--muted)]">整体完成率</span>
          <span className="font-medium">{doneRate}%</span>
        </div>
        <ProgressBar value={doneRate} />
      </div>

      {TYPES.map((type) => {
        const group = plans
          .filter((p) => p.type === type)
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
        return (
          <section key={type}>
            <h3 className="mb-3 text-lg font-semibold">{type}计划</h3>
            {group.length === 0 ? (
              <EmptyState text={`暂无${type}计划`} />
            ) : (
              <div className="space-y-3">
                {group.map((task) => (
                  <div
                    key={task.id}
                    className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4"
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={task.status === "已完成"}
                        onChange={() => toggleTask(task.id)}
                        className="mt-1 h-4 w-4 accent-[var(--brand)]"
                      />
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{task.title}</span>
                          <Chip tone={task.status === "已完成" ? "ok" : "default"}>
                            {task.status}
                          </Chip>
                          <Chip>权重 {task.weight}</Chip>
                          <Chip>截止 {task.dueDate}</Chip>
                        </div>
                        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                          {task.content}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
