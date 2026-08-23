// systems/daycycle.ts —— 昼夜时间常量、天空关键帧与作息时间表（纯函数/纯数据）

import * as THREE from 'three';

export const DAY_LEN = 600;      // 一天实际时长（秒）≈10分钟/天，避免时间过飞
export function hourNow(dayTime) { return 7 + (dayTime / DAY_LEN) * 15; } // 7:00 → 22:00
export function dayFrac(dayTime) { return dayTime / DAY_LEN; }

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
export function skyState(frac) {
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

export function periodAt(h) {
  if (h < 8.0)  return { name: '早读',   type: 'read',   subject: 'chinese' };
  if (h < 9.2)  return { name: '上课·语文', type: 'class', subject: 'chinese' };
  if (h < 9.8)  return { name: '课间',   type: 'break' };
  if (h < 11.0) return { name: '上课·数学', type: 'class', subject: 'math' };
  if (h < 11.5) return { name: '课间操', type: 'exercise' };
  if (h < 12.4) return { name: '上课·英语', type: 'class', subject: 'english' };
  if (h < 13.8) return { name: '午休',   type: 'lunch' };
  if (h < 14.8) return { name: '上课·语文', type: 'class', subject: 'chinese' };
  if (h < 15.8) return { name: '活动课', type: 'activity' };
  if (h < 16.5) return { name: '放学',   type: 'after' };
  return { name: '夜晚·自由', type: 'night' };
}
