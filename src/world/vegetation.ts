// world/vegetation.ts —— 植被升级：分层叶团树 + InstancedMesh 草簇/花簇 + 顶点风摆
// 对标业界做法：
//   1. 树 = 树干 + 2~4 层错位叶团（不同色相），告别"一根圆柱一个球"
//   2. 草/花用 InstancedMesh 一口渲染数千簇，单 draw call
//   3. 叶/草材质注入顶点风摆（onBeforeCompile，高度加权，越高摆得越大）
import * as THREE from 'three';
import { blockRect } from '../systems/pathfinding';

/* ------------------------------------------------------------
   风摆 shader 注入：把顶点按世界高度做正弦偏移
   strength: 摆动幅度基准；phaseJitter: 每实例相位差（用 instance 矩阵位置 hash）
------------------------------------------------------------ */
function injectWindSway(mat: THREE.Material, strength: number, freq = 1.6) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windTimeUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        /* glsl */`
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          // 用实例世界位置做相位差，风起时不会整排同步摆
          float instPhase = instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.27;
        #else
          float instPhase = 0.0;
        #endif
        float swayY = max(transformed.y, 0.0);
        float sway = sin(uTime * ${freq.toFixed(2)} + instPhase) * ${strength.toFixed(3)} * swayY * swayY;
        transformed.x += sway;
        transformed.z += sway * 0.6;
        `
      );
  };
  mat.customProgramCacheKey = () => `wind-${strength}-${freq}`;
}

// 全局风时钟：主循环每帧写入，所有风摆材质共享
export const windTimeUniform = { value: 0 };

/* ------------------------------------------------------------
   分层叶团树（单个 Group，供主角树 / 需要独立引用时使用）
------------------------------------------------------------ */
const leafPalette = [0x558b2f, 0x6b9b3a, 0x7ba843, 0x8db645, 0x4a7d2c];
const leafMatCache = new Map<number, THREE.MeshStandardMaterial>();
function leafMat(color: number) {
  let m = leafMatCache.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
    injectWindSway(m, 0.018, 1.3);   // 叶团轻摆
    leafMatCache.set(color, m);
  }
  return m;
}
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.9 });
const trunkGeo = new THREE.CylinderGeometry(0.35, 0.5, 3, 8);

export function makeTreeGroup(scale = 1, seed = 0) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 1.5 * scale; trunk.castShadow = true;
  trunk.scale.setScalar(scale); g.add(trunk);
  // 2~3 层叶团：深色底团 + 中层主团 + 顶部亮色小团，色相错开
  const rnd = mulberry(seed);
  const layers = 2 + Math.floor(rnd() * 2);
  for (let i = 0; i < layers; i++) {
    const s = (2.1 - i * 0.55) * scale;
    const blob = new THREE.Mesh(
      new THREE.SphereGeometry(s, 12, 10),
      leafMat(leafPalette[(i + Math.floor(rnd() * 2)) % leafPalette.length]));
    blob.position.set(
      (rnd() - 0.5) * 1.1 * scale,
      (3 + 1.5 - i * 0.9 + rnd() * 0.4) * scale,
      (rnd() - 0.5) * 1.1 * scale);
    blob.castShadow = true; g.add(blob);
  }
  return g;
}

// 确定性伪随机（同 seed 同布局，避免每次刷新树形不同）
function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------
   批量植树：InstancedMesh（树干一根 + 叶团几何合并为一根）
   —— 树形变化通过实例 scale/rotation 实现而非每棵独立 mesh
