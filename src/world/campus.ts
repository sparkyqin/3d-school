// world/campus.ts —— 校园场景搭建（围墙 / 建筑 / 绿地 / 街景 / 云）

import * as THREE from 'three';
import {
  CAMPUS_HALF_X, CAMPUS_HALF_Z, GATE_HALF, GATE_Z, WORLD_MIN, WORLD_MAX,
  MAIN, LIB, GYM, LAB, CAF, DORM, ADMIN, FIELD, COURT, PLAY, FOUNTAIN, GARDEN, FLAG,
} from './config';
import { makeGroundTexture, makeWallTexture, makeCityWindowTexture, makeRoadTexture } from './textures';
import { addCollider } from './collision';
import { makeStudent } from './character';
import { makeCar } from './vehicles';
import { plantTrees, scatterGrass, windTimeUniform } from './vegetation';
import { placeProps } from './props';
import * as _pathfinding from '../systems/pathfinding';

export function buildCampus(scene) {
// 围墙（南面留大门缺口）
addCollider(-90, 90, -110.5, -109.6);          // 北墙
addCollider(-90, -12, 109.6, 110.5);           // 南墙-西门侧
addCollider(12, 90, 109.6, 110.5);             // 南墙-东门侧
addCollider(-90.5, -89.6, -110, 110);          // 西墙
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
const cafDoorMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.7 });
const cafDoorL = new THREE.Mesh(new THREE.BoxGeometry(5, 4, 0.3), cafDoorMat);
cafDoorL.position.set(-58, 2, 65);
cafDoorL.castShadow = true;
cafDoorGroup.add(cafDoorL);
const cafDoorR = new THREE.Mesh(new THREE.BoxGeometry(5, 4, 0.3), cafDoorMat);
cafDoorR.position.set(-52, 2, 65);
cafDoorR.castShadow = true;
cafDoorGroup.add(cafDoorR);
// 门框
const cafFrameMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.6 });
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
const cafHandleMat = new THREE.MeshStandardMaterial({ color: 0xffd54f, metalness: 0.6, roughness: 0.3 });
const cafHandleL = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), cafHandleMat);
cafHandleL.position.set(-56, 2, 65.3);
cafDoorGroup.add(cafHandleL);
const cafHandleR = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), cafHandleMat);
cafHandleR.position.set(-54, 2, 65.3);
cafDoorGroup.add(cafHandleR);
scene.add(cafDoorGroup);

// 主教学楼大门（双开门 + 门框 + 把手）
const mainDoorGroup = new THREE.Group();
const mainDoorMat = new THREE.MeshStandardMaterial({ color: 0x4a2c2a, roughness: 0.7 });
const mainDoorL = new THREE.Mesh(new THREE.BoxGeometry(2.5, 5, 0.3), mainDoorMat);
mainDoorL.position.set(-1.5, 2.5, -18);
mainDoorL.castShadow = true; mainDoorGroup.add(mainDoorL);
const mainDoorR = new THREE.Mesh(new THREE.BoxGeometry(2.5, 5, 0.3), mainDoorMat);
mainDoorR.position.set(1.5, 2.5, -18);
mainDoorR.castShadow = true; mainDoorGroup.add(mainDoorR);
const mainFrameMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.6 });
const mainFrameTop = new THREE.Mesh(new THREE.BoxGeometry(7, 0.6, 0.4), mainFrameMat);
mainFrameTop.position.set(0, 5.3, -18); mainDoorGroup.add(mainFrameTop);
const mainFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5, 0.4), mainFrameMat);
mainFrameL.position.set(-3.2, 2.5, -18); mainDoorGroup.add(mainFrameL);
const mainFrameR = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5, 0.4), mainFrameMat);
mainFrameR.position.set(3.2, 2.5, -18); mainDoorGroup.add(mainFrameR);
const mainHandleMat = new THREE.MeshStandardMaterial({ color: 0xffd54f, metalness: 0.6, roughness: 0.3 });
const mainHandleL = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), mainHandleMat);
mainHandleL.position.set(-0.3, 2.5, -17.8); mainDoorGroup.add(mainHandleL);
const mainHandleR = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), mainHandleMat);
mainHandleR.position.set(0.3, 2.5, -17.8); mainDoorGroup.add(mainHandleR);
scene.add(mainDoorGroup);

