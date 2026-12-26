# 《三尺讲台：师途人生》（Chalk & Years: A Teacher's Life）

融合《模拟人生》《Tiny Life》《学园构想家》《职场浮生记》《中国式家长》《大多数》《BitLife》体验的 **2.5D 活体校园生活模拟 × 中国中小学教师全生涯养成网页游戏**。

## 核心特性
- **2.5D 活体校园与住所**：`教室` / `办公室` / `操场` / `家` 四大等距场景（100% 离线程序化矢量精灵、60FPS 独立渲染循环、四季昼夜光影与粒子），支持镜头缩放拖拽、悬停效用广告提示、**建造与布置模式**与房间评级（C~S）。
- **Smart Objects + Utility AI + A***：非线性需求紧迫度 `(1 - m/100)^2.2`、特质权重、Top-3 Softmax 与低血量/高压力紧急抢占，驱动教师与同事自主寻路互动；实时课堂学生状态气泡与 5 项课堂干预技能。
- **教师全生涯与自由转岗**：38 年标准生涯 / 12 年精炼模式 / 无尽沙盒模式；5 级职称评审、4 类学校生态、小/初/高跨学段与 8 学科、6 大发展路线（名师教学、班主任与校长治校、教研科研、教育局遴选、高校青椒、教育自媒体/公益书院）。
- **海量高共鸣本土内容**：
  - **234** 条 QBN 动态叙事事件（含多段故事链与紧急危机）
  - **66** 组仿真微信群/私信/教育头条脚本（含师德红线红包考验）
  - **40** 张教学法策略卡牌（公开课 / 赛课 / 家长会 / 职称答辩回合博弈）
  - **52** 种可交互/可布置智能物品
  - **28** 种先天与后天教师特质、**6** 种出身、**8** 件传家教具
  - **36** 种差异化结局与可导出分享卡的《师途回忆录》、多周目师道传承
- **视听与存档**：纯 Web Audio API 程序化音效与分场景柔和 BGM、IndexedDB 多槽位自动/手动存档（带 `localStorage` 降级与 JSON 导入导出）、PWA 离线缓存。

## 本地开发与验证
```bash
npm install
npm run dev           # 启动开发服务器
npm run typecheck     # TypeScript 严格类型校验
npm run build         # 生产构建（输出到 dist/）
npm run preview       # 本地生产环境预览 (http://localhost:4173)
npm test              # 运行 Vitest 单元测试 + 300 局 40 年蒙特卡洛仿真
npm run test:e2e      # 运行 Playwright 真实浏览器端到端验收
```

## 一键部署
本项目使用纯静态 SPA + `base: './'`，可直接部署至任意静态托管平台：
- **GitHub Pages**：已内置 `.github/workflows/deploy.yml`，推送 `main` 分支并在仓库 `Settings → Pages` 中将 Source 选为 **GitHub Actions** 即可自动发布。
- **Cloudflare Workers Static Assets**：已内置 `wrangler.jsonc`，执行 `npx wrangler login && npm run deploy:cf` 即可发布。
- **Vercel**：已内置 `vercel.json`，导入仓库即可零配置部署。

## 设计与架构文档
- 游戏设计文档：[docs/GDD.md](./docs/GDD.md)
- 技术架构规格：[docs/TECH_ARCHITECTURE.md](./docs/TECH_ARCHITECTURE.md)
