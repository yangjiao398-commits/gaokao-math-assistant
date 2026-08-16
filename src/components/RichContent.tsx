"use client";

import {
  decodeHtmlEntities,
  replaceLatexWithKatexHtml,
  splitAdjacentInlineDollars,
} from "@/lib/latex-to-html";
import "katex/dist/katex.min.css";
import { useMemo } from "react";

/**
 * 渲染导入题 HTML。
 * 解析阶段通常已把公式转成 KaTeX、图片转成 data URL；
 * 这里仅对仍含 LaTeX 定界符的纯文本做兜底，避免二次处理破坏 <img> / .katex。
 */
export function RichContent({
  html,
  className,
}: {
  html: string;
  className?: string;
}) {
  const safe = useMemo(() => {
    if (!html?.trim()) return "";

    // 公式里残留的 &gt; / &lt; 先还原，再交给 KaTeX
    let source = html.replace(/\$([^$]+)\$/g, (_m, tex: string) => {
      return `$${decodeHtmlEntities(tex)}$`;
    });
    source = source.replace(/\u0000R\d+\u0000/g, "");
    source = source.replace(/%%RK\d+%%/g, "");
    source = source.replace(/\)R\d+(?=\\left)/g, ")");
    source = splitAdjacentInlineDollars(source);

    // 上次渲染失败的 KaTeX 错误块：用解码后的源码重渲染
    if (/katex-error/i.test(source)) {
      source = source.replace(
        /<span[^>]*class="[^"]*katex-error[^"]*"[^>]*>([\s\S]*?)<\/span>/gi,
        (_m, tex: string) => {
          const decoded = decodeHtmlEntities(tex.replace(/<[^>]+>/g, ""))
            .replace(/\u0000R\d+\u0000/g, "")
            .replace(/\)R\d+(?=\\left)/g, ")");
          const wrapped = decoded.includes("$") ? decoded : `$${decoded}$`;
          return replaceLatexWithKatexHtml(splitAdjacentInlineDollars(wrapped));
        },
      );
    }

    // 已含渲染结果时不要再跑会剥 span 的清洗逻辑
    if (/class=["']katex|<img\b|<table\b|md-table-wrap/i.test(source)) {
      return source;
    }

    if (/\$|\\\(|\\\[|\\frac|\\left/.test(source)) {
      return replaceLatexWithKatexHtml(source);
    }
    return source;
  }, [html]);

  if (!safe) {
    return <p className="text-sm text-[var(--muted)]">（无）</p>;
  }

  return (
    <div
      className={`rich-content text-sm leading-7 text-[var(--ink)] [&_.katex]:text-[1.05em] [&_.katex-display]:my-2 [&_.katex-display]:overflow-x-auto [&_img]:my-1 [&_img]:inline-block [&_img]:h-auto [&_img]:max-h-48 [&_img]:max-w-full [&_img]:align-middle [&_img]:rounded [&_img]:border [&_img]:border-[var(--line)] [&_img]:bg-white [&_.md-image-missing]:mx-1 [&_.md-image-missing]:rounded [&_.md-image-missing]:bg-[var(--chip)] [&_.md-image-missing]:px-2 [&_.md-image-missing]:py-0.5 [&_.md-image-missing]:text-xs [&_.md-image-missing]:text-[var(--muted)] [&_.md-table-wrap]:my-2 [&_.md-table-wrap]:overflow-x-auto [&_table]:w-full [&_table]:border-collapse [&_table]:text-sm [&_th]:border [&_th]:border-[var(--line)] [&_th]:bg-[var(--chip)] [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_td]:border [&_td]:border-[var(--line)] [&_td]:px-2 [&_td]:py-1 [&_.md-h]:mb-1 [&_.md-h]:mt-2 [&_.md-h]:text-base [&_.md-h]:font-semibold [&_code]:rounded [&_code]:bg-[var(--chip)] [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-[0.9em] ${className ?? ""}`}
      dangerouslySetInnerHTML={{ __html: safe }}
    />
  );
}
