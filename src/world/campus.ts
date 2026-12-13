// world/campus.ts —— 校园场景搭建（围墙 / 建筑 / 绿地 / 街景 / 云）

import * as THREE from 'three';
import {
  CAMPUS_HALF_X, CAMPUS_HALF_Z, GATE_HALF, GATE_Z, WORLD_MIN, WORLD_MAX,
  MAIN, LIB, GYM, LAB, CAF, DORM, ADMIN, FIELD, COURT, PLAY, FOUNTAIN, GARDEN, FLAG,
  WEST_GATE,
} from './config';
import { makeGroundTexture, makeWallTexture, makeCityWindowTexture, makeRoadTexture } from './textures';
import { addCollider } from './collision';
import { stdMat } from './matCache';

/** buildCampus 返回的场景句柄（main.ts 装配层消费） */
export interface CampusHandles {
  ground: THREE.Mesh;
  cars: THREE.Group[];
  hoopPos: THREE.Vector3;
  accessibleBuildings: any[];
  swing: THREE.Object3D;
  seesaw: THREE.Object3D;
  flag: THREE.Mesh;
  fountain: { base: THREE.Object3D; water: THREE.Mesh; jet: THREE.Mesh; drops: THREE.Points };
  lampHeads: any[];                 // 现为共享材质数组（[headMat]）
  clouds: THREE.Group[];
  npcDeskPos: [number, number][];
  teacherNPC: THREE.Object3D | null;
  gatekeeperNPC: THREE.Object3D | null;
  subjectBoard: THREE.Mesh | null;
  drawSubjectBoard(label: string): void;
  morningReadings: any[];
  libraryBooks: any[];
  ringZ1: number; ringZ2: number; ringX1: number; ringX2: number;
  nextMorningReading(): any;
}
import { makeStudent } from './character';
import { makeCar } from './vehicles';

export function buildCampus(scene: THREE.Scene): CampusHandles {
// 围墙（南面留大门缺口）
addCollider(-90, 90, -110.5, -109.6);          // 北墙
addCollider(-90, -12, 109.6, 110.5);           // 南墙-西门侧
addCollider(12, 90, 109.6, 110.5);             // 南墙-东门侧
addCollider(-90.5, -89.6, -110, 71);           // 西墙-北段（南段下方留西门洞 z∈[71,85]）
addCollider(-90.5, -89.6, 85, 110);            // 西墙-南段
addCollider(89.6, 90.5, -110, 110);            // 东墙

// 主教学楼墙体（南面留门洞 |x|<3）
addCollider(-19, 19, -42.5, -41.6);            // 背墙
addCollider(-19.5, -18.6, -42, -18);           // 西墙
addCollider(18.6, 19.5, -42, -18);             // 东墙
addCollider(-19, -3, -18.5, -17.6);            // 前墙-左
addCollider(3, 19, -18.5, -17.6);              // 前墙-右

// 图书馆/体育馆/实验楼/宿舍/行政楼的墙体碰撞由 hollowCampusBox 统一生成（北面留门洞）
// 厕所墙体（男女独立，留门洞）
addCollider(-19, -12, -53.5, -52.6);           // 男厕所背墙
addCollider(-19.5, -18.6, -53.5, -46.5);       // 男厕所西墙
addCollider(-12.5, -11.6, -53.5, -46.5);       // 男厕所东墙
addCollider(-19, -17, -46.5, -45.6);           // 男厕所前墙-左（留门洞 x∈[-17,-14]）
addCollider(-14, -12, -46.5, -45.6);           // 男厕所前墙-右
addCollider(-10, -3, -53.5, -52.6);            // 女厕所背墙
addCollider(-10.5, -9.6, -53.5, -46.5);        // 女厕所西墙
addCollider(-3.5, -2.6, -53.5, -46.5);         // 女厕所东墙
addCollider(-10, -8, -46.5, -45.6);            // 女厕所前墙-左（留门洞 x∈[-8,-5]）
addCollider(-5, -3, -46.5, -45.6);             // 女厕所前墙-右
// 食堂墙体碰撞由 hollowCampusBox 统一生成（北面大开口对应双开门）

// 食堂大门（双开门）
const cafDoorGroup = new THREE.Group();
const cafDoorMat = stdMat({ color: 0x5d4037, roughness: 0.7 });
const cafDoorL = new THREE.Mesh(new THREE.BoxGeometry(5, 4, 0.3), cafDoorMat);
cafDoorL.position.set(-58, 2, 65);
cafDoorL.castShadow = true;
cafDoorGroup.add(cafDoorL);
const cafDoorR = new THREE.Mesh(new THREE.BoxGeometry(5, 4, 0.3), cafDoorMat);
cafDoorR.position.set(-52, 2, 65);
cafDoorR.castShadow = true;
cafDoorGroup.add(cafDoorR);
// 门框
const cafFrameMat = stdMat({ color: 0x8d6e63, roughness: 0.6 });
const cafFrameTop = new THREE.Mesh(new THREE.BoxGeometry(12, 0.6, 0.4), cafFrameMat);
cafFrameTop.position.set(-55, 4.3, 65);
cafDoorGroup.add(cafFrameTop);
const cafFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4, 0.4), cafFrameMat);
cafFrameL.position.set(-61, 2, 65);
cafDoorGroup.add(cafFrameL);
const cafFrameR = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4, 0.4), cafFrameMat);
cafFrameR.position.set(-49, 2, 65);
cafDoorGroup.add(cafFrameR);
// 门把手
const cafHandleMat = stdMat({ color: 0xffd54f, metalness: 0.6, roughness: 0.3 });
const cafHandleL = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), cafHandleMat);
cafHandleL.position.set(-56, 2, 65.3);
cafDoorGroup.add(cafHandleL);
const cafHandleR = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), cafHandleMat);
cafHandleR.position.set(-54, 2, 65.3);
cafDoorGroup.add(cafHandleR);
scene.add(cafDoorGroup);

// 主教学楼大门（双开门 + 门框 + 把手）
const mainDoorGroup = new THREE.Group();
const mainDoorMat = stdMat({ color: 0x4a2c2a, roughness: 0.7 });
const mainDoorL = new THREE.Mesh(new THREE.BoxGeometry(2.5, 5, 0.3), mainDoorMat);
mainDoorL.position.set(-1.5, 2.5, -18);
mainDoorL.castShadow = true; mainDoorGroup.add(mainDoorL);
const mainDoorR = new THREE.Mesh(new THREE.BoxGeometry(2.5, 5, 0.3), mainDoorMat);
mainDoorR.position.set(1.5, 2.5, -18);
mainDoorR.castShadow = true; mainDoorGroup.add(mainDoorR);
const mainFrameMat = stdMat({ color: 0x6d4c41, roughness: 0.6 });
const mainFrameTop = new THREE.Mesh(new THREE.BoxGeometry(7, 0.6, 0.4), mainFrameMat);
mainFrameTop.position.set(0, 5.3, -18); mainDoorGroup.add(mainFrameTop);
const mainFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5, 0.4), mainFrameMat);
mainFrameL.position.set(-3.2, 2.5, -18); mainDoorGroup.add(mainFrameL);
const mainFrameR = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5, 0.4), mainFrameMat);
mainFrameR.position.set(3.2, 2.5, -18); mainDoorGroup.add(mainFrameR);
const mainHandleMat = stdMat({ color: 0xffd54f, metalness: 0.6, roughness: 0.3 });
const mainHandleL = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), mainHandleMat);
mainHandleL.position.set(-0.3, 2.5, -17.8); mainDoorGroup.add(mainHandleL);
const mainHandleR = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), mainHandleMat);
mainHandleR.position.set(0.3, 2.5, -17.8); mainDoorGroup.add(mainHandleR);
scene.add(mainDoorGroup);

// 体育馆大门
const gymDoorGroup = new THREE.Group();
const gymDoorMat = stdMat({ color: 0x37474f, roughness: 0.6 });
const gymDoorL = new THREE.Mesh(new THREE.BoxGeometry(3, 5, 0.3), gymDoorMat);
gymDoorL.position.set(GYM.cx - 1.5, 2.5, GYM.cz + GYM.d / 2 + 0.1);
gymDoorL.castShadow = true; gymDoorGroup.add(gymDoorL);
const gymDoorR = new THREE.Mesh(new THREE.BoxGeometry(3, 5, 0.3), gymDoorMat);
gymDoorR.position.set(GYM.cx + 1.5, 2.5, GYM.cz + GYM.d / 2 + 0.1);
gymDoorR.castShadow = true; gymDoorGroup.add(gymDoorR);
const gymFrameTop = new THREE.Mesh(new THREE.BoxGeometry(8, 0.6, 0.4), mainFrameMat);
gymFrameTop.position.set(GYM.cx, 5.3, GYM.cz + GYM.d / 2 + 0.1); gymDoorGroup.add(gymFrameTop);
scene.add(gymDoorGroup);

// 宿舍大门
const dormDoorGroup = new THREE.Group();
const dormDoorMat = stdMat({ color: 0x5d4037, roughness: 0.7 });
const dormDoorL = new THREE.Mesh(new THREE.BoxGeometry(2, 4, 0.3), dormDoorMat);
dormDoorL.position.set(DORM.cx - 1, 2, DORM.cz + DORM.d / 2 + 0.1);
dormDoorL.castShadow = true; dormDoorGroup.add(dormDoorL);
const dormDoorR = new THREE.Mesh(new THREE.BoxGeometry(2, 4, 0.3), dormDoorMat);
dormDoorR.position.set(DORM.cx + 1, 2, DORM.cz + DORM.d / 2 + 0.1);
dormDoorR.castShadow = true; dormDoorGroup.add(dormDoorR);
const dormFrameTop = new THREE.Mesh(new THREE.BoxGeometry(6, 0.5, 0.4), mainFrameMat);
dormFrameTop.position.set(DORM.cx, 4.3, DORM.cz + DORM.d / 2 + 0.1); dormDoorGroup.add(dormFrameTop);
scene.add(dormDoorGroup);

// 实验楼大门
const labDoorGroup = new THREE.Group();
const labDoorMat = stdMat({ color: 0x546e7a, roughness: 0.6 });
const labDoorL = new THREE.Mesh(new THREE.BoxGeometry(2, 4, 0.3), labDoorMat);
labDoorL.position.set(LAB.cx - 1, 2, LAB.cz + LAB.d / 2 + 0.1);
labDoorL.castShadow = true; labDoorGroup.add(labDoorL);
const labDoorR = new THREE.Mesh(new THREE.BoxGeometry(2, 4, 0.3), labDoorMat);
labDoorR.position.set(LAB.cx + 1, 2, LAB.cz + LAB.d / 2 + 0.1);
labDoorR.castShadow = true; labDoorGroup.add(labDoorR);
const labFrameTop = new THREE.Mesh(new THREE.BoxGeometry(6, 0.5, 0.4), mainFrameMat);
labFrameTop.position.set(LAB.cx, 4.3, LAB.cz + LAB.d / 2 + 0.1); labDoorGroup.add(labFrameTop);
scene.add(labDoorGroup);

// 行政楼大门
const adminDoorGroup = new THREE.Group();
const adminDoorMat = stdMat({ color: 0x78909c, roughness: 0.6 });
const adminDoorL = new THREE.Mesh(new THREE.BoxGeometry(2, 4, 0.3), adminDoorMat);
adminDoorL.position.set(ADMIN.cx - 1, 2, ADMIN.cz + ADMIN.d / 2 + 0.1);
adminDoorL.castShadow = true; adminDoorGroup.add(adminDoorL);
const adminDoorR = new THREE.Mesh(new THREE.BoxGeometry(2, 4, 0.3), adminDoorMat);
adminDoorR.position.set(ADMIN.cx + 1, 2, ADMIN.cz + ADMIN.d / 2 + 0.1);
adminDoorR.castShadow = true; adminDoorGroup.add(adminDoorR);
const adminFrameTop = new THREE.Mesh(new THREE.BoxGeometry(6, 0.5, 0.4), mainFrameMat);
adminFrameTop.position.set(ADMIN.cx, 4.3, ADMIN.cz + ADMIN.d / 2 + 0.1); adminDoorGroup.add(adminFrameTop);
scene.add(adminDoorGroup);
// 喷泉基座（近似方形）
addCollider(FOUNTAIN.x - 3.4, FOUNTAIN.x + 3.4, FOUNTAIN.z - 3.4, FOUNTAIN.z + 3.4);
/* ============================================================
   地面（校园草地 + 城市地块）
============================================================ */
const grassTex = makeGroundTexture('#6aa84f', g => `rgb(${Math.max(0,g-50)},${g+50},${Math.max(0,g-60)})`);
grassTex.repeat.set(40, 40);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700),
  new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
scene.add(ground);

// 校门内广场铺装
const plazaTex = makeGroundTexture('#b7a99a', g => `rgb(${g+50},${g+40},${g+30})`);
plazaTex.repeat.set(8, 8);
const plaza = new THREE.Mesh(new THREE.PlaneGeometry(60, 60),
  new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 1 }));
plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.03, 40); plaza.receiveShadow = true;
scene.add(plaza);

// 中央主路（校门 → 主楼）
const pathTex = makeGroundTexture('#c4b9ab', g => `rgb(${g+60},${g+50},${g+40})`);
pathTex.repeat.set(2, 26);
const mainPath = new THREE.Mesh(new THREE.PlaneGeometry(10, 125),
  new THREE.MeshStandardMaterial({ map: pathTex, roughness: 1 }));
mainPath.rotation.x = -Math.PI / 2; mainPath.position.set(0, 0.04, 45); mainPath.receiveShadow = true;
scene.add(mainPath);

// 横路（东西向，连接各区）
const eastWestPath = new THREE.Mesh(new THREE.PlaneGeometry(140, 8),
  new THREE.MeshStandardMaterial({ map: pathTex, roughness: 1 }));
eastWestPath.rotation.x = -Math.PI / 2; eastWestPath.position.set(0, 0.04, -12); eastWestPath.receiveShadow = true;
scene.add(eastWestPath);

/* ============================================================
   校园围墙 + 校门
============================================================ */
const wallMat = stdMat({ color: 0xd7ccc8, roughness: 0.9 });
const WALL_H = 3.5;
function wallSeg(w, d, x, z) {
  const s = new THREE.Mesh(new THREE.BoxGeometry(w, WALL_H, d), wallMat);
  s.position.set(x, WALL_H / 2, z); s.castShadow = true; s.receiveShadow = true;
  return s;
}
function wallCap(w, d, x, z) {
  const c = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.4, d + 0.2),
    stdMat({ color: 0xa1887f, roughness: 0.85 }));
  c.position.set(x, WALL_H + 0.2, z); c.castShadow = true; return c;
}
const wallGroup = new THREE.Group(); scene.add(wallGroup);
wallGroup.add(wallSeg(0.9, CAMPUS_HALF_Z * 2, CAMPUS_HALF_X, 0), wallCap(0.9, CAMPUS_HALF_Z * 2, CAMPUS_HALF_X, 0));
// 西墙拆两段留西门洞（z∈[71,85]，见 WEST_GATE）
{
  const wLenN = 71 - (-CAMPUS_HALF_Z);            // 北段长
  const wLenS = CAMPUS_HALF_Z - 85;               // 南段长
  const zN = -CAMPUS_HALF_Z + wLenN / 2, zS = 85 + wLenS / 2;
  wallGroup.add(wallSeg(0.9, wLenN, -CAMPUS_HALF_X, zN), wallCap(0.9, wLenN, -CAMPUS_HALF_X, zN));
  wallGroup.add(wallSeg(0.9, wLenS, -CAMPUS_HALF_X, zS), wallCap(0.9, wLenS, -CAMPUS_HALF_X, zS));
}
wallGroup.add(wallSeg(CAMPUS_HALF_X * 2, 0.9, 0, -CAMPUS_HALF_Z), wallCap(CAMPUS_HALF_X * 2, 0.9, 0, -CAMPUS_HALF_Z));
const sLen = CAMPUS_HALF_X - GATE_HALF;
wallGroup.add(wallSeg(sLen, 0.9, -(GATE_HALF + sLen / 2), CAMPUS_HALF_Z), wallCap(sLen, 0.9, -(GATE_HALF + sLen / 2), CAMPUS_HALF_Z));
wallGroup.add(wallSeg(sLen, 0.9, (GATE_HALF + sLen / 2), CAMPUS_HALF_Z), wallCap(sLen, 0.9, (GATE_HALF + sLen / 2), CAMPUS_HALF_Z));
function post(x, z) {
  const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, WALL_H + 0.6, 0.9),
    stdMat({ color: 0xa1887f, roughness: 0.85 }));
  p.position.set(x, (WALL_H + 0.6) / 2, z); p.castShadow = true; return p;
}
for (let x = -CAMPUS_HALF_X + 20; x < CAMPUS_HALF_X; x += 20) {
  if (Math.abs(x) < GATE_HALF) continue;
  wallGroup.add(post(x, CAMPUS_HALF_Z), post(x, -CAMPUS_HALF_Z));
}
for (let z = -CAMPUS_HALF_Z + 22; z < CAMPUS_HALF_Z; z += 22) {
  if (Math.abs(z - WEST_GATE.z) < 10) continue;   // 西墙跳过西门洞
  wallGroup.add(post(CAMPUS_HALF_X, z), post(-CAMPUS_HALF_X, z));
}

