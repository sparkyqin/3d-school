// world/props.ts —— 叙事道具库：让世界"有人生活过"的痕迹
// 窗台花盆 / 垃圾桶 / 歪掉的自行车 / 掉落的篮球 / 晾衣绳 / 黑板报粉笔头 等
// 全部原语拼装，与现有程序化风格一致；共享材质降低开销
import * as THREE from 'three';
import { blockRect } from '../systems/pathfinding';

// ---- 共享材质 ----
const M = {
  wood: new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.85 }),
  darkWood: new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x78909c, metalness: 0.6, roughness: 0.4 }),
  darkMetal: new THREE.MeshStandardMaterial({ color: 0x455a64, metalness: 0.5, roughness: 0.5 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.95 }),
  orange: new THREE.MeshStandardMaterial({ color: 0xe8734a, roughness: 0.8 }),
  potTerra: new THREE.MeshStandardMaterial({ color: 0xa1664a, roughness: 0.9 }),
  soil: new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 1 }),
  paper: new THREE.MeshStandardMaterial({ color: 0xf5f0e6, roughness: 0.9 }),
  chalk: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }),
  cloth: new THREE.MeshStandardMaterial({ color: 0x90caf9, roughness: 0.95 }),
  clothPink: new THREE.MeshStandardMaterial({ color: 0xf8bbd0, roughness: 0.95 }),
};
// 花盆绿植共享几何
const potGeo = new THREE.CylinderGeometry(0.22, 0.16, 0.3, 10);
const soilGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.05, 10);
const bushGeo = new THREE.SphereGeometry(0.22, 8, 7);

/* 窗台花盆：花盆 + 泥土 + 小灌木丛（可带小红花） */
export function makeWindowBox(flower = false) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(potGeo, M.potTerra));
  const soil = new THREE.Mesh(soilGeo, M.soil); soil.position.y = 0.14; g.add(soil);
  const bush = new THREE.Mesh(bushGeo, flower ? new THREE.MeshStandardMaterial({ color: 0xe57373, roughness: 0.85 }) : M.cloth);
  bush.material = flower ? bush.material : new THREE.MeshStandardMaterial({ color: 0x558b2f, roughness: 0.95 });
  bush.position.y = 0.32; bush.castShadow = true; g.add(bush);
  return g;
}

/* 垃圾桶：金属桶身 + 盖沿 + 分类色环 */
export function makeBin(ringColor = 0x43a047) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.38, 1.1, 12), M.darkMetal);
  body.position.y = 0.55; body.castShadow = true; g.add(body);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 8, 16),
    new THREE.MeshStandardMaterial({ color: ringColor, roughness: 0.6 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 1.05; g.add(ring);
  return g;
}

/* 歪掉的自行车：车架（斜置）+ 两轮 + 车把 + 座椅，靠墙倒着或支着 */
export function makeFallenBike() {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2196f3, metalness: 0.4, roughness: 0.5 });
  // 车架（两根斜杆）
  const bar1 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.05, 6), frameMat);
  bar1.rotation.z = Math.PI / 2.6; bar1.position.set(0.1, 0.5, 0); bar1.castShadow = true; g.add(bar1);
  const bar2 = bar1.clone(); bar2.rotation.z = -Math.PI / 2.6; bar2.position.set(-0.1, 0.5, 0); g.add(bar2);
  // 车轮（环面）
  const wheelGeo = new THREE.TorusGeometry(0.32, 0.045, 6, 18);
  const w1 = new THREE.Mesh(wheelGeo, M.rubber); w1.position.set(0.62, 0.34, 0); w1.castShadow = true; g.add(w1);
  const w2 = w1.clone(); w2.position.set(-0.62, 0.34, 0); g.add(w2);
  // 车把 + 座椅
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), M.metal);
  handle.position.set(0.58, 0.78, 0); g.add(handle);
  const barTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.42), M.rubber);
  barTop.position.set(0.58, 1.03, 0); g.add(barTop);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.14), M.rubber);
  seat.position.set(-0.5, 0.88, 0); g.add(seat);
  // 整车轻微歪斜（支车脚蹬姿态）
  g.rotation.z = 0.12;
  return g;
}

/* 掉落的篮球：橙色球体 + 一圈黑纹 */
export function makeLooseBall() {
  const g = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 12), M.orange);
  ball.castShadow = true; g.add(ball);
  const seam = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.015, 6, 20), M.rubber);
  seam.rotation.y = Math.PI / 2; g.add(seam);
  return g;
}

