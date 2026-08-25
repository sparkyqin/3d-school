// npc/npcData.ts —— NPC 学生定义与活动区域点（纯数据）
// 阶段3（GDD §3 NPC 群像）：四个具名角色替换匿名学生流——
//   林小天（社牛体能担当·四驱车）替换阿杰；苏雅（学霸钢琴手·同桌）替换小雨；
//   张老师由原"王老师"改名（chatTopics 同步）；周大爷（门卫）常驻西门，不参与作息。

import * as THREE from 'three';
import { CAF, DORM, GYM, FIELD, COURT, PLAY, GARDEN, FOUNTAIN } from '../world/config';

// 区域点（开阔地）
export const doorW = new THREE.Vector3(0, 0, -16);        // 主楼门口
export const cafFront = new THREE.Vector3(CAF.cx, 0, CAF.cz + CAF.d / 2 + 2); // 食堂门前
export const cafPlaza = new THREE.Vector3(CAF.cx, 0, 30); // 食堂前广场（南侧开阔）
export const dormFront = new THREE.Vector3(DORM.cx, 0, DORM.cz + DORM.d / 2 + 2);
export const breakSpots = [
  new THREE.Vector3(PLAY.cx, 0, PLAY.cz + 2),
  new THREE.Vector3(FIELD.cx, 0, FIELD.cz),
  new THREE.Vector3(GARDEN.x, 0, GARDEN.z),
  new THREE.Vector3(FOUNTAIN.x, 0, FOUNTAIN.z),       // 喷泉旁
  new THREE.Vector3(COURT.cx, 0, COURT.cz),
  new THREE.Vector3(GYM.cx - 6, 0, GYM.cz + GYM.d / 2 + 4),
  new THREE.Vector3(FOUNTAIN.x, 0, FOUNTAIN.z + 20), // 喷泉南侧开阔地
  new THREE.Vector3(CAF.cx, 0, CAF.cz - 30),          // 食堂北侧开阔地
];
// 午餐围坐点：食堂（CAF.cx=-55）南侧开阔地，围绕 (CAF.cx, CAF.cz+5) 的一圈座位
const LUNCH_C = { x: CAF.cx, z: CAF.cz + 5 };
export const lunchSpots = [
  new THREE.Vector3(LUNCH_C.x,       0, LUNCH_C.z - 3),
  new THREE.Vector3(LUNCH_C.x,       0, LUNCH_C.z + 1),
  new THREE.Vector3(LUNCH_C.x - 3,   0, LUNCH_C.z),
  new THREE.Vector3(LUNCH_C.x + 3,   0, LUNCH_C.z),
  new THREE.Vector3(LUNCH_C.x,       0, LUNCH_C.z + 5),
  new THREE.Vector3(LUNCH_C.x - 3,   0, LUNCH_C.z + 4),
  new THREE.Vector3(LUNCH_C.x + 3,   0, LUNCH_C.z + 4),
  new THREE.Vector3(LUNCH_C.x,       0, LUNCH_C.z - 7),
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
  // desk 0 是玩家课桌（0,-23）旁的同桌位 → 苏雅是玩家同桌（GDD：怯场支线的贴身互动）
  { name: '苏雅', hair: 0x3e2723, top: 0x1976d2, bottom: 0x263238, desk: 0, break: 2, shoe: 0x263238 },
  { name: '林小天', hair: 0x212121, top: 0x2e7d32, bottom: 0x37474f, desk: 1, break: 1, shoe: 0x1b1b1b },
  { name: '婷婷', hair: 0x5d4037, top: 0xad1457, bottom: 0x4a148c, desk: 2, break: 4, shoe: 0x880e4f },
  { name: '小磊', hair: 0x4e342e, top: 0xef6c00, bottom: 0x4e342e, desk: 3, break: 3, shoe: 0xbf360c },
  { name: '悦悦', hair: 0x6a3f1f, top: 0x7b1fa2, bottom: 0x37474f, desk: 4, break: 5, shoe: 0x4a148c },
  { name: '明轩', hair: 0x3e2723, top: 0x00838f, bottom: 0x263238, desk: 5, break: 6, shoe: 0x212121 },
  { name: '思思', hair: 0x8d4e85, top: 0xf06292, bottom: 0x4a148c, desk: 6, break: 7, shoe: 0x880e4f },
  { name: '浩然', hair: 0x212121, top: 0x5d4037, bottom: 0x3e2723, desk: 7, break: 0, shoe: 0x1b1b1b },
];

// 周大爷（门卫老爷爷）：常驻校门传达室前，不做作息调度
// 位置在校门内西侧传达室门前（GATE_Z=105 一线，门柱 x=±12 之间为门洞，站传达室旁不挡路）
export const GATEKEEPER_POS = new THREE.Vector3(-17, 0, 101.5);
export const GATEKEEPER_DEF = {
  name: '周大爷',
  skin: 0xd7b899, hair: 0xf5f5f5,      // 满头白发
  top: 0x1f3a5f, bottom: 0x263238, shoe: 0x212121,   // 深蓝门卫制服
  scale: 0.92,   // 微驼背的老人家，比学生矮一点
};
