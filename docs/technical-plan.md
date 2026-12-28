# PP棒球（PP Baseball）技术方案文档

> 项目代号：`pp-baseball`  
> 英文品牌：**PP Baseball**（PP棒球社）  
> 中文名称：**PP棒球 / PP棒球社**

---

## 1. 项目背景与目标

随着首届 CPB 联赛的举办，国内对棒球的关注度正在提升，但大众对棒球规则的认知门槛仍然较高。本项目旨在打造一个**面向中国零基础新人与初级爱好者的棒球启蒙网站**，帮助用户完成从“看不懂 → 看懂规则 → 理解术语与球路 → 上手互动”的进阶。

核心产品目标：
1. **3D 规则科普（`/rules`）**：用通俗的中文图文与实时 3D 球场运镜演绎拆解棒球核心规则，降低新手理解门槛。
2. **3D 活体术语词典（`/glossary`）**：覆盖赛制场地、投球判罚、打击、防守、跑垒与转播计分牌拆解，提供 3D 球场演示与交互计算器。
3. **3D 互动小游戏实验室（`/games`）**：PS5 风格全屏大厅 + 主审好坏球、模拟打击笼、王牌投球对决三大 3D 实战小游戏，基于统一 11 种球路物理模型并兼顾移动端体验。
4. **进阶模块（特性开关/灰度门控）**：实战场景题（`/quiz`，由 `NEXT_PUBLIC_ENABLE_QUIZ` 控制）与 3D 球种图鉴（`/pitches`，上线前返回 404）。

---

## 2. 技术栈选型

| 层级 | 选型方案 | 选型理由 |
| :--- | :--- | :--- |
| **核心框架** | **Next.js (App Router, `cacheComponents`) + React 19 + TypeScript** | 支持 SSR/PPR 与组件级缓存，保证规则与术语页首屏秒开与 SEO 友好；严格类型约束便于长期维护。 |
| **UI 与样式** | **Tailwind CSS v4 + shadcn/ui (`@base-ui/react`)** | 统一设计 Token（`@theme inline`）与可定制基础组件，配合 Tailwind 快速适配 PC 与移动端。 |
| **交互动效** | **Framer Motion** | 用于首页叙事分段显现、术语/规则引导与交互反馈微动效。 |
| **3D 渲染引擎** | **Three.js**（`next/dynamic` 关闭 SSR + 统一阶段舞台与 GPU 资源回收） | 通过共享 `createStadiumStage`、`spawnBaseballActor` 与递归 `disposeObject3D` 生命周期管理 3D 球场、人物、投球轨迹与特效，兼顾移动端性能与显存安全。 |
| **本地内容与 CMS 扩展** | **本地 TS / JSON 结构化数据 + 可选远程 Glossary CMS + `revalidateTag` API** | 规则、术语与题库以强类型 TS/JSON 分层维护；术语层支持通过环境变量对接远程 CMS 并按 Tag 缓存刷新。 |
| **部署方案** | **自建服务器（Next.js `output: 'standalone'` + Nginx + PM2/Docker）** | 开启 `output: 'standalone'` 导出精简独立 Node 服务，国内自托管访问稳定且可控。 |

---

## 3. 目录结构与分层架构

项目采用严格的**单向依赖分层**：`src/config/*`, `src/types/*`, `src/data/*` → `src/lib/*` → `src/components/*` → `src/app/*`。纯数据与计算模块（`data`/`lib`）不反向依赖任何 UI 组件或浏览器 DOM。