// 体育馆大门
const gymDoorGroup = new THREE.Group();
const gymDoorMat = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.6 });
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
const dormDoorMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.7 });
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
const labDoorMat = new THREE.MeshStandardMaterial({ color: 0x546e7a, roughness: 0.6 });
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
const adminDoorMat = new THREE.MeshStandardMaterial({ color: 0x78909c, roughness: 0.6 });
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
const wallMat = new THREE.MeshStandardMaterial({ color: 0xd7ccc8, roughness: 0.9 });
const WALL_H = 3.5;
function wallSeg(w, d, x, z) {
  const s = new THREE.Mesh(new THREE.BoxGeometry(w, WALL_H, d), wallMat);
  s.position.set(x, WALL_H / 2, z); s.castShadow = true; s.receiveShadow = true;
  return s;
}
function wallCap(w, d, x, z) {
  const c = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.4, d + 0.2),
    new THREE.MeshStandardMaterial({ color: 0xa1887f, roughness: 0.85 }));
  c.position.set(x, WALL_H + 0.2, z); c.castShadow = true; return c;
}
const wallGroup = new THREE.Group(); scene.add(wallGroup);
wallGroup.add(wallSeg(0.9, CAMPUS_HALF_Z * 2, CAMPUS_HALF_X, 0), wallCap(0.9, CAMPUS_HALF_Z * 2, CAMPUS_HALF_X, 0));
wallGroup.add(wallSeg(0.9, CAMPUS_HALF_Z * 2, -CAMPUS_HALF_X, 0), wallCap(0.9, CAMPUS_HALF_Z * 2, -CAMPUS_HALF_X, 0));
wallGroup.add(wallSeg(CAMPUS_HALF_X * 2, 0.9, 0, -CAMPUS_HALF_Z), wallCap(CAMPUS_HALF_X * 2, 0.9, 0, -CAMPUS_HALF_Z));
const sLen = CAMPUS_HALF_X - GATE_HALF;
wallGroup.add(wallSeg(sLen, 0.9, -(GATE_HALF + sLen / 2), CAMPUS_HALF_Z), wallCap(sLen, 0.9, -(GATE_HALF + sLen / 2), CAMPUS_HALF_Z));
wallGroup.add(wallSeg(sLen, 0.9, (GATE_HALF + sLen / 2), CAMPUS_HALF_Z), wallCap(sLen, 0.9, (GATE_HALF + sLen / 2), CAMPUS_HALF_Z));
function post(x, z) {
  const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, WALL_H + 0.6, 0.9),
    new THREE.MeshStandardMaterial({ color: 0xa1887f, roughness: 0.85 }));
  p.position.set(x, (WALL_H + 0.6) / 2, z); p.castShadow = true; return p;
}
for (let x = -CAMPUS_HALF_X + 20; x < CAMPUS_HALF_X; x += 20) {
  if (Math.abs(x) < GATE_HALF) continue;
  wallGroup.add(post(x, CAMPUS_HALF_Z), post(x, -CAMPUS_HALF_Z));
}
for (let z = -CAMPUS_HALF_Z + 22; z < CAMPUS_HALF_Z; z += 22) {
  wallGroup.add(post(CAMPUS_HALF_X, z), post(-CAMPUS_HALF_X, z));
}

// 校门（南门）牌坊 + 双开铁艺大门（z=105）
const gateGroup = new THREE.Group(); scene.add(gateGroup);
const pillarMat = new THREE.MeshStandardMaterial({ color: 0xb71c1c, roughness: 0.7 });
const beamMat = new THREE.MeshStandardMaterial({ color: 0x880e4f, roughness: 0.7 });
const plinthMat = new THREE.MeshStandardMaterial({ color: 0x9e9e9e, roughness: 0.9 });
function gatePillar(x) {
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.BoxGeometry(3.2, 11, 3.2), pillarMat);
  p.position.set(x, 5.5, GATE_Z); p.castShadow = true; p.receiveShadow = true; g.add(p);
  // 混凝土底座（柱脚收头）
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.9, 1.1, 3.9), plinthMat);
  base.position.set(x, 0.55, GATE_Z); base.castShadow = true; base.receiveShadow = true; g.add(base);
  return g;
}
gateGroup.add(gatePillar(-10.4), gatePillar(10.4));   // 柱外缘 x=±12，正好接上围墙
const gateBeam = new THREE.Mesh(new THREE.BoxGeometry(25, 2.6, 2.6), beamMat);
gateBeam.position.set(0, 12, GATE_Z); gateBeam.castShadow = true; gateGroup.add(gateBeam);
[-10.4, 10.4].forEach(x => {
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1.4, 24, 16),
    new THREE.MeshStandardMaterial({ color: 0xffd54f, metalness: 0.4, roughness: 0.3 }));
  ball.position.set(x, 13.8, GATE_Z); ball.castShadow = true; gateGroup.add(ball);
});
// 双开铁艺大门：门扇从门柱向中间延伸，向内（校内）打开约 40°，中门洞可通行
const gateLeafMat = new THREE.MeshStandardMaterial({ color: 0x3e5034, metalness: 0.5, roughness: 0.5 });
function gateLeaf(hingeX, dir) {   // dir: -1 西侧门扇 / +1 东侧门扇
  const leaf = new THREE.Group();
  leaf.position.set(hingeX, 0, GATE_Z);
  const W = 8.4, H = 2.4;
  // 上下横梁 + 中横梁（把竖杆连成完整门扇，不再是孤零零的杆子）
  [H - 0.12, H * 0.55, 0.4].forEach(ry => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(W, 0.16, 0.12), gateLeafMat);
    rail.position.set(-dir * W / 2, ry, 0); rail.castShadow = true; leaf.add(rail);
  });
  for (let i = 0; i <= 6; i++) {
    const picket = new THREE.Mesh(new THREE.BoxGeometry(i === 0 || i === 6 ? 0.16 : 0.1, H, 0.1), gateLeafMat);
    picket.position.set(-dir * i * W / 6, H / 2, 0); picket.castShadow = true; leaf.add(picket);
  }
  leaf.rotation.y = -dir * 0.7;   // 门洞端向内（-z）摆
  gateGroup.add(leaf);
}
gateLeaf(-8.8, -1);
gateLeaf(8.8, 1);
// 校名
const signTex = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const x = c.getContext('2d');
  x.fillStyle = '#880e4f'; x.fillRect(0, 0, 512, 96);
  x.fillStyle = '#ffd966'; x.font = 'bold 56px "Microsoft YaHei", sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('阳光小学', 256, 52);
  const t = new THREE.CanvasTexture(c);
  return t;
})();
const sign = new THREE.Mesh(new THREE.PlaneGeometry(18, 3.4),
  new THREE.MeshStandardMaterial({ map: signTex, side: THREE.DoubleSide }));
