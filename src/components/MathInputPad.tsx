"use client";

import { useRef } from "react";

const SYMBOL_GROUPS: Array<{ title: string; items: string[] }> = [
  {
    title: "常用",
    items: ["π", "∞", "√", "±", "°", "…"],
  },
  {
    title: "关系",
    items: ["≤", "≥", "≠", "≈", "∈", "∉", "⊆", "⊂"],
  },
  {
    title: "集合",
    items: ["∪", "∩", "∁", "∅", "R", "N", "Z", "Q"],
  },
  {
    title: "括号",
    items: ["(", ")", "[", "]", "{", "}", "（", "）"],
  },
  {
    title: "运算",
    items: ["+", "-", "×", "÷", "/", "^", "²", "³"],
  },
  {
    title: "函数",
    items: ["sin", "cos", "tan", "log", "ln", "e", "x", "y"],
  },
];

const TEMPLATES = [
  { label: "开区间", value: "( , )" },
  { label: "闭区间", value: "[ , ]" },
  { label: "半开", value: "[ , )" },
  { label: "并集", value: " ∪ " },
  { label: "分数", value: "/" },
  { label: "根号", value: "√()" },
];

interface MathInputPadProps {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  hints?: string[];
  placeholder?: string;
  rows?: number;
}

export function MathInputPad({
  value,
  onChange,
  disabled,
  hints = [],
  placeholder,
  rows = 3,
}: MathInputPadProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  function insertAtCursor(text: string) {
    if (disabled) return;
    const el = ref.current;
    if (!el) {
      onChange(value + text);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const next = value.slice(0, start) + text + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + text.length;
      // 模板如 ( , ) 时把光标放到中间空白处
      const mid = text.indexOf(" , ");
      if (mid >= 0) {
        const caret = start + mid + 1;
        el.setSelectionRange(caret, caret);
      } else if (text.endsWith("()")) {
        el.setSelectionRange(pos - 1, pos - 1);
      } else {
        el.setSelectionRange(pos, pos);
      }
    });
  }

  function backspace() {
    if (disabled || !value) return;
    const el = ref.current;
    if (!el) {
      onChange(value.slice(0, -1));
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    if (start !== end) {
      onChange(value.slice(0, start) + value.slice(end));
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start, start);
      });
      return;
    }
    if (start === 0) return;
    onChange(value.slice(0, start - 1) + value.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start - 1, start - 1);
    });
  }

  return (
    <div className="mt-4 space-y-3">
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        rows={rows}
        placeholder={placeholder || "点击下方符号板输入，也可直接键盘输入"}
        className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2 outline-none focus:border-[var(--brand)] disabled:opacity-70"
      />

      {!disabled ? (
        <>
          {hints.length > 0 ? (
            <div>
              <div className="mb-1.5 text-xs text-[var(--muted)]">
                写法示例（非本题答案，仅供参考格式）
              </div>
              <div className="flex flex-wrap gap-2">
                {hints.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => onChange(h)}
                    className="rounded-lg border border-[var(--line)] bg-[var(--chip)] px-2.5 py-1 text-xs text-[var(--muted)] hover:border-[var(--brand)] hover:text-[var(--brand)]"
                    title="插入格式示例，不是本题答案"
                  >
                    如：{h}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div>
            <div className="mb-1.5 text-xs text-[var(--muted)]">快捷模板</div>
            <div className="flex flex-wrap gap-2">
              {TEMPLATES.map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => insertAtCursor(t.value)}
                  className="rounded-lg border border-[var(--line)] bg-[var(--chip)] px-2.5 py-1 text-xs hover:border-[var(--brand)]"
                >
                  {t.label}
                </button>
              ))}
              <button
                type="button"
                onClick={backspace}
                className="rounded-lg border border-[var(--line)] bg-white px-2.5 py-1 text-xs"
              >
                退格
              </button>
              <button
                type="button"
                onClick={() => onChange("")}
                className="rounded-lg border border-[var(--line)] bg-white px-2.5 py-1 text-xs"
              >
                清空
              </button>
            </div>
          </div>

          {SYMBOL_GROUPS.map((group) => (
            <div key={group.title}>
              <div className="mb-1.5 text-xs text-[var(--muted)]">{group.title}</div>
              <div className="flex flex-wrap gap-1.5">
                {group.items.map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => insertAtCursor(sym)}
                    className="min-w-9 rounded-lg border border-[var(--line)] bg-white px-2 py-1.5 text-sm hover:border-[var(--brand)] hover:bg-[var(--brand-soft)]"
                  >
                    {sym}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </>
      ) : null}
    </div>
  );
}
