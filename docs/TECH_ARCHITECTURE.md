# 《三尺讲台：师途人生》技术架构与全流程交付规格（TECH_ARCHITECTURE）

> **关联文档**：[GDD.md](./GDD.md)  
> **目标工程根目录**：`/Users/dony/Project/other/teacher-life-sim`  
> **运行环境基准**：Node.js v24+ / npm 11+ / 现代桌面浏览器（Chrome / Edge / Safari / Firefox）

---

## 1. 技术选型与工程原则

### 1.1 推荐技术栈
- **构建与语言**：Vite 6 + TypeScript 5（开启 `strict: true`、`noUncheckedIndexedAccess: true`）
- **UI 层**：React 19 + Tailwind CSS v4 + Lucide React 图标（采用暖阳校园纸感主题与自定义 Design Tokens，避免模板化后台风格）
- **状态桥接**：Zustand（仅存储节流后的 UI 快照与界面交互状态，**严禁**把 60FPS 实体坐标/动画帧写入 React State）
- **2.5D 活体校园渲染层**：**PixiJS v8**（或原生高性能离屏双缓冲 Canvas2D 2.5D Isometric 引擎；若使用 PixiJS v8 需确保无外部网络纹理依赖，所有 2.5D 等距地砖、家具、角色动画帧通过程序化离屏 Canvas Atlas 生成并一次性上传 GPU，确保离线可用、零碎图裂开、60FPS 丝滑渲染）
- **音频引擎**：纯 Web Audio API 程序化音效与轻音乐合成器（无需大体积 MP3 外链，支持上课铃、粉笔声、纸张翻动、消息提示、按键、颁奖音效与分场景柔和钢琴/Lo-Fi 背景氛围音，含静音与独立音量滑块）
- **持久化存储**：IndexedDB（通过轻量封装支持多槽位自动/手动存档、大体积历届桃李录与回忆录数据）+ `localStorage` 降级兜底 + JSON 导入/导出
- **测试体系**：
  - **Vitest**：核心 Headless 模拟内核单元测试 + 40 年全生涯蒙特卡洛压力与平衡测试
  - **Playwright**：真实浏览器端到端（E2E）玩法冒烟、视觉截屏回归与零控制台错误验收
- **上线部署**：纯静态 SPA + PWA Manifest，支持一键部署至 **Cloudflare Pages / Workers Assets（`wrangler.jsonc`）**、**GitHub Pages**、**Vercel** 及本地 `vite preview` 生产环境实测。

---

## 2. 系统分层架构（Headless Core × React Island）

核心原则：**模拟逻辑与画面渲染 100% 物理隔离**。`src/engine` 禁止 import 任何 `react`、`pixi.js` 或浏览器 `window/document` API，确保整个游戏内核可在 Node.js 中脱离浏览器以 10,000 倍速运行完整 38 年仿真测试。

```mermaid
flowchart LR
    subgraph Headless["Headless 模拟内核 (src/engine - 零DOM依赖)"]
        Clock["Clock & Calendar\n(日/周期/学期/学年/时代)"]
        WorldState["WorldState Snapshot\n(单一数据源 + GUID索引)"]
        AI["Smart Objects & Utility AI\n(对象广告 + 效用打分 + A*网格)"]
        SimSys["领域子系统\n教学/学生/职称/经济/转岗/家庭/校政"]
        QBN["QBN Storylet Director\n(条件求值 + 权重 + 冷却 + 200+事件)"]
        Social["WeChat & Relationship Graph\n(家长群/工作群/私信/人脉)"]
        CardBattle["策略教学/答辩微博弈引擎\n(公开课/家长会/职称答辩)"]
        EventBus["Typed EventBus"]
        Clock --> SimSys
        Clock --> AI
        SimSys <--> WorldState
        AI <--> WorldState
        QBN <--> WorldState
        Social <--> WorldState
        CardBattle <--> WorldState
        SimSys --> EventBus
        AI --> EventBus
        QBN --> EventBus
    end

    subgraph Bridge["桥接与持久化 (src/store & src/persistence)"]
        Store["Zustand Throttled Bridge\n(4~10Hz 节流投影)"]
        SaveMgr["SaveManager\n(IndexedDB + Schema版本迁移)"]
        AudioMgr["WebAudioEngine\n(事件驱动SFX + 场景BGM)"]
        EventBus --> Store
        EventBus --> AudioMgr
        WorldState <--> SaveMgr
    end

    subgraph View["视图层 (React Island)"]
        IsoRenderer["2.5D 校园渲染引擎 (src/renderer)\n60FPS 独立 RAF Loop\n等距地图/小人动画/气泡/四季光影"]
        ReactUI["React HUD & 业务面板 (src/ui)\n创角/日程/学生座次/手机微信/\n职称转岗/建造布置/回忆录"]
        WorldState -. "只读高频读取位置/动画状态" .-> IsoRenderer
        Store --> ReactUI
        ReactUI -- "Commands (分发指令)" --> Headless
        IsoRenderer -- "点击学生/智能对象指令" --> Headless
    end
```