```text
pp-baseball/
├── docs/
│   └── technical-plan.md                # 技术方案文档
├── public/                              # 静态资源（首页 3D 渲染图、图标等）
└── src/
    ├── app/
    │   ├── layout.tsx                   # 全局布局（字体、Viewport、全局 Metadata 与 Footer）
    │   ├── globals.css                  # Tailwind v4 主题 Token 与品牌变量
    │   ├── error.tsx / global-error.tsx # App Router 分段与全局错误边界
    │   ├── not-found.tsx                # 统一 404 页面
    │   ├── page.tsx                     # 首页：3D 本垒打挥棒开场 + 模块叙事入口
    │   ├── (portal)/                    # 门户布局分组（共享 Navbar）
    │   │   ├── rules/page.tsx           # 3D 规则启蒙沙盘（支持 ?s= / ?p= 深链）
    │   │   ├── glossary/                # 3D 活体术语词典总览与 [id] 详情页
    │   │   ├── contact/page.tsx         # 联系我们
    │   │   ├── quiz/                    # 实战场景题大厅与 /quiz/play（feature flag 门控）
    │   │   ├── pitches/page.tsx         # 3D 球种图鉴（coming_soon 状态门控 404）
    │   │   └── characters/page.tsx      # 3D 角色工坊（仅非生产环境可访问）
    │   ├── games/                       # 全屏游戏布局分组
    │   │   ├── page.tsx                 # PS5 风格 3D 小游戏大厅
    │   │   ├── umpire/page.tsx          # 3D 主审好坏球
    │   │   ├── batting/page.tsx         # 3D 模拟打击笼
    │   │   └── pitching/page.tsx        # 3D 王牌投球对决
    │   ├── render-quiz-cover/page.tsx   # 封面渲染开发工具（仅非生产环境可访问）
    │   └── api/
    │       ├── glossary/                # 术语列表、详情查询与 /revalidate 缓存刷新接口
    │       └── quiz/                    # 关卡目录 (/catalog) 与题目校验下发 (/questions)
    ├── config/                          # 站点元数据、导航/模块卡片、球场/11 球种物理与游戏配置
    ├── types/                           # 跨层共享纯类型（baseball.ts：角色姿态、记分牌状态、编排接口）
    ├── data/
    │   ├── rules/                       # 按章节拆分的规则数据（01-basics ~ 04-highlights）
    │   ├── glossary/                    # 术语分类、总览卡片与分领域术语词条（terms-*.ts）
    │   ├── pitches/                     # 11 种球路图鉴与握法/旋转说明数据
    │   └── quiz/packs/                  # JSON 关卡题库（level-1.json ~ level-3.json）
    ├── lib/
    │   ├── stadium/                     # 球场标准世界坐标单一数据源（coords.ts）
    │   ├── three/                       # 通用几何体工具、材质库与递归 GPU 资源销毁（dispose.ts）
    │   ├── games/                       # 11 球种弹道物理、打击判定、AI 打者、音效与回退导航校验
    │   ├── glossary/                    # 术语服务层（CMS 拉取、缓存标记）与 3D 演示时间轴数据
    │   ├── rules/                       # 规则 3D 镜头/角色编排数据与记分牌计数状态
    │   └── quiz/                        # 题库加载、严格 Schema 校验器（validator.ts）与功能开关
    └── components/
        ├── ui/                          # shadcn/ui 基础组件与 3D 加载骨架
        ├── layout/                      # 导航栏与页脚组件
        ├── shared/                      # SpotlightTour 引导、InlineGlossaryText、shared/3d 舞台基础件
        ├── stadium/3d/                  # 3D 球场草皮、看台与记分牌模块
        ├── characters/3d/               # 3D 棒球人物模型、球帽/护具道具与展示舞台
        ├── rules/3d/                    # 规则启蒙 3D 舞台、球路飞行特效引擎与响应式 HUD
        ├── glossary/                    # 术语目录、词条详情、交互控件与 MLB/NPB 转播计分牌拆解
        ├── games/                       # 大厅、主审、打击、投球小游戏 UI 与 3D 画布
        ├── quiz/                        # 实战场景题大厅、作答交互与 3D 复盘画布
        └── pitches/                     # 3D 球种图鉴对比实验室
```

---

## 4. 核心功能模块设计

### 一、规则启蒙（`/rules`）
* 以 4 个核心章节（基础目标、球场结构、好坏球与出局计数、经典攻防名场面）组织交互式 3D 幻灯片。
* 支持键盘左右键（非输入聚焦时）、HUD 步骤切换、镜头高亮与 `SpotlightTour` 新手引导。

