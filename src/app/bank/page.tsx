"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Chip, EmptyState, SectionTitle } from "@/components/ui";
import { RichContent } from "@/components/RichContent";
import {
  convertDocxToMarkdown,
  downloadMarkdownFile,
} from "@/lib/docx-to-markdown";
import {
  inspectDocxMathFormats,
  type DocxMathInspectResult,
} from "@/lib/docx-math-inspect";
import {
  parseMarkdownFiles,
  isMarkdownFileName,
} from "@/lib/markdown-paper-parser";
import {
  deleteImportedPaper,
  listImportedPapers,
  saveImportedPaper,
} from "@/lib/imported-bank";
import type { ImportedPaper, ImportedQuestion } from "@/lib/types";

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function isMarkdownFile(file: File): boolean {
  return (
    isMarkdownFileName(file.name) ||
    file.type === "text/markdown" ||
    file.type === "text/x-markdown"
  );
}

function isDocxFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return (
    name.endsWith(".docx") ||
    file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  );
}

function QuestionCard({ q }: { q: ImportedQuestion }) {
  return (
    <article className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4 shadow-[var(--shadow)]">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Chip tone="brand">第 {q.index} 题</Chip>
        {q.answerHtml ? <Chip tone="ok">含答案</Chip> : <Chip tone="warn">缺答案</Chip>}
        {q.analysisHtml ? <Chip>含分析</Chip> : null}
        {q.detailHtml ? <Chip>含详解</Chip> : null}
      </div>

      <h3 className="mb-2 text-sm font-medium text-[var(--muted)]">题干</h3>
      <RichContent html={q.stemHtml} />

      {q.answerHtml ? (
        <div className="mt-4 rounded-xl bg-[var(--chip)]/60 p-3">
          <h4 className="mb-1 text-sm font-medium text-[var(--brand)]">【答案】</h4>
          <RichContent html={q.answerHtml} />
        </div>
      ) : null}

      {q.analysisHtml ? (
        <div className="mt-3 rounded-xl border border-[var(--line)] p-3">
          <h4 className="mb-1 text-sm font-medium text-[var(--ink)]">【分析】</h4>
          <RichContent html={q.analysisHtml} />
        </div>
      ) : null}

      {q.detailHtml ? (
        <div className="mt-3 rounded-xl border border-dashed border-[var(--line)] p-3">
          <h4 className="mb-1 text-sm font-medium text-[var(--ink)]">【详解】</h4>
          <RichContent html={q.detailHtml} />
        </div>
      ) : null}
    </article>
  );
}

function isPdfFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return name.endsWith(".pdf") || file.type === "application/pdf";
}

