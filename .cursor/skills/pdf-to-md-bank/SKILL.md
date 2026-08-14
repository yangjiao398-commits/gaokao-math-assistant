---
name: mineru-pdf-bank
description: >-
  Convert PDF exam papers to Markdown via MinerU free Agent API for the bank
  page. Use when the user uploads PDF, asks for MinerU PDF→MD, or mentions
  试卷 PDF 转 Markdown.
---

# MinerU PDF → 题库

## 费用说明（重要）

- **MinerU-Skill** 本身 MIT 免费。
- Skill 的完整公式能力默认走 **云端免费 Agent API**（无需付费、无需 token；建议 PDF ≤10MB / 约 20 页）。
- Skill 的 `--engine local` **不是**完整 MinerU，仅 `pymupdf4llm`，公式弱。
- 真正离线本地免费：另装官方开源 [MinerU](https://github.com/opendatalab/MinerU) 或 marker（体积大，常需 GPU）。

本仓库题库按钮使用：**免费 Agent API**（`POST /api/pdf-to-md` → `.cursor/skills/mineru/scripts/mineru.py --api agent`）。

## 用法

1. 打开 `/bank`
2. 点「选择 PDF 并转换为 Markdown」
3. 成功后自动下载 `.md` 并尝试解析预览

CLI 等价：

```bash
python .cursor/skills/mineru/scripts/mineru.py paper.pdf --stdout --api agent --lang ch
```
