"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Chip, ProgressBar, SectionTitle, StatCard } from "@/components/ui";
import { useApp } from "@/lib/app-context";
import { getKnowledgeById, getKnowledgeForProfile } from "@/lib/storage";

export default function HomePage() {
  const { state, toggleTask, checkInToday } = useApp();
  const profile = state.profile!;

  const today = new Date().toISOString().slice(0, 10);
  const todayTasks = state.plans.filter(
    (t) => t.type === "每日" && (t.dueDate === today || t.status === "已顺延"),
  );
  const done = todayTasks.filter((t) => t.status === "已完成").length;
  const answers = state.answers;
  const accuracy = answers.length
    ? Math.round((answers.filter((a) => a.correct).length / answers.length) * 100)
    : 0;
  const wrongOpen = answers.filter((a) => !a.correct && a.masteryStatus === "未掌握").length;
  const knowledgeCount = getKnowledgeForProfile(profile).length;
  const checkedIn = profile.checkInDates.includes(today);

  const weak = useMemo(() => {
    return Object.entries(state.mastery)
      .filter(([, score]) => score < 70)
      .sort((a, b) => a[1] - b[1])
      .slice(0, 3);
  }, [state.mastery]);

  return (
    <div className="space-y-8">
      <section className="rounded-3xl border border-[var(--line)] bg-[var(--panel)] p-6 shadow-[var(--shadow)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-sm text-[var(--muted)]">你好，{profile.nickname}</div>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">今日学习总览</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--muted)]">
              已按 {profile.grade}
              {profile.semester} · {profile.track} · 水平{profile.level} 个性化适配，超纲知识点已自动隐藏。
            </p>
          </div>
          <button
            onClick={checkInToday}
            className={`rounded-xl px-4 py-2.5 text-sm font-medium ${
              checkedIn
                ? "bg-[var(--chip)] text-[var(--muted)]"
                : "bg-[var(--brand)] text-white hover:opacity-90"
            }`}
          >
            {checkedIn ? "今日已打卡" : "今日打卡"}
          </button>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="今日任务" value={`${done}/${todayTasks.length}`} hint="完成率实时更新" />
          <StatCard label="累计刷题" value={answers.length} hint={`正确率 ${accuracy}%`} />
          <StatCard label="待复盘错题" value={wrongOpen} hint="未掌握持续推送" />
          <StatCard label="可见知识点" value={knowledgeCount} hint="已按文理与学段过滤" />
        </div>
      </section>

      <section>
        <SectionTitle
          title="今日任务"
          desc="轻量化清单，适配高中课业节奏；未完成任务会自动顺延。"
          action={
            <Link href="/plan" className="text-sm text-[var(--brand)] hover:underline">
              查看完整计划
            </Link>
          }
        />
        <div className="space-y-3">
          {todayTasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--panel)] p-8 text-center text-sm text-[var(--muted)]">
              暂无今日任务，可在学习计划页重新生成。
            </div>
          ) : (
            todayTasks.map((task) => (
              <div
                key={task.id}
                className="flex items-start gap-3 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4"
              >
                <input
                  type="checkbox"
                  checked={task.status === "已完成"}
                  onChange={() => toggleTask(task.id)}
                  className="mt-1 h-4 w-4 accent-[var(--brand)]"
                />
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{task.title}</span>
                    {task.status === "已顺延" ? <Chip tone="warn">已顺延</Chip> : null}
                  </div>
                  <p className="mt-1 text-sm text-[var(--muted)]">{task.content}</p>
                </div>
              </div>
            ))
          )}
        </div>
        {todayTasks.length > 0 ? (
          <div className="mt-4">
            <ProgressBar value={todayTasks.length ? (done / todayTasks.length) * 100 : 0} />
          </div>
        ) : null}
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5">
          <SectionTitle title="快捷入口" />
          <div className="grid grid-cols-2 gap-3">
            {[
              { href: "/practice", label: "去刷题" },
              { href: "/knowledge", label: "看知识点" },
              { href: "/wrong", label: "复盘错题" },
              { href: "/report", label: "学情报告" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-xl border border-[var(--line)] bg-[var(--chip)] px-4 py-4 text-center text-sm font-medium text-[var(--ink)] transition hover:border-[var(--brand)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand)]"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5">
          <SectionTitle title="薄弱点速览" desc="基于已作答数据动态统计" />
          {weak.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">暂无足够数据，先去刷几道题吧。</p>
          ) : (
            <ul className="space-y-3">
              {weak.map(([id, score]) => (
                <li key={id} className="flex items-center justify-between text-sm">
                  <span>{getKnowledgeById(id)?.name || id}</span>
                  <Chip tone="warn">{score}%</Chip>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