sign.position.set(0, 13.6, GATE_Z - 0.1); sign.rotation.x = 0.18; gateGroup.add(sign);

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
  new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.6, roughness: 0.3 }));
flagPole.position.set(FLAG.x, 4.5, FLAG.z); flagPole.castShadow = true; scene.add(flagPole);
// 旗杆顶端金球
const flagCap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12),
  new THREE.MeshStandardMaterial({ color: 0xffd54f, metalness: 0.8, roughness: 0.25 }));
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
  new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.9 }));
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
  new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.7 }));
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
  new THREE.MeshStandardMaterial({ color: 0x1b5e20, roughness: 0.6 }));
blackboard.position.set(MAIN.cx, 3.2, MAIN.cz - MAIN.d / 2 + 0.25); blackboard.castShadow = true;
buildGroup.add(blackboard);
// 讲台
const podium = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.3, 0.9),
  new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.8 }));
podium.position.set(MAIN.cx, 0.65, MAIN.cz - MAIN.d / 2 + 3); podium.castShadow = true;
buildGroup.add(podium);
// 课桌（9 张：中间为玩家座位）+ 椅凳（桌面 y1.15，凳面 y0.45）
function makeDesk(x, z) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.8 }));
  top.position.y = 1.15; top.castShadow = true; g.add(top);
  for (let lx of [-0.55, 0.55]) for (let lz of [-0.2, 0.2]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6),
      new THREE.MeshStandardMaterial({ color: 0x795548, roughness: 0.8 }));
    leg.position.set(lx, 0.55, lz); g.add(leg);
  }
  // 椅凳放在课桌北侧（学生面朝南 rot=π 坐下，臀部对准凳面）
  const stool = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.8 }));
  seat.position.y = 0.45; seat.castShadow = true; stool.add(seat);
  for (let lx of [-0.22, 0.22]) for (let lz of [-0.22, 0.22]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 6),
      new THREE.MeshStandardMaterial({ color: 0x795548, roughness: 0.8 }));
    leg.position.set(lx, 0.225, lz); stool.add(leg);
  }
  stool.position.set(0, 0, 0.9);   // 课桌本地 +z（北）侧
  g.add(stool);
  g.position.set(x, 0, z);
  return g;
}
const playerDesk = makeDesk(0, -23); buildGroup.add(playerDesk);
const npcDeskPos = [
  [-5, -24], [5, -24], [-9, -27], [9, -27],
  [-5, -28], [5, -28], [-9, -31], [9, -31],
];
npcDeskPos.forEach(([x, z]) => buildGroup.add(makeDesk(x, z)));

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
// 周大爷（门卫老爷爷，阶段3）：常驻校门传达室前，永远在岗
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
  const capMat = new THREE.MeshStandardMaterial({ color: 0x1f3a5f, roughness: 0.7 });
  const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.6, 0.22, 16), capMat);
  capCrown.position.set(0, 2.98, -0.02); capCrown.castShadow = true; inner.add(capCrown);
  const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), capMat);
  capTop.position.set(0, 3.08, -0.02); capTop.castShadow = true; inner.add(capTop);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 16),
    new THREE.MeshStandardMaterial({ color: 0x14283f, roughness: 0.7 }));
  brim.position.set(0, 2.9, 0.06); brim.scale.z = 1.15; brim.castShadow = true; inner.add(brim);
  gatekeeperNPC.position.set(-17, 0, 101.5);  // 传达室门前，不挡门洞
  gatekeeperNPC.rotation.y = Math.PI;     // 面朝校内（-z）
  gatekeeperNPC.userData.idleT = 0;
  buildGroup.add(gatekeeperNPC);
}
// 传达室（门卫小屋，校门内西侧）：砖房 + 坡顶 + 朝门洞的窗，周大爷的岗位
{
  const bx = -19.5, bz = 104, bw = 4.4, bd = 3.6, bh = 3;
  const booth = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd),
    new THREE.MeshStandardMaterial({ color: 0xcfa582, roughness: 0.9 }));
  body.position.y = bh / 2; body.castShadow = true; body.receiveShadow = true; booth.add(body);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.6, 0.35, bd + 0.6),
    new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 }));
  roof.position.y = bh + 0.17; roof.castShadow = true; booth.add(roof);
  // 朝东（门洞方向）的大窗 + 窗框，夜里传达室的灯
  const win = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.3),
    new THREE.MeshStandardMaterial({ color: 0xb3e5fc, emissive: 0x8aacc8, emissiveIntensity: 0.25, roughness: 0.2 }));
  win.rotation.y = Math.PI / 2; win.position.set(bw / 2 + 0.01, 1.8, 0); booth.add(win);
  const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 2.4),
    new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.8 }));
  winFrame.position.set(bw / 2, 1.8, 0); booth.add(winFrame);
  // 木门（朝南，正对围墙内侧小道）
  const door = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.1),
    new THREE.MeshStandardMaterial({ color: 0x4e342e, side: THREE.DoubleSide, roughness: 0.8 }));
  door.position.set(0.8, 1.05, bd / 2 + 0.01); booth.add(door);
  booth.position.set(bx, 0, bz); scene.add(booth);
  addCollider(bx - bw / 2 - 0.2, bx + bw / 2 + 0.2, bz - bd / 2 - 0.2, bz + bd / 2 + 0.2);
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
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }));
  trim.position.set(MAIN.cx, y + 0.2, MAIN.cz); trim.castShadow = true;
  buildGroup.add(trim);
}
const roof2 = new THREE.Mesh(new THREE.BoxGeometry(MAIN.w + 1.2, 1.2, MAIN.d + 1.2),
  new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.8 }));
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
  const floorMat = new THREE.MeshStandardMaterial({ color: 0xbdbdbd, roughness: 0.9 });
  const th = 0.4, hw = doorW / 2;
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
  // 北墙（留门洞）+ 南/西/东墙 + 屋顶
  seg(xL, cx - hw, zN - th, zN, 0, h, mat);
  seg(cx + hw, xR, zN - th, zN, 0, h, mat);
  // 门洞上方墙（门楣）：补上大门上方的空白
  seg(cx - hw, cx + hw, zN - th, zN, 4.5, h, mat);
  seg(xL, xR, zS, zS + th, 0, h, mat);
  seg(xL, xL + th, zS, zN, 0, h, mat);
  seg(xR - th, xR, zS, zN, 0, h, mat);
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
const libDoorMat = new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.7 });
const libDoorL = new THREE.Mesh(new THREE.BoxGeometry(3, 4, 0.3), libDoorMat);
libDoorL.position.set(-59, 2, -32);
libDoorL.castShadow = true;
libDoorGroup.add(libDoorL);
const libDoorR = new THREE.Mesh(new THREE.BoxGeometry(3, 4, 0.3), libDoorMat);
libDoorR.position.set(-57, 2, -32);
libDoorR.castShadow = true;
libDoorGroup.add(libDoorR);
// 图书馆门框
const libFrameMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.6 });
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
const libHandleMat = new THREE.MeshStandardMaterial({ color: 0xffd54f, metalness: 0.6, roughness: 0.3 });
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
  const shelfMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.8 });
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
  new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.8 })
);
libTable.position.set(-58, 0.75, -40);
libTable.castShadow = true;
scene.add(libTable);
// 桌子腿
for (let lx of [-1, 1]) for (let lz of [-0.6, 0.6]) {
  const leg = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.75, 6),
    new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.8 })
  );
  leg.position.set(-58 + lx, 0.375, -40 + lz);
  scene.add(leg);
}

