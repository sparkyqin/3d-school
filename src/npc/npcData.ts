// npc/npcData.ts —— NPC 学生定义与活动区域点（纯数据）

import * as THREE from 'three';
import { CAF, DORM, GYM, FIELD, COURT, PLAY, GARDEN } from '../world/config';

// 区域点（开阔地）
export const doorW = new THREE.Vector3(0, 0, -16);        // 主楼门口
export const cafFront = new THREE.Vector3(CAF.cx, 0, CAF.cz + CAF.d / 2 + 2); // 食堂门前
export const cafPlaza = new THREE.Vector3(CAF.cx, 0, 30); // 食堂前广场（南侧开阔）
export const dormFront = new THREE.Vector3(DORM.cx, 0, DORM.cz + DORM.d / 2 + 2);
export const breakSpots = [
  new THREE.Vector3(PLAY.cx, 0, PLAY.cz + 2),
  new THREE.Vector3(FIELD.cx, 0, FIELD.cz),
  new THREE.Vector3(GARDEN.x, 0, GARDEN.z),
  new THREE.Vector3(0, 0, 40),
  new THREE.Vector3(COURT.cx, 0, COURT.cz),
  new THREE.Vector3(GYM.cx - 6, 0, GYM.cz + GYM.d / 2 + 4),
  new THREE.Vector3(0, 0, 60),
  new THREE.Vector3(-55, 0, 25),
];
export const lunchSpots = [
  new THREE.Vector3(-55, 0, 52), new THREE.Vector3(-55, 0, 56),
  new THREE.Vector3(-58, 0, 55), new THREE.Vector3(-52, 0, 55),
  new THREE.Vector3(-55, 0, 60), new THREE.Vector3(-58, 0, 59),
  new THREE.Vector3(-52, 0, 59), new THREE.Vector3(-55, 0, 48),
];
// 课间操站位：分散在操场各处，避免全部挤在一个点
export const exerciseSpots = [
  new THREE.Vector3(FIELD.cx - 7, 0, FIELD.cz + 3),
  new THREE.Vector3(FIELD.cx + 7, 0, FIELD.cz + 3),
  new THREE.Vector3(FIELD.cx - 7, 0, FIELD.cz - 4),
  new THREE.Vector3(FIELD.cx + 7, 0, FIELD.cz - 4),
  new THREE.Vector3(FIELD.cx, 0, FIELD.cz + 6),
  new THREE.Vector3(FIELD.cx - 4, 0, FIELD.cz + 9),
  new THREE.Vector3(FIELD.cx + 4, 0, FIELD.cz + 9),
  new THREE.Vector3(FIELD.cx, 0, FIELD.cz - 7),
];
export const npcDefs = [
  { name: '小雨', hair: 0x3e2723, top: 0x1976d2, bottom: 0x263238, desk: 0, break: 2, shoe: 0x263238 },
  { name: '阿杰', hair: 0x212121, top: 0x2e7d32, bottom: 0x37474f, desk: 1, break: 1, shoe: 0x1b1b1b },
  { name: '婷婷', hair: 0x5d4037, top: 0xad1457, bottom: 0x4a148c, desk: 2, break: 4, shoe: 0x880e4f },
  { name: '小磊', hair: 0x4e342e, top: 0xef6c00, bottom: 0x4e342e, desk: 3, break: 3, shoe: 0xbf360c },
  { name: '悦悦', hair: 0x6a3f1f, top: 0x7b1fa2, bottom: 0x37474f, desk: 4, break: 5, shoe: 0x4a148c },
  { name: '明轩', hair: 0x3e2723, top: 0x00838f, bottom: 0x263238, desk: 5, break: 6, shoe: 0x212121 },
  { name: '思思', hair: 0x8d4e85, top: 0xf06292, bottom: 0x4a148c, desk: 6, break: 7, shoe: 0x880e4f },
  { name: '浩然', hair: 0x212121, top: 0x5d4037, bottom: 0x3e2723, desk: 7, break: 0, shoe: 0x1b1b1b },
];