---

## 3. 目录结构规范

```text
teacher-life-sim/
├── docs/
│   ├── GDD.md                        # 游戏设计文档
│   └── TECH_ARCHITECTURE.md          # 本技术架构与交付规格
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
├── playwright.config.ts
├── wrangler.jsonc                    # Cloudflare 静态托管配置
├── public/
│   ├── manifest.webmanifest
│   └── favicon.svg
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── styles/                       # 全局暖阳校园纸感样式 tokens
│   ├── engine/                       # 纯 TypeScript Headless 模拟核心
│   │   ├── types/                    # 所有核心接口与枚举契约
│   │   ├── core/                     # SimulationEngine, EventBus, SeededRNG, Clock
│   │   ├── ai/                       # SmartObjects, UtilityAI, AStarGrid
│   │   ├── systems/
│   │   │   ├── MotiveSystem.ts       # 需求衰减、情绪Buff与危机抢占
│   │   │   ├── ScheduleSystem.ts     # AP分配、周日程与寒暑假执行
│   │   │   ├── ClassSystem.ts        # 学生生成、座次、课堂实时演化、考试与增值评价
│   │   │   ├── CardDuelSystem.ts     # 公开课/赛课/答辩/家长会策略卡牌引擎
│   │   │   ├── CareerSystem.ts       # 五级职称评定、四类学校、五大路线与自由转岗
│   │   │   ├── PrincipalSystem.ts    # 晋升校级领导后解锁的治校管理模块
│   │   │   ├── EconomySystem.ts      # 薪资明细、房贷账单、家装/教室消费与资产
│   │   │   ├── FamilyLifeSystem.ts   # 恋爱结婚、育儿辅导、父母康养、人生事件
│   │   │   ├── AlumniSystem.ts       # 毕业典礼、桃李录演化与跨时空回访
│   │   │   ├── QBNDirector.ts        # Storylet 条件求值器与导演调度
│   │   │   ├── SocialSystem.ts       # NPC关系图谱与微信群/私信消息流
│   │   │   └── EndingSystem.ts       # 30+ 结局判定、回忆录生成与师道传承点
│   │   └── save/                     # 序列化、版本号校验与迁移
│   ├── data/                         # 纯数据资产层（严格类型校验，易扩展/Mod化）
│   │   ├── originsAndTraits.ts       # 出身、学历、24+特质
│   │   ├── schoolsAndCareers.ts      # 学校模板、五级职称条件、转岗矩阵
│   │   ├── smartObjects.ts           # 40+ 教室/办公室/操场/家 智能物品与广告表
│   │   ├── teachingCards.ts          # 32+ 教学与职场策略卡牌
│   │   ├── storylets/                # 200+ QBN事件（按题材分文件维护）
│   │   │   ├── campusDaily.ts
│   │   │   ├── studentArcs.ts
│   │   │   ├── parentHomeSchool.ts
│   │   │   ├── careerPromotion.ts
│   │   │   ├── eraPolicies.ts
│   │   │   ├── personalFamily.ts
│   │   │   └── alumniAndTransfers.ts
│   │   ├── wechatScripts.ts          # 50+ 互动式微信群与私信脚本
│   │   ├── studentNamesAndTemplates.ts
│   │   └── endings.ts                # 30+ 差异化结局定义
│   ├── renderer/                     # 2.5D 活体校园渲染子系统
│   │   ├── IsoMath.ts                # 等距投影与屏幕拾取
│   │   ├── ProceduralSprites.ts      # 离屏程序化精美像素/插画纹理与角色部件生成器
│   │   ├── SceneMaps.ts              # 教室/办公室/操场/家 4 套场景Tile布局与默认家具
│   │   ├── CampusRenderer.ts         # 60FPS 渲染循环、小人平滑移动、动画、气泡与天气光影
│   │   └── ParticleAndFX.ts          # 粉笔灰、灯泡顿悟、樱花/落叶/雪花、飘字反馈
│   ├── audio/
│   │   └── SoundEngine.ts            # Web Audio SFX 与场景氛围音乐
│   ├── persistence/
│   │   └── SaveStorage.ts            # IndexedDB + localStorage + 导入/导出
│   ├── store/
│   │   └── gameStore.ts              # Zustand UI 状态桥与指令派发器
│   └── ui/                           # 精致 React 界面组件
│       ├── TitleScreen.tsx           # 标题页、读档、师道传承、模式选择
│       ├── CharacterCreator.tsx      # 创角、外观实时预览、学校与学段选择
│       ├── TopHudBar.tsx             # 顶栏时间、速度、五维需求、经济与职位
│       ├── CampusViewport.tsx        # 2.5D画布容器、场景切换、课堂快捷栏、布置模式
│       ├── panels/
│       │   ├── SchedulePanel.tsx     # 周期AP日程排班与教学姿态设置
│       │   ├── ClassRosterPanel.tsx  # 交互式拖拽座位表、学生热力名单与个人档案
│       │   ├── WeChatPhonePanel.tsx  # 仿真校园手机（家长群/工作群/私信/头条）
│       │   ├── CareerTransferPanel.tsx # 职称申报、职业路线树与暑期转岗大厅
│       │   ├── PrincipalPanel.tsx    # 校长/中层治校决策面板
│       │   ├── FinanceFamilyPanel.tsx # 工资条明细、账单、房产与家庭关系
│       │   └── AlumniMemoirPanel.tsx # 桃李录与历程时间轴
│       ├── modals/
│       │   ├── StoryletModal.tsx     # 动态剧情事件卡片弹窗
│       │   ├── CardDuelModal.tsx     # 公开课/赛课/家长会/职称答辩策略卡牌对决
│       │   ├── ExamReportModal.tsx   # 期中/期末/毕业成绩单与增值榜单
│       │   ├── SaveLoadModal.tsx     # 多槽位存档管理与导入导出
│       │   ├── SettingsModal.tsx     # 音频、速度、自动托管偏好
│       │   └── EndingMemoirModal.tsx # 退休《师途回忆录》结算与分享导出
│       └── tutorial/
│           └── GuidedTour.tsx        # 可跳过的新手四步引导
└── tests/
    ├── unit/                         # 核心系统 Vitest 单元测试
    ├── simulation/                   # 40年全生涯蒙特卡洛无头压力测试
    └── e2e/                          # Playwright 真实浏览器端到端测试
```