// 桌上的书（可交互）
const bookOnTable = new THREE.Mesh(
  new THREE.BoxGeometry(0.6, 0.08, 0.8),
  new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.6 })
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
  new THREE.MeshStandardMaterial({ color: 0xc98d5f, roughness: 0.9 }));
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
    new THREE.MeshStandardMaterial({ color: 0x90a4ae, roughness: 0.6 }));
  top.position.y = 0.9; top.castShadow = true; g.add(top);
  for (let lx of [-1.2, 1.2]) for (let lz of [-0.4, 0.4]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 6),
      new THREE.MeshStandardMaterial({ color: 0x546e7a, roughness: 0.8 }));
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
    new THREE.MeshStandardMaterial({ color: 0xb0bec5, roughness: 0.7 }));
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
    new THREE.MeshStandardMaterial({ color: 0xcfd8dc, roughness: 0.6 }));
  kb.position.set(x, 0.78, z + 0.18); computerRow.add(kb);
});
scene.add(computerRow);

/* ============================================================
   生态农场（第三幕研学副本，阶段5）：西南空地 x∈[-88,-72], z∈[24,46]
   蔬菜畦 + 小温室 + 竹竿 + 测量标尺 + 研学展板 + 周大爷的小屋
============================================================ */
// 农场泥土地面
const farmSoil = new THREE.Mesh(new THREE.PlaneGeometry(20, 26),
  new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 1 }));
farmSoil.rotation.x = -Math.PI / 2; farmSoil.position.set(-80, 0.05, 35);
farmSoil.receiveShadow = true; scene.add(farmSoil);
// 白色低矮栅栏围一圈（留北面入口 z≈24）
const fenceMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.8 });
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
    new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.9 }));
  post.position.set(-70 + off * Math.cos(Math.PI / 5), 1.2, 25 - off * Math.sin(Math.PI / 5));
  post.castShadow = true; scene.add(post);
});
// 蔬菜畦（4 条深色土垄 + 绿色作物行）
[[-80, 42], [-80, 38], [-80, 34], [-80, 30]].forEach(([x, z]) => {
  const bed = new THREE.Mesh(new THREE.BoxGeometry(10, 0.3, 2.4),
    new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 1 }));
  bed.position.set(x, 0.15, z); bed.receiveShadow = true; scene.add(bed);
  for (let i = -4; i <= 4; i++) {
    const crop = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0x66bb6a, roughness: 0.9 }));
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
  new THREE.MeshStandardMaterial({ color: 0xc8a165, roughness: 0.8 }));