// 校门（南门）：两座陶板面砖门柱 + 柱顶灯 + 横匾式校名 + 内开 40° 的深灰铁艺推拉门
// 真实小学大门的样子——比人高的方柱、金属大门、柱顶一盏小灯，没有夸张的牌坊横梁。
const gateGroup = new THREE.Group(); scene.add(gateGroup);
const gatePostMat = stdMat({ color: 0xb0a99f, roughness: 0.8 });            // 浅暖灰陶板面砖
const gatePostTrimMat = stdMat({ color: 0x37474f, roughness: 0.6 });        // 深灰压顶/线条
const gateLeafMat = stdMat({ color: 0x4a5459, metalness: 0.6, roughness: 0.45 }); // 深灰静电喷粉金属门扇

// 门柱本体：主体段 + 深灰压顶 + 混凝土基座 + 柱身凹槽线条 + 侧壁夜灯
function gatePillar(x) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 7.2, 3.2), gatePostMat);
  body.position.set(x, 0.55 + 7.2 / 2, GATE_Z); body.castShadow = true; body.receiveShadow = true; g.add(body);
  // 混凝土基座（比柱身宽出一圈，落地收头）
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.9, 1.1, 3.9),
    stdMat({ color: 0x8d8d8d, roughness: 0.9 }));
  base.position.set(x, 0.55, GATE_Z); base.castShadow = true; base.receiveShadow = true; g.add(base);
  // 深灰压顶盖板（挑出柱面）
  const cap = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.32, 3.7), gatePostTrimMat);
  cap.position.set(x, 8.05, GATE_Z); cap.castShadow = true; g.add(cap);
  // 柱身水平凹槽线条（两道深色薄带，面砖柱的常见分缝）
  [2.6, 5.2].forEach(h => {
    const band = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.14, 3.3), gatePostTrimMat);
    band.position.set(x, 0.55 + h, GATE_Z); g.add(band);
  });
  // 柱顶小圆灯（乳白灯罩发光）
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12),
    stdMat({ color: 0xfff3d6, emissive: 0xffdf9e, emissiveIntensity: 0.8, roughness: 0.4 }));
  lamp.position.set(x, 8.5, GATE_Z); lamp.castShadow = true; g.add(lamp);
  return g;
}
gateGroup.add(gatePillar(-10.4), gatePillar(10.4));   // 柱外缘 x=±12，正好接上围墙

// 横匾式校名：金属边框吊装在门柱内侧、门洞正上方
const gateSignTex = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#f7f3ea'; x.fillRect(0, 0, 512, 128);
  x.strokeStyle = '#37474f'; x.lineWidth = 10; x.strokeRect(8, 8, 496, 112);
  x.fillStyle = '#1a3a5c'; x.font = 'bold 64px "Microsoft YaHei", sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('阳光小学', 256, 68);
  const t = new THREE.CanvasTexture(c);
  return t;
})();
const gateSign = new THREE.Mesh(new THREE.BoxGeometry(15, 2.2, 0.5), gatePostTrimMat);
gateSign.position.set(0, 8.0, GATE_Z); gateSign.castShadow = true; gateGroup.add(gateSign);
const gateSignFace = new THREE.Mesh(new THREE.PlaneGeometry(14.4, 1.7),
  new THREE.MeshStandardMaterial({ map: gateSignTex }));
gateSignFace.position.set(0, 8.0, GATE_Z - 0.26); gateGroup.add(gateSignFace);

// 双开铁艺大门：门扇从门柱向中间延伸，向内（校内）打开约 40°，中门洞可通行
function gateLeaf(hingeX, dir) {   // dir: -1 西侧门扇 / +1 东侧门扇
  const leaf = new THREE.Group();
  leaf.position.set(hingeX, 0, GATE_Z);
  const W = 8.4, H = 6.6;
  // 上下横梁 + 中横梁（把竖杆连成完整门扇）
  [H - 0.1, H * 0.62, H * 0.3, 0.1].forEach(ry => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(W, 0.14, 0.12), gateLeafMat);
    rail.position.set(-dir * W / 2, ry, 0); rail.castShadow = true; leaf.add(rail);
  });
  // 竖杆：外端（靠门柱）用粗方管作边框立柱，其余细圆钢
  for (let i = 0; i <= 6; i++) {
    const edge = i === 0 || i === 6;
    const picket = new THREE.Mesh(
      edge ? new THREE.BoxGeometry(0.18, H, 0.14)
           : new THREE.CylinderGeometry(0.05, 0.05, H, 8),
      gateLeafMat);
    picket.position.set(-dir * i * W / 6, H / 2, 0); picket.castShadow = true; leaf.add(picket);
  }
  // 门扇内端竖向拉手杆（推门的位置）
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 8), gateLeafMat);
  handle.position.set(-dir * (W - 0.35), H * 0.55, 0.16); handle.castShadow = true; leaf.add(handle);
  leaf.rotation.y = -dir * 0.7;   // 门洞端向内（-z）摆
  gateGroup.add(leaf);
}
gateLeaf(-8.8, -1);
gateLeaf(8.8, 1);

/* ------------------------------------------------------------
   西门（行人/电动车门，WEST_GATE）：铺砖广场 + 矮砖柱 + 电动伸缩门 + 闸机
   全部纯装饰不加 collider（沿用南门惯例），门洞 z∈[71,85] 对齐寻路格中心 74/78/82
------------------------------------------------------------ */
const westGateGroup = new THREE.Group(); scene.add(westGateGroup);
{
  const gz = WEST_GATE.z, gh = WEST_GATE.half;   // 门洞 z∈[gz-gh, gz+gh]
  // 矮砖柱（比南门门柱矮小，行人门尺度）
  const wgPillarMat = stdMat({ color: 0xcfa582, roughness: 0.9 });
  for (const pz of [gz - gh - 0.5, gz + gh + 0.5]) {
    const pg = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.6, 1.4), wgPillarMat);
    body.position.y = 1.3; body.castShadow = true; pg.add(body);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.3, 1.7),
      stdMat({ color: 0x5d4037, roughness: 0.85 }));
    cap.position.y = 2.75; cap.castShadow = true; pg.add(cap);
    pg.position.set(WEST_GATE.x, 0, pz);
    westGateGroup.add(pg);
  }
  // 电动伸缩门（折叠栅格）：门洞大半收拢在南半侧，北半侧敞开走人；黄色彩钢
  const extMat = stdMat({ color: 0xf9a825, metalness: 0.4, roughness: 0.5 });
  const extGroup = new THREE.Group();
  extGroup.position.set(WEST_GATE.x, 0, gz + 4.5);   // 收拢段占 z∈[81,86] 一带
  for (let i = 0; i < 5; i++) {
    const f = new THREE.Group();                     // 一节菱形栅格
    const zoff = -i * 1.1;
    for (const hy of [0.15, 1.15, 2.15]) {
      const rod = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.35), extMat);
      // 斜杆：绕 x 轴摆成菱形栅格
      rod.rotation.x = (hy === 1.15 ? 0.78 : -0.78);
      rod.position.set(0, hy, zoff - 0.3);
      f.add(rod);
    }
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.4, 0.16), extMat);
    post.position.set(0, 1.2, zoff - 0.55); post.castShadow = true; f.add(post);
    extGroup.add(f);
  }
  westGateGroup.add(extGroup);
  // 人行闸机 ×3（门洞内，矮闸门式翼闸）
  const tgMat = stdMat({ color: 0x546e7a, metalness: 0.5, roughness: 0.4 });
  for (const tz of [gz - 3, gz, gz + 3]) {
    const tg = new THREE.Group();
    const post1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 0.5), tgMat);
    post1.position.set(WEST_GATE.x - 1.2, 0.55, 0); post1.castShadow = true; tg.add(post1);
    const post2 = post1.clone(); post2.position.x = WEST_GATE.x + 1.2; tg.add(post2);
    // 闸翼（绿色摆闸片，默认开着一半）
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 1.1),
      stdMat({ color: 0x66bb6a, roughness: 0.5, transparent: true, opacity: 0.85 }));
    wing.position.set(WEST_GATE.x - 1.0, 0.55, 0.5); wing.rotation.y = 0.5; tg.add(wing);
    tg.position.set(0, 0, tz);
    westGateGroup.add(tg);
  }
  // 黄色隔离护栏（门外引导排队 + 门内分流）：低栏 + 竖管
  const railMat = stdMat({ color: 0xfbc02d, metalness: 0.3, roughness: 0.5 });
  function wgRail(x, z0, z1) {
    const len = z1 - z0;
    const r = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, len), railMat);
    bar.position.set(0, 0.75, len / 2); r.add(bar);
    const n = Math.max(2, Math.round(len / 2));
    for (let i = 0; i <= n; i++) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.75, 0.1), railMat);
      leg.position.set(0, 0.375, (len * i) / n); r.add(leg);
    }
    r.position.set(x, 0, z0);
    westGateGroup.add(r);
  }
  wgRail(WEST_GATE.x - 3, gz - 6, gz + 1);          // 门外西侧（西环路缘）
  wgRail(WEST_GATE.x + 3, gz + 1, gz + 8);          // 门内东侧（引导进广场）
  // 门牌
  const wgSign = makeBuildingSign('行人通道 · 西门', 7, 1.8, '#ffffff', '#1f3a5f');
  wgSign.position.set(WEST_GATE.x, 3.2, gz);
  wgSign.rotation.y = Math.PI / 2;                   // 面朝东西两侧
  westGateGroup.add(wgSign);
}

// 西门内铺砖广场 + 到主路的步道（仿校门内广场铺装）
{
  const plazaTex2 = makeGroundTexture('#b7a99a', g => `rgb(${g+50},${g+40},${g+30})`);
  const plaza2 = new THREE.Mesh(new THREE.PlaneGeometry(24, 24),
    new THREE.MeshStandardMaterial({ map: plazaTex2, roughness: 0.9 }));
  plaza2.rotation.x = -Math.PI / 2; plaza2.position.set(-80, 0.02, WEST_GATE.z);
  plaza2.receiveShadow = true; scene.add(plaza2);
  const walkTex = makeGroundTexture('#c4b9ab', g => `rgb(${g+60},${g+50},${g+40})`);
  const walk = new THREE.Mesh(new THREE.PlaneGeometry(66, 6),
    new THREE.MeshStandardMaterial({ map: walkTex, roughness: 0.9 }));
  walk.rotation.x = -Math.PI / 2; walk.position.set(-47, 0.02, WEST_GATE.z);
  walk.receiveShadow = true; scene.add(walk);
  // 广场花圃（呼应"西门的月季"台词）
  flowerBed(-86, WEST_GATE.z - 4);
}

// 建筑标识牌（Canvas 文字，挂在各建筑大门上方，面向玩家来路）
function makeBuildingSign(text, w, h, bg, fg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, 512, 128);
  x.strokeStyle = fg; x.lineWidth = 10; x.strokeRect(5, 5, 502, 118);
  x.fillStyle = fg; x.font = 'bold 72px "Microsoft YaHei", sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, transparent: true }));
  m.castShadow = true;
  return m;
}

// 旗杆
const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 9, 12),
  stdMat({ color: 0xdddddd, metalness: 0.6, roughness: 0.3 }));
flagPole.position.set(FLAG.x, 4.5, FLAG.z); flagPole.castShadow = true; scene.add(flagPole);
// 旗杆顶端金球
const flagCap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12),
  stdMat({ color: 0xffd54f, metalness: 0.8, roughness: 0.25 }));
flagCap.position.set(FLAG.x, 9.1, FLAG.z); scene.add(flagCap);
// 国旗：细分平面 + 五星贴图，靠旗杆端固定、自由端做波浪飘动
function makeFlagTexture() {
  const c = document.createElement('canvas'); c.width = 320; c.height = 210;
  const x = c.getContext('2d')!;
  x.fillStyle = '#ff3b3b'; x.fillRect(0, 0, 320, 210);
  // 画五角星（cx,cy 中心，r 外接半径，旋转角）
  function star(cx, cy, r, rot) {
    x.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 === 0 ? r : r * 0.382;
      const a = rot + i * Math.PI / 5;
      const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
      i === 0 ? x.moveTo(px, py) : x.lineTo(px, py);
    }
    x.closePath(); x.fill();
  }
  x.fillStyle = '#ffde00';
  star(50, 50, 26, -Math.PI / 2);          // 左上大星（一个角朝右上小星方向）
  // 4 颗小星，朝向大星中心
  const bigCx = 50, bigCy = 50;
  const small = [[110, 18], [138, 40], [138, 72], [110, 94]];
  for (const [sx, sy] of small) {
    const ang = Math.atan2(bigCy - sy, bigCx - sx);
    star(sx, sy, 9, ang);
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}
const flagGeo = new THREE.PlaneGeometry(3.2, 2.1, 10, 7);
const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({
  map: makeFlagTexture(), side: THREE.DoubleSide, roughness: 0.85,
}));
flag.position.set(FLAG.x + 1.6, 9.3, FLAG.z); flag.castShadow = true; scene.add(flag);

/* ============================================================
   主教学楼（6 层，地面层为室内教室）
============================================================ */
const buildGroup = new THREE.Group(); scene.add(buildGroup);
const gradePalette = [
  ['#ff8a80', '#ffd6d2'], ['#ffb74d', '#ffe0b2'], ['#ffd54f', '#fff3c4'],
  ['#81c784', '#c8e6c9'], ['#64b5f6', '#bbdefb'], ['#ba68c8', '#e1bee7'],
];

// 地面层：室内教室
const floorSlab = new THREE.Mesh(new THREE.BoxGeometry(MAIN.w, 0.5, MAIN.d),
  stdMat({ color: 0xe0e0e0, roughness: 0.9 }));
floorSlab.position.set(MAIN.cx, 0.25, MAIN.cz); floorSlab.receiveShadow = true;
buildGroup.add(floorSlab);

// 前墙玻璃（南面，留门洞）
const glassMat = new THREE.MeshStandardMaterial({
  color: 0xbfe3ff, transparent: true, opacity: 0.28, roughness: 0.2, side: THREE.DoubleSide,
  metalness: 0.1
});
const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(MAIN.w, 6.6), glassMat);
frontGlass.position.set(MAIN.cx, 3.3 + 0.4, MAIN.cz + MAIN.d / 2 + 0.01); buildGroup.add(frontGlass);
// 前墙门洞框（|x|<3 处开口）
const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(6, 6.6, 0.3),
  stdMat({ color: 0x37474f, roughness: 0.7 }));
doorFrame.position.set(MAIN.cx, 3.3 + 0.4, MAIN.cz + MAIN.d / 2); buildGroup.add(doorFrame);
// 侧墙 + 背墙
const sideTex = makeWallTexture('#e0e0e0', '#bfe3ff', 4, 2);
sideTex.repeat.set(1, 1);
const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7, MAIN.d),
  new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.85 }));
sideL.position.set(MAIN.cx - MAIN.w / 2, 3.5, MAIN.cz); sideL.castShadow = true; sideL.receiveShadow = true;
buildGroup.add(sideL);
const sideR = sideL.clone(); sideR.position.x = MAIN.cx + MAIN.w / 2; buildGroup.add(sideR);
const backW = new THREE.Mesh(new THREE.BoxGeometry(MAIN.w, 7, 0.4),
  new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.85 }));
backW.position.set(MAIN.cx, 3.5, MAIN.cz - MAIN.d / 2); backW.castShadow = true; backW.receiveShadow = true;
buildGroup.add(backW);
// 黑板
const blackboard = new THREE.Mesh(new THREE.BoxGeometry(12, 2.8, 0.3),
  stdMat({ color: 0x1b5e20, roughness: 0.6 }));
blackboard.position.set(MAIN.cx, 3.2, MAIN.cz - MAIN.d / 2 + 0.25); blackboard.castShadow = true;
buildGroup.add(blackboard);
// 讲台
const podium = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.3, 0.9),
  stdMat({ color: 0x6d4c41, roughness: 0.8 }));
podium.position.set(MAIN.cx, 0.65, MAIN.cz - MAIN.d / 2 + 3); podium.castShadow = true;
buildGroup.add(podium);
// 课桌（9 张：中间为玩家座位）+ 椅凳（桌面 y1.15，凳面 y0.45）
function makeDesk(x, z) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.7),
    stdMat({ color: 0x8d6e63, roughness: 0.8 }));
  top.position.y = 1.15; top.castShadow = true; g.add(top);
  for (let lx of [-0.55, 0.55]) for (let lz of [-0.2, 0.2]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6),
      stdMat({ color: 0x795548, roughness: 0.8 }));
    leg.position.set(lx, 0.55, lz); g.add(leg);
  }
  // 椅凳放在课桌北侧（学生面朝南 rot=π 坐下，臀部对准凳面）
  const stool = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 0.55),
    stdMat({ color: 0x8d6e63, roughness: 0.8 }));
  seat.position.y = 0.45; seat.castShadow = true; stool.add(seat);
  for (let lx of [-0.22, 0.22]) for (let lz of [-0.22, 0.22]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 6),
      stdMat({ color: 0x795548, roughness: 0.8 }));
    leg.position.set(lx, 0.225, lz); stool.add(leg);
  }
  stool.position.set(0, 0, 0.9);   // 课桌本地 +z（北）侧
  g.add(stool);
  g.position.set(x, 0, z);
  return g;
}
const playerDesk = makeDesk(0, -23); buildGroup.add(playerDesk);
const npcDeskPos: [number, number][] = [
  [-5, -24], [5, -24], [-9, -27], [9, -27],
  [-5, -28], [5, -28], [-9, -31], [9, -31],
];
npcDeskPos.forEach(([x, z]) => buildGroup.add(makeDesk(x, z)));

