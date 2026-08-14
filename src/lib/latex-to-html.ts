import katex from "katex";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * 还原 Markdown / Turndown 对选项与公式的转义：
 * A\. B\. → A. B. ； \$ → $ ；过度转义的 \\( \\) 等。
 */
export function unescapeMarkdownLatexArtifacts(input: string): string {
  if (!input) return input;
  let s = input.replace(/＄/g, "$");

  // 去掉误入公式/正文的 HTML 残片（如 </span>）
  s = s.replace(/<\/?(?:span|div|p|font|em|strong|i|b|u)[^>]*>/gi, "");

  // 选项与题号：A\. B\. C\. D\. / 1\.
  s = s.replace(/([A-Da-d])\\([.．、])/g, "$1$2");
  s = s.replace(/(\d+)\\([.．])/g, "$1$2");

  // 美元符被转义
  s = s.replace(/\\\$/g, "$");

  // 公式定界符被双重转义：\\( \\) \\[ \\]
  s = s.replace(/\\\\([()[\]])/g, "\\$1");

  return s;
}

/**
 * 修复常见非法/半残 LaTeX（Word 转换残留）：
 * \left{ → \left\{ ；\right → \right\} ；去掉 HTML 标签等。
 */
export function fixBrokenLatex(tex: string): string {
  let s = tex.trim();
  s = s.replace(/<\/?[^>]+>/g, "");
  s = s.replace(/\u00a0/g, " ");

  // \left{ → \left\{ ；\right} → \right\}
  s = s.replace(/\\left\s*\{/g, "\\left\\{");
  s = s.replace(/\\right\s*\}/g, "\\right\\}");

  // Word 残留：\left\{\frac{5}{3},3} \right  （\right 后没有定界符才收多余 }）
  s = s.replace(
    /\\left\\\{([\s\S]*?)\}(\s*)\\right(?!\s*[\\()\[\]|.])/g,
    "\\left\\{$1$2\\right",
  );

  // \right 后缺少定界符
  s = s.replace(/\\right(?!\s*[\\()\[\]|.])/g, "\\right\\}");
  s = s.replace(/\\right\s*$/g, "\\right\\}");

  // \left 后直接跟非定界字符时补 \{
  s = s.replace(/\\left(?!\s*[\\()\[\]|.])/g, "\\left\\{");

  // 集合写法 {a,b} 在 \left \right 外可保持；若出现 \frac 等已是命令则不动

  // 多余空白（保留换行，分段 array 靠 \\ 换行）
  s = s.replace(/[ \t]{2,}/g, " ").trim();

  // 双反斜杠命令（不含 array/cases 行分隔 \\）
  if (!/\\begin\{(?:array|cases)/.test(s) && /\\\\[a-zA-Z]+/.test(s)) {
    s = s.replace(/\\\\([a-zA-Z]+)/g, "\\$1");
  }

  return s;
}

/** 规范化从 Markdown 读出的 TeX */
export function normalizeTex(raw: string): string {
  let s = normalizeWordMathArtifacts(raw);
  s = fixBrokenLatex(s);
  s = s
    .replace(/＄/g, "$")
    .replace(/（/g, "(")
    .replace(/）/g, ")");
  // Word/TexVC 常见：\rm{\pi } → \mathrm{\pi }
  s = s.replace(/\\rm(?![a-zA-Z])/g, "\\mathrm");
  // {{x}} 多余花括号（未在全文清洗到的残留）
  s = s.replace(/\{\{([^{}]+)\}\}/g, "{$1}");
  // 分段函数 array 再归一一次（fix 后可能仍带 *）
  s = normalizeWordMathArtifacts(s);
  return s;
}

export function renderTexToHtml(tex: string, displayMode: boolean): string {
  const normalized = normalizeTex(tex);
  if (!normalized) return "";
  try {
    return katex.renderToString(normalized, {
      throwOnError: false,
      displayMode,
      strict: "ignore",
      trust: false,
      output: "html",
    });
  } catch {
    return `<code class="tex-fallback">${escapeHtml(normalized)}</code>`;
  }
}

/** Word/MathType 列格式 {*{20}{c}} → {c}；拆开的 lo+g → log */
export function normalizeWordMathArtifacts(input: string): string {
  let s = input;
  s = s.replace(/\{\*\{\d+\}\{([clmr])\}\}/gi, "{$1}");
  s = s.replace(/\{\*\{\d+\}\{([clmr])\}/gi, "{$1");
  // {{\rm{lo}}{{\rm{g}}_2} → \log_{2}
  s = s.replace(
    /\{\{\\rm\{lo\}\}\{\{\\rm\{g\}\}_(\{?[0-9n]+\}?)\}\}/g,
    "\\log_{$1}",
  );
  s = s.replace(
    /\{\\rm\{lo\}\}\s*\{\{\\rm\{g\}\}_(\{?[0-9n]+\}?)\}/g,
    "\\log_{$1}",
  );
  return s;
}

function looksLikeLatexBody(tex: string): boolean {
  if (
    /\\(?:begin|end|left|right|frac|dfrac|sqrt|mathrm|mathbf|rm|array|cases|log)/.test(
      tex,
    )
  ) {
    return true;
  }
  if (/\\\\/.test(tex) && /[{}^_]/.test(tex)) return true;
  return (tex.match(/\\[a-zA-Z]+/g) || []).length >= 2;
}

function isBadCrossLineDollarMatch(tex: string): boolean {
  if (/(?:^|\n)\s*[A-Da-d][.．、]/.test(tex)) return true;
  const cjk = (tex.match(/[\u4e00-\u9fff]/g) || []).length;
  return cjk > 8 && !looksLikeLatexBody(tex);
}

/**
 * 替换 $...$。同一行照常配对；含换行时仅当内部像 LaTeX（如 \begin{array}）才配对，
 * 避免「$\\nA. $公式$」把选项字母吃进公式。
 */
export function replaceInlineDollarMath(
  input: string,
  replacer: (tex: string) => string,
): string {
  let out = "";
  let i = 0;
  while (i < input.length) {
    if (input[i] === "$" && input[i + 1] === "$") {
      out += "$$";
      i += 2;
      continue;
    }
    if (input[i] === "$") {
      let found = -1;
      for (let j = i + 1; j < input.length && j - i < 8000; j++) {
        if (input[j] !== "$") continue;
        if (input[j + 1] === "$") {
          j++;
          continue;
        }
        const inner = input.slice(i + 1, j);
        if (!inner.includes("\n")) {
          found = j;
          break;
        }
        if (looksLikeLatexBody(inner) && !isBadCrossLineDollarMatch(inner)) {
          found = j;
          break;
        }
      }
      if (found > i) {
        out += replacer(input.slice(i + 1, found));
        i = found + 1;
        continue;
      }
    }
    out += input[i];
    i += 1;
  }
  return out;
}

function looksLikeBareLatex(text: string): boolean {
  return /\\(?:left|right|frac|dfrac|sqrt|sum|int|cdot|times|div|leq|geq|neq|in|subset|cup|cap|overline|begin|end|mathrm|mathbf|text|[a-zA-Z]+)|[\^_]\{/.test(
    text,
  );
}

/** 只清洗已有定界符内部，绝不在外层再包一层 $ */
function cleanExistingMathDelimiters(body: string): string {
  return body
    .replace(/\$([^$\n]+)\$/g, (_m, tex: string) => `$${fixBrokenLatex(tex)}$`)
    .replace(/\\\[([^\n[\]]{1,400})\\\]/g, (_m, tex: string) => `$${fixBrokenLatex(tex)}$`)
    .replace(/\\\(([^\n]{1,400})\\\)/g, (_m, tex: string) => `$${fixBrokenLatex(tex)}$`);
}

/**
 * 将选项 A./B./C./D. 后未加 $ 的裸 LaTeX 自动包上 $...$，并先做残片修复。
 * 仅处理同一行内的选项，避免最后一个选项贪婪吞掉后文（【答案】/下一题）。
 * 「向右平移$\frac{\pi}{4}$」这类中文+已有公式不得再包 $，否则会变成
 * `$向右平移$\frac{\pi}{4}$$`，美元符错配后 KaTeX 报 Can't use function '$'。
 */
export function wrapBareLatexAfterOptions(input: string): string {
  if (!input) return input;

  return input.replace(
    /(^|[\n\t ])([A-Da-d][.．、]\s*)([^\n]*?)(?=(?:[ \t]+[A-Da-d][.．、])|\n|$)/g,
    (full, pre: string, opt: string, rest: string) => {
      const body = rest.trim();
      if (!body) return full;
      const trailingWs = rest.match(/\s*$/)?.[0] ?? "";

      // 选项内任意位置已有 $ / \[ / \(：只清洗内部，禁止整段再包 $
      if (/\$|\\\(|\\\[/.test(body)) {
        return `${pre}${opt}${cleanExistingMathDelimiters(body)}${trailingWs}`;
      }

      // 纯数字/极短选项不是公式（如 D. 20）
      if (/^[A-Da-d\d\s.．、]+$/.test(body)) return full;
      if (!looksLikeBareLatex(body)) return full;
      // 含题干中文标记则不是选项公式
      if (/【|答案|解析|详解|分析/.test(body)) return full;

      // 中文说明 + 裸公式：只包裹公式部分
      const latexAt = body.search(
        /\\(?:left|right|frac|dfrac|sqrt|sum|int|cdot|times|mathrm|mathbf|rm|pi|lg|log|sin|cos|tan)/,
      );
      if (latexAt > 0) {
        const prefix = body.slice(0, latexAt);
        const latex = fixBrokenLatex(body.slice(latexAt));
        return `${pre}${opt}${prefix}$${latex}$${trailingWs}`;
      }

      const cleaned = fixBrokenLatex(body);
      return `${pre}${opt}$${cleaned}$${trailingWs}`;
    },
  );
}


/**
 * 把文本中的 LaTeX 分隔符替换为 KaTeX HTML。
 * 分段公式等可跨行的 $...$ 仅在内部像 LaTeX 时才配对。
 */
export function replaceLatexWithKatexHtml(input: string): string {
  if (!input) return input;

  let s = unescapeMarkdownLatexArtifacts(input);
  s = normalizeWordMathArtifacts(s);
  s = wrapBareLatexAfterOptions(s);

  // 先处理 display：$$...$$ 与 \[...\]（可多行）
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_m, tex: string) =>
    renderTexToHtml(tex, true),
  );
  s = s.replace(/\\\[([\s\S]+?)\\\]/g, (_m, tex: string) =>
    renderTexToHtml(tex, true),
  );

  s = s.replace(/\\\(([\s\S]+?)\\\)/g, (_m, tex: string) =>
    renderTexToHtml(tex, false),
  );
  s = replaceInlineDollarMath(s, (tex) => renderTexToHtml(tex, false));

  // 去掉配对失败留下的孤立 $
  s = s.replace(/(^|[\s（）()])\$(?=[\s）)]|$)/gm, "$1");

  return s;
}

/**
 * 导入前整段清洗：转义还原 + Word array 列格式 + 选项后裸公式包裹 + TexVC 归一。
 */
export function prepareMarkdownMath(input: string): string {
  let s = unescapeMarkdownLatexArtifacts(input);
  s = normalizeWordMathArtifacts(s);
  // TexVC / MediaWiki：{{x}^{2}} → {x}^{2}
  s = s.replace(/\{\{([^{}]+)\}\}/g, "{$1}");
  // 相邻 \]\[ 先拆开，避免转成 $...$$...$ 粘成 display
  s = s.replace(/\\\]\s*\\\[/g, "\\] \\[");
  // 行内误用 \[...\]（无换行、较短）改为 $...$
  s = s.replace(/\\\[([^\n[\]]{1,120})\\\]/g, (_m, tex: string) => `$${tex}$`);
  s = wrapBareLatexAfterOptions(s);
  return s;
}