pole.position.set(-76, 1, 33); pole.castShadow = true; scene.add(pole);
// 竹竿影子（深色贴地长条，影长 3 米朝南偏西）
const poleShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 3),
  new THREE.MeshBasicMaterial({ color: 0x3e2f23, transparent: true, opacity: 0.45 }));
poleShadow.rotation.x = -Math.PI / 2; poleShadow.rotation.z = 0.5;
poleShadow.position.set(-75.2, 0.08, 34.2); scene.add(poleShadow);
// 卷尺标尺（黄色小盒 + 拉出的尺带）
const tapeBox = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.5),
  new THREE.MeshStandardMaterial({ color: 0xfdd835, roughness: 0.5 }));
tapeBox.position.set(-77.2, 0.15, 32.2); tapeBox.castShadow = true; scene.add(tapeBox);
const tapeBand = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.02, 0.12),
  new THREE.MeshStandardMaterial({ color: 0xfdd835, roughness: 0.5 }));
tapeBand.position.set(-75.9, 0.09, 32.2); tapeBand.rotation.y = 0.5; scene.add(tapeBand);
// 关卡3 道具：研学展板（木架 + 白板面）
const boardStand = new THREE.Group();
const bFrame = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.2, 0.12),
  new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.8 }));
bFrame.position.y = 1.6; bFrame.castShadow = true; boardStand.add(bFrame);
const bFace = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.9, 0.06),
  new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.7 }));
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
  new THREE.MeshStandardMaterial({ color: 0xa1887f, roughness: 0.9 }));
hutBody.position.set(-84.5, hutH / 2, 26.5); hutBody.castShadow = true; hutBody.receiveShadow = true; scene.add(hutBody);
const hutRoof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 1.6, 4),
  new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.9 }));
hutRoof.rotation.y = Math.PI / 4; hutRoof.position.set(-84.5, hutH + 0.8, 26.5); hutRoof.castShadow = true; scene.add(hutRoof);
addCollider(-87, -82, 24.5, 28.5);

/* ============================================================
   露天小舞台（第四幕舞台剧终局，阶段5）：西北空地，行政楼西侧草坪
   舞台 x∈[-40,-16], z∈[88,100]；观众席草坪 + 幕布 + 投影幕 + 钢琴
============================================================ */
// 舞台基座（木质台面）
const stageBase = new THREE.Mesh(new THREE.BoxGeometry(24, 1.0, 10),
  new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.85 }));
stageBase.position.set(-28, 0.5, 94); stageBase.castShadow = true; stageBase.receiveShadow = true;
scene.add(stageBase);
addCollider(-40, -16, 89, 99.5);
// 舞台地板（浅色）
const stageFloor = new THREE.Mesh(new THREE.BoxGeometry(23.4, 0.1, 9.4),
  new THREE.MeshStandardMaterial({ color: 0xd7ccc8, roughness: 0.7 }));
stageFloor.position.set(-28, 1.05, 94); stageFloor.receiveShadow = true; scene.add(stageFloor);
// 背景投影幕（大屏，黑板报投影在演出时用；emissive 让它在傍晚也醒目）
const projScreen = new THREE.Mesh(new THREE.BoxGeometry(16, 7, 0.3),
  new THREE.MeshStandardMaterial({ color: 0x0e1a2e, emissive: 0x7e57c2, emissiveIntensity: 0.35, roughness: 0.4 }));
projScreen.position.set(-28, 5.2, 98.8); scene.add(projScreen);
// 两侧幕布（紫红大柱）
for (const cx of [-37.5, -18.5]) {
  const curtain = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.9, 7.5, 12),
    new THREE.MeshStandardMaterial({ color: 0xad1457, roughness: 0.9 }));
  curtain.position.set(cx, 4.5, 98.5); curtain.castShadow = true; scene.add(curtain);
}
// 顶部横幕
const valance = new THREE.Mesh(new THREE.BoxGeometry(20, 1.4, 0.5),
  new THREE.MeshStandardMaterial({ color: 0x880e4f, roughness: 0.9 }));
valance.position.set(-28, 8.6, 98.5); scene.add(valance);
// 舞台左侧：三角钢琴（苏雅伴奏位）
const pianoBody = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 1.6),
  new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.35, metalness: 0.2 }));
pianoBody.position.set(-36, 1.55, 95.5); pianoBody.castShadow = true; scene.add(pianoBody);
const pianoLid = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 1.5),
  new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.3 }));
pianoLid.position.set(-36, 2.05, 95.3); pianoLid.rotation.y = 0.25; scene.add(pianoLid);
const pianoKeys = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 0.35),
  new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.4 }));
pianoKeys.position.set(-34.8, 1.55, 96.3); scene.add(pianoKeys);
// 话筒架（林小天领衔位）
const micPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 8),
  new THREE.MeshStandardMaterial({ color: 0x9e9e9e, metalness: 0.6, roughness: 0.3 }));
