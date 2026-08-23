# 校园自由活动（3D）

Three.js 校园开放世界小游戏：白天按时段作息（早读 / 上课 / 课间 / 午休 / 放学），校园内可进教室、图书馆、食堂、体育馆、实验室、宿舍、办公楼，可乘电梯、交朋友聊天、答题得分、篮球投篮，放学校门口与家长同行回家，还有昼夜循环、天气与云。

## 技术栈

- **[Vite](https://vitejs.dev/)** — 开发服务器 + 构建
- **[TypeScript](https://www.typescriptlang.org/)** — 渐进式类型（模块拆分中）
- **[Three.js](https://threejs.org/)** `0.160.0` — 3D 渲染（与原单文件版本同版本，渲染行为零变化）

## 本地开发

```bash
npm install
npm run dev      # 开发服务器（默认 http://localhost:5173）
npm run build    # 产物输出到 dist/
npm run preview  # 本地预览构建产物
npm run typecheck # TypeScript 类型检查
```

## 项目结构

```
src/
├── main.ts            # 入口：渲染器 / 昼夜系统 / 玩家 / NPC / 状态机 / 输入 / UI / 主循环
├── world/
│   ├── campus.ts      # 校园 + 城市场景搭建（buildCampus(scene) → 返回场景句柄）
│   ├── config.ts      # 建筑布局常量
│   ├── textures.ts    # 程序化贴图（CanvasTexture）
│   ├── collision.ts   # AABB 碰撞系统（colliders 注册表 + collidePlayer）
│   ├── character.ts   # 角色工厂（玩家 + NPC 共用 makeStudent）
│   └── vehicles.ts    # 车辆工厂（汽车 / 公交车 / 地铁车厢）
├── npc/
│   ├── chatTopics.ts  # NPC 聊天话题数据
│   └── npcData.ts     # NPC 学生定义与活动区域点
└── systems/
    ├── daycycle.ts    # 昼夜时间常量、天空关键帧、作息时间表
    ├── audio.ts       # WebAudio 铃声 + 语音朗读
    ├── pathfinding.ts # A* 寻路（格点网格 + 门洞走廊开凿）
    ├── basketball.ts  # 篮球小游戏（投篮物理 + 进筐判定）
    └── quizData.ts    # 知识问答题库
```

## 部署到 GitHub Pages

1. 将本项目推送到 GitHub 仓库：

   ```bash
   git init
   git add .
   git commit -m "init: vite + three 校园游戏"
   git branch -M main
   git remote add origin <你的仓库地址>
   git push -u origin main
   ```

2. 在仓库 **Settings → Pages** 中，将 **Build and deployment** 的 **Source** 选择为 **GitHub Actions**。

3. 之后每次 `push` 到 `main` 分支，`.github/workflows/deploy.yml` 会自动构建 `dist/` 并部署。

> `vite.config.ts` 中已设置 `base: './'`，因此即使部署在仓库子路径（`https://<用户名>.github.io/<仓库名>/`）也能正确加载资源。