/* ------------------------------------------------------------
   教室细节（儿童视角主基地）：图书角 / 储物柜 / 小红花评价表 / 墙面装饰 / 软包墙裙
   全部无 collider（与课桌/讲台惯例一致）
------------------------------------------------------------ */
{
  // ---- 班级图书角（西南角）：三层阶梯书架（马卡龙色）+ 绘本 + 圆地毯 + 软垫 ----
  const cornerX = -15.5, cornerZ = -40;
  const shelf = new THREE.Group();
  const macarons = [0xffb3ba, 0xffdfba, 0xbaffc9];    // 粉/杏/绿三层
  const bookColors = [0xe53935, 0x8e24aa, 0x3949ab, 0x00897b, 0xfdd835, 0xfb8c00, 0xd81b60, 0x43a047];
  for (let lv = 0; lv < 3; lv++) {
    const w = 3.2 - lv * 0.9;                          // 阶梯式逐层收窄
    const board = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.9),
      stdMat({ color: macarons[lv], roughness: 0.7 }));
    board.position.set(0, 0.25 + lv * 0.42, 0); board.castShadow = true; shelf.add(board);
    // 每层摆几本彩色绘本书脊
    const n = 4 + lv;
    for (let b = 0; b < n; b++) {
      const bk = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34 - lv * 0.02, 0.6 - lv * 0.06),
        stdMat({ color: bookColors[(lv * 3 + b) % bookColors.length], roughness: 0.8 }));
      bk.position.set(-w / 2 + 0.3 + b * ((w - 0.6) / Math.max(1, n - 1)), 0.25 + lv * 0.42 + 0.18, 0);
      bk.rotation.z = (b % 3 === 0) ? 0.12 : 0;        // 偶尔一本斜靠
      bk.castShadow = true; shelf.add(bk);
    }
  }
  // 侧板
  for (const sx of [-1.65, 1.65]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 0.9),
      stdMat({ color: 0xffffff, roughness: 0.7 }));
    side.position.set(sx, 0.6, 0); side.castShadow = true; shelf.add(side);
  }
  shelf.position.set(cornerX, 0, cornerZ);
  shelf.rotation.y = Math.PI / 2;                      // 书架面朝东（教室中央）
  buildGroup.add(shelf);
  // 圆形卡通地毯（贴地圆盘）+ 两个彩色软垫
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.8, 24),
    stdMat({ color: 0xffcc80, roughness: 0.95 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(cornerX + 2.6, 0.53, cornerZ); rug.receiveShadow = true;
  buildGroup.add(rug);
  const rugRing = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.8, 24),
    stdMat({ color: 0xf06292, roughness: 0.95 }));
  rugRing.rotation.x = -Math.PI / 2; rugRing.position.set(cornerX + 2.6, 0.54, cornerZ);
  buildGroup.add(rugRing);
  for (const [cx2, cz2, cc] of [[cornerX + 2.1, cornerZ - 0.6, 0x4dd0e1], [cornerX + 3.1, cornerZ + 0.5, 0xaed581]]) {
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.14, 12),
      stdMat({ color: cc, roughness: 0.9 }));
    cushion.position.set(cx2, 0.6, cz2); cushion.castShadow = true; buildGroup.add(cushion);
  }

  // ---- 个人储物柜一排（后墙，避开 firstDay 储物柜交互点 x=10）----
  const lockerRow = new THREE.Group();
  const lockerW = 1.5;
  for (let i = 0; i < 10; i++) {
    const lx = -14 + i * lockerW;                       // x∈[-14, -0.5]
    const door2 = new THREE.Mesh(new THREE.BoxGeometry(lockerW - 0.08, 1.15, 0.06),
      stdMat({ color: i % 2 ? 0x90caf9 : 0xffb74d, roughness: 0.6 }));
    door2.position.set(lx, 0.6, 0.1); door2.castShadow = true; lockerRow.add(door2);
    // 每格一个把手
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6),
      stdMat({ color: 0x546e7a, metalness: 0.5, roughness: 0.4 }));
    knob.position.set(lx + lockerW / 2 - 0.18, 0.6, 0.16); lockerRow.add(knob);
    // 名字标签小色块（某几格微张，露出玩具一角）
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.18),
      stdMat({ color: 0xffffff, roughness: 0.9 }));
    tag.position.set(lx, 1.0, 0.17); lockerRow.add(tag);
  }
  lockerRow.position.set(0, 0, MAIN.cz - MAIN.d / 2 + 0.35);
  buildGroup.add(lockerRow);
  // 微张柜门 + 露出的四驱车盒子（装饰：第 3 格）
  const openDoor = new THREE.Mesh(new THREE.BoxGeometry(lockerW - 0.1, 1.15, 0.05),
    stdMat({ color: 0xffb74d, roughness: 0.6 }));
  openDoor.position.set(-14 + 2 * lockerW, 0.6, MAIN.cz - MAIN.d / 2 + 0.75);
  openDoor.rotation.y = -0.6; openDoor.castShadow = true; buildGroup.add(openDoor);
  const toyBox = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.4),
    stdMat({ color: 0xe53935, roughness: 0.6 }));
  toyBox.position.set(-14 + 2 * lockerW - 0.2, 0.24, MAIN.cz - MAIN.d / 2 + 0.4);
  toyBox.castShadow = true; buildGroup.add(toyBox);

  // ---- 小红花评价表（黑板右侧磁性板，Canvas 静态）----
  {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 170;
    const x2 = cv.getContext('2d');
    x2.fillStyle = '#fff8e1'; x2.fillRect(0, 0, 256, 170);
    x2.strokeStyle = '#e6a817'; x2.lineWidth = 6; x2.strokeRect(3, 3, 250, 164);
    x2.fillStyle = '#3a3a3a'; x2.font = 'bold 30px "Microsoft YaHei", sans-serif';
    x2.textAlign = 'center'; x2.textBaseline = 'middle';
    x2.fillText('小红花评价表', 128, 26);
    const names = ['苏雅', '林小天', '我', '陈默', '朵朵'];
    const flowers = [3, 2, 2, 1, 2];
    x2.font = '24px "Microsoft YaHei", sans-serif'; x2.textAlign = 'left';
    names.forEach((nm, i) => {
      const y = 60 + i * 22;
      x2.fillStyle = '#3a3a3a'; x2.fillText(nm, 22, y);
      x2.fillStyle = '#e91e63';
      x2.fillText('🌸'.repeat(flowers[i]), 90, y);
    });
    const tex = new THREE.CanvasTexture(cv);
    const board2 = new THREE.Mesh(new THREE.PlaneGeometry(3, 2),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    board2.position.set(9, 3.1, MAIN.cz - MAIN.d / 2 + 0.22);
    buildGroup.add(board2);
  }

  // ---- 墙面装饰：西墙学生自画像 ×4 + 东墙"好人好事榜" ----
  {
    const drawPortrait = (idx: number) => {
      const cv = document.createElement('canvas'); cv.width = 128; cv.height = 160;
      const x2 = cv.getContext('2d');
      const bg = ['#fff3e0', '#e1f5fe', '#f3e5f5', '#e8f5e9'][idx];
      x2.fillStyle = bg; x2.fillRect(0, 0, 128, 160);
      // 蜡笔风自画像：圆脸 + 五官 + 头发
      const skin = ['#f8d0b0', '#f5cba0', '#e8c39e', '#f8d0b0'][idx];
      x2.fillStyle = skin;
      x2.beginPath(); x2.arc(64, 78, 38, 0, Math.PI * 2); x2.fill();
      x2.fillStyle = ['#3e2723', '#212121', '#8d4e85', '#5d4037'][idx];
      x2.beginPath(); x2.arc(64, 58, 36, Math.PI, Math.PI * 2); x2.fill();   // 刘海
      x2.fillStyle = '#212121';
      x2.beginPath(); x2.arc(52, 76, 3.5, 0, Math.PI * 2); x2.arc(76, 76, 3.5, 0, Math.PI * 2); x2.fill();  // 眼
      x2.strokeStyle = '#212121'; x2.lineWidth = 2;
      x2.beginPath(); x2.arc(64, 88, 8, 0.2, Math.PI - 0.2); x2.stroke();    // 笑
      x2.fillStyle = '#ef5350';
      x2.fillRect(58, 94, 12, 3);                                             // 红领巾
      x2.fillStyle = '#3a3a3a'; x2.font = '16px "Microsoft YaHei", sans-serif';
      x2.textAlign = 'center'; x2.fillText('我的自画像', 64, 148);
      return new THREE.CanvasTexture(cv);
    };
    for (let i = 0; i < 4; i++) {
      const art = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.35),
        new THREE.MeshStandardMaterial({ map: drawPortrait(i), roughness: 0.9 }));
      art.position.set(MAIN.cx - MAIN.w / 2 + 0.22, 2.6 + (i % 2) * 1.7, -28 + Math.floor(i / 2) * 6);
      art.rotation.y = Math.PI / 2;                        // 面朝东（室内）
      buildGroup.add(art);
    }
    // 东墙：好人好事榜
    const cv2 = document.createElement('canvas'); cv2.width = 256; cv2.height = 170;
    const x3 = cv2.getContext('2d');
    x3.fillStyle = '#e8f5e9'; x3.fillRect(0, 0, 256, 170);
    x3.strokeStyle = '#43a047'; x3.lineWidth = 6; x3.strokeRect(3, 3, 250, 164);
    x3.fillStyle = '#2e7d32'; x3.font = 'bold 30px "Microsoft YaHei", sans-serif';
    x3.textAlign = 'center'; x3.textBaseline = 'middle';
    x3.fillText('好人好事英雄榜', 128, 28);
    x3.font = '20px "Microsoft YaHei", sans-serif'; x3.fillStyle = '#3a3a3a';
    ['帮助同学捡橡皮 +1', '扶摔倒的小朋友 +1', '给花坛浇水 +1'].forEach((s, i) => {
      x3.fillText('⭐ ' + s, 128, 68 + i * 30);
    });
    const tex2 = new THREE.CanvasTexture(cv2);
    const board3 = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.2),
      new THREE.MeshStandardMaterial({ map: tex2, roughness: 0.85 }));
    board3.position.set(MAIN.cx + MAIN.w / 2 - 0.22, 3.0, -27);
    board3.rotation.y = -Math.PI / 2;                       // 面朝西（室内）
    buildGroup.add(board3);
  }

  // ---- 软包墙裙（教室下半墙 1.2m 防磕碰色带）----
  const wainscotMat = stdMat({ color: 0xaed581, roughness: 0.95 });
  const wx0 = MAIN.cx - MAIN.w / 2 + 0.25, wx1 = MAIN.cx + MAIN.w / 2 - 0.25;
  const wz0 = MAIN.cz - MAIN.d / 2 + 0.25, wz1 = MAIN.cz + MAIN.d / 2 - 0.25;
  // 背墙（北）
  const wcN = new THREE.Mesh(new THREE.BoxGeometry(wx1 - wx0, 1.2, 0.06), wainscotMat);
  wcN.position.set(MAIN.cx, 0.6 + 0.5, wz0); buildGroup.add(wcN);
  // 侧墙（西/东）
  for (const sx of [wx0, wx1]) {
    const wc = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.2, wz1 - wz0), wainscotMat);
    wc.position.set(sx, 0.6 + 0.5, MAIN.cz); buildGroup.add(wc);
  }
  // 前墙（南）拆三段避开 |x|<3 门洞
  for (const [x0, x1] of [[-16, -3.2], [3.2, 16]] as [number, number][]) {
    const wc = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 1.2, 0.06), wainscotMat);
    wc.position.set((x0 + x1) / 2, 0.6 + 0.5, wz1); buildGroup.add(wc);
  }
}

// 老师（讲台旁，上课/早读时出现）
let teacherNPC = null;
{
  teacherNPC = makeStudent({
    skin: 0xf5cba0, hair: 0x212121, top: 0x2e7d32, bottom: 0x263238, shoe: 0x1a1a1a,
    ponytails: false, mouth: true,
  });
  teacherNPC.scale.setScalar(1.12);
  teacherNPC.position.set(0, 0, -38);      // 讲台前，面朝学生（+z）
  teacherNPC.rotation.y = 0;
  teacherNPC.visible = false;              // 仅在上课/早读时显示
  teacherNPC.userData.idleT = 0;
  buildGroup.add(teacherNPC);
}
// 周大爷（门卫老爷爷，阶段3）：常驻西门传达室前，永远在岗
let gatekeeperNPC = null;
{
  gatekeeperNPC = makeStudent({
    skin: 0xd7b899, hair: 0xf5f5f5,       // 满头白发（之前浅灰发色接近肤色，远看像光头）
    top: 0x1f3a5f, bottom: 0x263238, shoe: 0x212121,   // 深蓝门卫制服
    ponytails: false, mouth: true,
  });
  gatekeeperNPC.scale.setScalar(0.92);   // 微驼背的老人家，比学生矮一点
  // 门卫大檐帽（深蓝帽身 + 帽檐），让"门卫"身份一眼可辨
  const inner = gatekeeperNPC.children[0];
  const capMat = stdMat({ color: 0x1f3a5f, roughness: 0.7 });
  const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.6, 0.22, 16), capMat);
  capCrown.position.set(0, 2.98, -0.02); capCrown.castShadow = true; inner.add(capCrown);
  const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), capMat);
  capTop.position.set(0, 3.08, -0.02); capTop.castShadow = true; inner.add(capTop);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 16),
    stdMat({ color: 0x14283f, roughness: 0.7 }));
  brim.position.set(0, 2.9, 0.06); brim.scale.z = 1.15; brim.castShadow = true; inner.add(brim);
  gatekeeperNPC.position.set(-84, 0, 87);  // 西门传达室门前（广场北侧），不挡门洞
  gatekeeperNPC.rotation.y = Math.PI / 2; // 面朝校内（+x）
  gatekeeperNPC.userData.idleT = 0;
  buildGroup.add(gatekeeperNPC);
}
// 传达室（门卫小屋，西门内北侧）：砖房 + 坡顶 + 朝西面门洞的窗，周大爷的岗位
{
  const bx = -85, bz = 89, bw = 4.4, bd = 3.6, bh = 3;
  const booth = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd),
    stdMat({ color: 0xcfa582, roughness: 0.9 }));
  body.position.y = bh / 2; body.castShadow = true; body.receiveShadow = true; booth.add(body);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.6, 0.35, bd + 0.6),
    stdMat({ color: 0x5d4037, roughness: 0.9 }));
  roof.position.y = bh + 0.17; roof.castShadow = true; booth.add(roof);
  // 朝西（门洞方向）的大窗 + 窗框，夜里传达室的灯
  const win = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.3),
    new THREE.MeshStandardMaterial({ color: 0xb3e5fc, emissive: 0x8aacc8, emissiveIntensity: 0.25, roughness: 0.2 }));
  win.rotation.y = -Math.PI / 2; win.position.set(-bw / 2 - 0.01, 1.8, 0); booth.add(win);
  const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 2.4),
    stdMat({ color: 0x5d4037, roughness: 0.8 }));
  winFrame.position.set(-bw / 2, 1.8, 0); booth.add(winFrame);
  // 木门（朝南，正对广场）
  const door = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.1),
    new THREE.MeshStandardMaterial({ color: 0x4e342e, side: THREE.DoubleSide, roughness: 0.8 }));
  door.position.set(0.8, 1.05, bd / 2 + 0.01); booth.add(door);
  booth.position.set(bx, 0, bz); scene.add(booth);
  addCollider(bx - bw / 2 - 0.2, bx + bw / 2 + 0.2, bz - bd / 2 - 0.2, bz + bd / 2 + 0.2);
}

// 西门遮阳伞（传达室旁）：伞柱 + 锥面 + 小圆桌，入学签名卡领取台就设在伞下
{
  const umb = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8),
    stdMat({ color: 0x5d4037, roughness: 0.7 }));
  pole.position.y = 1.3; pole.castShadow = true; umb.add(pole);
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(2.2, 0.8, 10),
    stdMat({ color: 0xef5350, roughness: 0.8 }));
  canopy.position.y = 2.6; canopy.castShadow = true; umb.add(canopy);
  const table = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.06, 12),
    stdMat({ color: 0xffffff, roughness: 0.6 }));
  table.position.y = 0.75; table.castShadow = true; umb.add(table);
  umb.position.set(-85, 0, 85.5);
  scene.add(umb);
}
// 黑板上的科目提示牌（显示当前上什么课）
let subjectBoard = null;
{
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
  subjectBoard = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), mat);
  subjectBoard.position.set(MAIN.cx, 4.4, MAIN.cz - MAIN.d / 2 + 0.3);
  subjectBoard.visible = false;
  buildGroup.add(subjectBoard);
  subjectBoard.userData.cv = cv;
  subjectBoard.userData.tex = tex;
}
function drawSubjectBoard(label) {
  if (!subjectBoard) return;
  const cv = subjectBoard.userData.cv, tex = subjectBoard.userData.tex;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = '#fff3c4';
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.strokeStyle = '#e6a817'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, cv.width - 8, cv.height - 8);
  ctx.fillStyle = '#3a3a3a';
  ctx.font = 'bold 64px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, cv.width / 2, cv.height / 2);
  tex.needsUpdate = true;
}

// 2~6 层
for (let i = 1; i < MAIN.floors; i++) {
  const y = i * MAIN.floorH;
  const hex = gradePalette[i % gradePalette.length][0];
  const acc = gradePalette[i % gradePalette.length][1];
  const tex = makeWallTexture(hex, acc, 6, 1);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(MAIN.w, MAIN.floorH, MAIN.d),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
  floor.position.set(MAIN.cx, y + MAIN.floorH / 2, MAIN.cz);
  floor.castShadow = true; floor.receiveShadow = true;
  buildGroup.add(floor);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(MAIN.w + 0.6, 0.5, MAIN.d + 0.6),
    stdMat({ color: 0xffffff, roughness: 0.7 }));
  trim.position.set(MAIN.cx, y + 0.2, MAIN.cz); trim.castShadow = true;
  buildGroup.add(trim);
}
const roof2 = new THREE.Mesh(new THREE.BoxGeometry(MAIN.w + 1.2, 1.2, MAIN.d + 1.2),
  stdMat({ color: 0x5d4037, roughness: 0.8 }));
