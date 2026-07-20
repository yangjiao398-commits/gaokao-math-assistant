"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/app-context";
import type { Grade, Level, Semester, Track, UserProfile } from "@/lib/types";

const grades: Grade[] = ["高一", "高二", "高三"];
const semesters: Semester[] = ["上学期", "下学期"];
const tracks: Track[] = ["文科数学", "理科数学"];
const levels: Level[] = ["薄弱", "中等", "优秀"];

export default function SetupPage() {
  const router = useRouter();
  const { state, saveProfile } = useApp();
  const existing = state.profile;

  const [nickname, setNickname] = useState(existing?.nickname || "同学");
  const [grade, setGrade] = useState<Grade>(existing?.grade || "高一");
  const [semester, setSemester] = useState<Semester>(existing?.semester || "上学期");
  const [track, setTrack] = useState<Track>(existing?.track || "理科数学");
  const [level, setLevel] = useState<Level>(existing?.level || "中等");

  const tip = useMemo(() => {
    if (level === "薄弱") return "计划偏基础巩固，题目以基础/中档为主。";
    if (level === "优秀") return "计划偏拔高，增加真题与压轴训练强度。";
    return "计划均衡推进，基础与中档兼顾，逐步接触真题。";
  }, [level]);

  function submit() {
    const now = new Date().toISOString();
    const profile: UserProfile = {
      id: existing?.id || `user-${Date.now()}`,
      nickname: nickname.trim() || "同学",
      grade,
      semester,
      track,
      level,
      setupCompleted: true,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
      checkInDates: existing?.checkInDates || [],
    };
    saveProfile(profile, true);
    router.replace("/");
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-4 py-10">
      <div className="rounded-3xl border border-[var(--line)] bg-[var(--panel)] p-6 shadow-[var(--shadow)] md:p-8">
        <div className="text-sm font-medium text-[var(--brand)]">高考数学助理</div>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">开始个性化配置</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
          {existing?.setupCompleted
            ? "修改后将重新生成学习计划，并按新的学段/科类过滤知识点与题库。"
            : "首次使用请完成学段、学期、科类与基础水平设置。系统将据此过滤超纲知识点，并生成专属学习计划。"}
        </p>

        <label className="mt-8 block text-sm font-medium">昵称</label>
        <input
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          className="mt-2 w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none focus:border-[var(--brand)]"
          placeholder="怎么称呼你"
        />

        <Field label="学段">
          <OptionRow options={grades} value={grade} onChange={setGrade} />
        </Field>
        <Field label="学期">
          <OptionRow options={semesters} value={semester} onChange={setSemester} />
        </Field>
        <Field label="科类">
          <OptionRow options={tracks} value={track} onChange={setTrack} />
        </Field>
        <Field label="基础水平">
          <OptionRow options={levels} value={level} onChange={setLevel} />
        </Field>

        <p className="mt-4 rounded-xl bg-[var(--brand-soft)] px-3 py-2 text-sm text-[var(--brand)]">
          {tip}
        </p>

        <button
          onClick={submit}
          className="mt-6 w-full rounded-xl bg-[var(--brand)] px-4 py-3 text-sm font-medium text-white transition hover:opacity-90"
        >
          {existing?.setupCompleted ? "保存并同步" : "完成配置，进入学习"}
        </button>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mt-5">
      <div className="mb-2 text-sm font-medium">{label}</div>
      {children}
    </div>
  );
}

function OptionRow<T extends string>({
  options,
  value,
  onChange,
}: {
  options: T[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {options.map((opt) => {
        const active = opt === value;
        return (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className={`rounded-xl border px-3 py-2.5 text-sm transition ${
              active
                ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                : "border-[var(--line)] bg-white text-[var(--muted)] hover:border-[var(--brand)]"
            }`}
          >
            {opt}
          </button>
        );
      })}
    </div>
  );
}