### 二、专业术语词典（`/glossary`）
* 左侧分类目录快速检索，支持 MLB / NPB 电视转播记分牌实时交互拆解。
* 词条详情结合 `3D` 球场场景演绎、Pitch Lab 球路演示、记分牌算分计算器与回放控制。
* 通过 `/api/glossary`、`/api/glossary/[id]` 与受 Header 密钥恒定时间校验保护的 `POST /api/glossary/revalidate` 支持缓存按需刷新。

### 三、互动小游戏实验室（`/games`）
* **PS5 风格全屏游戏大厅 (`/games`)**：横向卡片切换，停留 1.5s 自动切换为实时 3D 演示动画，左上角提供返回门户入口（支持校验安全的 `from` 站内回跳路径）。
* **3D 主审好坏球 (`/games/umpire`)**：固定主审后方偏左视角，支持 **11 种球路**（四缝线直球、曲球、滑球、滑曲球、伸卡球、卡特球、指叉球、变速球、横扫滑球、蝴蝶球、螺旋球）与简单/困难好球带模式；3s 倒计时判罚、裁判好坏球动作及屏幕边缘绿/红光反馈，错 3 次失败、对 10 球通关。
* **3D 模拟打击笼 (`/games/batting`)**：好球带正面视角，长按拖动球棒（绿色高亮甜蜜点）、松手挥棒，按击球时机与接触位置判定全垒打、安打或出局，打出 3 支全垒打通关。
* **3D 王牌投球对决 (`/games/pitching`)**：投手后方视角，可选速球型（火球男）/变化球型（七彩变化球）/全能型（全能王牌）3 名投手，合计覆盖全部 **11 种球路**；选点 → 选球种 → 同心圆缩圈蓄力，AI 打者算法决策，累计三振 3 名打者通关。

### 四、进阶与门控模块（`/quiz`、`/pitches`）
* **实战场景题 (`/quiz`)**：通过 `level-1.json` ~ `level-3.json` 提供小白入门、初窥门径、大佬挑战三档进阶题库，支持前戏定格作答与分步 3D 复盘（受 `NEXT_PUBLIC_ENABLE_QUIZ` 门控）。
* **3D 球种图鉴 (`/pitches`)**：集中对比 11 种主流与稀有投球球路的握法、旋转轴与轨迹（`status: "coming_soon"` 期间返回 404）。

---

## 5. 自建服务器部署架构

1. **构建配置**：在 `next.config.ts` 中启用 `output: 'standalone'` 与 `cacheComponents: true`。执行 `pnpm build` 后，Next.js 会生成 `.next/standalone` 目录，仅包含运行所需的精简文件与 `server.js`。
2. **进程守护**：服务器上使用 **PM2**（`pm2 start .next/standalone/server.js --name pp-baseball`）或 **Docker** 容器运行 Node 服务（默认监听 `3000` 端口）。
3. **反向代理与 HTTPS**：使用 **Nginx** 将 80/443 端口流量反向代理至本地 `3000` 端口，配置 SSL 证书并开启 Gzip/Brotli 压缩及静态资源缓存（`/_next/static/`）。

---

## 6. 移动端适配原则

考虑到国内推广流量主要来自手机端（微信、小红书、B站外链）：
* **Mobile-First 布局**：所有科普卡片、术语面板与导航菜单优先按单列竖屏设计，保证单手可读可点。
* **交互防误触**：打击与投球小游戏采用指针捕获（`setPointerCapture`）防脱手；3D 好坏球采用底部左右大按钮（`坏球 Ball` / `好球 Strike`）。
* **渲染性能控制**：3D 场景限制 `devicePixelRatio` 上限（最高 `2`），并在页面不可见或滑出视口时自动降频休眠，同时在卸载/切换时递归销毁 Geometry、Material 与 `CanvasTexture`，避免高分屏手机发热与内存泄漏。