micPole.position.set(-24, 1.85, 94.5); scene.add(micPole);
const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8),
  new THREE.MeshStandardMaterial({ color: 0x424242, metalness: 0.5, roughness: 0.4 }));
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
    new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.9 }));
  bench.position.set(rx, 0.2, rz); bench.castShadow = true; scene.add(bench);
}
// 舞台木牌（观众席前，双立柱落地）
const stageSign = makeBuildingSign('🎭 汇演舞台', 6, 1.6, '#7e57c2', '#ffffff');
stageSign.position.set(-28, 3.4, 88.5); scene.add(stageSign);
[-2, 2].forEach(off => {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.6, 8),
    new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 }));
  post.position.set(-28 + off, 1.3, 88.5); post.castShadow = true; scene.add(post);
});

// 食堂（1 层 + 平顶，可进入；大开口 x∈[-61,-49] 对应双开门）
hollowCampusBox(CAF.cx, CAF.cz, CAF.w, CAF.d, 6, '#ffcc80', '#fff3e0', 12);
// 食堂餐桌（4 张）
function makeTable(x, z) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(2, 0.1, 1.2),
    new THREE.MeshStandardMaterial({ color: 0xa1887f, roughness: 0.8 }));
  top.position.y = 0.75; top.castShadow = true; g.add(top);
  for (let lx of [-0.8, 0.8]) for (let lz of [-0.4, 0.4]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.75, 6),
      new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.8 }));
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
      new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.8 }));
    bench.position.set(x, 0.45, z + dz); bench.castShadow = true;
    scene.add(bench);
    for (const lx of [-0.75, 0.75]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 6),
        new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.8 }));
      leg.position.set(x + lx, 0.225, z + dz);
      scene.add(leg);
    }
  }
});
// 宿舍（4 层，可进入）
hollowCampusBox(DORM.cx, DORM.cz, DORM.w, DORM.d, 28, '#ffab91', '#ffe0e0', 4);
// 宿舍内部：上下铺床位
function makeBed(x, z, rotY = 0) {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.8 });
  for (let lvl of [0, 1]) {
    const y = lvl * 1.5;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2, 0.1, 0.9), frameMat);
    frame.position.y = y + 0.55; frame.castShadow = true; g.add(frame);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.35),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }));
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
  new THREE.MeshStandardMaterial({ color: 0xa1887f, roughness: 0.8 }));
adminDesk.position.set(ADMIN.cx, 0.75, ADMIN.cz); adminDesk.castShadow = true; scene.add(adminDesk);
for (let lx of [-1.6, 1.6]) for (let lz of [-0.5, 0.5]) {
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.75, 6),
    new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.8 }));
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
    new THREE.MeshStandardMaterial({ color: 0xd0d0d0, roughness: 0.9 }));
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
    new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.8 }));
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
  new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.95 }));
trackOuter.rotation.x = -Math.PI / 2; trackOuter.position.set(FIELD.cx, 0.06, FIELD.cz); trackOuter.receiveShadow = true;
scene.add(trackOuter);
const lane = new THREE.Mesh(new THREE.RingGeometry(FIELD.r - 5.1, FIELD.r - 4.9, 60, 1, 0, Math.PI * 2),
  new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }));
lane.rotation.x = -Math.PI / 2; lane.position.set(FIELD.cx, 0.07, FIELD.cz); scene.add(lane);
const infield = new THREE.Mesh(new THREE.CircleGeometry(FIELD.r - 5, 60),
  new THREE.MeshStandardMaterial({ color: 0x66bb6a, roughness: 1 }));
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
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.3, roughness: 0.4 });
  const g = new THREE.Group();
  const l1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4, 8), m); l1.position.set(-3, 2, 0); g.add(l1);
  const l2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4, 8), m); l2.position.set(3, 2, 0); g.add(l2);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 6.4, 8), m);
  bar.rotation.z = Math.PI / 2; bar.position.set(0, 4, 0); g.add(bar);
  g.position.set(FIELD.cx + x, 0, FIELD.cz); scene.add(g);
}
goal(-11); goal(11);

// 篮球场
const courtMat = new THREE.MeshStandardMaterial({ color: 0xd7a25e, roughness: 0.95 });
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
const postMat = new THREE.MeshStandardMaterial({ color: 0x616161, metalness: 0.5, roughness: 0.5 });
const postM = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 5, 10), postMat);
postM.position.set(hoopPos.x, 2.5, hoopPos.z + 0.8); postM.castShadow = true; hoopGroup.add(postM);
const board2 = new THREE.Mesh(new THREE.BoxGeometry(3, 2, 0.1),
  new THREE.MeshStandardMaterial({ color: 0xeceff1, roughness: 0.6 }));
board2.position.set(hoopPos.x, 4.5, hoopPos.z - 0.05); board2.castShadow = true; hoopGroup.add(board2);
const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 8, 24),
  new THREE.MeshStandardMaterial({ color: 0xff7043, metalness: 0.4, roughness: 0.4 }));
ring.rotation.x = Math.PI / 2; ring.position.set(hoopPos.x, hoopPos.y, hoopPos.z); hoopGroup.add(ring);
const net = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.3, 0.6, 12, 1, true),
  new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
