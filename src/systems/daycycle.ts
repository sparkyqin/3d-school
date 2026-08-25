// systems/daycycle.ts —— 昼夜时间常量、天空关键帧与作息时间表（纯函数/纯数据）

import * as THREE from 'three';

export const DAY_LEN = 600;      // 一天实际时长（秒）≈10分钟/天，避免时间过飞
export function hourNow(dayTime: number): number { return 7 + (dayTime / DAY_LEN) * 15; } // 7:00 → 22:00
export function dayFrac(dayTime: number): number { return dayTime / DAY_LEN; }

// 天空关键帧（插值）
export const SKY = [
  { f: 0.00, sky: 0x9ed2ff, fog: 0xcfe4ff, sun: [0.6, 0.9, 0.35], sunI: 0.75, hemiI: 0.72, sunC: 0xfff2d6 }, // 7:00
  { f: 0.28, sky: 0x74c6f2, fog: 0xbcdff5, sun: [0.1, 1.0, 0.2], sunI: 1.15, hemiI: 0.85, sunC: 0xfff6e0 }, // ~11:12
  { f: 0.44, sky: 0x68c2f0, fog: 0xaeddf5, sun: [-0.2, 1.0, 0.1], sunI: 1.2, hemiI: 0.85, sunC: 0xfff6e0 }, // ~13:36
  { f: 0.60, sky: 0x8cc4ef, fog: 0xc2d9ee, sun: [-0.5, 0.9, 0.3], sunI: 0.95, hemiI: 0.72, sunC: 0xffe8c8 }, // ~16:00
  { f: 0.74, sky: 0xffa36b, fog: 0xecc0a6, sun: [-0.72, 0.5, 0.4], sunI: 0.35, hemiI: 0.5, sunC: 0xffc9a0 },  // ~18:06 黄昏
  { f: 0.82, sky: 0x3a4a6b, fog: 0x3a4a6b, sun: [-0.9, 0.25, 0.3], sunI: 0.14, hemiI: 0.36, sunC: 0x9fb4d8 }, // ~19:18
  { f: 1.00, sky: 0x0e1b30, fog: 0x0e1b30, sun: [0.0, 0.7, 0.2], sunI: 0.08, hemiI: 0.3, sunC: 0xaac4ff },   // 22:00
];

export function v3lerp(a: number[], b: number[], t: number): number[] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
export function skyState(frac: number) {
  let a = SKY[0], b = SKY[SKY.length - 1];
  for (let i = 0; i < SKY.length - 1; i++) {
    if (frac >= SKY[i].f && frac <= SKY[i + 1].f) { a = SKY[i]; b = SKY[i + 1]; break; }
  }
  const span = (b.f - a.f) || 1;
  const t = Math.max(0, Math.min(1, (frac - a.f) / span));
  return {
    sky: new THREE.Color(a.sky).lerp(new THREE.Color(b.sky), t),
    fog: new THREE.Color(a.fog).lerp(new THREE.Color(b.fog), t),
    sunC: new THREE.Color(a.sunC).lerp(new THREE.Color(b.sunC), t),
    sunI: a.sunI + (b.sunI - a.sunI) * t,
    hemiI: a.hemiI + (b.hemiI - a.hemiI) * t,
    dir: v3lerp(a.sun, b.sun, t),
  };
}

// hourNow 参数化: nightFactor(h)
export function nightFactor(hour: number): number {
  return Math.max(0, Math.min(1, (hour - 18.2) / 1.8));
}

// 作息时间表
// 各节"上课"轮流科目：语文→数学→英语→语文→数学（让玩家能上到语文课）
export const CLASS_SUBJECTS = ['chinese', 'math', 'english', 'chinese', 'math'];
export const SUBJECT_LABEL = { math: '数学', chinese: '语文', english: '英语' };

// ---------------------------------------------------------------------------
// 节点制时间表（GDD §3：每日节点切换 + 局域限时）
//   [07:50 晨间通勤] → [08:20 晨读/晨会] → [08:40 课堂] → [09:20 大课间(限时)]
//   → [12:00 午餐/午休] → [15:30 课后托管/活动] → [16:30 自由放学]
// type 沿用旧时段语义（read/class/break/exercise/lunch/activity/after/night），
// NPC 路由 / 老师作息 / 答题科目等下游逻辑无需感知节点制。
// 大课间为"局域限时"节点：游戏时钟冻结，屏幕显示真实倒计时（BIG_BREAK_SECONDS）。
// ---------------------------------------------------------------------------
export interface TimeNode {
  start: number; end: number;             // 小时（7~22）
  key: string; name: string; type: string;
  subject?: string;                       // class/read 节点的科目
  timeScale?: 0;                          // 预留：时钟冻结标记
}
export const NODES: TimeNode[] = [
  { start: 7.0,    end: 7.833, key: 'commute',  name: '晨间通勤', type: 'commute' },
  { start: 7.833,  end: 8.2,   key: 'arrival',  name: '到校准备', type: 'break' },
  { start: 8.2,    end: 8.667, key: 'morning',  name: '晨读·晨会', type: 'read',   subject: 'chinese' },
  { start: 8.667,  end: 9.333, key: 'class1',   name: '第1节·语文', type: 'class', subject: 'chinese' },
  { start: 9.333,  end: 9.5,   key: 'bigBreak', name: '大课间', type: 'exercise' },
  { start: 9.5,    end: 11.0,  key: 'class2',   name: '第2节·数学', type: 'class', subject: 'math' },
  { start: 11.0,   end: 11.5,  key: 'class3',   name: '第3节·英语', type: 'class', subject: 'english' },
  { start: 11.5,   end: 12.0,  key: 'break2',   name: '课间', type: 'break' },
  { start: 12.0,   end: 13.8,  key: 'lunch',    name: '午餐·午休', type: 'lunch' },
  { start: 13.8,   end: 14.5,  key: 'class4',   name: '第4节·语文', type: 'class', subject: 'chinese' },
  { start: 14.5,   end: 15.3,  key: 'class5',   name: '第5节·数学', type: 'class', subject: 'math' },
  { start: 15.3,   end: 16.5,  key: 'care',     name: '课后托管', type: 'activity' },
  { start: 16.5,   end: 18.2,  key: 'after',    name: '放学', type: 'after' },
  { start: 18.2,   end: 22.0,  key: 'night',    name: '夜晚·自由', type: 'night' },
];
// 大课间真实倒计时（秒）：期间游戏时钟冻结，倒计时结束直接跳到下一节点
export const BIG_BREAK_SECONDS = 600;

// 大课间节点结束时刻（跳转用，避免 main 硬编码魔数）
export const BIG_BREAK_END = 9.5;

export function nodeAt(h: number): TimeNode {
  for (const n of NODES) if (h < n.end) return n;
  return NODES[NODES.length - 1];
}
// 兼容别名：旧代码 periodAt(h) 继续可用（返回节点对象，含 name/type/subject）
export const periodAt = nodeAt;