roof2.position.set(MAIN.cx, MAIN.floors * MAIN.floorH + 0.6, MAIN.cz); roof2.castShadow = true;
buildGroup.add(roof2);
// 主楼地面层墙体碰撞已在建筑定义处生成（见上文 376-381，北面门洞 |x|<3）

/* ============================================================
   其它校园建筑
============================================================ */
// 简易方楼
// 可进入建筑：中空墙体 + 地板 + 屋顶 + 北面门洞（可走进内部），并添加墙体碰撞
function hollowCampusBox(cx, cz, w, d, h, color, win, doorW) {
  const tex = makeWallTexture(color, win, 4, 2);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide });
  const floorMat = stdMat({ color: 0xbdbdbd, roughness: 0.9 });
  const th = 0.4, hw = doorW / 2;
  // 窗带高度（高楼开两排窗，矮房开一排）
  const winBands = h >= 10 ? [[2, 5], [6.4, 9.4]] : [[2, Math.min(5, h - 1)]];
  const xL = cx - w / 2, xR = cx + w / 2;
  const zS = cz - d / 2, zN = cz + d / 2;
  function seg(x0, x1, z0, z1, y0, y1, m) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m);
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
  }
  // 地板
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), floorMat);
  floor.position.set(cx, 0.15, cz); floor.receiveShadow = true; scene.add(floor);
  // 北墙（留门洞，两侧墙段同样开窗带）+ 南/西/东墙 + 屋顶
  {
    let ny = 0;
    for (const [y0, y1] of winBands) {
      if (y0 > ny) { seg(xL, cx - hw, zN - th, zN, ny, y0, mat); seg(cx + hw, xR, zN - th, zN, ny, y0, mat); }
      bandX(xL, cx - hw, zN - th, zN, y0, y1);
      bandX(cx + hw, xR, zN - th, zN, y0, y1);
      ny = y1;
    }
    seg(xL, cx - hw, zN - th, zN, ny, h, mat);
    seg(cx + hw, xR, zN - th, zN, ny, h, mat);
  }
  // 门洞上方墙（门楣）：补上大门上方的空白
  seg(cx - hw, cx + hw, zN - th, zN, 4.5, h, mat);
  // 南/西/东墙：实墙改为「窗间墙+玻璃窗带」，缓解室内四面实墙的压抑感
  // x 向墙体（南墙）在 [y0,y1] 生成窗间墙 + 玻璃
  function bandX(x0, x1, z0, z1, y0, y1) {
    const nWin = Math.max(2, Math.floor((x1 - x0) / 6));
    const wwu = (x1 - x0) / nWin;
    for (let i = 0; i < nWin; i++) {
      const wx0 = x0 + i * wwu, wx1 = wx0 + wwu, gxm = (wx0 + wx1) / 2;
      const gw = wwu * 0.6;
      seg(wx0, gxm - gw / 2, z0, z1, y0, y1, mat);
      seg(gxm + gw / 2, wx1, z0, z1, y0, y1, mat);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(gw, y1 - y0, th * 0.5), glassMat);
      pane.position.set(gxm, (y0 + y1) / 2, (z0 + z1) / 2);
      scene.add(pane);
    }
  }
  // z 向墙体（西/东墙）在 [y0,y1] 生成窗间墙 + 玻璃
  function bandZ(z0, z1, x0, x1, y0, y1) {
    const nWin = Math.max(2, Math.floor((z1 - z0) / 6));
    const wwu = (z1 - z0) / nWin;
    for (let i = 0; i < nWin; i++) {
      const wz0 = z0 + i * wwu, wz1 = wz0 + wwu, gzm = (wz0 + wz1) / 2;
      const gw = wwu * 0.6;
      seg(x0, x1, wz0, gzm - gw / 2, y0, y1, mat);
      seg(x0, x1, gzm + gw / 2, wz1, y0, y1, mat);
      const pane = new THREE.Mesh(new THREE.BoxGeometry((x1 - x0) * 0.5, y1 - y0, gw), glassMat);
      pane.position.set((x0 + x1) / 2, (y0 + y1) / 2, gzm);
      scene.add(pane);
    }
  }
  // 南墙（多层窗带，高楼开两排窗）
  let wy = 0;
  for (const [y0, y1] of winBands) {
    if (y0 > wy) seg(xL, xR, zS, zS + th, wy, y0, mat);
    bandX(xL, xR, zS, zS + th, y0, y1);
    wy = y1;
  }
  if (h > wy) seg(xL, xR, zS, zS + th, wy, h, mat);
  // 西/东墙（单排窗带）
  const [sy0, sy1] = winBands[0];
  seg(xL, xL + th, zS, zN, 0, sy0, mat);
  bandZ(zS, zN, xL, xL + th, sy0, sy1);
  seg(xL, xL + th, zS, zN, sy1, h, mat);
  seg(xR - th, xR, zS, zN, 0, sy0, mat);
  bandZ(zS, zN, xR - th, xR, sy0, sy1);
  seg(xR - th, xR, zS, zN, sy1, h, mat);
  seg(xL, xR, zS, zN, h, h + 0.5, roofMat);
  // 墙体碰撞（北面留门洞）
  addCollider(xL, cx - hw, zN - 0.9, zN);
  addCollider(cx + hw, xR, zN - 0.9, zN);
  addCollider(xL, xR, zS, zS + 0.9);
  addCollider(xL, xL + 0.9, zS, zN);
  addCollider(xR - 0.9, xR, zS, zN);
}
// 图书馆（含门，可进入）
hollowCampusBox(LIB.cx, LIB.cz, LIB.w, LIB.d, 14, '#90a4ae', '#cfd8dc', 6);
// 图书馆大门
const libDoorGroup = new THREE.Group();
const libDoorMat = stdMat({ color: 0x4e342e, roughness: 0.7 });
const libDoorL = new THREE.Mesh(new THREE.BoxGeometry(3, 4, 0.3), libDoorMat);
libDoorL.position.set(-59, 2, -32);
libDoorL.castShadow = true;
libDoorGroup.add(libDoorL);
const libDoorR = new THREE.Mesh(new THREE.BoxGeometry(3, 4, 0.3), libDoorMat);
libDoorR.position.set(-57, 2, -32);
libDoorR.castShadow = true;
libDoorGroup.add(libDoorR);
// 图书馆门框
const libFrameMat = stdMat({ color: 0x6d4c41, roughness: 0.6 });
const libFrameTop = new THREE.Mesh(new THREE.BoxGeometry(8, 0.6, 0.4), libFrameMat);
libFrameTop.position.set(-58, 4.3, -32);
libDoorGroup.add(libFrameTop);
const libFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4, 0.4), libFrameMat);
libFrameL.position.set(-61, 2, -32);
libDoorGroup.add(libFrameL);
const libFrameR = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4, 0.4), libFrameMat);
libFrameR.position.set(-55, 2, -32);
libDoorGroup.add(libFrameR);
// 图书馆门把手
const libHandleMat = stdMat({ color: 0xffd54f, metalness: 0.6, roughness: 0.3 });
const libHandleL = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), libHandleMat);
libHandleL.position.set(-58.5, 2, -31.8);
libDoorGroup.add(libHandleL);
const libHandleR = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), libHandleMat);
libHandleR.position.set(-57.5, 2, -31.8);
libDoorGroup.add(libHandleR);
scene.add(libDoorGroup);

// 图书馆内部书架和书籍
function makeBookshelf(x, z, rotY = 0) {
  const g = new THREE.Group();
  // 书架框架
  const shelfMat = stdMat({ color: 0x6d4c41, roughness: 0.8 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 0.6), shelfMat);
  frame.position.y = 1.5;
  frame.castShadow = true;
  g.add(frame);
  // 书架层板
  for (let i = 0; i < 4; i++) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 0.5), shelfMat);
    shelf.position.set(0, 0.4 + i * 0.7, 0);
    g.add(shelf);
  }
  // 书籍
  const bookColors = [0xe53935, 0x1e88e5, 0x43a047, 0xfdd835, 0x8e24aa, 0xff8f00];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 6; col++) {
      const bookColor = bookColors[(row * 6 + col) % bookColors.length];
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 0.5, 0.4),
        new THREE.MeshStandardMaterial({ color: bookColor, roughness: 0.6 })
      );
      book.position.set(-1.2 + col * 0.4, 0.55 + row * 0.7, 0);
      book.castShadow = true;
      g.add(book);
    }
  }
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  return g;
}

// 在图书馆内部放置书架
const libBookshelves = [];
libBookshelves.push(makeBookshelf(-63, -42, 0));
libBookshelves.push(makeBookshelf(-63, -38, 0));
libBookshelves.push(makeBookshelf(-53, -42, 0));
libBookshelves.push(makeBookshelf(-53, -38, 0));
libBookshelves.forEach(shelf => scene.add(shelf));

// 图书馆阅读桌
const libTable = new THREE.Mesh(
  new THREE.BoxGeometry(2.5, 0.1, 1.5),
  stdMat({ color: 0x8d6e63, roughness: 0.8 })
);
libTable.position.set(-58, 0.75, -40);
libTable.castShadow = true;
scene.add(libTable);
// 桌子腿
for (let lx of [-1, 1]) for (let lz of [-0.6, 0.6]) {
  const leg = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.75, 6),
    stdMat({ color: 0x6d4c41, roughness: 0.8 })
  );
  leg.position.set(-58 + lx, 0.375, -40 + lz);
  scene.add(leg);
}

// 桌上的书（可交互）
const bookOnTable = new THREE.Mesh(
  new THREE.BoxGeometry(0.6, 0.08, 0.8),
  stdMat({ color: 0xd32f2f, roughness: 0.6 })
);
bookOnTable.position.set(-58, 0.84, -40);
bookOnTable.castShadow = true;
scene.add(bookOnTable);

// 图书馆书籍内容
const libraryBooks = [
  { title: '《三体》', author: '刘慈欣', content: '文化大革命如火如荼进行的同时，军方探寻外星文明的绝秘计划"红岸工程"取得了突破性进展...' },
  { title: '《活着》', author: '余华', content: '地主少爷福来嗜赌成性，输光了家产。父亲被他活活气死，母亲也因病去世...' },
  { title: '《百年孤独》', author: '马尔克斯', content: '多年以后，面对行刑队，奥雷里亚诺·布恩迪亚上校将会回想起父亲带他去见识冰块的那个遥远的下午...' },
  { title: '《红楼梦》', author: '曹雪芹', content: '满纸荒唐言，一把辛酸泪。都云作者痴，谁解其中味...' },
];

// 早读课文（教室早读时显示，让玩家明确"早读"在做什么）
const morningReadings = [
  { title: '《静夜思》', author: '李白', content: '床前明月光，疑是地上霜。举头望明月，低头思故乡。' },
  { title: '《春晓》', author: '孟浩然', content: '春眠不觉晓，处处闻啼鸟。夜来风雨声，花落知多少。' },
  { title: '《咏鹅》', author: '骆宾王', content: '鹅鹅鹅，曲项向天歌。白毛浮绿水，红掌拨清波。' },
  { title: '《悯农》', author: '李绅', content: '锄禾日当午，汗滴禾下土。谁知盘中餐，粒粒皆辛苦。' },
];
let morningReadIdx = 0;

// 图书馆书籍交互点已合并到下方 interactables 数组（原 push 在 const 声明之前，触发 TDZ）
// 体育馆（大拱形顶 + 可进入室内）
hollowCampusBox(GYM.cx, GYM.cz, GYM.w, GYM.d, 10, '#546e7a', '#b0bec5', 6);
const gymRoof = new THREE.Mesh(new THREE.CylinderGeometry(GYM.d / 2, GYM.d / 2, GYM.w, 24, 1, false, 0, Math.PI),
  new THREE.MeshStandardMaterial({ color: 0x78909c, roughness: 0.8, side: THREE.DoubleSide }));
gymRoof.rotation.z = Math.PI / 2; gymRoof.rotation.y = Math.PI / 2;
gymRoof.position.set(GYM.cx, 10.6, GYM.cz); gymRoof.castShadow = true;
scene.add(gymRoof);
// 体育馆室内：木质篮球地板
const gymFloor = new THREE.Mesh(new THREE.BoxGeometry(GYM.w - 2, 0.08, GYM.d - 2),
  stdMat({ color: 0xc98d5f, roughness: 0.9 }));
gymFloor.position.set(GYM.cx, 0.4, GYM.cz); gymFloor.receiveShadow = true; scene.add(gymFloor);
const gymCircle = new THREE.Mesh(new THREE.CircleGeometry(3, 32),
  new THREE.MeshStandardMaterial({ color: 0xe65100, roughness: 0.8, side: THREE.DoubleSide }));
gymCircle.rotation.x = -Math.PI / 2; gymCircle.position.set(GYM.cx, 0.44, GYM.cz); scene.add(gymCircle);
// 实验楼（可进入）
hollowCampusBox(LAB.cx, LAB.cz, LAB.w, LAB.d, 21, '#b0bec5', '#eceff1', 4);
// 实验台（2 张）
function makeLabTable(x, z) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(3, 0.12, 1.2),
    stdMat({ color: 0x90a4ae, roughness: 0.6 }));
  top.position.y = 0.9; top.castShadow = true; g.add(top);
  for (let lx of [-1.2, 1.2]) for (let lz of [-0.4, 0.4]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 6),
      stdMat({ color: 0x546e7a, roughness: 0.8 }));
    leg.position.set(lx, 0.45, lz); g.add(leg);
  }
  // 烧瓶
  const flask = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.35, 8),
    new THREE.MeshStandardMaterial({ color: 0x80cbc4, transparent: true, opacity: 0.8 }));
  flask.position.set(0.6, 1.12, 0); g.add(flask);
  g.position.set(x, 0, z);
  return g;
}
[[-58, -2], [-58, 3]].forEach(([x, z]) => scene.add(makeLabTable(x, z)));
// 电脑房（实验楼内东侧一角，阶段4 打写小游戏）：一排小电脑桌 + 发光屏幕
const computerRow = new THREE.Group();
[[-53.5, 3.4], [-53.5, 1.6], [-53.5, -0.2]].forEach(([x, z]) => {
  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.8),
    stdMat({ color: 0xb0bec5, roughness: 0.7 }));
  desk.position.set(x, 0.72, z); desk.castShadow = true; computerRow.add(desk);
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x78909c }));
  legL.position.set(x - 0.6, 0.36, z); computerRow.add(legL);
  const legR = legL.clone(); legR.position.x = x + 0.6; computerRow.add(legR);
  // 显示器：黑框 + 发光屏（emissive 让它在室内也醒目）
  const scr = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x0a1420, emissive: 0x29b6f6, emissiveIntensity: 0.55, roughness: 0.4 }));
  scr.position.set(x, 1.02, z - 0.12); scr.rotation.y = Math.PI; computerRow.add(scr);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 8),
    new THREE.MeshStandardMaterial({ color: 0x37474f }));
  stand.position.set(x, 0.83, z - 0.12); computerRow.add(stand);
  // 小键盘
  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.18),
    stdMat({ color: 0xcfd8dc, roughness: 0.6 }));
  kb.position.set(x, 0.78, z + 0.18); computerRow.add(kb);
});
scene.add(computerRow);

/* ============================================================
   生态农场（第三幕研学副本，阶段5）：西南空地 x∈[-88,-72], z∈[24,46]
   蔬菜畦 + 小温室 + 竹竿 + 测量标尺 + 研学展板 + 周大爷的小屋
============================================================ */
// 农场泥土地面
const farmSoil = new THREE.Mesh(new THREE.PlaneGeometry(20, 26),
  stdMat({ color: 0x8d6e63, roughness: 1 }));
farmSoil.rotation.x = -Math.PI / 2; farmSoil.position.set(-80, 0.05, 35);
farmSoil.receiveShadow = true; scene.add(farmSoil);
// 白色低矮栅栏围一圈（留北面入口 z≈24）
const fenceMat = stdMat({ color: 0xf5f5f0, roughness: 0.8 });
function fenceSeg(x0: number, x1: number, z0: number, z1: number) {
  const horiz = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  const len = horiz ? x1 - x0 : z1 - z0;
  const n = Math.max(2, Math.round(len / 2));
  for (let i = 0; i < n; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.12), fenceMat);
    if (horiz) p.position.set(x0 + (i + 0.5) * (x1 - x0) / n, 0.5, (z0 + z1) / 2);
    else p.position.set((x0 + x1) / 2, 0.5, z0 + (i + 0.5) * (z1 - z0) / n);
    p.castShadow = true; scene.add(p);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(horiz ? len : 0.06, 0.07, horiz ? 0.06 : len), fenceMat);
    rail.position.set((x0 + x1) / 2, 0.75, (z0 + z1) / 2); scene.add(rail);
  }
}
fenceSeg(-88, -72, 46, 46.4);          // 南
fenceSeg(-88, -88.4, 24, 46);          // 西
fenceSeg(-72, -71.6, 24, 46);          // 东
// 北面留入口 x∈[-78,-74]，两侧短栅栏
fenceSeg(-88, -78, 24, 24.4);
fenceSeg(-74, -72, 24, 24.4);
addCollider(-88, -71.8, 46, 46.6);     // 南栅栏
addCollider(-88.4, -87.8, 24, 46.4);   // 西栅栏
addCollider(-72.2, -71.6, 24, 46.4);   // 东栅栏
// 农场木牌（入口旁，双立柱落地）
const farmSign = makeBuildingSign('🌾 生态农场', 6, 1.6, '#7cb342', '#ffffff');
farmSign.position.set(-70, 2.6, 25); farmSign.rotation.y = Math.PI / 5; scene.add(farmSign);
[-2, 2].forEach(off => {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.4, 8),
    stdMat({ color: 0x6d4c41, roughness: 0.9 }));
  post.position.set(-70 + off * Math.cos(Math.PI / 5), 1.2, 25 - off * Math.sin(Math.PI / 5));
  post.castShadow = true; scene.add(post);
});
// 蔬菜畦（4 条深色土垄 + 绿色作物行）
[[-80, 42], [-80, 38], [-80, 34], [-80, 30]].forEach(([x, z]) => {
  const bed = new THREE.Mesh(new THREE.BoxGeometry(10, 0.3, 2.4),
    stdMat({ color: 0x5d4037, roughness: 1 }));
  bed.position.set(x, 0.15, z); bed.receiveShadow = true; scene.add(bed);
  for (let i = -4; i <= 4; i++) {
    const crop = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6),
      stdMat({ color: 0x66bb6a, roughness: 0.9 }));
    crop.position.set(x + i * 1.1, 0.42, z); crop.castShadow = true; scene.add(crop);
  }
});
// 小温室（拱棚：半透明拱顶）
const greenhouse = new THREE.Group();
const ghFrame = new THREE.Mesh(
  new THREE.CylinderGeometry(3.2, 3.2, 8, 16, 1, false, 0, Math.PI),
  new THREE.MeshStandardMaterial({ color: 0xd7f0ee, transparent: true, opacity: 0.45, roughness: 0.15, side: THREE.DoubleSide }));