net.position.set(hoopPos.x, hoopPos.y - 0.3, hoopPos.z); hoopGroup.add(net);

// 游乐设施（滑梯 / 秋千 / 跷跷板）
function makeSlide() {
  const g = new THREE.Group();
  const ladderMat = new THREE.MeshStandardMaterial({ color: 0xfdd835, metalness: 0.3, roughness: 0.5 });
  for (let i = -1.5; i <= 1.5; i += 1.5) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.15, 4, 0.15), ladderMat);
    rail.position.set(i, 2, -1); rail.castShadow = true; g.add(rail);
  }
  for (let h = 0.5; h <= 3.5; h += 0.5) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 0.1), ladderMat);
    rung.position.set(0, h, -1); g.add(rung);
  }
  const plat = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.2, 2),
    new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.8 }));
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
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1976d2, metalness: 0.4, roughness: 0.5 });
  for (let sx of [-2, 2]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 4, 8), frameMat);
    leg.position.set(sx, 2, 5); leg.rotation.z = sx > 0 ? 0.2 : -0.2; leg.castShadow = true; g.add(leg);
    const leg2 = leg.clone(); leg2.position.z = 7; g.add(leg2);
  }
  const topbar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 4.5, 8), frameMat);
  topbar.rotation.z = Math.PI / 2; topbar.position.set(0, 4, 6); g.add(topbar);
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.9 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 0.6),
    new THREE.MeshStandardMaterial({ color: 0xff7043, roughness: 0.7 }));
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
    new THREE.MeshStandardMaterial({ color: 0x66bb6a, roughness: 0.7 }));
  board.position.set(0, 1.2, 10); board.castShadow = true; g.add(board);
  const pivot = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.2, 4),
    new THREE.MeshStandardMaterial({ color: 0xfdd835, roughness: 0.6 }));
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

// 喷泉
const fountainGroup = new THREE.Group();
const fountainBase = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.4, 1.2, 24),
  new THREE.MeshStandardMaterial({ color: 0x9e9e9e, roughness: 0.7 }));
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
    new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.9 }));
  base.position.y = 0.25; base.castShadow = true; g.add(base);
  const soil = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 1.8),
    new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 1 }));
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
  const wood = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.8 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2, 0.12, 0.6), wood);
  seat.position.y = 0.6; seat.castShadow = true; g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2, 0.7, 0.1), wood);
  back.position.set(0, 0.95, -0.28); back.castShadow = true; g.add(back);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 });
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

// 叙事道具：让校园有"被使用过"的痕迹（垃圾桶/歪自行车/窗台花盆/散落书本/晾衣绳/街头告示）
placeProps(scene, {
  bins: [
    [MAIN.cx - 8, MAIN.cz + MAIN.d / 2 + 1.5],   // 教学楼门口
    [CAF.cx + 8, CAF.cz - CAF.d / 2 - 1],        // 食堂后门
    [COURT.cx - COURT.w / 2 - 2, COURT.cz + 4],  // 篮球场边
    [PLAY.cx + 6, PLAY.cz + 5],                  // 游乐区边
  ],
  bikes: [
    [MAIN.cx + 14, MAIN.cz + MAIN.d / 2 + 3.5, 0.4],  // 教学楼东山墙
    [MAIN.cx + 15.5, MAIN.cz + MAIN.d / 2 + 3.2, -0.3],
    [MAIN.cx + 13, MAIN.cz + MAIN.d / 2 + 4.8, 1.8],  // 一辆倒向另一侧
  ],
  windowBoxes: [
    [LIB.cx - 6, 3.2, LIB.cz + LIB.d / 2 + 0.25],     // 图书馆窗台
    [LIB.cx - 2, 3.2, LIB.cz + LIB.d / 2 + 0.25],
    [LAB.cx + 4, 3.0, LAB.cz + LAB.d / 2 + 0.25],     // 实验楼窗台
    [ADMIN.cx - 4, 3.0, ADMIN.cz + ADMIN.d / 2 + 0.25],
  ],
  balls: [
    [COURT.cx - COURT.w / 2 - 1.5, COURT.cz - 6],     // 滚出球场线的篮球
    [FIELD.cx - FIELD.r - 2, FIELD.cz + 6],           // 操场边足球（借用球几何）
  ],
  clotheslines: [
    [DORM.cx + DORM.w / 2 + 5, DORM.cz - 3, 0.2],     // 宿舍后院晾衣绳
  ],
  books: [
    [13, 45.5],                                         // 长椅旁散落的书
    [MAIN.cx + 4, MAIN.cz + MAIN.d / 2 + 2.5],          // 教学楼门口掉的作业本
    [FOUNTAIN.x - 6, FOUNTAIN.z + 2],                   // 喷泉边
  ],
  notices: [
    [GATE_HALF + 2, CAMPUS_HALF_Z + 3, Math.PI],        // 校门内宣传栏
    [-8, 92, 0],                                        // 主路旁
    [8, 20, Math.PI],                                   // 主楼前
  ],
});