---

## 4. 核心 TypeScript 数据契约（节选关键接口）

```ts
export type GameMode = 'standard_38y' | 'condensed_12y' | 'sandbox';
export type SceneId = 'classroom' | 'office' | 'courtyard' | 'home';
export type SchoolTier = 'rural' | 'public_normal' | 'key_elite' | 'private_super';
export type SchoolStage = 'primary' | 'middle' | 'high';
export type TitleRank = 'level3' | 'level2' | 'level1' | 'senior' | 'master';
export type CareerTrack =
  | 'teaching_master'
  | 'homeroom_admin'
  | 'research_specialist'
  | 'education_bureau'
  | 'university_transfer'
  | 'edu_creator';

export interface Motives {
  energy: number;   // 0..100
  health: number;   // 0..100 (含嗓音/体能)
  mood: number;     // 0..100
  stress: number;   // 0..100 (反向指标，越高越危险)
  social: number;   // 0..100
}

export interface ProfessionalSkills {
  subject: number;        // 0..1000 学科功底
  pedagogy: number;       // 0..1000 教学艺术
  classMgmt: number;      // 0..1000 班级管理
  communication: number;  // 0..1000 家校沟通
  research: number;       // 0..1000 教研科研
  leadership: number;     // 0..1000 行政领导
}

export interface Advertisement {
  actionId: string;
  label: string;
  targetRole: 'teacher' | 'student' | 'colleague' | 'any';
  motiveDeltas: Partial<Motives>;
  skillDeltas?: Partial<ProfessionalSkills>;
  durationSec: number;
  energyCost?: number;
}

export interface SmartObjectInstance {
  guid: string;
  defId: string;
  scene: SceneId;
  tileX: number;
  tileY: number;
  rotation: 0 | 1 | 2 | 3;
  occupiedByGuid: string | null;
  condition: number; // 0..100 耐久/整洁度
}

export interface StudentEntity {
  guid: string;
  name: string;
  gender: 'M' | 'F';
  appearanceSeed: number;
  seatRow: number;
  seatCol: number;
  familyType: 'scholarly' | 'tiger_parent' | 'left_behind' | 'low_income' | 'wealthy_lax' | 'single_parent' | 'busy_business';
  traits: string[];
  mastery: number;     // 0..100
  baseline: number;    // 入班初始水平，用于增值评价
  focus: number;       // 0..100
  confidence: number;  // 0..100
  stress: number;      // 0..100
  trust: number;       // 0..100 亲密度
  respect: number;     // 0..100 敬畏度
  liveState: 'listening' | 'inspired' | 'sleepy' | 'chatting' | 'phone' | 'confused' | 'anxious';
  enrolledYear: number;
  graduated?: {
    year: number;
    destination: string;
    careerUpdate?: string;
    revisitedCount: number;
  };
}

export interface QBNStorylet {
  id: string;
  title: string;
  category: 'campus' | 'student' | 'parent' | 'career' | 'era' | 'family' | 'transfer' | 'alumni';
  priority: 'emergency' | 'milestone' | 'chain' | 'ambient';
  prerequisites: Record<string, unknown>;
  weight: number;
  cooldownCycles: number;
  maxTriggers: number;
  body: string;
  choices: Array<{
    id: string;
    text: string;
    hint?: string;
    requireSkill?: { skill: keyof ProfessionalSkills; min: number };
    effects: Record<string, unknown>;
    resultText: string;
  }>;
}

export interface SaveSnapshotV1 {
  schemaVersion: 1;
  savedAt: string;
  slotName: string;
  rngState: number;
  state: unknown; // 完整可序列化 WorldState
}
```

