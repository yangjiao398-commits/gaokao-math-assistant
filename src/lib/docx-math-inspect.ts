import JSZip from "jszip";

export type MathFormatKind =
  | "omml"
  | "mathtype_ole"
  | "equation_ole"
  | "other_ole"
  | "wmf_emf"
  | "raster_image"
  | "latex_text"
  | "texvc_text"
  | "unknown";

export interface MathFormatBucket {
  kind: MathFormatKind;
  label: string;
  count: number;
  evidence: string[];
}

export interface DocxMathInspectResult {
  fileName: string;
  fileSize: number;
  summary: string;
  primaryFormat: MathFormatKind;
  recommendation: string;
  buckets: MathFormatBucket[];
  media: {
    total: number;
    byExt: Record<string, number>;
    sample: string[];
  };
  embeddings: {
    total: number;
    sample: string[];
  };
  rawCounts: {
    oMath: number;
    oMathPara: number;
    oleObject: number;
    mathTypeProgId: number;
    equationProgId: number;
    vmlImageData: number;
    drawings: number;
    dollarInline: number;
    displayLatex: number;
    texvcDoubleBrace: number;
  };
}

function countMatches(text: string, re: RegExp): number {
  const flags = re.flags.includes("g") ? re.flags : `${re.flags}g`;
  return (text.match(new RegExp(re.source, flags)) || []).length;
}

function extOf(path: string): string {
  const m = path.toLowerCase().match(/\.([a-z0-9]+)$/);
  return m?.[1] || "unknown";
}

function pushEvidence(bucket: MathFormatBucket, line: string, limit = 6) {
  if (bucket.evidence.length < limit) bucket.evidence.push(line);
}

/**
 * 分析 .docx 内数学公式的存储格式（OMML / MathType OLE / 矢量图 / 纯文本 LaTeX 等）。
 */
