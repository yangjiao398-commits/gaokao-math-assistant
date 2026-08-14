"""Extract images from a PDF and splice them into MinerU Markdown.

MinerU Agent API often emits ``<!-- image -->`` placeholders without binaries.
This script reads the PDF with PyMuPDF, extracts embedded images, and replaces
placeholders with data-URI Markdown images.
"""

from __future__ import annotations

import base64
import re
import sys
from pathlib import Path


def _png_bytes(pix) -> bytes | None:
    import pymupdf

    try:
        if pix.n >= 5:  # CMYK / with alpha weirdness
            pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
        # 跳过几乎空白的占位图（Word/学科网常见 1×1）
        if pix.width <= 2 or pix.height <= 2:
            return None
        if pix.width * pix.height < 400:
            return None
        max_side = 1400
        w, h = pix.width, pix.height
        if max(w, h) > max_side and min(w, h) > 0:
            scale = max_side / float(max(w, h))
            factor = max(1, int(1 / scale))
            if factor > 1:
                pix = pymupdf.Pixmap(pix, factor)
        data = pix.tobytes("png")
        return data if len(data) > 200 else None
    except Exception:
        return None


def extract_images(pdf_path: Path) -> list[tuple[str, bytes]]:
    import pymupdf

    doc = pymupdf.open(pdf_path)
    out: list[tuple[str, bytes]] = []
    seen: set[int] = set()

    for page in doc:
        for img in page.get_images(full=True):
            xref = int(img[0])
            if xref in seen:
                continue
            seen.add(xref)
            try:
                pix = pymupdf.Pixmap(doc, xref)
                data = _png_bytes(pix)
                if data:
                    out.append(("image/png", data))
            except Exception:
                continue

    doc.close()
    return out


def to_data_uri(mime: str, data: bytes) -> str:
    b64 = base64.b64encode(data).decode("ascii")
    return f"data:{mime};base64,{b64}"


def splice_markdown(md: str, images: list[tuple[str, bytes]]) -> str:
    if not images:
        return md

    uris = [to_data_uri(m, d) for m, d in images]
    idx = 0
    pattern = re.compile(r"<!--\s*image\s*-->", re.I)

    def repl(_m: re.Match[str]) -> str:
        nonlocal idx
        if idx >= len(uris):
            return '<span class="md-image-missing">[配图]</span>'
        uri = uris[idx]
        idx += 1
        return f"![配图]({uri})"

    return pattern.sub(repl, md)


def main() -> int:
    if len(sys.argv) < 3:
        print("usage: embed_pdf_images.py <pdf> <md_in> [md_out]", file=sys.stderr)
        return 2
    pdf = Path(sys.argv[1])
    md_in = Path(sys.argv[2])
    md_out = Path(sys.argv[3]) if len(sys.argv) > 3 else md_in

    text = md_in.read_text(encoding="utf-8")
    images = extract_images(pdf)
    text = splice_markdown(text, images)
    md_out.write_text(text, encoding="utf-8")
    print(f"images={len(images)} placeholders_filled={text.count('data:image')}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