------------------------------------------------------------ */
export function plantTrees(scene: THREE.Scene, spots: [number, number][]) {
  // 合并叶团几何做实例化源几何：3 团固定相对位置的叶球 merge 进一个 BufferGeometry
  const leafGeos: THREE.BufferGeometry[] = [];
  const rnd = mulberry(42);
  for (let i = 0; i < 3; i++) {
    const s = 2.1 - i * 0.55;
    const geo = new THREE.SphereGeometry(s, 10, 8);
    geo.translate((rnd() - 0.5) * 0.9, 3 + 1.5 - i * 0.9 + (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.9);
    leafGeos.push(geo);
  }
  // 手动 merge（项目未引 BufferGeometryUtils，三个球顶点拼一起即可）
  const leafInstGeo = mergeGeos(leafGeos);
  const leavesMesh = new THREE.InstancedMesh(leafInstGeo, leafMat(0x558b2f), spots.length);
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
  leavesMesh.castShadow = true; trunkMesh.castShadow = true;

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  spots.forEach(([x, z], i) => {
    const r2 = mulberry(i * 977 + 13);
    const s = 0.85 + r2() * 0.5;
    pos.set(x, 0, z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r2() * Math.PI * 2);
    scl.set(s, s * (0.9 + r2() * 0.25), s);
    m.compose(pos, q, scl);
    leavesMesh.setMatrixAt(i, m);
    trunkMesh.setMatrixAt(i, m);
    // 树干登记为寻路阻挡（半径 ~0.6）
    blockRect(x - 0.6, x + 0.6, z - 0.6, z + 0.6);
  });
  scene.add(trunkMesh, leavesMesh);
  return { trunks: trunkMesh, leaves: leavesMesh };
}

function mergeGeos(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let vCount = 0, iCount = 0;
  geos.forEach(g => { vCount += g.attributes.position.count; iCount += g.index ? g.index.count : g.attributes.position.count; });
  const posArr = new Float32Array(vCount * 3);
  const nrmArr = new Float32Array(vCount * 3);
  const idxArr = vCount > 65535 ? new Uint32Array(iCount) : new Uint16Array(iCount);
  let vOff = 0, iOff = 0;
  geos.forEach(g => {
    posArr.set(g.attributes.position.array as Float32Array, vOff * 3);
    nrmArr.set(g.attributes.normal.array as Float32Array, vOff * 3);
    const n = g.attributes.position.count;
    if (g.index) {
      for (let k = 0; k < g.index.count; k++) idxArr[iOff + k] = g.index.getX(k) + vOff;
      iOff += g.index.count;
    } else {
      for (let k = 0; k < n; k++) idxArr[iOff + k] = vOff + k;
      iOff += n;
    }
    vOff += n;
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrmArr, 3));
  out.setIndex(new THREE.BufferAttribute(idxArr, 1));
  return out;
}

/* ------------------------------------------------------------
   草簇 + 花簇：InstancedMesh 数千实例，单 draw call
   草簇 = 交叉双面片（两个 PlaneGeometry 交叉），花簇 = 草 + 顶部小球
------------------------------------------------------------ */
const flowerColors = [0xff8a80, 0xffd54f, 0xf48fb1, 0xb39ddb, 0xffffff];

export function scatterGrass(
  scene: THREE.Scene,
  isGrass: (x: number, z: number) => boolean,   // 落点是否可长草（草地且不挡路/建筑）
  opts: { count?: number; flowers?: number; radius?: number } = {}
) {
  const count = opts.count ?? 2600;
  const flowerCount = opts.flowers ?? 320;
  const radius = opts.radius ?? 240;

  // 交叉面片草簇几何（0.9 高）
  const blade1 = new THREE.PlaneGeometry(0.9, 0.9);
  const blade2 = blade1.clone(); blade2.rotateY(Math.PI / 2);
  const grassGeo = mergeGeos([blade1.toNonIndexed(), blade2.toNonIndexed()]);
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x4f8a38, roughness: 1, side: THREE.DoubleSide, alphaTest: 0.3, transparent: false,
  });
  injectWindSway(grassMat, 0.12, 2.2);   // 草摆幅大于树叶

  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, count);
  grassMesh.receiveShadow = false;

  // 花簇几何：草叶 + 顶花
  const stem = new THREE.PlaneGeometry(0.24, 0.9);
  const stem2 = stem.clone(); stem2.rotateY(Math.PI / 2);
  const petals = new THREE.SphereGeometry(0.13, 6, 5);
  petals.translate(0, 0.95, 0);
  const flowerGeo = mergeGeos([stem.toNonIndexed(), stem2.toNonIndexed(), petals.toNonIndexed()]);
  // 花需要双色（茎绿+花瓣彩色）→ 用 vertex color：前 12 顶点绿、花球顶点按实例色
  // 简化方案：花瓣单独一个 InstancedMesh（彩色），茎并入草簇
  const petalMesh = new THREE.InstancedMesh(
    petals, new THREE.MeshStandardMaterial({ roughness: 0.8 }), flowerCount);

  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  const pos = new THREE.Vector3(), scl = new THREE.Vector3();
  const yAxis = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  const rnd = mulberry(2024);

  let placed = 0, guard = 0;
  while (placed < count && guard < count * 12) {
    guard++;
    const x = (rnd() * 2 - 1) * radius, z = (rnd() * 2 - 1) * radius;
    if (!isGrass(x, z)) continue;
    pos.set(x, 0.42, z);
    q.setFromAxisAngle(yAxis, rnd() * Math.PI);
    const s = 0.7 + rnd() * 0.7;
    scl.set(s, s * (0.8 + rnd() * 0.5), s);
    m.compose(pos, q, scl);
    grassMesh.setMatrixAt(placed, m);
    placed++;
  }
  grassMesh.count = placed;
  scene.add(grassMesh);

  // 花簇：随机色 petal + 底部一株草
  let fPlaced = 0; guard = 0;
  while (fPlaced < flowerCount && guard < flowerCount * 12) {
    guard++;
    const x = (rnd() * 2 - 1) * radius, z = (rnd() * 2 - 1) * radius;
    if (!isGrass(x, z)) continue;
    pos.set(x, 0.9, z);
    q.setFromAxisAngle(yAxis, rnd() * Math.PI);
    const s = 0.8 + rnd() * 0.6;
    scl.set(s, s, s);
    m.compose(pos, q, scl);
    petalMesh.setMatrixAt(fPlaced, m);
    petalMesh.setColorAt(fPlaced, col.setHex(flowerColors[Math.floor(rnd() * flowerColors.length)]));
    // 花下面垫一株草
    pos.set(x, 0.42, z);
    scl.multiplyScalar(1.3);
    m.compose(pos, q, scl);
    grassMesh.setMatrixAt(placed % count, m);
    fPlaced++;
  }
  petalMesh.count = fPlaced;
  scene.add(petalMesh);
  return { grass: grassMesh, petals: petalMesh };
}
