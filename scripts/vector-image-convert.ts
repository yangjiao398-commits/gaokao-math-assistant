import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  mkdtemp,
  writeFile,
  readFile,
  rm,
  readdir,
} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import JSZip from "jszip";

const execFileAsync = promisify(execFile);

export function sha1Buffer(buf: Buffer): string {
  return createHash("sha1").update(buf).digest("hex");
}

function isWindowsNode(): boolean {
  return (
    typeof process !== "undefined" &&
    Boolean(process.versions?.node) &&
    process.platform === "win32"
  );
}

/**
 * 从 docx 中提取 WMF/EMF，用 Windows GDI 画到白底 PNG。
 * 仅供 Node CLI（scripts/）使用。
 */
export async function convertDocxVectorImagesToPng(
  docxBuffer: ArrayBuffer,
): Promise<{ map: Map<string, Buffer>; converted: number; failed: number }> {
  const map = new Map<string, Buffer>();
  if (!isWindowsNode()) {
    return { map, converted: 0, failed: 0 };
  }

  const zip = await JSZip.loadAsync(docxBuffer);
  const tmp = await mkdtemp(path.join(os.tmpdir(), "docx-wmf-"));
  let queued = 0;

  try {
    for (const [name, entry] of Object.entries(zip.files)) {
      if (entry.dir) continue;
      if (!/^word\/media\/.+\.(wmf|emf)$/i.test(name)) continue;
      const buf = Buffer.from(await entry.async("nodebuffer"));
      const hash = sha1Buffer(buf);
      const ext = path.extname(name).toLowerCase();
      await writeFile(path.join(tmp, `${hash}${ext}`), buf);
      queued += 1;
    }

    if (queued === 0) {
      return { map, converted: 0, failed: 0 };
    }

    // 白底重绘；按「行内公式条带 / 图示」限制像素，避免 8000px 级 WMF 撑爆页面
    const ps = `
$ErrorActionPreference = 'Continue'
Add-Type -AssemblyName System.Drawing
$dir = '${tmp.replace(/'/g, "''")}'
function Convert-One([string]$src) {
  $out = [System.IO.Path]::ChangeExtension($src, '.png')
  $img = $null
  $bmp = $null
  $g = $null
  try {
    $img = [System.Drawing.Image]::FromFile($src)
    $w = [Math]::Max(1, [int]$img.Width)
    $h = [Math]::Max(1, [int]$img.Height)
    $ratio = [double]$w / [double]$h
    # 宽扁 → 行内公式；接近方块 → 图示
    if ($ratio -ge 2.0) {
      $maxW = 560
      $maxH = 44
    } else {
      $maxW = 480
      $maxH = 200
    }
    $scale = [Math]::Min([double]$maxW / $w, [double]$maxH / $h)
    # 过小则略放大到可读高度，但不超过 2 倍
    if (($h * $scale) -lt 22) {
      $scale = 22.0 / $h
    }
    if ($scale -gt 2.0) { $scale = 2.0 }
    $nw = [Math]::Max(1, [int][Math]::Round($w * $scale))
    $nh = [Math]::Max(1, [int][Math]::Round($h * $scale))
    $bmp = New-Object System.Drawing.Bitmap $nw, $nh
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.Clear([System.Drawing.Color]::White)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.DrawImage($img, 0, 0, $nw, $nh)
    $bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
  } catch {
    # ignore single file failure
  } finally {
    if ($g) { $g.Dispose() }
    if ($bmp) { $bmp.Dispose() }
    if ($img) { $img.Dispose() }
  }
}
Get-ChildItem -LiteralPath $dir -File | Where-Object { $_.Extension -match '\\.(wmf|emf)$' } | ForEach-Object {
  Convert-One $_.FullName
}
`;

    await execFileAsync(
      "powershell.exe",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", ps],
      { windowsHide: true, maxBuffer: 16 * 1024 * 1024 },
    );

    const files = await readdir(tmp);
    let converted = 0;
    for (const f of files) {
      if (!f.endsWith(".png")) continue;
      const hash = f.replace(/\.png$/i, "");
      map.set(hash, await readFile(path.join(tmp, f)));
      converted += 1;
    }

    return { map, converted, failed: Math.max(0, queued - converted) };
  } finally {
    await rm(tmp, { recursive: true, force: true }).catch(() => undefined);
  }
}
