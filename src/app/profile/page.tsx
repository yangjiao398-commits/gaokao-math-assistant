"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { MathText } from "@/components/MathText";
import { Chip, SectionTitle, StatCard } from "@/components/ui";
import { useApp } from "@/lib/app-context";
import { getQuestionById } from "@/lib/storage";

export default function ProfilePage() {
  const router = useRouter();
  const { state, resetAll } = useApp();
  const profile = state.profile!;
  const answers = state.answers;
  const accuracy = answers.length
    ? Math.round((answers.filter((a) => a.correct).length / answers.length) * 100)
    : 0;
  const wrong = answers.filter((a) => !a.correct).length;

  const recentAnswers = [...answers]
    .sort((a, b) => b.answeredAt.localeCompare(a.answeredAt))
    .slice(0, 8);
  const recentPlans = [...state.plans]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <SectionTitle
        title="个人中心"
        desc="查看学习数据总览、历史记录，并修改基础配置。"
        action={
          <Link
            href="/setup"
            className="rounded-xl bg-[var(--brand)] px-3 py-2 text-sm font-medium text-white"
          >
            修改配置
          </Link>
        }
      />

      <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5">
        <div className="text-2xl font-semibold">{profile.nickname}</div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Chip tone="brand">{profile.grade}</Chip>
          <Chip>{profile.semester}</Chip>
          <Chip>{profile.track}</Chip>
          <Chip>水平：{profile.level}</Chip>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="刷题量" value={answers.length} />
        <StatCard label="正确率" value={`${accuracy}%`} />
        <StatCard label="错题数" value={wrong} />
        <StatCard label="打卡天数" value={profile.checkInDates.length} />
      </div>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5">
          <h3 className="font-semibold">最近答题记录</h3>
          <ul className="mt-3 space-y-2 text-sm">
            {recentAnswers.length === 0 ? (
              <li className="text-[var(--muted)]">暂无记录</li>
            ) : (
              recentAnswers.map((a) => {
                const q = getQuestionById(a.questionId);
                return (
                  <li
                    key={a.id}
                    className="flex items-center justify-between gap-3 rounded-lg bg-[var(--chip)] px-3 py-2"
                  >
                    <span className="truncate">
                      <MathText text={q?.stem || a.questionId} />
                    </span>
                    <Chip tone={a.correct ? "ok" : "warn"}>
                      {a.correct ? "正确" : "错误"}
                    </Chip>
                  </li>
                );
              })
            )}
          </ul>
        </div>
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5">
          <h3 className="font-semibold">计划与复盘摘要</h3>
          <ul className="mt-3 space-y-2 text-sm">
            {recentPlans.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between rounded-lg bg-[var(--chip)] px-3 py-2"
              >
                <span className="truncate pr-3">{p.title}</span>
                <Chip>{p.status}</Chip>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5">
        <h3 className="font-semibold">系统设置</h3>
        <p className="mt-2 text-sm text-[var(--muted)]">
          数据保存在本机浏览器 localStorage，无广告、无账号服务器同步。清除后将重置配置与学习记录。
        </p>
        <button
          onClick={() => {
            if (confirm("确认清除全部本地学习数据？此操作不可恢复。")) {
              resetAll();
              router.replace("/setup");
            }
          }}
          className="mt-4 rounded-xl border border-[#E7C4B5] bg-[#FFF6F1] px-4 py-2.5 text-sm text-[#B85C38]"
        >
          清除全部数据
        </button>
      </div>
    </div>
  );
}
