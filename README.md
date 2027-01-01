# 风从操场来 · 西安高新一小

[从科技三路校门出发](https://sparkyqin.github.io/3d-school/)

游戏只加载一张高新一小及周边街区地图。过街天桥、校门、三栋教学楼的教室、操场和体育馆都可以步行到达。建筑和道路依据公开资料近似重建，游戏内的室内布置、人物和活动属于创作。参见[地图依据与取舍](src/gaoxin/README.md)。

## 怎么玩

- 左手使用摇杆，右手拖动画面。键盘可用 WASD 移动，左右方向键转身，按住 Shift 跑步，E 互动，M 切换俯瞰。
- 点击左上角「俯瞰街区」可以看自己所在的位置，也能直接选择地点。过街可以走天桥，或在路口沿斑马线通行。
- 右上角的季节和时间可以打开课表。早上可参加升旗。进入教学楼后放好书包，跟着老师上课。每个游戏日有两节课，每节两道题。
- 课间可在体育馆和室外篮球场投篮。放学背上书包，在课表中选择「迎接新一天」，季节随游戏日更替。
- 浏览器在本机保存进度。旧版在家中书桌上的书包改为随身携带，已留在教室的书包保留在教学楼中。旧故事地图的地点和任务已退出游戏。

## 开发和发布

使用 Node.js 22.6 及以上版本。安装依赖后运行开发服务器。

```sh
npm ci
npm run dev
```

`src/start.ts` 只启动 `src/gaoxin/play.ts`。街区建模和地面绘制在 `city.ts` 和 `ground.ts`，校内空间在 `rooms.ts`，校园活动与课表在 `day.ts` 和 `lessons.ts`。历史场景代码不再随入口加载。

```sh
npm run typecheck
npm test
npm run build
python -m http.server 5299 -d dist
```

在另一终端运行 `python scripts/test-gaoxin.py`。需要 Playwright 和 Chromium，可通过 CHROME 指定浏览器路径。历史场景的端到端脚本仅适用于对应旧版本。

推送 main 后 GitHub Actions 自动构建并将 dist 发布至 GitHub Pages。

## 资源说明

项目包含通过 Blender 制作的家具样板和材质。环境贴图源自 Blender 4.3 自带的 city.exr，由 Greg Zaal 创作，来自 [Poly Haven](https://polyhaven.com/)，使用 CC0 授权。生成工具见 `scripts/furniture.py` 和 `scripts/finishes.py`。
