/**
 * CLI: 将带公式的 Word (.docx) 转为 Markdown。
 *
 * Usage:
 *   npx tsx scripts/convert-docx-to-md.ts <file-or-dir> [--out <dir>]
 *
 * 输出：
 *   <out>/<basename>.md
 *   <out>/image/*.jpg|png  （相对路径引用，便于题库上传）
 */
import { mkdir, readdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { parseHTML } from "linkedom";

function installDomPolyfill() {
  const { window, document, DOMParser, XMLSerializer } = parseHTML(
    "<!DOCTYPE html><html><body></body></html>",
  );
  const g = globalThis as Record<string, unknown>;
  g.window = window;
  g.document = document;
  g.DOMParser = DOMParser;
  g.XMLSerializer = XMLSerializer;
  g.Node = window.Node;
  g.HTMLElement = window.HTMLElement;
  g.DocumentFragment = window.DocumentFragment;
}

function usage(): never {
  console.error(
    "Usage: npx tsx scripts/convert-docx-to-md.ts <file-or-dir> [--out <dir>]",
  );
  process.exit(1);
}

function parseArgs(argv: string[]) {
  const args = argv.slice(2);
  let outDir: string | undefined;
  const positional: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--out") {
      outDir = args[++i];
    } else if (args[i]?.startsWith("-")) {
      usage();
    } else if (args[i]) {
      positional.push(args[i]!);
    }
  }
  if (positional.length !== 1) usage();
  return { input: positional[0]!, outDir };
}

async function listDocx(inputPath: string): Promise<string[]> {
  const st = await stat(inputPath);
  if (st.isFile()) {
    if (!/\.docx$/i.test(inputPath)) {
      throw new Error(`不是 .docx 文件: ${inputPath}`);
    }
    return [inputPath];
  }
  if (!st.isDirectory()) throw new Error(`无效路径: ${inputPath}`);
  const entries = await readdir(inputPath, { withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && /\.docx$/i.test(e.name) && !e.name.startsWith("~$"))
    .map((e) => path.join(inputPath, e.name));
}

async function main() {
  installDomPolyfill();

  const { convertDocxBufferToMarkdown, extFromContentType } = await import(
    "../src/lib/docx-to-markdown.ts"
  );
  const { convertDocxVectorImagesToPng } = await import(
    "./vector-image-convert.ts"
  );

  const { input, outDir: outOpt } = parseArgs(process.argv);
  const inputPath = path.resolve(input);
  const files = await listDocx(inputPath);

  if (files.length === 0) {
    console.error("未找到 .docx 文件");
    process.exit(1);
  }

  const outDir = path.resolve(
    outOpt ?? (files.length === 1 ? path.dirname(files[0]!) : inputPath),
  );
  await mkdir(outDir, { recursive: true });

  console.log(`共 ${files.length} 个 docx → ${outDir}`);

  for (const file of files) {
    process.stdout.write(`转换: ${path.basename(file)} ... `);
    try {
      const base = path.basename(file, path.extname(file));
      const imageDir = path.join(outDir, "image");
      await mkdir(imageDir, { recursive: true });

      const buf = await readFile(file);
      const arrayBuffer = buf.buffer.slice(
        buf.byteOffset,
        buf.byteOffset + buf.byteLength,
      ) as ArrayBuffer;

      // 先批量 WMF/EMF→PNG（仅 Node），再交给浏览器安全的转换核心
      const vector = await convertDocxVectorImagesToPng(arrayBuffer);

      const result = await convertDocxBufferToMarkdown(
        arrayBuffer,
        path.basename(file),
        {
          vectorPngBySha1: vector.map,
          imageHandler: async ({ contentType, base64, index }) => {
            const ext = extFromContentType(contentType);
            // 短文件名，避免中文路径匹配问题
            const imgName = `${index}.${ext}`;
            await writeFile(
              path.join(imageDir, imgName),
              Buffer.from(base64, "base64"),
            );
            // 默认嵌入 data URL，题库只上传 .md 也能显示公式图
            return { src: `data:${contentType};base64,${base64}` };
          },
        },
      );

      const mdPath = path.join(outDir, result.fileName);
      await writeFile(mdPath, result.markdown, "utf8");
      console.log(
        `OK (OMML ${result.mathConverted}, 矢量图PNG ${result.vectorImagesConverted}, 图 ${result.imageCount}) → ${path.basename(mdPath)}`,
      );
      for (const w of result.warnings) console.log(`  ! ${w}`);
    } catch (err) {
      console.log("FAIL");
      console.error(err);
      process.exitCode = 1;
    }
  }
}

main();
