# 科技三路可步行街区

游戏地点菜单或儿童手帐中的「西安高新一小」打开 `?kids=1&visit=gaoxin`。室外场景单独加载，课堂、体育馆和升旗活动沿用故事校园，原有本地存档不变。拖动镜头，左下角摇杆或 WASD 移动，M 切换俯瞰。

## 依据与取舍

- [西安市学校名录](https://www.xa.gov.cn/gk/jyly/xxml/1888041878157320194.html)用于确认科技三路 10 号校址。
- [OpenStreetMap 地图](https://www.openstreetmap.org/way/313208278)用于核对道路、球场及街区关系。© [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，ODbL。另以 Esri World Imagery 目视核对相对位置。没有把地图瓦片、卫星影像或照片打包进游戏。
- [校门照片](https://www.sxeduzx.com/yingyong/shixijidi/2024-03-22/1530.html)用于对照红墙、白色校名、窗格和立面色彩。

沿科技三路斜向路段设置局部横轴，游戏图上方为路北一侧，非正北。街区按游戏步行尺度手工绘制，楼高、立面细节、天桥上下口、进出通道、路面标线和通行方式均有简化。校园活动、室内和人物属于虚构内容。不能用于现实导航。

## 验证

构建后在 dist 目录启动 HTTP 服务，将 GAME_URL 指向该服务并用 Python Playwright 运行 scripts/test-gaoxin.py。测试覆盖校门、连廊、桥面、两端楼梯、北侧球场、横屏地点按钮和返回课堂。
