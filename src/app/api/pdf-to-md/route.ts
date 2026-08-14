import { spawn } from "node:child_process";
import {
  mkdtemp,
  writeFile,
  rm,
  mkdir,
  readdir,
  readFile,
  stat,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_FREE_BYTES = 10 * 1024 * 1024;

async function listMarkdownFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listMarkdownFiles(full)));
      continue;
    }
    if (entry.isFile() && /\.md$/i.test(entry.name) && !entry.name.startsWith(".")) {
      files.push(full);
    }
  }
  return files;
}

function runProcess(
  command: string,
  args: string[],
  opts?: { cwd?: string },
): Promise<{ code: number; out: string; err: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: opts?.cwd,
      env: {
        ...process.env,
        PYTHONIOENCODING: "utf-8",
        PYTHONUTF8: "1",
      },
      windowsHide: true,
    });
    let out = "";
    let err = "";
    child.stdout.on("data", (chunk: Buffer) => {
      out += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk: Buffer) => {
      err += chunk.toString("utf8");
    });
    child.on("error", reject);
    child.on("close", (code) => {
      resolve({ code: code ?? 1, out, err });
    });
  });
}

/** 优先读磁盘上的 UTF-8 .md，避免 Windows 控制台 stdout 编码把中文弄成乱码 */
async function runMineruWriteUtf8(
  script: string,
  pdfPath: string,
  outDir: string,
): Promise<string> {
  const { code, out, err } = await runProcess("python", [
    script,
    pdfPath,
    "--output",
    outDir,
    "--api",
    "agent",
    "--lang",
    "ch",
    "--ocr",
    "--quiet",
  ]);

  const mdFiles = await listMarkdownFiles(outDir);
  if (mdFiles.length === 0) {
    throw new Error(
      (err || out || `mineru 退出码 ${code}，未生成 Markdown 文件`).trim().slice(0, 800),
    );
  }

  let best = mdFiles[0]!;
  let bestSize = 0;
  for (const f of mdFiles) {
    const size = (await stat(f)).size;
    if (size >= bestSize) {
      best = f;
      bestSize = size;
    }
  }

  const markdown = await readFile(best, "utf8");
  const text = markdown.replace(/^\uFEFF/, "").trim();
  if (!text) {
    throw new Error("生成的 Markdown 为空");
  }
  return text;
}

/** 把 PDF 内嵌图填回 MinerU 的 <!-- image --> 占位 */
async function embedPdfImages(
  pdfPath: string,
  markdown: string,
  tmpDir: string,
): Promise<{ markdown: string; embedded: number }> {
  if (!/<!--\s*image\s*-->/i.test(markdown)) {
    return { markdown, embedded: 0 };
  }

  const mdPath = path.join(tmpDir, "body.md");
  const outPath = path.join(tmpDir, "body-embedded.md");
  await writeFile(mdPath, markdown, "utf8");

  const embedScript = path.join(
    process.cwd(),
    "scripts",
    "embed_pdf_images.py",
  );

  const { code, out, err } = await runProcess("python", [
    embedScript,
    pdfPath,
    mdPath,
    outPath,
  ]);

  if (code !== 0) {
    // 配图失败不阻断正文
    console.warn("[pdf-to-md] embed images failed:", err || out);
    return { markdown, embedded: 0 };
  }

  const next = await readFile(outPath, "utf8");
  const embedded = (next.match(/data:image\//g) || []).length;
  return { markdown: next, embedded };
}

/**
 * 轻量清洗 MinerU 输出，减少信息在预览阶段被误拆/漏显。
 */
function normalizeMineruMarkdown(text: string): string {
  let s = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  // 全角题号点统一，便于拆题
  s = s.replace(/(^|\n)(\d+)\s*[．]\s*/g, "$1$2. ");
  // MinerU 常见：{ \frac → {\frac（只压命令前空白，避免破坏 \left\{）
  s = s.replace(/\{\s+(\\[a-zA-Z]+)/g, "{$1");
  return s.trim();
}

function looksLikeMojibake(text: string): boolean {
  const bad = (text.match(/Ã.|Â.|å.|æ.|ø.|ð.|�/g) || []).length;
  const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  return bad > 20 && cjk < bad;
}

function tryFixMojibake(text: string): string {
  if (!looksLikeMojibake(text)) return text;
  try {
    const repaired = Buffer.from(text, "latin1").toString("utf8");
    if (
      (repaired.match(/[\u4e00-\u9fff]/g) || []).length >
      (text.match(/[\u4e00-\u9fff]/g) || []).length
    ) {
      return repaired;
    }
  } catch {
    /* ignore */
  }
  return text;
}

export async function POST(request: Request) {
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "请上传 PDF 文件" }, { status: 400 });
  }

  const originalName = file.name || "upload.pdf";
  if (!/\.pdf$/i.test(originalName)) {
    return Response.json({ error: "仅支持 .pdf 文件" }, { status: 400 });
  }
  if (file.size <= 0) {
    return Response.json({ error: "文件为空" }, { status: 400 });
  }
  if (file.size > MAX_FREE_BYTES) {
    return Response.json(
      {
        error:
          "免费 Agent API 建议 PDF ≤ 10MB。更大文件请申请免费 MINERU_TOKEN 后使用 Standard API，或改用本地官方 MinerU/marker。",
      },
      { status: 400 },
    );
  }

  const script = path.join(
    process.cwd(),
    ".cursor",
    "skills",
    "mineru",
    "scripts",
    "mineru.py",
  );

  const tmp = await mkdtemp(path.join(os.tmpdir(), "gaokao-mineru-"));
  const safeName = originalName.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_");
  const pdfPath = path.join(tmp, safeName);
  const outDir = path.join(tmp, "out");

  try {
    await mkdir(outDir, { recursive: true });
    await writeFile(pdfPath, Buffer.from(await file.arrayBuffer()));

    let markdown = await runMineruWriteUtf8(script, pdfPath, outDir);
    markdown = tryFixMojibake(markdown);
    markdown = normalizeMineruMarkdown(markdown);

    const embedded = await embedPdfImages(pdfPath, markdown, tmp);
    markdown = embedded.markdown;

    const fileName = safeName.replace(/\.pdf$/i, "") + ".md";
    const tips = [
      "已通过 MinerU 免费 Agent API 转换（UTF-8 + OCR）。",
    ];
    if (embedded.embedded > 0) {
      tips.push(`已从 PDF 回填 ${embedded.embedded} 张配图。`);
    }

    return Response.json({
      markdown,
      fileName,
      engine: "mineru-agent-api-free",
      tip: tips.join(" "),
    });
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "PDF 转换失败，请稍后重试";
    return Response.json({ error: message }, { status: 500 });
  } finally {
    await rm(tmp, { recursive: true, force: true }).catch(() => undefined);
  }
}
