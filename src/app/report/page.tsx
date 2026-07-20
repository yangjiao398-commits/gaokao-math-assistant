"use client";

import { useMemo } from "react";
import { Chip, EmptyState, SectionTitle, SimpleBars, StatCard } from "@/components/ui";
import { useApp } from "@/lib/app-context";
import { computeAnalytics, masteryBand } from "@/lib/analytics";

export default function ReportPage() {
  const { state } = useApp();
  const profile = state.profile!;
  const planDoneRate = state.plans.length
    ? Math.round(
        (state.plans.filter((p) => p.status === "已完成").length / state.plans.length) *
          100,
      )
    : 0;

  const data = useMemo(
    () => computeAnalytics(profile, state.answers, state.mastery, planDoneRate),
    [profile, state.answers, state.mastery, planDoneRate],
  );

  const errorBars = Object.entries(data.errorTypeCount).map(([label, count]) => ({
    label,
    value: data.wrongCount ? Math.round((count / data.wrongCount) * 100) : 0,
  }));

  return (
    <div className="space-y-6">
      <SectionTitle
        title="全量学情综合分析"
        desc="一期提供基础学情统计与提分建议；二期将增强可视化报告导出。"
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="刷题量" value={data.total} />
        <StatCard label="正确率" value={`${data.accuracy}%`} />
        <StatCard label="错题数" value={data.wrongCount} />
        <StatCard label="计划完成率" value={`${data.planDoneRate}%`} hint={`打卡 ${data.checkInDays} 天`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5">
          <h3 className="font-semibold">知识模块正确率</h3>
          {data.modules.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--muted)]">暂无数据</p>
          ) : (
            <div className="mt-4">
              <SimpleBars
                items={data.modules.map((m) => ({
                  label: m.name,
                  value: m.accuracy,
                }))}
              />
            </div>
          )}
        </div>
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5">
          <h3 className="font-semibold">失误类型占比</h3>
          {errorBars.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--muted)]">暂无错题数据</p>
          ) : (
            <div className="mt-4">
              <SimpleBars items={errorBars} />
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5">
        <h3 className="font-semibold">知识点掌握度</h3>
        {data.masteryList.length === 0 ? (
          <EmptyState text="完成刷题后将显示掌握度量化结果" />
        ) : (
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {data.masteryList
              .sort((a, b) => a.score - b.score)
              .map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-xl bg-[var(--chip)] px-3 py-2 text-sm"
                >
                  <span>{m.name}</span>
                  <div className="flex items-center gap-2">
                    <Chip
                      tone={
                        masteryBand(m.score) === "精通" || masteryBand(m.score) === "熟练"
                          ? "ok"
                          : "warn"
                      }
                    >
                      {m.band}
                    </Chip>
                    <span className="font-medium">{m.score}%</span>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5">
        <h3 className="font-semibold">高性价比提分点</h3>
        {data.improvePlan.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--muted)]">
            当前暂无明显薄弱点，继续保持节奏即可。
          </p>
        ) : (
          <ol className="mt-3 space-y-3">
            {data.improvePlan.map((item) => (
              <li key={item.rank} className="rounded-xl bg-[var(--chip)] px-4 py-3">
                <div className="font-medium">
                  {item.rank}. {item.title}
                </div>
                <p className="mt-1 text-sm text-[var(--muted)]">{item.reason}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