/* ============================================================
   树木 + 路灯（树已升级：分层叶团 + InstancedMesh + 风摆，见 vegetation.ts）
============================================================ */
const treeSpots: [number, number][] = [
  [-28, -50], [-40, -25], [16, 50], [-18, -10], [28, -8], [-42, 12],
  [42, -12], [-40, -45], [40, 45], [0, 58], [0, -58], [-20, 60], [20, -60],
  [50, 68], [-50, 20], [30, -40], [-30, 68], [68, 30],
  // 围墙沿线补植，遮挡校园矩形边界
  [-75, -80], [75, -80], [-78, 30], [78, -20], [-60, 88], [60, 90],
  [-80, -40], [80, 60], [-35, -85], [35, -90],
];
plantTrees(scene, treeSpots);

// 草簇/花簇：落在校园草地内、避开路径/建筑/操场（用寻路网格开放格近似判断）
{
  const { PATH, PCOLS, pidx, isOpen } = _pathfinding;
  const isGrass = (x: number, z: number) => {
    // 主路/横路/广场/停车场范围不长草（这些区域寻路格也是开的，需显式排除）
    if (Math.abs(x) < 6 && z > -15 && z < 108) return false;        // 中央主路
    if (Math.abs(z + 12) < 5 && Math.abs(x) < 72) return false;     // 横路
    if (Math.abs(x) < 32 && Math.abs(z - 40) < 32) return false;    // 校门广场+喷泉+花园
    if (x > 55 && x < 85 && z > 64 && z < 84) return false;         // 停车场
    const FIELD_R = 24, COURT = { cx: 62, cz: 44, w: 14, d: 24 };
    const dx = x - 63, dz = z - 8;
    if (dx * dx + dz * dz < FIELD_R * FIELD_R) return false;        // 操场跑道内
    if (Math.abs(x - COURT.cx) < COURT.w / 2 + 1 && Math.abs(z - COURT.cz) < COURT.d / 2 + 1) return false;
    const i = pidx(x, z);
    return i >= 0 && isOpen(i);                                     // 建筑覆盖处不长草
  };
  scatterGrass(scene, isGrass, { count: 2600, flowers: 320, radius: 100 });
}

const lampHeads = [];
{
  // 路灯实例化：所有灯杆一根 InstancedMesh、所有灯头一根（灯头共享同一材质，
  // 昼夜 emissiveIntensity 只需改一次材质而非每盏灯）
  const lampSpots: [number, number][] = [];
  [24, 40, 56, 72, 90].forEach(z => { lampSpots.push([-6, z], [6, z]); });
  [-70, -20, 30, 70].forEach(x => lampSpots.push([x, 10]));
  const postGeo = new THREE.CylinderGeometry(0.12, 0.16, 5, 8);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.7, roughness: 0.4 });
  const posts = new THREE.InstancedMesh(postGeo, postMat, lampSpots.length);
  posts.castShadow = true;
  const headGeo = new THREE.SphereGeometry(0.4, 12, 10);
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff59d, emissive: 0xffe082, emissiveIntensity: 0.6 });
  const heads = new THREE.InstancedMesh(headGeo, headMat, lampSpots.length);
  const m = new THREE.Matrix4();
  lampSpots.forEach(([x, z], i) => {
    m.makeTranslation(x, 2.5, z); posts.setMatrixAt(i, m);
    m.makeTranslation(x, 5, z); heads.setMatrixAt(i, m);
  });
  scene.add(posts, heads);
  lampHeads.push(headMat);   // 约定：此处推材质而非 mesh（下方 emissive 调整兼容两者）
}

// 停车场（宿舍东侧空地）：混凝土停车坪 + 车位白线 + 静态车辆
{
  const lotX = 70, lotZ = 74, lotW = 26, lotD = 16;   // 宿舍东侧空地，x∈[57,83]，避开操场跑道（跑道外缘 x=85）
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(lotW, lotD),
    new THREE.MeshStandardMaterial({ color: 0x9e9e9e, roughness: 1 }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(lotX, 0.05, lotZ); pad.receiveShadow = true; scene.add(pad);
  // 车位白线（3 个车位，车头朝西一列排开）
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.9 });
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
// 校门前出校引道
roadMesh(6, 18, 0, CAMPUS_HALF_Z + ROAD_W / 2, true);

// 斑马线（校门口横穿南环路）
function crosswalk(x, z, horizontal) {
  const cwMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.8 });
  for (let i = 0; i < 6; i++) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 3), cwMat);
    stripe.rotation.x = -Math.PI / 2;
    if (horizontal) { stripe.position.set(x - 3.6 + i * 1.4, 0.05, z); }
    else { stripe.rotation.z = Math.PI / 2; stripe.position.set(x, 0.05, z - 3.6 + i * 1.4); }
    stripe.receiveShadow = true; scene.add(stripe);
  }
}
crosswalk(0, ringZ1, true);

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
        new THREE.MeshStandardMaterial({ color: 0x90a4ae, roughness: 0.8 }));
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
      new THREE.MeshStandardMaterial({ color: 0xb0bec5, metalness: 0.4, roughness: 0.5 }));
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
  const slabMat = new THREE.MeshStandardMaterial({ color: 0x90a4ae, roughness: 0.9 });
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
  const signMat = new THREE.MeshStandardMaterial({ color: 0xfff8e1, roughness: 0.4 });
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
    new THREE.MeshStandardMaterial({ color: 0x78909c, roughness: 0.9 }));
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