---

## 5. 分阶段实施路线图（Milestones M0–M6，适合 Swarm / Teamwork 并行分工）

为了高效交付成熟大型成品，建议下一阶段按以下 7 个清晰里程碑与 5 条并行工作流（Swarm 专家角色）推进：

### 推荐多 Agent 团队分工角色
1. **Architect & Engine Lead（内核与模拟架构师）**：搭建项目工程、`src/engine` Headless 核心、时间时钟、Smart Objects + Utility AI + A* 寻路、Save/Load 持久化、40 年无头平衡测试。
2. **Systems & Balance Designer（玩法系统与数值工程师）**：实现班级学生演化、考试与增值公式、策略卡牌对决（公开课/答辩/家长会）、五级职称与转岗状态机、校长治校面板、财务与家庭系统。
3. **2.5D Graphics & Audio Lead（渲染视觉与音频工程师）**：实现 2.5D 等距校园渲染引擎（教室/办公室/操场/家 4 场景）、程序化高质量精灵图集与多帧动画、四季昼夜光影粒子、交互拾取与教室/家装布置可视化、Web Audio 音效与背景音乐引擎。
4. **Narrative & Content Author（叙事与内容策划工程师）**：撰写并校验 ≥200 条高共鸣本土化 QBN 事件、≥50 组微信群/私信对话脚本、≥32 张教学法卡牌、≥40 种智能物品、≥24 种特质与 ≥30 个差异化结局，确保文案自然真挚、无机器味、无缺失键。
5. **UI/UX & QA Verification Lead（界面体验与测试上线工程师）**：打造暖阳纸感高质量 React HUD 与各业务面板、新手引导、《师途回忆录》可视化总结；编写 Vitest 单测 + Playwright 全流程浏览器 E2E 实测（含多分辨率截屏视觉检查与零报错验收），并完成生产构建与线上部署。

