import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Kit } from './architecture';

function random(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

// A shared atlas of feathered contact patches. Width and depth include the penumbra.
const dark = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0x16151a });
const plane = new T.PlaneGeometry();
const c = document.createElement('canvas');
c.width = c.height = 128;
const ctx = c.getContext('2d')!;
const pixels = ctx.createImageData(128, 128);
for (let i = 0; i < 128 * 128; i++) {
  const r = (Math.abs((i % 128) - 63.5) / 64) ** 4 + (Math.abs(Math.floor(i / 128) - 63.5) / 64) ** 4;
  pixels.data[i * 4 + 3] = 165 * Math.pow(Math.max(0, 1 - Math.sqrt(r)), 2);
}
ctx.putImageData(pixels, 0, 0);
dark.map = new T.CanvasTexture(c);
dark.opacity = 0.85;
export type Patch = [number, number, number, number, number, number?];
export function contacts(root: T.Object3D, parts: Patch[]) {
  if (!parts.length) return;
  const patches = new T.InstancedMesh(plane, dark, parts.length);
  const obj = new T.Object3D();
  parts.forEach(([x, y, z, w, d, yaw = 0], i) => {
    obj.position.set(x, y, z);
    obj.scale.set(w, d, 1);
    obj.rotation.set(-Math.PI / 2, 0, yaw);
    obj.updateMatrix();
    patches.setMatrixAt(i, obj.matrix);
  });
  patches.renderOrder = -2;
  root.add(patches);
}

// Bark fissures use trunk-space UVs. Each fork tapers and twists away from the branch below it.
function bark() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const p = c.getContext('2d')!,
    rand = random(1917);
  p.fillStyle = '#847464';
  p.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 2700; i++) {
    let x = rand() * 256,
      y = rand() * 512;
    p.beginPath();
    p.moveTo(x, y);
    for (let j = 0; j < 6; j++) {
      x += rand() * 5 - 2.5;
      y += rand() * 13;
      p.lineTo(x, y);
    }
    p.strokeStyle = i % 4 ? '#392f2752' : '#e6dbc45c';
    p.lineWidth = 0.35 + rand() * 2.5;
    p.stroke();
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.019, roughness: 0.96 });
}
function branchSystem() {
  const parts: T.BufferGeometry[] = [],
    rand = random(865);
  function stem(points: number[][], radii: number[], sides: number) {
    const g = new T.CylinderGeometry(1, 1, 1, sides, points.length - 1, true);
    const pos = g.attributes.position,
      uv = g.attributes.uv;
    const path = points.map(([x, y, z]) => new T.Vector3(x, y, z));
    for (let j = 0; j < path.length; j++) {
      const up = path[Math.min(j + 1, path.length - 1)]
        .clone()
        .sub(path[Math.max(0, j - 1)])
        .normalize();
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), up);
      for (let i = 0; i <= sides; i++) {
        const k = (path.length - j - 1) * (sides + 1) + i,
          a = (i * 2 * Math.PI) / sides;
        const r = radii[j] * (1 + 0.09 * Math.sin(a * 5 + j * 0.34));
        const v = new T.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r).applyQuaternion(q).add(path[j]);
        pos.setXYZ(k, v.x, v.y, v.z);
        uv.setXY(k, i / sides, v.y * 0.35);
      }
    }
    g.computeVertexNormals();
    parts.push(g);
  }
  stem(
    [
      [0, 0, 0],
      [0, 0.55, 0],
      [0.08, 2.4, 0.04],
      [-0.1, 4.8, 0.23],
      [0.21, 6.3, 0.15],
      [0.35, 8.9, -0.3],
      [-0.24, 11.7, 0.28],
    ],
    [0.66, 0.45, 0.36, 0.324, 0.25, 0.155, 0.025],
    11,
  );
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4,
      h = 4.72 + i * 0.49,
      r = 3.1 + rand() * 1.22;
    const p = (d: number, y: number, t = 0) => [0.05 + Math.sin(a + t) * d, y, 0.13 + Math.cos(a + t) * d];
    const fork = p(r * 0.52, h + 1.81, 0.12);
    stem(
      [p(0, h), p(0.77, h + 0.62, -0.08), fork, p(r * 0.81, h + 2.8), p(r, h + 4.3, -0.14)],
      [0.225, 0.174, 0.121, 0.086, 0.019],
      6,
    );
    stem([fork, p(r * 0.74, h + 2.5, 0.39), p(r * 0.88, h + 3.68, 0.61)], [0.098, 0.064, 0.015], 5);
  }
  return mergeGeometries(parts);
}
export function branches(scene: T.Scene, trees: number[][]) {
  const mesh = new T.InstancedMesh(branchSystem(), bark(), trees.length);
  const obj = new T.Object3D();
  const patches: Patch[] = [];
  trees.forEach(([x, z, h], i) => {
    obj.rotation.y = i * 2.4;
    obj.position.set(x, 0, z);
    obj.scale.set(1, h / 8, 1);
    obj.updateMatrix();
    mesh.setMatrixAt(i, obj.matrix);
    mesh.setColorAt(i, new T.Color().setScalar(0.72 + 0.32 * Math.sin(i * 8) ** 2));
    patches.push([x, Math.abs(z) > 110 || x < -94 ? 0.157 : 0.052, z, 5.7, 5.5]);
  });
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  blocks(scene, mesh);
  contacts(scene, patches);
}

