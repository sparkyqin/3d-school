// systems/timetable.ts —— 节点课表面板（GDD §3：每日节点切换）
// 展示 daycycle.NODES 的当日作息，当前节点高亮、已过节点变暗；
// 纯信息面板（pointer-events:none），不暂停游戏、不抢鼠标。
// Tab 键 / 触屏「课表」按钮开关，由 main.ts 接线。

import { NODES, nodeAt } from './daycycle';

export interface TimetableContext {
  getHour(): number;   // 当前游戏时刻（7~22 小数）
}

function fmtHour(h: number): string {
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
}

export function createTimetable(ctx: TimetableContext) {
  const el = document.getElementById('timetable');
  const listEl = document.getElementById('timetableList');
  if (!el || !listEl) return { toggle() {}, tick() {} };

  let open = false;
  let lastKey = '';

  function render() {
    const h = ctx.getHour();
    const cur = nodeAt(h);
    lastKey = cur.key;
    listEl.innerHTML = '';
    NODES.forEach(n => {
      const row = document.createElement('div');
      row.className = 'tt-row' + (n.key === cur.key ? ' current' : '') + (n.end <= h ? ' past' : '');
      const time = document.createElement('span');
      time.className = 'tt-time';
      time.textContent = fmtHour(n.start);
      const name = document.createElement('span');
      name.className = 'tt-name';
      // 大课间是"局域限时"节点：游戏时钟冻结 + 真实倒计时，加 ⏱ 标记提示
      name.textContent = (n.type === 'exercise' ? '⏱ ' : '') + n.name;
      row.append(time, name);
      listEl.appendChild(row);
    });
  }

  function openPanel() {
    open = true;
    render();
    el.style.display = 'block';
  }
  function close() {
    open = false;
    el.style.display = 'none';
  }
  function toggle() { open ? close() : openPanel(); }

  // 开着的时候跟随节点切换刷新高亮（每帧调用，节点没变时不重绘）
  function tick() {
    if (!open) return;
    if (nodeAt(ctx.getHour()).key !== lastKey) render();
  }

  return { toggle, open: openPanel, close, tick };
}
