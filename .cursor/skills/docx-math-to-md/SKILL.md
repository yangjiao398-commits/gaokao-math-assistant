---
name: docx-math-to-md
description: >-
  Convert math-heavy Word (.docx) exam papers to Markdown with LaTeX formulas
  and extracted images. Use when the user asks to convert Word/docx to Markdown,
  fix OMML math in Word exports, batch-convert 试卷 docx, or prepare Markdown
  for the /bank importer.
---

# Docx (数学公式) → Markdown

本仓库定制流水线，优先于通用 markitdown / mammoth 直转。

## 何时使用

- 用户提供 `.docx` 路径或目录，要求转成 Markdown
- 公式乱码、`\left{`、选项后裸 LaTeX、`</span>` 残片等问题
- 准备上传到题库 `/bank`

## 转换命令（必须执行）

在项目根目录运行：

```bash
npx tsx scripts/convert-docx-to-md.ts "<file-or-dir>" --out "<output-dir>"
```

- 输入可以是单个 `.docx` 或含多个 docx 的目录
- 默认输出到输入文件所在目录；目录批量转换默认写到该目录
- 产物：
  - `<name>.md`
  - `image/*`（Markdown 内相对路径 `image/...`，便于题库选文件夹上传）

Windows 路径含中文时，用引号包住路径；PowerShell 勿用 `&&`，改用 `;`。

## 流水线说明

1. **OMML → LaTeX**：改写 `word/document.xml`（`src/lib/omml-to-latex.ts`）
2. **mammoth → HTML**：提取正文与图片
3. **turndown → MD**：保护 `$...$`，还原 `1\.` / `A\.`
4. **公式修复**：`wrapBareLatexAfterOptions` / `fixBrokenLatex`（`src/lib/latex-to-html.ts`）
5. **图片落地**：CLI 写到 `image/`，浏览器按钮仍用 data URL

核心实现：`src/lib/docx-to-markdown.ts`  
CLI：`scripts/convert-docx-to-md.ts`

## Agent 工作流

复制并勾选：

```
- [ ] 确认 .docx 路径存在（跳过 ~$ 临时文件）
- [ ] 运行 convert-docx-to-md.ts，指定 --out
- [ ] 抽查 MD：题号、A/B/C/D 选项、`$...$` 公式、`image/` 引用
- [ ] 告知用户：到 /bank 上传 .md + image 文件夹入库
```

若公式仍差：

1. 先看 MD 里是「裸 `\frac`」还是「已有 `$` 但 KaTeX 失败」
2. 修 `src/lib/latex-to-html.ts` 的 `fixBrokenLatex` / `wrapBareLatexAfterOptions`
3. 必要时补 `src/lib/omml-to-latex.ts` 的 OMML 分支
4. 重新跑 CLI（不要只改已入库的 HTML）

## 可选对照：eqword2llm

公式极多且本流水线漏转时，可对照：

```bash
pip install eqword2llm
eqword2llm "paper.docx" -o "paper.eqword.md" --no-equation-numbers
```

注意：eqword2llm **不导出图片**。以本仓库 CLI 为主；eqword 仅作公式对照，不要默认替换主流程。

## 常见坑：公式是图片不是 OMML

许多「解析版」试卷公式是 **MathType → WMF/EMF**，不是 OMML：

- CLI 默认把图片 **嵌入 data URL** 到 `.md`，题库只上传单个 md 即可显示公式图
- 同时仍写出 `image/0.png`… 便于核对；相对路径卷请用「选择试卷文件夹」
- Windows 下 WMF/EMF 会画到**白底 PNG**，减少黑块看不见的问题

检查源文件：

```bash
npx tsx scripts/inspect-docx-math.mjs "paper.docx"
```

`oMath: 0` 且大量 `.wmf` → 走矢量图转 PNG 路径。

## 题库衔接

1. 打开 http://localhost:3000/bank
2. 上传生成的 `.md`，并同时选中 `image/` 内图片（或整个输出文件夹）
3. 预览无误后再入库；已入库题需重新导入才会更新 `stemHtml`