// Folded blades in the pots. A spray is one instanced mesh, with no alpha sorting.
function plant(simple = false) {
  const parts: T.BufferGeometry[] = [],
    rand = random(1107);
  for (let i = 0; i < (simple ? 8 : 14); i++) {
    const a = i * 2.4,
      spread = 0.22 + 0.74 * (i / (simple ? 8 : 14)),
      len = 1.14 - 0.54 * spread + rand() * 0.29;
    const g = new T.PlaneGeometry(1, 1, 2, simple ? 3 : 5);
    const pos = g.attributes.position;
    const colors: number[] = [];
    for (let j = 0; j < pos.count; j++) {
      const t = 1 - Math.floor(j / 3) / (simple ? 3 : 5),
        side = (j % 3) - 1;
      const w = side * 0.157 * (0.024 + Math.sin(Math.PI * t) ** 0.8);
      pos.setXYZ(j, w, t * len - t ** 3 * spread * 0.49 + Math.abs(w) * 0.33, 0.035 + t ** 1.36 * spread);
      const c = 0.29 + 0.77 * t + 0.11 * rand();
      colors.push(c * 0.94, c, c * 0.84);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    g.rotateY(a);
    g.computeVertexNormals();
    parts.push(g);
  }
  return mergeGeometries(parts);
}
const foliage = plant(),
  short = plant(true);
const green = new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, roughness: 0.83 });
const clay = new T.LatheGeometry(
  [
    [0.01, 0],
    [0.31, 0],
    [0.405, 0.685],
    [0.445, 0.71],
    [0.445, 0.81],
    [0.377, 0.81],
    [0.366, 0.72],
    [0, 0.72],
  ].map(([x, y]) => new T.Vector2(x, y)),
  16,
);
const clayMat = new T.MeshStandardMaterial({ roughness: 0.93 });
export function pots(root: T.Group, locations: number[][]) {
  if (!locations.length) return;
  const plants = new T.InstancedMesh(foliage, green, locations.length);
  const planters = new T.InstancedMesh(clay, clayMat, locations.length);
  const obj = new T.Object3D();
  const patches: Patch[] = [];
  locations.forEach(([x, y, z], i) => {
    obj.position.set(x, y, z);
    obj.scale.setScalar(1);
    obj.rotation.y = i;
    obj.updateMatrix();
    planters.setMatrixAt(i, obj.matrix);
    planters.setColorAt(i, new T.Color([0x9c563a, 0x9b8064, 0xb06e47][i % 3]));
    obj.position.y += 0.75;
    obj.scale.set(0.76, 0.95 + 0.15 * Math.sin(x * 3 + z), 0.76);
    obj.updateMatrix();
    plants.setMatrixAt(i, obj.matrix);
    plants.setColorAt(i, new T.Color(i % 2 ? 0x688548 : 0x467048));
    if (y < 0.3) patches.push([x, Math.max(0.08, y + 0.043), z, 1.57, 1.32]);
  });
  plants.castShadow = planters.castShadow = plants.receiveShadow = planters.receiveShadow = true;
  root.add(plants, planters);
  contacts(root, patches);
}
export function hedge(k: Kit, x: number, y: number, z: number, w: number) {
  const count = Math.ceil(w * 3.5);
  for (let i = 0; i < count; i++) {
    const u = x - w / 2 + ((i + 0.5) * w) / count;
    k.bushes.push([
      u,
      y,
      z + 0.27 * Math.sin(i * 2.41),
      0.49,
      0.51 + 0.27 * Math.sin(i * 3.8) ** 2,
      0.54,
      i % 2 ? 0x748a3e : 0x4d723b,
    ]);
    if (i % 2 === 0)
      for (let j = 0; j < 5; j++)
        k.leaves.push([
          u + 0.064 * Math.sin(j * 1.26),
          y + 0.55 + 0.06 * Math.sin(i),
          z + 0.23 * Math.cos(i * 1.9) + 0.064 * Math.cos(j * 1.26),
          0.058,
          0.048,
          0.055,
          i % 3 ? 0xe4aa52 : 0xffedcc,
        ]);
  }
}
export function bushes(root: T.Group, points: number[][]) {
  if (!points.length) return;
  const mesh = new T.InstancedMesh(short, green, points.length);
  const obj = new T.Object3D();
  points.forEach(([x, y, z, w, h, d, color], i) => {
    obj.rotation.y = i * 2.41;
    obj.scale.set(w, h, d);
    obj.position.set(x, y, z);
    obj.updateMatrix();
    mesh.setMatrixAt(i, obj.matrix);
    mesh.setColorAt(i, new T.Color(color));
  });
  mesh.receiveShadow = true;
  root.add(mesh);
  blocks(root, mesh);
}

// Big batches have one bounding sphere for the entire map. Split only batches
// spanning multiple blocks, retaining their shared buffers and materials.
export function blocks(root: T.Object3D, mesh: T.InstancedMesh) {
  const buckets = new Map<string, number[]>();
  const mat = new T.Matrix4(),
    color = new T.Color();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, mat);
    const key = Math.round(mat.elements[12] / 52) + '/' + Math.round(mat.elements[14] / 52);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(i);
  }
  if (buckets.size <= 1) return;
  mesh.removeFromParent();
  for (const group of buckets.values()) {
    const batch = new T.InstancedMesh(mesh.geometry, mesh.material, group.length);
    batch.castShadow = mesh.castShadow;
    batch.receiveShadow = mesh.receiveShadow;
    group.forEach((j, i) => {
      mesh.getMatrixAt(j, mat);
      batch.setMatrixAt(i, mat);
      if (mesh.instanceColor) {
        mesh.getColorAt(j, color);
        batch.setColorAt(i, color);
      }
    });
    root.add(batch);
  }
}