### 里程碑清单
- **M0 — 脚手架与架构奠基**：初始化 Vite + React + TS + Tailwind + Vitest + Playwright，确立全部类型契约、SeededRNG、EventBus、SaveSchema 与测试管线。
- **M1 — Headless 核心闭环（Vertical Slice）**：跑通 1 位老师 + 1 个班级 + 1 完整学年（排程 → 课堂 → 事件 → 考试 → 工资 → 存档读档），通过首批单元测试。
- **M2 — 2.5D 活体校园与交互渲染**：完成教室/办公室/操场/家 4 场景等距地图、Smart Objects 与 Utility AI 自主小人行为、实时课堂状态气泡与互动技能、四季昼夜光影与建造布置模式。
- **M3 — 全生涯深度系统**：补齐五级职称评审、四类学校、五大职业路线与暑期自由转岗、校长治校、策略卡牌对决（公开课/赛课/家长会/职称答辩）、微信手机系统、婚恋育儿房产、桃李录跨届回访与 30+ 结局回忆录。
- **M4 — 海量内容填充与数值调优**：补全全部 200+ QBN 事件、50+ 微信脚本、32+ 教法卡、40+ 物品；运行 40 年蒙特卡洛无头仿真（覆盖 6 条不同路线各 50+ 局），消除数值溢出、死锁、经济崩盘或“电子坐牢”体验。
- **M5 — 视听打磨、UI 精修与浏览器 E2E 实玩验收**：接入 Web Audio 音效与背景氛围乐、完成新手 4 步引导、优化动画与微交互；执行全量 Vitest + Playwright 真实浏览器端到端游玩测试与截屏巡检，修复所有视觉错位、文字截断、性能卡顿或控制台报错。
- **M6 — 生产构建与线上发布**：生成优化后的静态生产包（PWA 可用），验证 `vite preview` 生产环境运行无误，并配置/执行线上托管上线（Cloudflare Pages/Workers 或 GitHub Pages/Vercel，按当前可用凭证完成上线或输出就绪部署产物与验证报告）。

---

## 6. 最终成品硬性验收标准（Definition of Done）

1. **编译与类型零错误**：`npx tsc --noEmit` 与 `npm run build` 零报错、无致命警告。
2. **自动化测试全绿**：
   - Vitest 单元测试全部通过（覆盖需求、效用 AI、课堂、考试、职称、转岗、经济、QBN、存档读写）；
   - 40 年全生涯蒙特卡洛仿真测试通过（无 `NaN`/`Infinity`、无死循环、六条职业路线均可稳定达成对应结局）。
3. **内容体量达标**：QBN 事件 ≥ 200 条、微信对话链 ≥ 50 组、策略卡牌 ≥ 32 张、智能可布置物品 ≥ 40 种、特质 ≥ 24 种、结局 ≥ 30 种。
4. **2.5D 活体体验真实可玩**：四个场景均可流畅切换，小人自主寻路与对象交互正常，教室座位拖拽调整、建造/布置模式、实时课堂气泡与技能干预、1x/2x/4x 与自动托管全部实测生效。
5. **真实浏览器实测通过**：通过 Playwright / 内置浏览器从头试玩（创角 → 2.5D 实时课堂 → 布置教室 → 微信回复 → 事件抉择 → 公开课卡牌对决 → 考试成绩单 → 存档刷新读档 → 跨年晋升/转岗 → 回忆录结算），页面布局美观无遮挡、无 Console Error / Uncaught Exception。
6. **上线就绪**：生产包已构建并验证可访问（优先完成线上可公网访问的部署；若宿主缺少云端登录凭据，则提供就绪的部署配置与本地生产服务验证链接，并清晰说明一键发布步骤）。