export default function BankPage() {
  const wordInputRef = useRef<HTMLInputElement>(null);
  const wordInspectInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const mdInputRef = useRef<HTMLInputElement>(null);
  const mdFolderInputRef = useRef<HTMLInputElement>(null);

  const [converting, setConverting] = useState(false);
  const [convertingPdf, setConvertingPdf] = useState(false);
  const [inspectingMath, setInspectingMath] = useState(false);
  const [mathInspect, setMathInspect] = useState<DocxMathInspectResult | null>(
    null,
  );
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notices, setNotices] = useState<
    Array<{ level: "ok" | "tip" | "warn"; text: string }>
  >([]);
  const [fileName, setFileName] = useState<string>("");
  const [convertedMdName, setConvertedMdName] = useState<string>("");
  const [preview, setPreview] = useState<ImportedQuestion[]>([]);
  const [savedPapers, setSavedPapers] = useState<ImportedPaper[]>([]);
  const [viewingId, setViewingId] = useState<string | null>(null);

  const refreshSaved = useCallback(async () => {
    try {
      const list = await listImportedPapers();
      setSavedPapers(list);
    } catch {
      // IndexedDB 不可用时忽略
    }
  }, []);

  useEffect(() => {
    void refreshSaved();
  }, [refreshSaved]);

  async function onWordSelected(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    if (!isDocxFile(file)) {
      setError("请选择 .docx 格式的 Word 文件（旧版 .doc 请先在 Word 中另存为 .docx）");
      return;
    }

    setError(null);
    setNotices([]);
    setConverting(true);
    setConvertedMdName("");

    try {
      const result = await convertDocxToMarkdown(file);
      downloadMarkdownFile(result.markdown, result.fileName);
      setConvertedMdName(result.fileName);

      const tips: Array<{ level: "ok" | "tip" | "warn"; text: string }> = [
        {
          level: "ok",
          text: `已将 Word 转换为 Markdown，并开始下载：${result.fileName}`,
        },
      ];
      if (result.mathConverted > 0) {
        tips.push({
          level: "ok",
          text: `其中转换了 ${result.mathConverted} 处公式为 LaTeX。`,
        });
      }
      if (result.imageCount > 0) {
        tips.push({
          level: "ok",
          text: `已嵌入 ${result.imageCount} 张图片（data URL），上传该 md 即可显示配图。`,
        });
      }
      for (const w of result.warnings) {
        tips.push({ level: "tip", text: w });
      }
      tips.push({
        level: "tip",
        text: "请使用下方「上传 Markdown」按钮选择刚下载的 .md 文件以预览题目。",
      });
      setNotices(tips);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Word 转换失败，请换一份 .docx 重试");
    } finally {
      setConverting(false);
      if (wordInputRef.current) wordInputRef.current.value = "";
    }
  }

  async function onWordInspectSelected(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    if (!isDocxFile(file)) {
      setError("请选择 .docx 格式的 Word 文件（旧版 .doc 请先另存为 .docx）");
      return;
    }

    setError(null);
    setNotices([]);
    setInspectingMath(true);
    setMathInspect(null);

    try {
      const result = await inspectDocxMathFormats(file);
      setMathInspect(result);
      setNotices([
        {
          level: "ok",
          text: `已完成公式格式分析：${result.fileName}`,
        },
        {
          level: "tip",
          text: result.summary,
        },
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "公式格式分析失败");
      setMathInspect(null);
    } finally {
      setInspectingMath(false);
      if (wordInspectInputRef.current) wordInspectInputRef.current.value = "";
    }
  }

  async function onPdfSelected(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    if (!isPdfFile(file)) {
      setError("请选择 .pdf 文件");
      return;
    }

    setError(null);
    setNotices([]);
    setConvertingPdf(true);
    setConvertedMdName("");

    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/pdf-to-md", {
        method: "POST",
        body,
      });
      const data = (await res.json()) as {
        markdown?: string;
        fileName?: string;
        tip?: string;
        error?: string;
      };
      if (!res.ok || !data.markdown || !data.fileName) {
        throw new Error(data.error || "PDF 转换失败");
      }

      downloadMarkdownFile(data.markdown, data.fileName);
      setConvertedMdName(data.fileName);

      // 直接预览
      const mdFile = new File([data.markdown], data.fileName, {
        type: "text/markdown;charset=utf-8",
      });
      setFileName(data.fileName);
      setViewingId(null);
      setParsing(true);
      const parsed = await parseMarkdownFiles([mdFile]);
      setPreview(parsed.questions);
      setNotices([
        {
          level: "ok",
          text: data.tip || `已将 PDF 转为 Markdown：${data.fileName}`,
        },
        {
          level: "ok",
          text: `已开始下载 ${data.fileName}，并尝试解析预览。`,
        },
        ...parsed.notices,
      ]);
      if (parsed.questions.length === 0) {
        setError("PDF 已转换，但未能按题号解析出题目，请检查 Markdown 结构。");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "PDF 转换失败");
      setPreview([]);
    } finally {
      setConvertingPdf(false);
      setParsing(false);
      if (pdfInputRef.current) pdfInputRef.current.value = "";
    }
  }

  async function onMarkdownSelected(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    const hasMd = files.some((f) => isMarkdownFile(f));
    if (!hasMd) {
      setError("请选择 Markdown 文件（.md）。若配图在 image/ 目录，请用「选择试卷文件夹」。");
      return;
    }

    const mdFile = files.find((f) => isMarkdownFile(f))!;
    setError(null);
    setNotices([]);
    setParsing(true);
    setViewingId(null);
    setFileName(mdFile.name);
    setPreview([]);

    try {
      const result = await parseMarkdownFiles(files);
      setNotices(result.notices);
      setPreview(result.questions);
      if (result.questions.length === 0) {
        setError("未能解析出题目，请检查题号与【答案】【分析】【详解】标记。");
      }
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "解析失败，请检查 Markdown 文件编码（建议 UTF-8）",
      );
      setPreview([]);
    } finally {
      setParsing(false);
      if (mdInputRef.current) mdInputRef.current.value = "";
      if (mdFolderInputRef.current) mdFolderInputRef.current.value = "";
    }
  }

  async function onLoadSampleMarkdown(
    url: string,
    displayName: string,
    tip: string,
  ) {
    setError(null);
    setNotices([]);
    setParsing(true);
    setViewingId(null);
    setFileName(displayName);
    setPreview([]);

    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`样例加载失败（HTTP ${res.status}）`);
      }
      const text = await res.text();
      const file = new File([text], displayName, {
        type: "text/markdown;charset=utf-8",
      });
      const result = await parseMarkdownFiles([file]);
      setNotices([{ level: "ok", text: tip }, ...result.notices]);
      setPreview(result.questions);
      if (result.questions.length === 0) {
        setError("样例未能解析出题目。");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "样例加载失败");
      setPreview([]);
    } finally {
      setParsing(false);
    }
  }

  async function onLoadEqwordSample() {
    await onLoadSampleMarkdown(
      "/samples/eqword-texvc.md",
      "eqword-TexVC试跑.md",
      "已加载 eqword2llm 试跑样例（TexVC 公式版）。",
    );
  }

  async function onLoadMathTypeSample() {
    await onLoadSampleMarkdown(
      "/samples/mathtype-ole.md",
      "mathtype-OLE试跑.md",
      "已加载 MathType OLE 转换样例（公式为嵌入 PNG）。",
    );
  }

  async function onSave() {
    if (preview.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      const paper: ImportedPaper = {
        id: uid("paper"),
        fileName: fileName || "未命名试卷",
        importedAt: new Date().toISOString(),
        questions: preview,
      };
      await saveImportedPaper(paper);
      await refreshSaved();
      setViewingId(paper.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存失败（可能是图片过大）");
    } finally {
      setSaving(false);
    }
  }

  async function onOpenSaved(id: string) {
    const paper = savedPapers.find((p) => p.id === id);
    if (!paper) return;
    setViewingId(id);
    setFileName(paper.fileName);
    setPreview(paper.questions);
    setNotices([{ level: "ok", text: `已打开入库试卷：${paper.questions.length} 题` }]);
    setError(null);
  }

  async function onDeleteSaved(id: string) {
    await deleteImportedPaper(id);
    if (viewingId === id) {
      setViewingId(null);
      setPreview([]);
      setFileName("");
    }
    await refreshSaved();
  }

  return (
    <div className="space-y-6">
      <SectionTitle
        title="题库管理"
        desc="Word / PDF 转 Markdown 后上传预览；PDF 走 MinerU 免费 Agent API（无需付费）。"
      />

      <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4 shadow-[var(--shadow)]">
        <h3 className="text-sm font-medium text-[var(--ink)]">操作步骤</h3>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs leading-6 text-[var(--muted)]">
          <li>
            Word：转 Markdown 下载；或 PDF：用 MinerU 免费云端解析（建议 ≤10MB）。
          </li>
          <li>
            上传生成的 <code>.md</code>（PDF 转换成功后会自动尝试预览）。
          </li>
          <li>按题号预览题干、答案、分析、详解，可保存到本机题库。</li>
        </ol>

        <div className="mt-4 grid gap-3 lg:grid-cols-3">
          {/* 步骤 1：Word → MD */}
          <div className="rounded-xl border border-[var(--line)] bg-[var(--chip)]/40 p-4">
            <div className="text-sm font-medium text-[var(--ink)]">
              ① Word 转 Markdown
            </div>
            <p className="mt-1 text-xs text-[var(--muted)]">
              仅支持 .docx。可转 Markdown，或先分析公式是 OMML / MathType / 图片等。
            </p>
            <input
              ref={wordInputRef}
              type="file"
              accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              disabled={converting || convertingPdf || parsing || inspectingMath}
              onChange={(e) => void onWordSelected(e.target.files)}
            />
            <button
              type="button"
              disabled={converting || convertingPdf || parsing || inspectingMath}
              onClick={() => wordInputRef.current?.click()}
              className="mt-3 rounded-lg bg-[var(--brand)] px-4 py-2 text-sm text-white disabled:opacity-60"
            >
              {converting ? "正在转换…" : "选择 Word 并转换为 Markdown"}
            </button>
            <input
              ref={wordInspectInputRef}
              type="file"
              accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              disabled={converting || convertingPdf || parsing || inspectingMath}
              onChange={(e) => void onWordInspectSelected(e.target.files)}
            />
            <button
              type="button"
              disabled={converting || convertingPdf || parsing || inspectingMath}
              onClick={() => wordInspectInputRef.current?.click()}
              className="mt-2 w-full rounded-lg border border-[var(--brand)] bg-white px-4 py-2 text-sm text-[var(--brand)] disabled:opacity-60"
            >
              {inspectingMath ? "正在分析公式格式…" : "分析 Word 公式格式"}
            </button>
            {convertedMdName ? (
              <p className="mt-2 text-xs text-[#1F7A4D]">
                已生成并下载：{convertedMdName}
              </p>
            ) : null}
          </div>

          {/* PDF → MD via MinerU */}
          <div className="rounded-xl border border-[var(--line)] bg-[var(--chip)]/40 p-4">
            <div className="text-sm font-medium text-[var(--ink)]">
              ①′ PDF 转 Markdown（MinerU）
            </div>
            <p className="mt-1 text-xs text-[var(--muted)]">
              免费 Agent API，无需付费；文件会短暂上传 MinerU
              云端。建议 ≤10MB。Skill 的 local
              模式不是完整公式引擎。
            </p>
            <input
              ref={pdfInputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              disabled={converting || convertingPdf || parsing}
              onChange={(e) => void onPdfSelected(e.target.files)}
            />
            <button
              type="button"
              disabled={converting || convertingPdf || parsing}
              onClick={() => pdfInputRef.current?.click()}
              className="mt-3 rounded-lg bg-[var(--brand)] px-4 py-2 text-sm text-white disabled:opacity-60"
            >
              {convertingPdf ? "正在解析 PDF…" : "选择 PDF 并转换为 Markdown"}
            </button>
          </div>

          {/* 步骤 2：上传 MD */}
          <div className="rounded-xl border border-[var(--line)] bg-[var(--chip)]/40 p-4">
            <div className="text-sm font-medium text-[var(--ink)]">
              ② 上传 Markdown 显示题目
            </div>
            <p className="mt-1 text-xs text-[var(--muted)]">
              含 image/ 配图的试卷请优先用「选择试卷文件夹」。CLI
              新转换的 .md 已内嵌公式图，可直接上传单个 .md。
            </p>
            <input
              ref={mdInputRef}
              type="file"
              accept=".md,.markdown,.mdown,text/markdown,text/plain"
              className="hidden"
              disabled={converting || convertingPdf || parsing}
              onChange={(e) => void onMarkdownSelected(e.target.files)}
            />
            <input
              ref={mdFolderInputRef}
              type="file"
              multiple
              className="hidden"
              disabled={converting || convertingPdf || parsing}
              {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
              onChange={(e) => void onMarkdownSelected(e.target.files)}
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={converting || convertingPdf || parsing}
                onClick={() => mdInputRef.current?.click()}
                className="rounded-lg bg-[var(--brand)] px-4 py-2 text-sm text-white disabled:opacity-60"
              >
                {parsing ? "正在解析…" : "上传 Markdown 并显示题目"}
              </button>
              <button
                type="button"
                disabled={converting || convertingPdf || parsing}
                onClick={() => mdFolderInputRef.current?.click()}
                className="rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-sm text-[var(--ink)] disabled:opacity-60"
              >
                选择试卷文件夹
              </button>
              <button
                type="button"
                disabled={converting || convertingPdf || parsing}
                onClick={() => void onLoadEqwordSample()}
                className="rounded-lg border border-[var(--brand)] bg-white px-3 py-2 text-sm text-[var(--brand)] disabled:opacity-60"
              >
                {parsing ? "正在解析…" : "预览 eqword TexVC 样例"}
              </button>
              <button
                type="button"
                disabled={converting || convertingPdf || parsing}
                onClick={() => void onLoadMathTypeSample()}
                className="rounded-lg border border-[var(--brand)] bg-white px-3 py-2 text-sm text-[var(--brand)] disabled:opacity-60"
              >
                {parsing ? "正在解析…" : "预览 MathType OLE 样例"}
              </button>
            </div>
          </div>
        </div>

        <details className="mt-4 rounded-xl bg-[var(--chip)]/70 px-3 py-2 text-xs text-[var(--muted)]">
          <summary className="cursor-pointer font-medium text-[var(--ink)]">
            Markdown 题目格式说明
          </summary>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-white/70 p-3 leading-6">
{`1. 题干（可含 $公式$ 与图片）
【答案】……
【分析】……
【详解】……

2. 下一题……
【答案】……
【分析】……
【详解】……`}
          </pre>
        </details>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {converting ? <Chip tone="brand">Word 转换中…</Chip> : null}
          {inspectingMath ? <Chip tone="brand">公式格式分析中…</Chip> : null}
          {parsing ? <Chip tone="brand">Markdown 解析中…</Chip> : null}
          {fileName ? <Chip>当前：{fileName}</Chip> : null}
          {preview.length > 0 ? <Chip tone="ok">识别到 {preview.length} 题</Chip> : null}
          {preview.length > 0 ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void onSave()}
              className="rounded-lg bg-[var(--brand)] px-3 py-1.5 text-sm text-white disabled:opacity-60"
            >
              {saving ? "保存中…" : "保存到本机题库"}
            </button>
          ) : null}
        </div>

        {error ? (
          <p className="mt-3 text-sm text-[#B85C38]">{error}</p>
        ) : null}
        {notices.length > 0 ? (
          <ul className="mt-3 space-y-1.5 text-xs">
            {notices.map((n, i) => (
              <li
                key={i}
                className={
                  n.level === "ok"
                    ? "text-[#1F7A4D]"
                    : n.level === "warn"
                      ? "text-[#B85C38]"
                      : "text-[var(--muted)]"
                }
              >
                {n.level === "ok" ? "✓ " : n.level === "warn" ? "! " : "· "}
                {n.text}
              </li>
            ))}
          </ul>
        ) : null}

        {mathInspect ? (
          <div className="mt-4 rounded-xl border border-[var(--line)] bg-white/80 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-medium text-[var(--ink)]">
                  Word 公式格式分析
                </h3>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {mathInspect.fileName} ·{" "}
                  {(mathInspect.fileSize / 1024).toFixed(1)} KB
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMathInspect(null)}
                className="text-xs text-[var(--muted)] underline"
              >
                关闭
              </button>
            </div>

            <p className="mt-3 text-sm text-[var(--ink)]">{mathInspect.summary}</p>
            <p className="mt-2 rounded-lg bg-[var(--brand-soft)] px-3 py-2 text-xs leading-6 text-[var(--ink)]">
              <span className="font-medium text-[var(--brand)]">建议：</span>
              {mathInspect.recommendation}
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              {mathInspect.buckets.map((b) => (
                <Chip key={b.kind} tone={b.count > 0 ? "ok" : "warn"}>
                  {b.label} × {b.count}
                </Chip>
              ))}
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {mathInspect.buckets.map((b) => (
                <div
                  key={`detail-${b.kind}`}
                  className="rounded-lg border border-[var(--line)] p-3"
                >
                  <div className="text-sm font-medium text-[var(--ink)]">
                    {b.label}
                    <span className="ml-2 text-xs font-normal text-[var(--muted)]">
                      {b.count}
                    </span>
                  </div>
                  <ul className="mt-2 space-y-1 text-xs text-[var(--muted)]">
                    {b.evidence.map((line, i) => (
                      <li key={i}>· {line}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <details className="mt-3 text-xs text-[var(--muted)]">
              <summary className="cursor-pointer text-[var(--ink)]">
                原始计数 / 媒体文件
              </summary>
              <pre className="mt-2 overflow-x-auto rounded-lg bg-[var(--chip)] p-3 leading-5">
                {JSON.stringify(
                  {
                    primaryFormat: mathInspect.primaryFormat,
                    rawCounts: mathInspect.rawCounts,
                    media: mathInspect.media,
                    embeddings: mathInspect.embeddings,
                  },
                  null,
                  2,
                )}
              </pre>
            </details>
          </div>
        ) : null}
      </div>

      {savedPapers.length > 0 ? (
        <section>
          <h3 className="mb-2 text-sm font-medium text-[var(--ink)]">已入库试卷</h3>
          <div className="space-y-2">
            {savedPapers.map((p) => (
              <div
                key={p.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                  viewingId === p.id
                    ? "border-[var(--brand)] bg-[var(--brand-soft)]"
                    : "border-[var(--line)] bg-[var(--panel)]"
                }`}
              >
                <button
                  type="button"
                  className="text-left text-sm hover:underline"
                  onClick={() => void onOpenSaved(p.id)}
                >
                  {p.fileName}
                  <span className="ml-2 text-xs text-[var(--muted)]">
                    {p.questions.length} 题 · {new Date(p.importedAt).toLocaleString()}
                  </span>
                </button>
                <button
                  type="button"
                  className="text-xs text-[#B85C38] hover:underline"
                  onClick={() => void onDeleteSaved(p.id)}
                >
                  删除
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-4">
        <h3 className="text-sm font-medium text-[var(--ink)]">
          题目预览（按题号顺序）
        </h3>
        {preview.length === 0 ? (
          <EmptyState text="请先转换或上传 Markdown，题目将按 1、2、3… 顺序显示在这里。" />
        ) : (
          preview.map((q) => <QuestionCard key={q.id} q={q} />)
        )}
      </section>
    </div>
  );
}
