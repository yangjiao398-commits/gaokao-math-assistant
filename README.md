# 高考数学助理

轻量化高中数学高考智能学习助理（Web 端），一期已实现：

- 用户初始化配置（学段 / 学期 / 文理 / 基础水平）
- 考纲知识点体系（文理与学段过滤）
- 个性化分层学习计划（学期 / 每周 / 每日）
- 手动选题刷题与即时批改
- 错题自动归集与复盘
- 基础学情统计与提分建议

## 本地运行

```bash
npm install
npm run dev
```

浏览器打开 [http://localhost:3000](http://localhost:3000)

## 技术栈

- Next.js + TypeScript + Tailwind CSS
- 本地 localStorage 持久化（无后端）
- 内置知识点与题库种子数据

## 路由

| 路径 | 页面 |
| --- | --- |
| `/` | 首页总览 + 今日任务 |
| `/setup` | 初始 / 修改配置 |
| `/knowledge` | 知识体系 |
| `/plan` | 学习计划 |
| `/practice` | 刷题中心 |
| `/wrong` | 错题本 |
| `/report` | 学情报告 |
| `/profile` | 个人中心 |
