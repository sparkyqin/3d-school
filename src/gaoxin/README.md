# 科技三路可步行街区

游戏的唯一地图。沿科技三路步行，经校门进入庭院，穿过教学楼一层的门即可进入教室。过街天桥、升旗、课堂和体育馆共用同一场景与坐标系。

## 依据与取舍

- [西安市学校名录](https://www.xa.gov.cn/gk/jyly/xxml/1888041878157320194.html)用于确认科技三路 10 号校址。
- [OpenStreetMap 地图](https://www.openstreetmap.org/way/313208278)用于核对道路、球场及街区关系。© [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，ODbL。另以 Esri World Imagery 目视核对相对位置。没有把地图瓦片、卫星影像或照片打包进游戏。
- [校门照片](https://www.sxeduzx.com/yingyong/shixijidi/2024-03-22/1530.html)用于对照红墙、白色校名、窗格和立面色彩。

沿科技三路斜向路段设置局部横轴，游戏图上方为路北一侧，非正北。街区按游戏步行尺度手工绘制，楼高、立面细节、天桥上下口、进出通道、路面标线和通行方式均有简化。校园活动、室内和人物属于虚构内容。不能用于现实导航。

## 验证

用 Python Playwright 运行 scripts/test-gaoxin.py。覆盖校门、连廊、天桥、横道、三个教室、体育馆、四季、升旗、书包和旧链接。