ghFrame.rotation.z = Math.PI / 2; ghFrame.rotation.y = Math.PI / 2;
ghFrame.position.set(-84.5, 0, 40); greenhouse.add(ghFrame);
for (const ez of [-4, 4]) {
  const end = new THREE.Mesh(new THREE.CircleGeometry(3.2, 16, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xd7f0ee, transparent: true, opacity: 0.4, side: THREE.DoubleSide }));
  end.position.set(-84.5, 0, 40 + ez); greenhouse.add(end);
}
// 温室里的幼苗
[[-86.5, 39], [-85.5, 41], [-83.5, 39.2], [-82.5, 40.8]].forEach(([x, z]) => {
  const s = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.6, 6),
    new THREE.MeshStandardMaterial({ color: 0x9ccc65 }));
  s.position.set(x, 0.3, z); greenhouse.add(s);
});
scene.add(greenhouse);
addCollider(-87.7, -81.3, 36.8, 43.2);
// 关卡1 道具：竹竿 + 测量标尺（农场中部空地）
const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2, 8),
  stdMat({ color: 0xc8a165, roughness: 0.8 }));
pole.position.set(-76, 1, 33); pole.castShadow = true; scene.add(pole);
// 竹竿影子（深色贴地长条，影长 3 米朝南偏西）
const poleShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 3),
  new THREE.MeshBasicMaterial({ color: 0x3e2f23, transparent: true, opacity: 0.45 }));
poleShadow.rotation.x = -Math.PI / 2; poleShadow.rotation.z = 0.5;
poleShadow.position.set(-75.2, 0.08, 34.2); scene.add(poleShadow);
// 卷尺标尺（黄色小盒 + 拉出的尺带）
const tapeBox = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.5),
  stdMat({ color: 0xfdd835, roughness: 0.5 }));
tapeBox.position.set(-77.2, 0.15, 32.2); tapeBox.castShadow = true; scene.add(tapeBox);
const tapeBand = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.02, 0.12),
  stdMat({ color: 0xfdd835, roughness: 0.5 }));
tapeBand.position.set(-75.9, 0.09, 32.2); tapeBand.rotation.y = 0.5; scene.add(tapeBand);
// 关卡3 道具：研学展板（木架 + 白板面）
const boardStand = new THREE.Group();
const bFrame = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.2, 0.12),
  stdMat({ color: 0x8d6e63, roughness: 0.8 }));
bFrame.position.y = 1.6; bFrame.castShadow = true; boardStand.add(bFrame);
const bFace = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.9, 0.06),
  stdMat({ color: 0xfafafa, roughness: 0.7 }));
bFace.position.set(0, 1.6, 0.08); boardStand.add(bFace);
// 展板上的小色块（成果板块）
for (const [bx, by, col] of [[-0.8, 2.1, 0x7cb342], [0.8, 2.1, 0x29b6f6], [-0.8, 1.1, 0xffca28], [0.8, 1.1, 0xef5350]] as [number, number, number][]) {
  const chip = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.75, 0.04),
    new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 }));
  chip.position.set(bx, by, 0.13); boardStand.add(chip);
}
const bLegL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.0, 1.2),
  new THREE.MeshStandardMaterial({ color: 0x5d4037 }));
bLegL.position.set(-1.4, 0.5, 0); boardStand.add(bLegL);
const bLegR = bLegL.clone(); bLegR.position.x = 1.4; boardStand.add(bLegR);
boardStand.position.set(-76, 0, 27); boardStand.rotation.y = Math.PI / 6;
scene.add(boardStand);
addCollider(-77.9, -74.1, 26.1, 27.9);
// 向日葵（农场南缘一排，呼应主题曲）
for (const sx of [-86, -83, -80, -77]) {
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.6, 6),
    new THREE.MeshStandardMaterial({ color: 0x558b2f }));
  stem.position.set(sx, 0.8, 44.5); stem.castShadow = true; scene.add(stem);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.18, 12),
    new THREE.MeshStandardMaterial({ color: 0xffca28, emissive: 0xffca28, emissiveIntensity: 0.18 }));
  head.position.set(sx, 1.7, 44.5); head.rotation.x = 0.4; head.castShadow = true; scene.add(head);
}
// 周大爷的小木屋（农场西南角，装饰）
const hutW = 5, hutD = 4, hutH = 3;
const hutBody = new THREE.Mesh(new THREE.BoxGeometry(hutW, hutH, hutD),
  stdMat({ color: 0xa1887f, roughness: 0.9 }));
hutBody.position.set(-84.5, hutH / 2, 26.5); hutBody.castShadow = true; hutBody.receiveShadow = true; scene.add(hutBody);
const hutRoof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 1.6, 4),
  stdMat({ color: 0x6d4c41, roughness: 0.9 }));
hutRoof.rotation.y = Math.PI / 4; hutRoof.position.set(-84.5, hutH + 0.8, 26.5); hutRoof.castShadow = true; scene.add(hutRoof);
addCollider(-87, -82, 24.5, 28.5);

/* ============================================================
   露天小舞台（第四幕舞台剧终局，阶段5）：西北空地，行政楼西侧草坪
   舞台 x∈[-40,-16], z∈[88,100]；观众席草坪 + 幕布 + 投影幕 + 钢琴
============================================================ */
// 舞台基座（木质台面）
const stageBase = new THREE.Mesh(new THREE.BoxGeometry(24, 1.0, 10),
  stdMat({ color: 0x8d6e63, roughness: 0.85 }));
stageBase.position.set(-28, 0.5, 94); stageBase.castShadow = true; stageBase.receiveShadow = true;
scene.add(stageBase);
addCollider(-40, -16, 89, 99.5);
// 舞台地板（浅色）
const stageFloor = new THREE.Mesh(new THREE.BoxGeometry(23.4, 0.1, 9.4),
  stdMat({ color: 0xd7ccc8, roughness: 0.7 }));
stageFloor.position.set(-28, 1.05, 94); stageFloor.receiveShadow = true; scene.add(stageFloor);
// 背景投影幕（大屏，黑板报投影在演出时用；emissive 让它在傍晚也醒目）
const projScreen = new THREE.Mesh(new THREE.BoxGeometry(16, 7, 0.3),
  new THREE.MeshStandardMaterial({ color: 0x0e1a2e, emissive: 0x7e57c2, emissiveIntensity: 0.35, roughness: 0.4 }));
projScreen.position.set(-28, 5.2, 98.8); scene.add(projScreen);
// 两侧幕布（紫红大柱）
for (const cx of [-37.5, -18.5]) {
  const curtain = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.9, 7.5, 12),
    stdMat({ color: 0xad1457, roughness: 0.9 }));
  curtain.position.set(cx, 4.5, 98.5); curtain.castShadow = true; scene.add(curtain);
}
// 顶部横幕
const valance = new THREE.Mesh(new THREE.BoxGeometry(20, 1.4, 0.5),
  stdMat({ color: 0x880e4f, roughness: 0.9 }));
valance.position.set(-28, 8.6, 98.5); scene.add(valance);
// 舞台左侧：三角钢琴（苏雅伴奏位）
const pianoBody = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 1.6),
  new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.35, metalness: 0.2 }));
pianoBody.position.set(-36, 1.55, 95.5); pianoBody.castShadow = true; scene.add(pianoBody);
const pianoLid = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 1.5),
  stdMat({ color: 0x1a1a1a, roughness: 0.3 }));
pianoLid.position.set(-36, 2.05, 95.3); pianoLid.rotation.y = 0.25; scene.add(pianoLid);
const pianoKeys = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 0.35),
  stdMat({ color: 0xfafafa, roughness: 0.4 }));
pianoKeys.position.set(-34.8, 1.55, 96.3); scene.add(pianoKeys);
// 话筒架（林小天领衔位）
const micPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 8),
  stdMat({ color: 0x9e9e9e, metalness: 0.6, roughness: 0.3 }));
micPole.position.set(-24, 1.85, 94.5); scene.add(micPole);
const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8),
  stdMat({ color: 0x424242, metalness: 0.5, roughness: 0.4 }));
micHead.position.set(-24, 2.7, 94.5); scene.add(micHead);
// 舞台灯架 + 暖色射灯（emissive）
for (const lx of [-36, -28, -20]) {
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 6),
    new THREE.MeshStandardMaterial({ color: 0x37474f }));
  bar.position.set(lx, 8.2, 96); scene.add(bar);
  const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.45, 10),
    new THREE.MeshStandardMaterial({ color: 0xffe082, emissive: 0xffd54f, emissiveIntensity: 0.9 }));
  spot.position.set(lx, 7.75, 96); spot.rotation.x = 0.5; scene.add(spot);
}
// 观众席：草坪上的小板凳两排
for (const rz of [84, 80]) for (const rx of [-36, -30, -24, -18]) {
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 0.5),
    stdMat({ color: 0x8d6e63, roughness: 0.9 }));
  bench.position.set(rx, 0.2, rz); bench.castShadow = true; scene.add(bench);
}
// 舞台木牌（观众席前，双立柱落地）
const stageSign = makeBuildingSign('🎭 汇演舞台', 6, 1.6, '#7e57c2', '#ffffff');
stageSign.position.set(-28, 3.4, 88.5); scene.add(stageSign);
[-2, 2].forEach(off => {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.6, 8),
    stdMat({ color: 0x5d4037, roughness: 0.9 }));
  post.position.set(-28 + off, 1.3, 88.5); post.castShadow = true; scene.add(post);
});

// 食堂（1 层 + 平顶，可进入；大开口 x∈[-61,-49] 对应双开门）
hollowCampusBox(CAF.cx, CAF.cz, CAF.w, CAF.d, 6, '#ffcc80', '#fff3e0', 12);
// 食堂餐桌（4 张）
function makeTable(x, z) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(2, 0.1, 1.2),
    stdMat({ color: 0xa1887f, roughness: 0.8 }));
  top.position.y = 0.75; top.castShadow = true; g.add(top);
  for (let lx of [-0.8, 0.8]) for (let lz of [-0.4, 0.4]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.75, 6),
      stdMat({ color: 0x6d4c41, roughness: 0.8 }));
    leg.position.set(lx, 0.4, lz); g.add(leg);
  }
  g.position.set(x, 0, z);
  return g;
}
[[-55, 50], [-55, 54], [-55, 58], [-58, 56], [-52, 56]].forEach(([x, z]) => scene.add(makeTable(x, z)));
// 食堂长凳：餐桌两侧（±z 1.0m），凳面高 0.45，就餐坐下时有依托
[[-55, 50], [-55, 54], [-55, 58], [-58, 56], [-52, 56]].forEach(([x, z]) => {
  for (const dz of [-1.0, 1.0]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.07, 0.4),
      stdMat({ color: 0x8d6e63, roughness: 0.8 }));
    bench.position.set(x, 0.45, z + dz); bench.castShadow = true;
    scene.add(bench);
    for (const lx of [-0.75, 0.75]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 6),
        stdMat({ color: 0x6d4c41, roughness: 0.8 }));
      leg.position.set(x + lx, 0.225, z + dz);
      scene.add(leg);
    }
  }
});

/* ------------------------------------------------------------
   食堂细节：保温分餐台 / 少数民族错峰通道 / 洗手池 / 虾壳小盘
------------------------------------------------------------ */
{
  const steelMat = stdMat({ color: 0xcfd8dc, metalness: 0.7, roughness: 0.3 });

  // ---- 保温分餐台（南墙内侧，大开口对面）：不锈钢台 + 玻璃防飞溅罩 + 五格餐盘 ----
  const servery = new THREE.Group();
  const counter = new THREE.Mesh(new THREE.BoxGeometry(14, 0.95, 1.6), steelMat);
  counter.position.y = 0.475; counter.castShadow = true; counter.receiveShadow = true; servery.add(counter);
  // 玻璃防飞溅罩（斜面 + 支架）
  const glass = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.06, 1.2),
    new THREE.MeshStandardMaterial({ color: 0xe1f5fe, transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.1 }));
  glass.position.set(0, 1.75, -0.15); glass.rotation.x = 0.25; servery.add(glass);
  for (const gx of [-6.5, 0, 6.5]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.8, 6), steelMat);
    strut.position.set(gx, 1.35, 0.45); servery.add(strut);
  }
  // 五格不锈钢餐盘样品（打菜窗口一排 ×3，格内食物色块取 DISHES 五色）
  const dishColors = [0x8d3b2e, 0xc62828, 0xe65100, 0xd4a017, 0x2e7d32];
  for (let t = 0; t < 3; t++) {
    const tray = new THREE.Group();
    const trayBase = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.9), steelMat);
    trayBase.position.y = 0.03; tray.add(trayBase);
    // 五格：一大四小（中间大格米饭，四角菜格）
    const cells = [[-0.5, -0.28, 0.34, 0.34], [0, -0.28, 0.34, 0.34], [0.5, -0.28, 0.34, 0.34], [-0.5, 0.28, 0.34, 0.34], [0.5, 0.28, 0.34, 0.34]];
    cells.forEach(([cx2, cz2, cw, cd], ci) => {
      const food = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.06, 0.1, cd - 0.06),
        stdMat({ color: dishColors[ci], roughness: 0.85 }));
      food.position.set(cx2, 0.1, cz2); tray.add(food);
    });
    tray.position.set(-4.5 + t * 4.5, 0.98, 0);
    servery.add(tray);
  }
  servery.position.set(CAF.cx, 0, CAF.cz - CAF.d / 2 + 1.4);   // 南墙内侧 z=46.5
  scene.add(servery);
  addCollider(CAF.cx - 7.2, CAF.cx + 7.2, CAF.cz - CAF.d / 2 + 0.5, CAF.cz - CAF.d / 2 + 2.3);

  // ---- 少数民族错峰专用分餐通道（分餐台东端）：立柱 + 链条 + 提示牌 ----
  const laneEnd = CAF.cx + 7.5;
  for (const cz2 of [CAF.cz - CAF.d / 2 + 1.2, CAF.cz - CAF.d / 2 + 3.2]) {
    const post2 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 8),
      stdMat({ color: 0xf9a825, roughness: 0.5 }));
    post2.position.set(laneEnd, 0.5, cz2); post2.castShadow = true; scene.add(post2);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.0, 6),
      stdMat({ color: 0x37474f, metalness: 0.5, roughness: 0.4 }));
    chain.rotation.x = Math.PI / 2; chain.position.set(laneEnd, 0.85, CAF.cz - CAF.d / 2 + 2.2);
    scene.add(chain);
  }
  {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
    const x2 = cv.getContext('2d');
    x2.fillStyle = '#fffde7'; x2.fillRect(0, 0, 256, 128);
    x2.strokeStyle = '#f9a825'; x2.lineWidth = 8; x2.strokeRect(4, 4, 248, 120);
    x2.fillStyle = '#3a3a3a'; x2.textAlign = 'center'; x2.textBaseline = 'middle';
    x2.font = 'bold 34px "Microsoft YaHei", sans-serif';
    x2.fillText('专用分餐通道', 128, 42);
    x2.font = '24px "Microsoft YaHei", sans-serif';
    x2.fillText('错峰取餐 · 温馨提示', 128, 88);
    const tex = new THREE.CanvasTexture(cv);
    const sign2 = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2),
      new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.8 }));
    sign2.position.set(laneEnd, 1.9, CAF.cz - CAF.d / 2 + 2.2);
    scene.add(sign2);
  }

  // ---- 洗手池 ×2（北开口两侧，一年级身高低矮款）+ 七步洗手法图 ----
  for (const [sx, side] of [[CAF.cx - 8, -1], [CAF.cx + 8, 1]] as [number, number][]) {
    const sink = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.75, 0.9), steelMat);
    base.position.y = 0.375; base.castShadow = true; base.receiveShadow = true; sink.add(base);
    // 内凹盆
    const basin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.55),
      stdMat({ color: 0xb0bec5, metalness: 0.6, roughness: 0.3 }));
    basin.position.y = 0.78; sink.add(basin);
    // 感应龙头
    const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.35, 8),
      stdMat({ color: 0x90a4ae, metalness: 0.7, roughness: 0.3 }));
    faucet.position.set(0, 0.95, -0.3); sink.add(faucet);
    const spout = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.2),
      stdMat({ color: 0x90a4ae, metalness: 0.7, roughness: 0.3 }));
    spout.position.set(0, 1.12, -0.2); sink.add(spout);
    // 泡泡洗手液机
    const soap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 0.14),
      stdMat({ color: 0x81c784, roughness: 0.5 }));
    soap.position.set(0.8, 1.0, 0); sink.add(soap);
    sink.position.set(sx, 0, CAF.cz + CAF.d / 2 - 1.2);      // 北开口两侧 z=63.8
    scene.add(sink);
    addCollider(sx - 1.2, sx + 1.2, CAF.cz + CAF.d / 2 - 1.7, CAF.cz + CAF.d / 2 - 0.7);
    // 七步洗手法卡通步骤图（贴墙，在洗手池上方）
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96;
    const x2 = cv.getContext('2d');
    x2.fillStyle = '#e1f5fe'; x2.fillRect(0, 0, 256, 96);
    x2.strokeStyle = '#0288d1'; x2.lineWidth = 4; x2.strokeRect(2, 2, 252, 92);
    x2.fillStyle = '#01579b'; x2.font = 'bold 22px "Microsoft YaHei", sans-serif';
    x2.textAlign = 'center'; x2.textBaseline = 'middle';
    x2.fillText('七步洗手法', 128, 20);
    x2.font = '18px "Microsoft YaHei", sans-serif'; x2.fillStyle = '#3a3a3a';
    x2.fillText('🖐 内 外 夹 弓 大 立 腕', 128, 58);
    x2.fillText('搓够 20 秒再冲水', 128, 80);
    const tex = new THREE.CanvasTexture(cv);
    const poster = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.75),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
    poster.position.set(sx, 2.0, CAF.cz + CAF.d / 2 - 0.15);
    poster.rotation.y = Math.PI;                              // 面朝南（室内）
    scene.add(poster);
  }

  // ---- 餐桌上的虾壳/鱼刺垃圾小盘（3 张桌）----
  for (const [tx, tz] of [[-55, 50], [-55, 58], [-52, 56]]) {
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.05, 10),
      stdMat({ color: 0xefefef, roughness: 0.6 }));
    dish.position.set(tx + 0.6, 0.83, tz); dish.castShadow = true; scene.add(dish);
    // 虾壳（粉色小段）×2
    for (const dz of [-0.06, 0.06]) {
      const shell = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.06),
        stdMat({ color: 0xf48fb1, roughness: 0.8 }));
      shell.position.set(tx + 0.6, 0.86, tz + dz); shell.rotation.y = dz * 8;
      scene.add(shell);
    }
  }
}
// 宿舍（4 层，可进入）
hollowCampusBox(DORM.cx, DORM.cz, DORM.w, DORM.d, 28, '#ffab91', '#ffe0e0', 4);
// 宿舍内部：上下铺床位
function makeBed(x, z, rotY = 0) {
  const g = new THREE.Group();
  const frameMat = stdMat({ color: 0x8d6e63, roughness: 0.8 });
  for (let lvl of [0, 1]) {
    const y = lvl * 1.5;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2, 0.1, 0.9), frameMat);
    frame.position.y = y + 0.55; frame.castShadow = true; g.add(frame);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.35),
      stdMat({ color: 0xffffff, roughness: 0.9 }));
    pillow.position.set(0.55, y + 0.65, 0); g.add(pillow);
    for (let px of [-0.8, 0.8]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.08), frameMat);
      post.position.set(px, y + 0.6, 0.4); g.add(post);
    }
  }
  g.position.set(x, 0, z); g.rotation.y = rotY;
  return g;
}
[[37, 51, 0], [43, 51, 0], [37, 59, 0], [43, 59, 0]].forEach(([x, z, r]) => scene.add(makeBed(x, z, r)));
// 行政楼（可进入）
hollowCampusBox(ADMIN.cx, ADMIN.cz, ADMIN.w, ADMIN.d, 14, '#e0e0e0', '#b3e5fc', 4);
// 行政楼内部：前台桌
const adminDesk = new THREE.Mesh(new THREE.BoxGeometry(4, 0.1, 1.4),
  stdMat({ color: 0xa1887f, roughness: 0.8 }));
