import type { Vector3 } from 'three';

// Optional walkthrough. Progress depends on actual position, including elevator and stair height.
const path: [number, number, number, string, number][] = [
  [16.9, 203.35, 6, '绕过床尾', 0.85],
  [17.25, 206, 6, '穿过卧室门', 0.82],
  [19.7, 206, 6, '进入客厅', 1.35],
  [26.7, 205.7, 6, '绕过沙发', 0.86],
  [26.7, 210.3, 6, '前往入户门', 0.8],
  [24, 210.6, 6, '靠近家门，按交互开门', 1.2],
  [24, 214, 6, '到走廊，按交互乘电梯', 1.45],
  [24, 214, 0, '乘电梯到一楼', 2],
  [24, 196, 0, '出单元门', 2],
  [24, 179, 0, '穿过花园', 1.9],
  [25.4, 160, 0, '绿灯过街，进入梧桐里', 1.5],
  [25.4, 131.8, 0, '沿巷子走到商业街', 1.3],
  [0, 131.6, 0, '沿人行道前往斑马线', 2],
  [0, 106, 0, '绿灯过街，从南门进校', 3],
  [1, 56, 0, '沿主路经过广场', 4],
  [1, -11, 0, '沿主路前往教学楼', 3],
  [21.4, -12, 0, '转向教学楼东梯', 2],
  [21.4, -40, 7, '沿内侧楼梯上二楼', 1.45],
  [16.2, -40, 7, '从平台进入走廊', 1.3],
  [16.2, -20.4, 7, '穿过侧廊', 1.5],
  [8.5, -20.4, 7, '走到自然科学教室', 1.35],
  [8.5, -26, 7, '进教室', 1.8],
];
export function route() {
  const guide = document.createElement('button');
  guide.id = 'walkguide';
  document.body.append(guide);
  let index = -1;
  guide.onclick = () => {
    index = -1;
    guide.hidden = true;
  };
  return {
    start: (enabled: boolean) => {
      index = enabled ? 0 : -1;
      guide.hidden = !enabled;
    },
    tick(p: Vector3, yaw: number, blocked: boolean) {
      guide.hidden = blocked || index < 0;
      if (guide.hidden) return;
      if (index === path.length) {
        guide.textContent = '已到达自然科学教室   ×';
        return;
      }
      if (p.y < 1 && p.z > 195 && path[index][2] === 6) index = path.findIndex((stop) => stop[2] === 0);
      const [x, z, h, label, r] = path[index];
      const d = Math.hypot(p.x - x, p.z - z);
      const a = Math.atan2(x - p.x, p.z - z) + (yaw % (Math.PI * 2));
      const arrow = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][(Math.round((a * 4) / Math.PI) + 8) % 8];
      const line = (d < 0.8 ? '·' : arrow) + '  ' + label + '    ×';
      if (guide.textContent !== line) guide.textContent = line;
      if (d <= r && Math.abs(h - p.y) < 1.1) index++;
    },
  };
}