/* 晾衣绳：两根杆 + 绳 + 两三件挂着的衣服（小平面，微风摆动由 vegetation 的风驱动不了，这里静态） */
export function makeClothesline() {
  const g = new THREE.Group();
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.08, 2.4, 6);
  for (const x of [-2, 2]) {
    const pole = new THREE.Mesh(poleGeo, M.darkWood);
    pole.position.set(x, 1.2, 0); pole.castShadow = true; g.add(pole);
  }
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 4, 4), M.rubber);
  rope.rotation.z = Math.PI / 2; rope.position.y = 2.3; g.add(rope);
  // 挂着的衣服
  const clothGeo = new THREE.PlaneGeometry(0.7, 0.9);
  [[-1.2, M.cloth], [-0.2, M.clothPink], [1.0, M.cloth]].forEach(([x, mat]) => {
    const c = new THREE.Mesh(clothGeo, mat as THREE.Material);
    (c.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    c.position.set(x as number, 1.8, 0); g.add(c);
  });
  return g;
}

/* 散落的书本 / 试卷：歪斜小盒子，放在课桌边或路边 */
export function makeScatteredBooks() {
  const g = new THREE.Group();
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.3), M.paper);
  b1.rotation.y = 0.3; b1.position.y = 0.03; b1.castShadow = true; g.add(b1);
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.28), M.paper);
  b2.rotation.y = -0.2; b2.position.set(0.08, 0.09, 0.06); g.add(b2);
  // 一支粉笔
  const chalk = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 5), M.chalk);
  chalk.rotation.z = Math.PI / 2; chalk.rotation.y = 0.7; chalk.position.set(-0.25, 0.02, 0.18); g.add(chalk);
  return g;
}

/* 路边公告张贴（电线杆/墙上的小告示）：木底板 + 纸 + 胶带角 */
export function makeStreetNotice() {
  const g = new THREE.Group();
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.0, 0.05), M.wood);
  back.castShadow = true; g.add(back);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.75), M.paper);
  sheet.position.z = 0.035; g.add(sheet);
  // 手写感：几条横线（细黑条模拟字迹）
  const ink = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.9 });
  for (let i = 0; i < 5; i++) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.42 - (i % 2) * 0.1, 0.025), ink);
    line.position.set(0, 0.25 - i * 0.12, 0.04); g.add(line);
  }
  return g;
}

/* ------------------------------------------------------------
   批量布置：把道具撒到合理的位置（建筑墙根 / 路边 / 操场边）
   placements 由 campus.ts 传入（那里知道建筑坐标）
------------------------------------------------------------ */
export interface PropSpots {
  bins: [number, number][];               // 垃圾桶（教学楼下/食堂门口/操场边）
  bikes: [number, number, number][];      // 自行车 [x, z, rotY]（车棚/墙根）
  windowBoxes: [number, number, number][];// 窗台花盆 [x, y, z]（建筑立面前）
  balls: [number, number][];              // 掉落的篮球（篮球场边）
  clotheslines: [number, number, number][];// 晾衣绳（宿舍阳台/后院）
  books: [number, number][];              // 散落书本（路边/长椅旁）
  notices: [number, number, number][];    // 街头告示 [x, z, rotY]（校门/路上）
}

export function placeProps(scene: THREE.Scene, spots: PropSpots) {
  spots.bins.forEach(([x, z]) => {
    const b = makeBin(); b.position.set(x, 0, z); scene.add(b);
    blockRect(x - 0.5, x + 0.5, z - 0.5, z + 0.5);
  });
  spots.bikes.forEach(([x, z, r]) => {
    const b = makeFallenBike(); b.position.set(x, 0, z); b.rotation.y = r; scene.add(b);
    blockRect(x - 0.8, x + 0.8, z - 0.4, z + 0.4);
  });
  spots.windowBoxes.forEach(([x, y, z]) => {
    const w = makeWindowBox(Math.random() > 0.5); w.position.set(x, y, z); scene.add(w);
  });
  spots.balls.forEach(([x, z]) => {
    const b = makeLooseBall(); b.position.set(x, 0.35, z); scene.add(b);
  });
  spots.clotheslines.forEach(([x, z, r]) => {
    const c = makeClothesline(); c.position.set(x, 0, z); c.rotation.y = r; scene.add(c);
    blockRect(x - 2, x + 2, z - 0.4, z + 0.4);
  });
  spots.books.forEach(([x, z]) => {
    const b = makeScatteredBooks(); b.position.set(x, 0, z); b.rotation.y = Math.random() * Math.PI * 2; scene.add(b);
  });
  spots.notices.forEach(([x, z, r]) => {
    const n = makeStreetNotice(); n.position.set(x, 1.6, z); n.rotation.y = r; scene.add(n);
  });
}