adminDesk.position.set(ADMIN.cx, 0.75, ADMIN.cz); adminDesk.castShadow = true; scene.add(adminDesk);
for (let lx of [-1.6, 1.6]) for (let lz of [-0.5, 0.5]) {
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.75, 6),
    stdMat({ color: 0x6d4c41, roughness: 0.8 }));
  leg.position.set(ADMIN.cx + lx, 0.375, ADMIN.cz + lz); scene.add(leg);
}

// 独立厕所（男/女，北侧）——空心墙体 + 南面留门洞，玩家可走进室内
function makeToilet(x, z, color, signColor, name) {
  const grp = new THREE.Group();
  const tex = makeWallTexture(color, '#cfe8ff', 3, 1);
  const wallMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
  const th = 0.4, h = 5, halfW = 1.5;   // 墙厚 0.4，墙高 5，门洞半宽 1.5（门洞宽 3）
  const xL = x - 3.5, xR = x + 3.5;     // 房间左右边界
  const zN = z - 3.5, zS = z + 3.5;     // zN=北墙，zS=南墙（门在这侧）
  function seg(x0, x1, z0, z1, y0, y1, mat) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.castShadow = true; m.receiveShadow = true;
    grp.add(m);
  }
  // 地板
  const floor = new THREE.Mesh(new THREE.BoxGeometry(7, 0.3, 7),
    stdMat({ color: 0xd0d0d0, roughness: 0.9 }));
  floor.position.set(x, 0.15, z); floor.receiveShadow = true; grp.add(floor);
  // 北墙 + 东西墙 + 南墙（留门洞）+ 门楣
  seg(xL, xR, zN, zN + th, 0, h, wallMat);                 // 北墙
  seg(xL, xL + th, zN, zS, 0, h, wallMat);                 // 西墙
  seg(xR - th, xR, zN, zS, 0, h, wallMat);                 // 东墙
  seg(xL, x - halfW, zS - th, zS, 0, h, wallMat);          // 南墙·左
  seg(x + halfW, xR, zS - th, zS, 0, h, wallMat);          // 南墙·右
  seg(x - halfW, x + halfW, zS - th, zS, 4, h, wallMat);   // 门楣（门高 4，角色约 3.6 高）
  // 屋顶（保留原圆锥造型）
  const roof = new THREE.Mesh(new THREE.ConeGeometry(6, 2, 4),
    stdMat({ color: 0x6d4c41, roughness: 0.8 }));
  roof.rotation.y = Math.PI / 4; roof.position.set(x, 6, z); roof.castShadow = true;
  grp.add(roof);
  // 门（门洞处）
  const door = new THREE.Mesh(new THREE.PlaneGeometry(2, 3.6),
    new THREE.MeshStandardMaterial({ color: 0x4e342e, side: THREE.DoubleSide }));
  door.position.set(x, 1.8, zS + 0.01); grp.add(door);
  // 标识 + 顶灯
  const sign = makeBuildingSign(name, 2.6, 0.72, '#37474f', '#ffffff');
  sign.position.set(x, 3.6, zS + 0.1); grp.add(sign);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 12),
    new THREE.MeshStandardMaterial({ color: signColor, emissive: signColor, emissiveIntensity: 0.3 }));
  ball.position.set(x, 7.2, z); grp.add(ball);
  scene.add(grp);
}
makeToilet(-15.5, -50, '#bcaaa4', 0x42a5f5, '男厕');
makeToilet(-6.5, -50, '#d7ccc8', 0xec407a, '女厕');

// 建筑标识牌（挂在各建筑大门上方，面向玩家来路）
const buildingSigns = [
  { text: '主教学楼', x: MAIN.cx, y: 7.9, z: MAIN.cz + MAIN.d / 2 + 0.3, w: 12 },
  { text: '图书馆',   x: LIB.cx,   y: 6.6, z: LIB.cz + LIB.d / 2 + 0.2,   w: 10 },
  { text: '体育馆',   x: GYM.cx,   y: 6.6, z: GYM.cz + GYM.d / 2 + 0.2,   w: 10 },
  { text: '实验楼',   x: LAB.cx,   y: 6.6, z: LAB.cz + LAB.d / 2 + 0.2,   w: 9 },
  { text: '食堂',     x: CAF.cx,   y: 5.0, z: CAF.cz + CAF.d / 2 + 0.2,   w: 6 },
  { text: '宿舍',     x: DORM.cx,  y: 6.6, z: DORM.cz + DORM.d / 2 + 0.2, w: 9 },
  { text: '行政楼',   x: ADMIN.cx, y: 6.6, z: ADMIN.cz + ADMIN.d / 2 + 0.2, w: 9 },
];
buildingSigns.forEach(s => {
  const m = makeBuildingSign(s.text, s.w, s.w / 4, '#37474f', '#ffd966');
  m.position.set(s.x, s.y, s.z);
  scene.add(m);
});

/* ============================================================
   运动场 / 篮球场 / 游乐区 / 喷泉 / 花园 / 长椅
============================================================ */
// 跑道 + 足球场
const trackOuter = new THREE.Mesh(new THREE.RingGeometry(FIELD.r - 5, FIELD.r, 60, 1, 0, Math.PI * 2),
  stdMat({ color: 0xc0392b, roughness: 0.95 }));
trackOuter.rotation.x = -Math.PI / 2; trackOuter.position.set(FIELD.cx, 0.06, FIELD.cz); trackOuter.receiveShadow = true;
scene.add(trackOuter);
const lane = new THREE.Mesh(new THREE.RingGeometry(FIELD.r - 5.1, FIELD.r - 4.9, 60, 1, 0, Math.PI * 2),
  stdMat({ color: 0xffffff, roughness: 1 }));
lane.rotation.x = -Math.PI / 2; lane.position.set(FIELD.cx, 0.07, FIELD.cz); scene.add(lane);
const infield = new THREE.Mesh(new THREE.CircleGeometry(FIELD.r - 5, 60),
  stdMat({ color: 0x66bb6a, roughness: 1 }));
infield.rotation.x = -Math.PI / 2; infield.position.set(FIELD.cx, 0.05, FIELD.cz); infield.receiveShadow = true;
scene.add(infield);
const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff });
const fieldLinePts = (pts, ox = FIELD.cx, oz = FIELD.cz) => {
  const g = new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(p[0] + ox, 0.09, p[1] + oz)));
  scene.add(new THREE.Line(g, lineMat));
};
fieldLinePts([[0, -11], [0, 11]]);
{ const pts = []; for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.15) pts.push([Math.cos(a) * 4, Math.sin(a) * 4]); fieldLinePts(pts); }
const FR = FIELD.r - 5;
function fieldRect(x0, z0, x1, z1) { fieldLinePts([[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]]); }
fieldRect(-11, -7, -8, 7); fieldRect(11, -7, 8, 7);
function goal(x) {
  const m = stdMat({ color: 0xffffff, metalness: 0.3, roughness: 0.4 });
  const g = new THREE.Group();
  const l1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4, 8), m); l1.position.set(-3, 2, 0); g.add(l1);
  const l2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4, 8), m); l2.position.set(3, 2, 0); g.add(l2);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 6.4, 8), m);
  bar.rotation.z = Math.PI / 2; bar.position.set(0, 4, 0); g.add(bar);
  g.position.set(FIELD.cx + x, 0, FIELD.cz); scene.add(g);
}
goal(-11); goal(11);

// 篮球场
const courtMat = stdMat({ color: 0xd7a25e, roughness: 0.95 });
const court = new THREE.Mesh(new THREE.BoxGeometry(COURT.w, 0.15, COURT.d), courtMat);
court.position.set(COURT.cx, 0.08, COURT.cz); court.receiveShadow = true; scene.add(court);
const courtLineMat = new THREE.LineBasicMaterial({ color: 0xffffff });
function courtLine(x0, z0, x1, z1) {
  const g = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(x0, 0.17, z0), new THREE.Vector3(x1, 0.17, z1)]);
  scene.add(new THREE.Line(g, courtLineMat));
}
courtLine(COURT.cx - COURT.w / 2, COURT.cz - COURT.d / 2, COURT.cx + COURT.w / 2, COURT.cz - COURT.d / 2);
courtLine(COURT.cx - COURT.w / 2, COURT.cz + COURT.d / 2, COURT.cx + COURT.w / 2, COURT.cz + COURT.d / 2);
courtLine(COURT.cx - COURT.w / 2, COURT.cz - COURT.d / 2, COURT.cx - COURT.w / 2, COURT.cz + COURT.d / 2);
courtLine(COURT.cx + COURT.w / 2, COURT.cz - COURT.d / 2, COURT.cx + COURT.w / 2, COURT.cz + COURT.d / 2);
courtLine(COURT.cx - COURT.w / 2, COURT.cz, COURT.cx + COURT.w / 2, COURT.cz);
const hoopPos = new THREE.Vector3(COURT.cx, 4, COURT.cz - COURT.d / 2 + 3); // 篮筐位置
// 篮球架
const hoopGroup = new THREE.Group(); scene.add(hoopGroup);
const postMat = stdMat({ color: 0x616161, metalness: 0.5, roughness: 0.5 });
const postM = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 5, 10), postMat);
postM.position.set(hoopPos.x, 2.5, hoopPos.z + 0.8); postM.castShadow = true; hoopGroup.add(postM);
const board2 = new THREE.Mesh(new THREE.BoxGeometry(3, 2, 0.1),
  stdMat({ color: 0xeceff1, roughness: 0.6 }));
board2.position.set(hoopPos.x, 4.5, hoopPos.z - 0.05); board2.castShadow = true; hoopGroup.add(board2);
const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 8, 24),
  stdMat({ color: 0xff7043, metalness: 0.4, roughness: 0.4 }));
ring.rotation.x = Math.PI / 2; ring.position.set(hoopPos.x, hoopPos.y, hoopPos.z); hoopGroup.add(ring);
const net = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.3, 0.6, 12, 1, true),
  new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
net.position.set(hoopPos.x, hoopPos.y - 0.3, hoopPos.z); hoopGroup.add(net);

// 游乐设施（滑梯 / 秋千 / 跷跷板）
function makeSlide() {
  const g = new THREE.Group();
  const ladderMat = stdMat({ color: 0xfdd835, metalness: 0.3, roughness: 0.5 });
  for (let i = -1.5; i <= 1.5; i += 1.5) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.15, 4, 0.15), ladderMat);
    rail.position.set(i, 2, -1); rail.castShadow = true; g.add(rail);
  }
  for (let h = 0.5; h <= 3.5; h += 0.5) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 0.1), ladderMat);
    rung.position.set(0, h, -1); g.add(rung);
  }
  const plat = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.2, 2),
    stdMat({ color: 0x8d6e63, roughness: 0.8 }));
  plat.position.set(0, 3.6, 0); plat.castShadow = true; g.add(plat);
  const slideMat = new THREE.MeshStandardMaterial({ color: 0xef5350, roughness: 0.5, side: THREE.DoubleSide });
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const z = 0.5 + t * 4.5;
    const y = 3.5 - t * t * 3.3;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 0.5), slideMat);
    seg.position.set(0, y, z); seg.rotation.x = -0.3 - t * 0.8;
    seg.castShadow = true; g.add(seg);
  }
  return g;
}
function makeSwing() {
  const g = new THREE.Group();
  const frameMat = stdMat({ color: 0x1976d2, metalness: 0.4, roughness: 0.5 });
  for (let sx of [-2, 2]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 4, 8), frameMat);
    leg.position.set(sx, 2, 5); leg.rotation.z = sx > 0 ? 0.2 : -0.2; leg.castShadow = true; g.add(leg);
    const leg2 = leg.clone(); leg2.position.z = 7; g.add(leg2);
  }
  const topbar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 4.5, 8), frameMat);
  topbar.rotation.z = Math.PI / 2; topbar.position.set(0, 4, 6); g.add(topbar);
  const ropeMat = stdMat({ color: 0x6d4c41, roughness: 0.9 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 0.6),
    stdMat({ color: 0xff7043, roughness: 0.7 }));
  seat.position.set(0, 1.8, 6); seat.castShadow = true; g.add(seat);
  for (let rx of [-0.4, 0.4]) {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), ropeMat);
    rope.position.set(rx, 2.9, 6); g.add(rope);
  }
  g.userData.swingSeat = seat;
  return g;
}
function makeSeesaw() {
  const g = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(6, 0.2, 0.6),
    stdMat({ color: 0x66bb6a, roughness: 0.7 }));
  board.position.set(0, 1.2, 10); board.castShadow = true; g.add(board);
  const pivot = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.2, 4),
    stdMat({ color: 0xfdd835, roughness: 0.6 }));
  pivot.position.set(0, 0.6, 10); pivot.castShadow = true; g.add(pivot);
  for (let hx of [-2.5, 2.5]) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6),
      new THREE.MeshStandardMaterial({ color: 0x9e9e9e, metalness: 0.6 }));
    h.position.set(hx, 1.7, 10); g.add(h);
  }
  g.userData.board = board;
  return g;
}
const playGroup = new THREE.Group(); playGroup.position.set(PLAY.cx, 0, PLAY.cz); scene.add(playGroup);
playGroup.add(makeSlide());
const swing = makeSwing(); swing.position.x = 2.5; playGroup.add(swing);
const seesaw = makeSeesaw(); seesaw.position.z = 3; seesaw.position.x = 1; playGroup.add(seesaw);