export async function inspectDocxMathFormats(
  input: ArrayBuffer | File,
  fileNameHint?: string,
): Promise<DocxMathInspectResult> {
  const fileName =
    input instanceof File
      ? input.name
      : fileNameHint || "document.docx";
  const fileSize = input instanceof File ? input.size : input.byteLength;
  const buf = input instanceof File ? await input.arrayBuffer() : input;

  const zip = await JSZip.loadAsync(buf);
  const names = Object.keys(zip.files);

  const docEntry = zip.file("word/document.xml");
  if (!docEntry) {
    throw new Error("不是有效的 .docx（缺少 word/document.xml）");
  }
  const xml = await docEntry.async("string");

  // 额外扫描脚注/尾注中的公式
  let extraXml = "";
  for (const extra of ["word/footnotes.xml", "word/endnotes.xml", "word/header1.xml"]) {
    const f = zip.file(extra);
    if (f) extraXml += await f.async("string");
  }
  const allXml = xml + extraXml;

  const mediaPaths = names.filter((n) => n.startsWith("word/media/") && !n.endsWith("/"));
  const embedPaths = names.filter(
    (n) => n.startsWith("word/embeddings/") && !n.endsWith("/"),
  );

  const byExt: Record<string, number> = {};
  for (const p of mediaPaths) {
    const e = extOf(p);
    byExt[e] = (byExt[e] || 0) + 1;
  }

  const oMath = countMatches(allXml, /<m:oMath[\s>]/g);
  const oMathPara = countMatches(allXml, /<m:oMathPara[\s>]/g);
  const oleObject = countMatches(allXml, /<o:OLEObject\b|<w:object\b/gi);
  const mathTypeProgId = countMatches(
    allXml,
    /ProgID="[^"]*(?:MathType|Equation\.DSMT|Equation\.MathType)[^"]*"/gi,
  );
  const equationProgId = countMatches(
    allXml,
    /ProgID="[^"]*Equation\.(?:3|DSMT4)[^"]*"/gi,
  );
  // 也扫 embeddings 文件名
  const embedMathType = embedPaths.filter((p) =>
    /mathtype|equation|oleObject|\.bin$/i.test(p),
  ).length;

  const vmlImageData = countMatches(allXml, /<v:imagedata\b/gi);
  const drawings = countMatches(allXml, /<w:drawing\b/g);

  // 纯文本里的 LaTeX / TexVC 痕迹（去掉标签后粗检）
  const textish = allXml
    .replace(/<[^>]+>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
  const dollarInline = countMatches(textish, /\$[^$\n]{1,200}\$/g);
  const displayLatex = countMatches(textish, /\\\[[\s\S]{1,400}?\\\]|\$\$[\s\S]{1,400}?\$\$/g);
  const texvcDoubleBrace = countMatches(textish, /\{\{[^{}]{1,40}\}\}/g);

  const wmfEmf = (byExt.wmf || 0) + (byExt.emf || 0);
  const raster =
    (byExt.png || 0) +
    (byExt.jpg || 0) +
    (byExt.jpeg || 0) +
    (byExt.gif || 0) +
    (byExt.webp || 0);

  const buckets: MathFormatBucket[] = [];

  if (oMath + oMathPara > 0) {
    const b: MathFormatBucket = {
      kind: "omml",
      label: "Word 原生公式（OMML）",
      count: oMath + oMathPara,
      evidence: [
        `document 中 <m:oMath> ${oMath} 处，<m:oMathPara> ${oMathPara} 处`,
      ],
    };
    buckets.push(b);
  }

  if (mathTypeProgId > 0 || (oleObject > 0 && embedMathType > 0 && oMath === 0)) {
    const b: MathFormatBucket = {
      kind: "mathtype_ole",
      label: "MathType OLE 对象",
      count: Math.max(mathTypeProgId, oleObject, embedMathType),
      evidence: [],
    };
    if (mathTypeProgId > 0) {
      pushEvidence(b, `ProgID 含 MathType/Equation.DSMT：${mathTypeProgId}`);
    }
    if (embedPaths.length > 0) {
      pushEvidence(
        b,
        `embeddings 文件 ${embedPaths.length} 个（样例：${embedPaths.slice(0, 3).join("、")}）`,
      );
    }
    if (wmfEmf > 0) {
      pushEvidence(b, `配套矢量预览图 WMF/EMF：${wmfEmf}`);
    }
    buckets.push(b);
  } else if (equationProgId > 0) {
    buckets.push({
      kind: "equation_ole",
      label: "旧版 Equation Editor OLE",
      count: equationProgId,
      evidence: [`ProgID 含 Equation.3 等：${equationProgId}`],
    });
  } else if (oleObject > 0) {
    buckets.push({
      kind: "other_ole",
      label: "其它 OLE 对象",
      count: oleObject,
      evidence: [`OLEObject/object 标记约 ${oleObject} 处`],
    });
  }

  if (wmfEmf > 0) {
    buckets.push({
      kind: "wmf_emf",
      label: "矢量公式图（WMF/EMF）",
      count: wmfEmf,
      evidence: [
        `media 中 wmf=${byExt.wmf || 0}, emf=${byExt.emf || 0}`,
        ...mediaPaths.filter((p) => /\.(wmf|emf)$/i.test(p)).slice(0, 4),
      ],
    });
  }

  if (raster > 0) {
    buckets.push({
      kind: "raster_image",
      label: "位图（PNG/JPG 等，可能是公式截图）",
      count: raster,
      evidence: [
        Object.entries(byExt)
          .filter(([k]) => /^(png|jpe?g|gif|webp)$/i.test(k))
          .map(([k, v]) => `${k}:${v}`)
          .join(", ") || "无",
      ],
    });
  }

  if (dollarInline + displayLatex > 0) {
    buckets.push({
      kind: "latex_text",
      label: "正文中的 LaTeX 文本",
      count: dollarInline + displayLatex,
      evidence: [
        `行内 $...$ 约 ${dollarInline} 处`,
        `独立公式 \\[...\\] / $$...$$ 约 ${displayLatex} 处`,
      ],
    });
  }

  if (texvcDoubleBrace >= 5) {
    buckets.push({
      kind: "texvc_text",
      label: "疑似 TexVC / MediaWiki 公式写法",
      count: texvcDoubleBrace,
      evidence: [`{{...}} 双花括号约 ${texvcDoubleBrace} 处（常见于 TexVC 预处理稿）`],
    });
  }

  if (buckets.length === 0) {
    buckets.push({
      kind: "unknown",
      label: "未检出明确数学公式结构",
      count: 0,
      evidence: [
        drawings > 0 ? `含 ${drawings} 个 drawing，可能是普通插图` : "无 OMML / OLE / 公式媒体",
      ],
    });
  }

  // 主格式：按「可转换价值」加权
  const weight: Record<MathFormatKind, number> = {
    omml: 100,
    mathtype_ole: 90,
    equation_ole: 80,
    latex_text: 70,
    texvc_text: 65,
    wmf_emf: 50,
    other_ole: 40,
    raster_image: 20,
    unknown: 0,
  };
  let primaryFormat: MathFormatKind = buckets[0]!.kind;
  let bestScore = -1;
  for (const b of buckets) {
    const score = (weight[b.kind] || 0) * Math.max(1, b.count);
    if (score > bestScore) {
      bestScore = score;
      primaryFormat = b.kind;
    }
  }

  const recommendation = recommendFor(primaryFormat, buckets);

  const totalFormulaish =
    oMath +
    oMathPara +
    mathTypeProgId +
    equationProgId +
    wmfEmf +
    dollarInline +
    displayLatex;

  const summary =
    totalFormulaish > 0
      ? `检测到主要公式格式为「${labelOf(primaryFormat)}」，共约 ${totalFormulaish} 处相关痕迹。`
      : "未检测到明显的数学公式结构。";

  return {
    fileName,
    fileSize,
    summary,
    primaryFormat,
    recommendation,
    buckets: buckets.sort((a, b) => b.count - a.count),
    media: {
      total: mediaPaths.length,
      byExt,
      sample: mediaPaths.slice(0, 12),
    },
    embeddings: {
      total: embedPaths.length,
      sample: embedPaths.slice(0, 12),
    },
    rawCounts: {
      oMath,
      oMathPara,
      oleObject,
      mathTypeProgId,
      equationProgId,
      vmlImageData,
      drawings,
      dollarInline,
      displayLatex,
      texvcDoubleBrace,
    },
  };
}

function labelOf(kind: MathFormatKind): string {
  const map: Record<MathFormatKind, string> = {
    omml: "Word 原生 OMML",
    mathtype_ole: "MathType OLE",
    equation_ole: "Equation Editor OLE",
    other_ole: "其它 OLE",
    wmf_emf: "WMF/EMF 矢量图",
    raster_image: "位图截图",
    latex_text: "正文 LaTeX",
    texvc_text: "TexVC 文本",
    unknown: "未知",
  };
  return map[kind];
}

function recommendFor(
  primary: MathFormatKind,
  buckets: MathFormatBucket[],
): string {
  const has = (k: MathFormatKind) => buckets.some((b) => b.kind === k && b.count > 0);

  switch (primary) {
    case "omml":
      return "建议用题库页「Word 转 Markdown」：可把 OMML 转为 LaTeX，再用 KaTeX 预览。";
    case "mathtype_ole":
    case "equation_ole":
      return "MathType/Equation OLE 无法直接抽成 LaTeX。请用仓库 CLI（scripts/convert-docx-to-md.ts）将 WMF/EMF 转为 PNG 嵌入 Markdown。";
    case "latex_text":
    case "texvc_text":
      return has("texvc_text")
        ? "正文已是 LaTeX/TexVC 文本，可用 eqword2llm 或直接上传清洗后的 Markdown；题库解析会做 TexVC 归一。"
        : "正文含 LaTeX 定界符，可直接转 Markdown 或复制到 .md 上传预览。";
    case "wmf_emf":
      return "公式以矢量图保存。请用 CLI 转 PNG 嵌入，或在 Word 中另存为 OMML/MathType 可提取格式。";
    case "raster_image":
      return "公式多为位图，无法可靠还原为可编辑 LaTeX；转换后只能保留图片。";
    default:
      return "未识别到可转换公式。若确认有公式，可能是特殊插件或已平面化为不可解析内容。";
  }
}
