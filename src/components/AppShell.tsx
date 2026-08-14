"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useApp } from "@/lib/app-context";

const NAV = [
  { href: "/", label: "首页" },
  { href: "/knowledge", label: "知识体系" },
  { href: "/plan", label: "学习计划" },
  { href: "/practice", label: "刷题中心" },
  { href: "/bank", label: "题库管理" },
  { href: "/wrong", label: "错题本" },
  { href: "/report", label: "学情报告" },
  { href: "/profile", label: "个人中心" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { ready, state } = useApp();
  const isSetup = pathname === "/setup";

  useEffect(() => {
    if (!ready) return;
    if (!state.profile?.setupCompleted && !isSetup) {
      router.replace("/setup");
    }
  }, [ready, state.profile, isSetup, router]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-[var(--muted)]">
        加载中…
      </div>
    );
  }

  if (isSetup) {
    return <main className="min-h-screen bg-[var(--bg)]">{children}</main>;
  }

  if (!state.profile?.setupCompleted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-[var(--muted)]">
        正在进入初始配置…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--panel)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/" className="shrink-0">
            <div className="text-lg font-semibold tracking-tight text-[var(--brand)]">
              高考数学助理
            </div>
            <div className="text-xs text-[var(--muted)]">
              {state.profile.grade}
              {state.profile.semester} · {state.profile.track}
            </div>
          </Link>
          <nav className="hidden items-center gap-1 overflow-x-auto md:flex">
            {NAV.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-lg px-3 py-2 text-sm transition ${
                    active
                      ? "bg-[var(--brand-soft)] font-medium text-[var(--brand)]"
                      : "text-[var(--muted)] hover:bg-[var(--chip)] hover:text-[var(--ink)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
        <nav className="flex gap-1 overflow-x-auto border-t border-[var(--line)] px-2 py-2 md:hidden">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs ${
                  active
                    ? "bg-[var(--brand-soft)] font-medium text-[var(--brand)]"
                    : "text-[var(--muted)]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