/* ------------------------------------------------------------
   操场细节：跳远沙坑 / 单杠 / 猫窝 / 四驱车跑道拼块
   数量少，普通 mesh（不够 InstancedMesh 的量级）
------------------------------------------------------------ */
{
  // ---- 跳远沙坑（操场西南侧空地）：木框 + 沙面 + 起跳线 ----
  const pit = new THREE.Group();
  const sand = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 5.0),
    stdMat({ color: 0xf5deb3, roughness: 1 }));
  sand.position.y = 0.09; sand.receiveShadow = true; pit.add(sand);
  for (const sz of [-2.55, 2.55]) {                       // 长边木框
    const board = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.3, 0.22),
      stdMat({ color: 0x8d6e63, roughness: 0.85 }));
    board.position.set(0, 0.15, sz); board.castShadow = true; pit.add(board);
  }
  for (const sx of [-1.75, 1.75]) {                       // 短边木框
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 5.3),
      stdMat({ color: 0x8d6e63, roughness: 0.85 }));
    board.position.set(sx, 0.15, 0); board.castShadow = true; pit.add(board);
  }
  // 起跳线（红色胶条）+ 起跳板
  const jumpLine = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, 0.3),
    stdMat({ color: 0xe53935, roughness: 0.8 }));
  jumpLine.position.set(0, 0.02, 3.1); pit.add(jumpLine);
  pit.position.set(42, 0, 28);
  scene.add(pit);

  // ---- 单杠 ×2（沙坑旁）：立柱 + 横杆 + 安全地垫 ----
  const barMat = stdMat({ color: 0x546e7a, metalness: 0.6, roughness: 0.35 });
  const matMat = stdMat({ color: 0x66bb6a, roughness: 0.95 });
  for (const bx of [46, 50]) {
    const bar = new THREE.Group();
    for (const px of [-1.0, 1.0]) {
      const post2 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.2, 10),
        stdMat({ color: 0x37474f, metalness: 0.5, roughness: 0.5 }));
      post2.position.set(px, 1.1, 0); post2.castShadow = true; bar.add(post2);
      // 斜支撑
      const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 6),
        stdMat({ color: 0x37474f, metalness: 0.5, roughness: 0.5 }));
      brace.rotation.z = Math.PI / 4; brace.position.set(px * 0.65, 0.45, 0); bar.add(brace);
    }
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 10), barMat);
    rail.rotation.z = Math.PI / 2; rail.position.y = 2.15; rail.castShadow = true; bar.add(rail);
    const mat2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 1.6), matMat);
    mat2.position.y = 0.05; mat2.receiveShadow = true; bar.add(mat2);
    bar.position.set(bx, 0, 33);
    scene.add(bar);
  }

  // ---- 猫窝（东南角围墙内）：木屋 + 垫子 + 团成一团的橘猫 + 食盆 ----
  const catHouse = new THREE.Group();
  const hut = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.4),
    stdMat({ color: 0xa1887f, roughness: 0.9 }));
  hut.position.y = 0.45; hut.castShadow = true; catHouse.add(hut);
  const hutRoof = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.7, 4),
    stdMat({ color: 0x6d4c41, roughness: 0.9 }));
  hutRoof.position.y = 1.25; hutRoof.rotation.y = Math.PI / 4; hutRoof.castShadow = true; catHouse.add(hutRoof);
  // 门洞（深色贴面）
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.28, 12),
    stdMat({ color: 0x3e2723, roughness: 1 }));
  hole.position.set(0, 0.42, 0.71); catHouse.add(hole);
  // 门口软垫
  const pad = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 1.0),
    stdMat({ color: 0xffab91, roughness: 0.95 }));
  pad.position.set(0, 0.04, 1.1); pad.receiveShadow = true; catHouse.add(pad);
  // 团成一团的橘猫：压扁球身 + 双耳 + 尾巴 + 花纹
  const cat = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10),
    stdMat({ color: 0xfb8c00, roughness: 0.9 }));
  body.scale.set(1.15, 0.72, 1.0); body.position.y = 0.2; body.castShadow = true; cat.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10),
    stdMat({ color: 0xfb8c00, roughness: 0.9 }));
  head.scale.set(1.0, 0.85, 0.95); head.position.set(0.22, 0.22, 0.18); head.castShadow = true; cat.add(head);
  for (const ex of [0.06, -0.06]) {                       // 双耳
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 4),
      stdMat({ color: 0xf57c00, roughness: 0.9 }));
    ear.position.set(0.22 + ex, 0.4, 0.2); cat.add(ear);
  }
  const tail = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 12, Math.PI * 1.2),
    stdMat({ color: 0xf57c00, roughness: 0.9 }));
  tail.rotation.x = Math.PI / 2; tail.rotation.z = 1.2; tail.position.set(-0.3, 0.14, -0.05); cat.add(tail);
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.02, 6, 12, Math.PI * 0.6),
    stdMat({ color: 0xe65100, roughness: 0.9 }));
  stripe.rotation.x = Math.PI / 2; stripe.rotation.z = -0.4; stripe.position.set(-0.05, 0.24, 0); cat.add(stripe);
  cat.position.set(0.55, 0.08, 1.3); cat.rotation.y = -0.8; catHouse.add(cat);
  // 食盆（浅碗 + 猫粮）
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.09, 12),
    stdMat({ color: 0x4fc3f7, roughness: 0.5 }));
  bowl.position.set(-1.1, 0.045, 1.0); bowl.castShadow = true; catHouse.add(bowl);
  const kibble = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 10),
    stdMat({ color: 0x8d6e63, roughness: 1 }));
  kibble.position.set(-1.1, 0.09, 1.0); catHouse.add(kibble);
  catHouse.position.set(84, 0, 98);
  catHouse.rotation.y = -Math.PI / 4;                      // 门朝西北（校内）
  scene.add(catHouse);

  // ---- 四驱车跑道拼块（playGroup 旁散落 5 块直道/弯道）----
  const trackMat = stdMat({ color: 0x37474f, roughness: 0.6 });
  const trackLaneMat = stdMat({ color: 0x90a4ae, roughness: 0.5 });
  let trackSeed = 7;
  const trackRnd = () => { trackSeed = (trackSeed * 1103515245 + 12345) & 0x7fffffff; return trackSeed / 0x7fffffff; };
  const trackSpots = [[-8, 5], [-6.5, 6.5], [-9.5, 7], [-7, 8.5], [-10, 5.5]];
  trackSpots.forEach(([tx, tz], i) => {
    const piece = new THREE.Group();
    const curve = i === 1 || i === 3;                      // 弯道 / 直道
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, curve ? 1.4 : 2.2), trackMat);
    base.position.y = 0.06; base.castShadow = true; piece.add(base);
    // 跑道凹槽（浅色条）
    const lane = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, curve ? 1.0 : 1.9), trackLaneMat);
    lane.position.y = 0.13; piece.add(lane);
    // 两侧护栏细条
    for (const gx of [-0.62, 0.62]) {
      const rail2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, curve ? 1.3 : 2.1),
        stdMat({ color: 0xffd54f, roughness: 0.6 }));
      rail2.position.set(gx, 0.16, 0); piece.add(rail2);
    }
    piece.position.set(PLAY.cx + tx, 0, PLAY.cz + tz);
    piece.rotation.y = trackRnd() * Math.PI;               // 随机朝向
    scene.add(piece);
  });
}

// 喷泉
const fountainGroup = new THREE.Group();
const fountainBase = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.4, 1.2, 24),
  stdMat({ color: 0x9e9e9e, roughness: 0.7 }));
fountainBase.position.set(FOUNTAIN.x, 0.6, FOUNTAIN.z); fountainBase.castShadow = true; fountainGroup.add(fountainBase);
const fountainWater = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.2, 24),
  new THREE.MeshStandardMaterial({ color: 0x4fc3f7, roughness: 0.15, transparent: true, opacity: 0.85 }));
fountainWater.position.set(FOUNTAIN.x, 1.25, FOUNTAIN.z); fountainGroup.add(fountainWater);
const fountainJet = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 2.6, 12),
  new THREE.MeshStandardMaterial({ color: 0x80deea, roughness: 0.2, transparent: true, opacity: 0.5 }));
fountainJet.position.set(FOUNTAIN.x, 2.6, FOUNTAIN.z); fountainGroup.add(fountainJet);
// 水花粒子：圆形径向渐变贴图 + Points
function makeDropTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(180,230,255,0.9)');
  g.addColorStop(1, 'rgba(180,230,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const DROP_COUNT = 140;
const dropPos = new Float32Array(DROP_COUNT * 3);
const dropParts: { vx: number; vy: number; vz: number; life: number }[] = [];
for (let i = 0; i < DROP_COUNT; i++) {
  dropParts.push({ vx: 0, vy: 0, vz: 0, life: 0 });
  dropPos[i * 3] = FOUNTAIN.x;
  dropPos[i * 3 + 1] = -5;            // 初始藏在地下，不可见
  dropPos[i * 3 + 2] = FOUNTAIN.z;
}
const dropGeo = new THREE.BufferGeometry();
dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
const fountainDrops = new THREE.Points(dropGeo, new THREE.PointsMaterial({
  size: 0.22, map: makeDropTexture(), transparent: true, depthWrite: false,
  opacity: 0.9, sizeAttenuation: true,
}));
fountainDrops.userData = { parts: dropParts, count: DROP_COUNT };
fountainGroup.add(fountainDrops);
scene.add(fountainGroup);

// 花园（花圃）
function flowerBed(x, z) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(4, 0.5, 2.4),
    stdMat({ color: 0x6d4c41, roughness: 0.9 }));
  base.position.y = 0.25; base.castShadow = true; g.add(base);
  const soil = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 1.8),
    stdMat({ color: 0x4e342e, roughness: 1 }));
  soil.position.y = 0.52; g.add(soil);
  for (let i = 0; i < 7; i++) {
    const fx = -1.4 + (i % 4) * 0.9, fz = (Math.random() - 0.5) * 1;
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6),
      new THREE.MeshStandardMaterial({ color: [0xff5b5b, 0xffd54f, 0xce93d8, 0x81c784][i % 4], roughness: 0.6 }));
    fl.position.set(fx, 0.78, fz); g.add(fl);
  }
  g.position.set(x, 0, z);
  scene.add(g);
}
flowerBed(GARDEN.x, GARDEN.z);
flowerBed(GARDEN.x + 5, GARDEN.z - 2);
flowerBed(GARDEN.x - 5, GARDEN.z - 2);

// 长椅
function makeBench(x, z, rot) {
  const g = new THREE.Group();
  const wood = stdMat({ color: 0x8d6e63, roughness: 0.8 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2, 0.12, 0.6), wood);
  seat.position.y = 0.6; seat.castShadow = true; g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2, 0.7, 0.1), wood);
  back.position.set(0, 0.95, -0.28); back.castShadow = true; g.add(back);
  const legMat = stdMat({ color: 0x5d4037, roughness: 0.9 });
  for (let lx of [-0.7, 0.7]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 0.6), legMat);
    leg.position.set(lx, 0.3, 0); g.add(leg);
  }
  g.position.set(x, 0, z); g.rotation.y = rot;
  scene.add(g);
  return g;
}
makeBench(13, 44, -0.5);
makeBench(70, -14, 1.5);
makeBench(-60, 35, 0.6);

/* ============================================================
   树木 + 路灯 —— InstancedMesh 实例化
   18 棵树 × 2 Mesh + 14 盏路灯 × 2 Mesh = 64 个 draw call → 4 个。
   树干/树冠/灯柱用非均匀 scale 表达树的随机大小差异；
   灯头单独留独立材质（昼夜 emissiveIntensity 要动态调，不能共享缓存）。
============================================================ */
{
  const treeSpots = [
    [-28, -50], [-40, -25], [16, 50], [-18, -10], [28, -8], [-42, 12],
    [42, -12], [-40, -45], [40, 45], [-23, 52], [0, -58], [-20, 60], [20, -60],
    [50, 68], [-50, 20], [30, -40], [-30, 68], [68, 30],
  ];
  const n = treeSpots.length;
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.5, 3, 8);
  const leavesGeo = new THREE.SphereGeometry(2, 12, 10);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, stdMat({ color: 0x6d4c41, roughness: 0.9 }), n);
  const leavesInst = new THREE.InstancedMesh(leavesGeo, stdMat({ color: 0x558b2f, roughness: 0.9 }), n);
  trunkInst.castShadow = leavesInst.castShadow = true;
  const _m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const [x, z] = treeSpots[i];
    const s = 0.9 + Math.random() * 0.4;
    _m.makeScale(s, s, s); _m.setPosition(x, 1.5 * s, z);
    trunkInst.setMatrixAt(i, _m);
    _m.makeScale(s, s, s); _m.setPosition(x, (3 + 1.6) * s, z);
    leavesInst.setMatrixAt(i, _m);
  }
  scene.add(trunkInst, leavesInst);
}

const lampHeads = [];
{
  const lampSpots: [number, number][] = [];
  [24, 40, 56, 72, 90].forEach(z => { lampSpots.push([-6, z], [6, z]); });
  [-70, -20, 30, 70].forEach(x => lampSpots.push([x, 10]));
  const n = lampSpots.length;
  const postGeo = new THREE.CylinderGeometry(0.12, 0.16, 5, 8);
  const headGeo = new THREE.SphereGeometry(0.4, 12, 10);
  const postInst = new THREE.InstancedMesh(postGeo, stdMat({ color: 0x555555, metalness: 0.7, roughness: 0.4 }), n);
  postInst.castShadow = true;
  // 灯头材质独立（main.applySky 每帧调 emissiveIntensity，不能进共享缓存）
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff59d, emissive: 0xffe082, emissiveIntensity: 0.6 });
  const headInst = new THREE.InstancedMesh(headGeo, headMat, n);
  const _m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const [x, z] = lampSpots[i];
    _m.identity().setPosition(x, 2.5, z);
    postInst.setMatrixAt(i, _m);
    _m.identity().setPosition(x, 5, z);
    headInst.setMatrixAt(i, _m);
  }
  scene.add(postInst, headInst);
  // 昼夜系统按材质统一调亮度（原来遍历每个 head mesh，现在一个材质搞定）
  lampHeads.push(headMat as any);
}

// 停车场（宿舍东侧空地）：混凝土停车坪 + 车位白线 + 静态车辆
{
  const lotX = 70, lotZ = 74, lotW = 26, lotD = 16;   // 宿舍东侧空地，x∈[57,83]，避开操场跑道（跑道外缘 x=85）
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(lotW, lotD),
    stdMat({ color: 0x9e9e9e, roughness: 1 }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(lotX, 0.05, lotZ); pad.receiveShadow = true; scene.add(pad);
  // 车位白线（3 个车位，车头朝西一列排开）
  const lineMat = stdMat({ color: 0xf5f5f5, roughness: 0.9 });
  for (const cz of [lotZ - 5, lotZ, lotZ + 5]) {
    [-1, 1].forEach(s => {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 6.5), lineMat);
      line.rotation.x = -Math.PI / 2; line.position.set(lotX + s * 2.6, 0.06, cz); scene.add(line);
    });
  }
  // 停放的车辆（车头朝西，与车位线对齐）
  [0x90a4ae, 0x78909c, 0xa1887f].forEach((color, i) => {
    const parked = makeCar(color);
    parked.position.set(lotX, 0, lotZ - 5 + i * 5);
    parked.rotation.y = -Math.PI / 2;   // 车头朝西（面向宿舍）
    scene.add(parked);
  });
}

/* ============================================================
   城市：道路全部在校园围墙之外
============================================================ */
const ROAD_W = 18;
const ringZ1 = CAMPUS_HALF_Z + ROAD_W / 2;    // 南环路（z=119）
const ringZ2 = -(CAMPUS_HALF_Z + ROAD_W / 2); // 北环路
const ringX1 = CAMPUS_HALF_X + ROAD_W / 2;    // 东环路（x=99）
const ringX2 = -(CAMPUS_HALF_X + ROAD_W / 2); // 西环路
const CITY_MAX = 200;

// 城市基底
const cityBaseTex = makeGroundTexture('#9e9e9e', g => `rgb(${g + 40},${g + 40},${g + 45})`);
cityBaseTex.repeat.set(60, 60);
const cityBase = new THREE.Mesh(new THREE.PlaneGeometry(700, 700),
  new THREE.MeshStandardMaterial({ map: cityBaseTex, roughness: 1 }));
cityBase.rotation.x = -Math.PI / 2; cityBase.position.set(0, 0.01, 0); cityBase.receiveShadow = true;
scene.add(cityBase);

// 道路矩形登记（用于城市建筑避让 + 汽车轨迹约束）
const roadRects = [];
function addRoadRect(x0, x1, z0, z1) { roadRects.push([x0, x1, z0, z1]); }
addRoadRect(-CITY_MAX, CITY_MAX, ringZ1 - ROAD_W / 2, ringZ1 + ROAD_W / 2);   // 南环
addRoadRect(-CITY_MAX, CITY_MAX, ringZ2 - ROAD_W / 2, ringZ2 + ROAD_W / 2);   // 北环
addRoadRect(ringX1 - ROAD_W / 2, ringX1 + ROAD_W / 2, -CITY_MAX, CITY_MAX);   // 东环
addRoadRect(ringX2 - ROAD_W / 2, ringX2 + ROAD_W / 2, -CITY_MAX, CITY_MAX);   // 西环
addRoadRect(-CITY_MAX, CITY_MAX, 170 - ROAD_W / 2, 170 + ROAD_W / 2);         // 外南
addRoadRect(-CITY_MAX, CITY_MAX, -170 - ROAD_W / 2, -170 + ROAD_W / 2);       // 外北
addRoadRect(165 - ROAD_W / 2, 165 + ROAD_W / 2, -CITY_MAX, CITY_MAX);         // 外东
addRoadRect(-165 - ROAD_W / 2, -165 + ROAD_W / 2, -CITY_MAX, CITY_MAX);       // 外西
addRoadRect(ringX2 - ROAD_W / 2, ringX1 - ROAD_W / 2, WEST_GATE.z - 3, WEST_GATE.z + 3); // 西门引道（横穿西环路）

