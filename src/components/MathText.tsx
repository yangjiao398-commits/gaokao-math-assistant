"use client";

import katex from "katex";
import "katex/dist/katex.min.css";
import { Fragment, useMemo } from "react";

type Part =
  | { type: "text"; value: string }
  | { type: "math"; value: string; display: boolean };

/**
 * 将常见 Unicode 数学写法转为 KaTeX 可渲染的 $...$ 片段。
 * 已含 $ 的文本视为手写 LaTeX，不再二次转换。
 */
export function enrichMathMarkup(input: string): string {
  if (!input) return input;
  if (input.includes("$")) return input;

  let s = input;

  // 根号覆盖：√(多项式) / √数字
  s = s.replace(/√\(([^)]+)\)/g, (_m, inner: string) => {
    return `$\\sqrt{${plainToTex(inner)}}$`;
  });
  s = s.replace(/√([0-9]+(?:\.[0-9]+)?|[A-Za-z])/g, (_m, inner: string) => {
    return `$\\sqrt{${inner}}$`;
  });

  // 分数（独立出现）
  s = s.replace(
    /(^|[^A-Za-z0-9_/])(\d+)\s*\/\s*(\d+)(?![A-Za-z0-9_])/g,
    (_m, pre: string, a: string, b: string) => `${pre}$\\dfrac{${a}}{${b}}$`,
  );

  // 上下标与常用函数记号
  const replacements: Array<[RegExp, string]> = [
    [/sin²α/g, "$\\sin^{2}\\alpha$"],
    [/cos²α/g, "$\\cos^{2}\\alpha$"],
    [/sinα/g, "$\\sin\\alpha$"],
    [/cosα/g, "$\\cos\\alpha$"],
    [/eˣ/g, "$e^{x}$"],
    [/log₂/g, "$\\log_2$"],
    [/ln x/g, "$\\ln x$"],
    [/aₙ₊₁/g, "$a_{n+1}$"],
    [/aₙ/g, "$a_{n}$"],
    [/a₁/g, "$a_{1}$"],
    [/a₅/g, "$a_{5}$"],
    [/f'\(x\)/g, "$f'(x)$"],
    [/f\(x\)/g, "$f(x)$"],
    [/x²/g, "$x^{2}$"],
    [/y²/g, "$y^{2}$"],
    [/a²/g, "$a^{2}$"],
    [/b²/g, "$b^{2}$"],
    [/c²/g, "$c^{2}$"],
    [/x³/g, "$x^{3}$"],
    [/1²/g, "$1^{2}$"],
    [/∁ᵤA/g, "$\\complement_{U}A$"],
    [/\+∞/g, "$+\\infty$"],
    [/∞/g, "$\\infty$"],
    [/π/g, "$\\pi$"],
    [/≤/g, "$\\le$"],
    [/≥/g, "$\\ge$"],
    [/≠/g, "$\\ne$"],
    [/±/g, "$\\pm$"],
    [/∪/g, "$\\cup$"],
    [/∩/g, "$\\cap$"],
    [/∈/g, "$\\in$"],
    [/⊥/g, "$\\perp$"],
    [/∥/g, "$\\parallel$"],
    [/⊂/g, "$\\subset$"],
    [/×/g, "$\\times$"],
  ];

  for (const [re, to] of replacements) {
    s = s.replace(re, to);
  }

  // 合并相邻的 $...$$...$ 为一段，减少碎片
  s = s.replace(/\$\s*\$/g, " ");

  return s;
}

function plainToTex(raw: string): string {
  return raw
    .replace(/\s+/g, "")
    .replace(/×/g, "\\times ")
    .replace(/\*/g, "\\cdot ")
    .replace(/²/g, "^{2}")
    .replace(/³/g, "^{3}")
    .replace(/π/g, "\\pi ");
}

function splitMathParts(input: string): Part[] {
  const enriched = enrichMathMarkup(input);
  const parts: Part[] = [];
  const re = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(enriched))) {
    if (match.index > last) {
      parts.push({ type: "text", value: enriched.slice(last, match.index) });
    }
    if (match[1] != null) {
      parts.push({ type: "math", value: match[1].trim(), display: true });
    } else {
      parts.push({ type: "math", value: match[2].trim(), display: false });
    }
    last = match.index + match[0].length;
  }
  if (last < enriched.length) {
    parts.push({ type: "text", value: enriched.slice(last) });
  }
  return parts.length ? parts : [{ type: "text", value: input }];
}

function renderKatex(tex: string, display: boolean): string {
  return katex.renderToString(tex, {
    throwOnError: false,
    displayMode: display,
    strict: "ignore",
    trust: false,
    output: "html",
  });
}

export function MathText({
  text,
  className,
  as: Tag = "span",
}: {
  text: string;
  className?: string;
  as?: "span" | "p" | "div" | "li";
}) {
  const parts = useMemo(() => splitMathParts(text), [text]);

  return (
    <Tag className={className}>
      {parts.map((part, i) => {
        if (part.type === "text") {
          return <Fragment key={i}>{part.value}</Fragment>;
        }
        return (
          <span
            key={i}
            className={
              part.display
                ? "my-2 block overflow-x-auto text-[1.05em]"
                : "mx-[0.15em] inline-block align-middle text-[1.05em]"
            }
            dangerouslySetInnerHTML={{
              __html: renderKatex(part.value, part.display),
            }}
          />
        );
      })}
    </Tag>
  );
}
