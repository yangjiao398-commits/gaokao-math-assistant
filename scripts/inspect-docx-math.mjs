import { readFileSync } from "node:fs";
import JSZip from "jszip";

const p = process.argv[2];
const buf = readFileSync(p);
const zip = await JSZip.loadAsync(buf);
const names = Object.keys(zip.files).filter((n) => n.startsWith("word/"));
const entry = zip.file("word/document.xml");
if (!entry) {
  console.error("no document.xml");
  process.exit(1);
}
const xml = await entry.async("string");
const media = names.filter((n) => n.startsWith("word/media/"));
console.log(
  JSON.stringify(
    {
      oMath: (xml.match(/<m:oMath[\s>]/g) || []).length,
      oMathPara: (xml.match(/<m:oMathPara[\s>]/g) || []).length,
      ole: (xml.match(/OLEObject/g) || []).length,
      imagedata: (xml.match(/v:imagedata/gi) || []).length,
      drawing: (xml.match(/<w:drawing/g) || []).length,
      mediaCount: media.length,
      mediaSample: media.slice(0, 15),
    },
    null,
    2,
  ),
);