function roadMesh(w, d, x, z, horizontal) {
  const tex = makeRoadTexture(horizontal);
  tex.repeat.set(Math.max(1, w / 8), Math.max(1, d / 8));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.03, z); m.receiveShadow = true;
  scene.add(m);
}
// 环路（紧贴围墙外侧）
roadMesh(CITY_MAX * 2, ROAD_W, 0, ringZ1, true);
roadMesh(CITY_MAX * 2, ROAD_W, 0, ringZ2, true);
roadMesh(ROAD_W, CITY_MAX * 2, ringX1, 0, false);
roadMesh(ROAD_W, CITY_MAX * 2, ringX2, 0, false);
// 外环网格
roadMesh(CITY_MAX * 2, ROAD_W, 0, 170, true);
roadMesh(CITY_MAX * 2, ROAD_W, 0, -170, true);
roadMesh(ROAD_W, CITY_MAX * 2, 165, 0, false);
roadMesh(ROAD_W, CITY_MAX * 2, -165, 0, false);
// 校门前出校引道（南门·机动车道，加宽至 10）
roadMesh(10, 18, 0, CAMPUS_HALF_Z + ROAD_W / 2, true);
// 西门（行人门）出校引道：横穿西环路
roadMesh(18, 6, ringX2, WEST_GATE.z, false);

// 斑马线（校门口横穿南环路 + 西门口横穿西环路）
function crosswalk(x, z, horizontal) {
  const cwMat = stdMat({ color: 0xf5f5f5, roughness: 0.8 });
  for (let i = 0; i < 6; i++) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 3), cwMat);
    stripe.rotation.x = -Math.PI / 2;
    if (horizontal) { stripe.position.set(x - 3.6 + i * 1.4, 0.05, z); }
    else { stripe.rotation.z = Math.PI / 2; stripe.position.set(x, 0.05, z - 3.6 + i * 1.4); }
    stripe.receiveShadow = true; scene.add(stripe);
  }
}
crosswalk(0, ringZ1, true);
crosswalk(ringX2, WEST_GATE.z, false);

/* ------------------------------------------------------------
   南门机动车化氛围：网状禁停线 / 导向箭头 / 即停即走标牌 / 减速带 / 排队车辆
------------------------------------------------------------ */
{
  // 黄色网状禁停线（门内引道上）
  const gridCv = document.createElement('canvas'); gridCv.width = 256; gridCv.height = 160;
  const gx = gridCv.getContext('2d');
  gx.clearRect(0, 0, 256, 160);
  gx.strokeStyle = '#f9a825'; gx.lineWidth = 7;
  for (let i = -160; i < 256; i += 32) {          // 斜向黄格网
    gx.beginPath(); gx.moveTo(i, 0); gx.lineTo(i + 160, 160); gx.stroke();
    gx.beginPath(); gx.moveTo(i + 160, 0); gx.lineTo(i, 160); gx.stroke();
  }
  const gridTex = new THREE.CanvasTexture(gridCv);
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(10, 6),
    new THREE.MeshBasicMaterial({ map: gridTex, transparent: true, depthWrite: false }));
  grid.rotation.x = -Math.PI / 2; grid.position.set(0, 0.055, 113);
  scene.add(grid);

  // 白色导向箭头（指向校门，Canvas）
  const arrowCv = document.createElement('canvas'); arrowCv.width = 64; arrowCv.height = 128;
  const ax = arrowCv.getContext('2d');
  ax.fillStyle = '#ffffff';
  ax.beginPath(); ax.moveTo(32, 0); ax.lineTo(56, 46); ax.lineTo(42, 46);
  ax.lineTo(42, 128); ax.lineTo(22, 128); ax.lineTo(22, 46); ax.lineTo(8, 46); ax.closePath(); ax.fill();
  const arrowTex = new THREE.CanvasTexture(arrowCv);
  for (const az of [109, 121]) {
    const arrow = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.2),
      new THREE.MeshBasicMaterial({ map: arrowTex, transparent: true, depthWrite: false }));
    arrow.rotation.x = -Math.PI / 2; arrow.rotation.z = Math.PI;   // 箭头朝向校门（-z）
    arrow.position.set(az === 109 ? -2.5 : 2.5, 0.055, az);
    scene.add(arrow);
  }

  // 「即停即走 · 禁止掉头」标牌 ×2（立柱 + Canvas 牌面）
  const signCv = document.createElement('canvas'); signCv.width = 256; signCv.height = 256;
  const sx = signCv.getContext('2d');
  sx.fillStyle = '#1565c0'; sx.fillRect(0, 0, 256, 256);
  sx.strokeStyle = '#ffffff'; sx.lineWidth = 10; sx.strokeRect(8, 8, 240, 240);
  sx.fillStyle = '#ffffff'; sx.textAlign = 'center'; sx.textBaseline = 'middle';
  sx.font = 'bold 52px "Microsoft YaHei", sans-serif';
  sx.fillText('即停即走', 128, 78);
  sx.fillText('禁止掉头', 128, 178);
  const signTex = new THREE.CanvasTexture(signCv);
  for (const sxc of [-6, 6]) {
    const sg = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3, 8),
      stdMat({ color: 0x90a4ae, metalness: 0.5, roughness: 0.4 }));
    pole.position.y = 1.5; pole.castShadow = true; sg.add(pole);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6),
      new THREE.MeshStandardMaterial({ map: signTex, side: THREE.DoubleSide, roughness: 0.6 }));
    board.position.y = 3.4; board.castShadow = true; sg.add(board);
    sg.position.set(sxc, 0, 112);
    scene.add(sg);
  }

  // 减速带 ×3（黄黑相间）
  const bumpMatY = stdMat({ color: 0xf9a825, roughness: 0.8 });
  const bumpMatB = stdMat({ color: 0x212121, roughness: 0.8 });
  for (const bz of [108, 111, 114]) {
    const bump = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(1, 0.12, 0.5), i % 2 ? bumpMatB : bumpMatY);
      seg.position.set(-4 + i, 0.06, 0); bump.add(seg);
    }
    bump.position.set(0, 0, bz);
    scene.add(bump);
  }

  // 排队接送车辆 ×3（引道西侧排队，车头朝门）+ 一名已下车的小学生
  for (let i = 0; i < 3; i++) {
    const car = makeCar(0x546e7a + i * 0x10101);
    car.position.set(-4.5, 0, 113 + i * 5);
    car.rotation.y = Math.PI;                       // 车头朝校门（-z）
    scene.add(car);
  }
  const dropKid = makeStudent({
    skin: 0xf5cba0, hair: 0x212121, top: 0xff7043, bottom: 0x37474f, shoe: 0x212121,
    ponytails: false,
  });
  dropKid.position.set(-2.5, 0, 114);
  dropKid.rotation.y = Math.PI / 2;                 // 朝校内走
  scene.add(dropKid);
}

// 城市建筑（避开校园区域与所有道路）
const cityPalette = ['#78909c', '#90a4ae', '#b0bec5', '#607d8b', '#546e7a', '#cfd8dc', '#7986cb', '#9575cd', '#4db6ac', '#a1887f'];
const tallPalette = ['#37474f', '#455a64', '#263238'];
function makeCityBuilding(x, z, w, d, h, style) {
  const baseColor = cityPalette[Math.floor(Math.random() * cityPalette.length)];
  const lit = Math.random() > 0.5;
  const tex = makeCityWindowTexture(baseColor, lit);
  tex.repeat.set(Math.max(1, Math.floor(w / 5)), Math.max(1, Math.floor(h / 8)));
  const grp = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide }));
  body.position.y = h / 2; body.castShadow = true; body.receiveShadow = true;
  grp.add(body);
  const topCol = tallPalette[Math.floor(Math.random() * tallPalette.length)];
  if (style === 'tiered') {
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, h * 0.3, d * 0.7),
      new THREE.MeshStandardMaterial({ color: topCol, roughness: 0.85 }));
    t1.position.y = h + h * 0.15; t1.castShadow = true; grp.add(t1);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.4, h * 0.2, d * 0.4),
      new THREE.MeshStandardMaterial({ color: topCol, roughness: 0.85 }));
    t2.position.y = h + h * 0.4; t2.castShadow = true; grp.add(t2);
  } else if (style === 'flat') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.6, d + 0.4),
      new THREE.MeshStandardMaterial({ color: topCol, roughness: 0.9 }));
    top.position.y = h + 0.3; top.castShadow = true; grp.add(top);
    if (Math.random() > 0.5) {
      const ac = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 2),
        stdMat({ color: 0x90a4ae, roughness: 0.8 }));
      ac.position.set(w * 0.2, h + 1, d * 0.2); ac.castShadow = true; grp.add(ac);
    }
  } else if (style === 'antenna') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.6, d + 0.4),
      new THREE.MeshStandardMaterial({ color: topCol, roughness: 0.9 }));
    top.position.y = h + 0.3; top.castShadow = true; grp.add(top);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 6 + Math.random() * 6, 6),
      new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.5 }));
    ant.position.y = h + 3.5; grp.add(ant);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xff5252, emissive: 0xff5252, emissiveIntensity: 0.8 }));
    bulb.position.y = h + 6.5; grp.add(bulb);
  } else if (style === 'dome') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(Math.min(w, d) * 0.45, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      stdMat({ color: 0xb0bec5, metalness: 0.4, roughness: 0.5 }));
    dome.position.y = h; dome.castShadow = true; grp.add(dome);
  }
  grp.position.set(x, 0, z);
  scene.add(grp);
}
const styles = ['flat', 'tiered', 'antenna', 'dome'];
function intersectsRoad(x0, x1, z0, z1) {
  return roadRects.some(r => x0 < r[1] && x1 > r[0] && z0 < r[3] && z1 > r[2]);
}
let cityBuildingCount = 0;
for (let bx = -CITY_MAX + 25; bx < CITY_MAX - 25; bx += 42) {
  for (let bz = -CITY_MAX + 25; bz < CITY_MAX - 25; bz += 42) {
    // 校园 + 环路带不建房
    if (Math.abs(bx) < CAMPUS_HALF_X + ROAD_W + 14 && Math.abs(bz) < CAMPUS_HALF_Z + ROAD_W + 14) continue;
    const cnt = 1 + Math.floor(Math.random() * 2);
    for (let k = 0; k < cnt; k++) {
      const w = 9 + Math.random() * 9;
      const d = 9 + Math.random() * 9;
      const h = 12 + Math.random() * 55;
      const ox = bx + (Math.random() - 0.5) * 18;
      const oz = bz + (Math.random() - 0.5) * 18;
      if (intersectsRoad(ox - w / 2, ox + w / 2, oz - d / 2, oz + d / 2)) continue;
      makeCityBuilding(ox, oz, w, d, h, styles[Math.floor(Math.random() * styles.length)]);
      addCollider(ox - w / 2, ox + w / 2, oz - d / 2, oz + d / 2);
      cityBuildingCount++;
    }
  }
}
// 角落地标高楼
const cornerSkyscrapers: [number, number, number, number, number, string][] = [
  [120, 120, 18, 18, 75, 'antenna'], [-120, 120, 16, 20, 60, 'tiered'],
  [120, -120, 20, 16, 70, 'dome'], [-120, -120, 18, 18, 55, 'tiered'],
];
cornerSkyscrapers.forEach(([x, z, w, d, h, st]) => {
  if (!intersectsRoad(x - w / 2, x + w / 2, z - d / 2, z + d / 2)) {
    makeCityBuilding(x, z, w, d, h, st);
    addCollider(x - w / 2, x + w / 2, z - d / 2, z + d / 2);
  }
});

// 可上楼的城市建筑（带门 + 楼顶护栏）
const accessibleBuildings = [
  { x: 0,    z: 140, w: 14, d: 14, h: 30, name: '南街公寓',   entry: new THREE.Vector3(0, 0, 140 - 7 - 1) },
  { x: 50,   z: 140, w: 12, d: 12, h: 24, name: '阳光大厦',   entry: new THREE.Vector3(50, 0, 140 - 6 - 1) },
  { x: -50,  z: 140, w: 12, d: 12, h: 36, name: '中央广场',   entry: new THREE.Vector3(-50, 0, 140 - 6 - 1) },
  { x: 130,  z: 0,   w: 14, d: 14, h: 28, name: '东江大楼',   entry: new THREE.Vector3(130, 0, 0 - 7 - 1) },
  { x: -130, z: 0,   w: 14, d: 14, h: 32, name: '西城酒店',   entry: new THREE.Vector3(-130, 0, 0 - 7 - 1) },
];
accessibleBuildings.forEach(b => {
  makeCityBuilding(b.x, b.z, b.w, b.d, b.h, 'flat');
  // 外墙（南面留门洞 |dx|<2，玩家可走进楼内）
  addCollider(b.x - b.w / 2, b.x + b.w / 2, b.z + b.d / 2 - 0.9, b.z + b.d / 2);        // 北墙
  addCollider(b.x - b.w / 2, b.x - b.w / 2 + 0.9, b.z - b.d / 2, b.z + b.d / 2);        // 西墙
  addCollider(b.x + b.w / 2 - 0.9, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2);        // 东墙
  addCollider(b.x - b.w / 2, b.x - 2, b.z - b.d / 2, b.z - b.d / 2 + 0.9);              // 南墙-左（门洞）
  addCollider(b.x + 2, b.x + b.w / 2, b.z - b.d / 2, b.z - b.d / 2 + 0.9);              // 南墙-右（门洞）
  // 每层楼板（玩家乘电梯到楼层后有地面可站）
  const slabMat = stdMat({ color: 0x90a4ae, roughness: 0.9 });
  for (let fi = 1; fi <= Math.floor(b.h / 4); fi++) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.8, 0.2, b.d - 0.8), slabMat);
    slab.position.set(b.x, fi * 4 - 0.1, b.z);
    slab.receiveShadow = true; scene.add(slab);
  }
  // 门（朝向校园一侧）
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.6, metalness: 0.2 });
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4, 0.3), doorMat);
  door.position.set(b.x, 2, b.z - b.d / 2 - 0.2);
  door.castShadow = true; scene.add(door);
  // 门牌
  const signMat = stdMat({ color: 0xfff8e1, roughness: 0.4 });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(3, 0.8, 0.1), signMat);
  sign.position.set(b.x, 5.5, b.z - b.d / 2 - 0.15);
  scene.add(sign);
  // 楼顶护栏
  const railMat = new THREE.MeshStandardMaterial({ color: 0xb0bec5, roughness: 0.5, metalness: 0.3 });
  const railH = 1.2;
  for (let rx of [b.w / 2 - 0.3, -(b.w / 2 - 0.3)]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.2, railH, b.d - 0.6), railMat);
    bar.position.set(b.x + rx, b.h + railH / 2, b.z); bar.castShadow = true; scene.add(bar);
  }
  for (let rz of [b.d / 2 - 0.3, -(b.d / 2 - 0.3)]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.6, railH, 0.2), railMat);
    bar.position.set(b.x, b.h + railH / 2, b.z + rz); bar.castShadow = true; scene.add(bar);
  }
  // 楼顶地砖
  const roofFloor = new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.6, 0.1, b.d - 0.6),
    stdMat({ color: 0x78909c, roughness: 0.9 }));
  roofFloor.position.set(b.x, b.h + 0.05, b.z);
  roofFloor.receiveShadow = true; scene.add(roofFloor);
  b.entry = new THREE.Vector3(b.x, 0, b.z - b.d / 2 - 3);
});

// 行驶车辆（全部在校园范围之外的道路上）
const carColors = [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047, 0xfafafa, 0x6d4c41];
const cars = [];
function spawnCar(road, dir) {
  const c = makeCar(carColors[Math.floor(Math.random() * carColors.length)]);
  c.userData = { road, dir, speed: 0.14 + Math.random() * 0.1, t: Math.random() * 360 - 180 };
  scene.add(c);
  cars.push(c);
}
spawnCar('S', 1); spawnCar('S', -1);
spawnCar('N', 1); spawnCar('N', -1);
spawnCar('E', 1); spawnCar('E', -1);
spawnCar('W', 1); spawnCar('W', -1);
spawnCar('Oz170', 1); spawnCar('Oz170', -1);
spawnCar('Oz-170', 1); spawnCar('Oz-170', -1);
spawnCar('Ox165', 1); spawnCar('Ox165', -1);
spawnCar('Ox-165', 1); spawnCar('Ox-165', -1);
/* ============================================================
   云
============================================================ */
function makeCloud(x, y, z, s = 1) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.1 });
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(2.5 * s + Math.random(), 10, 8), m);
    b.position.set((Math.random() - 0.5) * 6 * s, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 4 * s);
    g.add(b);
  }
  g.position.set(x, y, z); scene.add(g); return g;
}
const clouds = [
  makeCloud(-60, 55, -70, 1.6), makeCloud(50, 60, -90, 1.8),
  makeCloud(100, 50, 30, 1.3), makeCloud(-90, 65, 50, 2),
  makeCloud(30, 70, 100, 1.5), makeCloud(130, 60, -40, 1.7),
];
  function nextMorningReading() {
    const b = morningReadings[morningReadIdx % morningReadings.length];
    morningReadIdx++;
    return b;
  }
  return { ground, cars, hoopPos, accessibleBuildings, swing, seesaw, flag, fountain: { base: fountainBase, water: fountainWater, jet: fountainJet, drops: fountainDrops },
    lampHeads, clouds,
    npcDeskPos, teacherNPC, gatekeeperNPC, subjectBoard, drawSubjectBoard, morningReadings, libraryBooks,
    ringZ1, ringZ2, ringX1, ringX2, nextMorningReading };
}
