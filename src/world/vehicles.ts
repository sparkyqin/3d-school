import * as THREE from 'three';
/* ============================================================
   车辆工厂
============================================================ */
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { reflect } from './finishes';

// Each cross-section describes longitudinal position, belt width, sill and roof.
function loft(rows: number[][]) {
  const vertices: number[] = [],
    index: number[] = [];
  const sides = 16;
  rows.forEach(([x, w, lo, hi], j) => {
    for (let i = 0; i < sides; i++) {
      const a = (i * Math.PI * 2) / sides;
      const curve = (v: number) => Math.sign(v) * Math.abs(v) ** 0.42;
      const y = curve(Math.cos(a));
      vertices.push(
        x,
        (lo + hi) / 2 + (y * (hi - lo)) / 2,
        w * curve(Math.sin(a)) * (1 - 0.11 * Math.max(y, 0)),
      );
      if (j) {
        const v = j * sides + i,
          t = j * sides + ((i + 1) % sides);
        index.push(v - sides, t - sides, t, v - sides, t, v);
      }
    }
  });
  const off = (rows.length - 1) * sides;
  for (let i = 1; i < sides - 1; i++) index.push(0, i + 1, i, off, off + i, off + i + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const body = loft([
  [-2.87, 0.92, 0.61, 1.42],
  [-2.7, 1.13, 0.42, 1.62],
  [-1.66, 1.16, 0.39, 1.73],
  [0.66, 1.15, 0.4, 1.68],
  [2.41, 1.12, 0.42, 1.49],
  [2.89, 1, 0.46, 1.3],
  [2.96, 0.89, 0.64, 1.18],
]);
const cabin = loft([
  [-2.31, 1, 1.52, 1.69],
  [-1.47, 1.02, 1.55, 2.43],
  [-1.14, 1, 1.56, 2.54],
  [0.52, 1, 1.55, 2.52],
  [0.82, 1.01, 1.56, 2.41],
  [1.76, 1, 1.51, 1.6],
]);
const windshield = reflect(
  new THREE.MeshStandardMaterial({ color: 0x304552, roughness: 0.16, metalness: 0.54 }),
);
const detail = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.22 });
const parts: THREE.BufferGeometry[] = [];
function part(geo: THREE.BufferGeometry, c: number, x: number, y: number, z: number, angle = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  g.rotateZ(angle);
  g.translate(x, y, z);
  const rgb = new Float32Array(3 * g.attributes.position.count),
    color = new THREE.Color(c);
  for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i);
  g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  parts.push(g);
}
function strip(x: number, y: number, z: number, w: number, h: number, d: number, c: number, a = 0) {
  part(new THREE.BoxGeometry(w, h, d), c, x, y, z, a);
}
const black = 0x151c22,
  silver = 0xacc1c8;
for (const s of [-1, 1]) {
  strip(-0.34, 2.01, s * 0.993, 0.12, 0.88, 0.064, black, -0.1);
  strip(0.04, 1.63, s * 1.068, 3.48, 0.051, 0.059, silver);
  strip(0.1, 0.52, s * 1.14, 4.9, 0.115, 0.056, black);
  for (const x of [-1.39, 0.05]) strip(x, 1.44, s * 1.127, 0.32, 0.066, 0.064, silver);
  strip(1.17, 1.76, s * 1.165, 0.3, 0.17, 0.37, black);
  strip(2.864, 1.21, s * 0.69, 0.14, 0.18, 0.54, 0xfff9d4, -0.22);
  strip(-2.84, 1.31, s * 0.68, 0.15, 0.19, 0.59, 0xe83127);
}
strip(2.954, 0.91, 0, 0.062, 0.46, 1.12, black);
for (let i = 0; i < 3; i++) strip(2.993, 0.79 + i * 0.115, 0, 0.018, 0.026, 1, silver);
for (const s of [-1, 1]) strip(s > 0 ? 3.016 : -2.875, 0.83, 0, 0.028, 0.215, 0.61, 0x285c93);
const trim = mergeGeometries(parts);
parts.length = 0;
for (const [r, width, c] of [
  [0.56, 0.36, 0x181c21],
  [0.385, 0.38, 0x9eabb1],
  [0.298, 0.39, 0x3a444d],
  [0.102, 0.42, 0xc2c8c8],
]) {
  part(new THREE.CylinderGeometry(r, r, width, 20).rotateX(Math.PI / 2), c, 0, 0, 0);
}
for (let i = 0; i < 5; i++) {
  const a = (i * 2 * Math.PI) / 5;
  strip(0.16 * Math.cos(a), 0.16 * Math.sin(a), 0, 0.36, 0.064, 0.41, silver, a);
}
const wheel = mergeGeometries(parts);
parts.length = 0;
const roof = new RoundedBoxGeometry(2.14, 0.121, 1.76, 2, 0.06).translate(-0.34, 2.518, 0);
const rearLight = new THREE.BoxGeometry(0.08, 0.088, 1.12).translate(-1.52, 2.38, 0);
const spin = new WeakMap<THREE.Group, (dist: number, brake: boolean) => void>();
export function drive(car: THREE.Group, dist: number, brake: boolean) {
  spin.get(car)?.(dist, brake);
}
const contact = new THREE.PlaneGeometry(7.3, 3.6).rotateX(-Math.PI / 2);
const pixels = new Uint8Array(64 * 64 * 4);
for (let i = 0; i < 4096; i++) {
  const x = Math.abs(((i % 64) - 31.5) / 32),
    z = Math.abs((Math.floor(i / 64) - 31.5) / 32);
  pixels[4 * i + 3] = 146 * (1 - THREE.MathUtils.smoothstep(x ** 4 + z ** 4, 0.04, 0.85));
}
const mask = new THREE.DataTexture(pixels, 64, 64);
mask.magFilter = THREE.LinearFilter;
mask.needsUpdate = true;
const shade = new THREE.MeshBasicMaterial({ map: mask, transparent: true, depthWrite: false });
const paints = new Map<number, THREE.MeshStandardMaterial>();
export function makeCar(color: number) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(contact, shade));
  const paint =
    paints.get(color) ??
    reflect(new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.36 }));
  paints.set(color, paint);
  const light = new THREE.MeshBasicMaterial({ color: 0x922620 });
  for (const [geometry, mat] of [
    [body, paint],
    [roof, paint],
    [cabin, windshield],
    [trim, detail],
    [rearLight, light],
  ] as const) {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  }
  const wheels = new THREE.InstancedMesh(wheel, detail, 4);
  wheels.castShadow = true;
  const m = new THREE.Matrix4();
  let angle = 0;
  function update(dist: number, brake: boolean) {
    angle = (angle - dist / 0.56) % (Math.PI * 2);
    for (let i = 0; i < 4; i++)
      wheels.setMatrixAt(
        i,
        m.makeRotationZ(angle).setPosition(i < 2 ? -1.83 : 1.83, 0.56, i % 2 ? 1.07 : -1.07),
      );
    wheels.instanceMatrix.needsUpdate = true;
    light.color.setHex(brake ? 0xff3016 : 0x76191c);
  }
  update(0, false);
  spin.set(g, update);
  g.add(wheels);
  g.scale.setScalar(1.16);
  g.position.y = 0.08;
  return g;
}
// 公交车工厂（单节大客车）
export function makeBus(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(8, 3, 2.6),
    new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.2 }),
  );
  body.position.y = 1.8;
  body.castShadow = true;
  g.add(body);
  // 车窗带
  const winMat = new THREE.MeshStandardMaterial({
    color: 0x1a3a4a,
    roughness: 0.1,
    metalness: 0.4,
    transparent: true,
    opacity: 0.75,
  });
  for (let i = 0; i < 4; i++) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 2.65), winMat);
    w.position.set(-2.6 + i * 1.75, 2.5, 0);
    g.add(w);
  }
  const frontWin = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 2.65), winMat);
  frontWin.position.set(3.4, 2.5, 0);
  g.add(frontWin);
  // 车头灯
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xfff59d,
    emissive: 0xfff59d,
    emissiveIntensity: 0.6,
  });
  [-0.9, 0.9].forEach((z) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.3), hlMat);
    hl.position.set(4.05, 1.4, z);
    g.add(hl);
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });
  for (let wx of [-3, 0, 3])
    for (let wz of [-1.3, 1.3]) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.35, 14), wheelMat);
      wh.rotation.x = Math.PI / 2;
      wh.position.set(wx, 0.55, wz);
      g.add(wh);
    }
  return g;
}
// 地铁车厢工厂（封闭车厢，侧窗 + 座椅）
export function makeSubwayCar() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(9, 3.2, 3),
    new THREE.MeshStandardMaterial({ color: 0x9aa7b0, roughness: 0.3, metalness: 0.6 }),
  );
  body.position.y = 1.8;
  body.castShadow = true;
  g.add(body);
  const winMat = new THREE.MeshStandardMaterial({
    color: 0x10243a,
    roughness: 0.05,
    metalness: 0.5,
    transparent: true,
    opacity: 0.7,
  });
  for (let i = 0; i < 5; i++) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 3.05), winMat);
    w.position.set(-3 + i * 1.5, 2.3, 0);
    g.add(w);
  }
  // 车厢顶部灯光条 + 车厢内实际点光源（否则隧道里车厢内外一片黑）
  const lightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e1,
    emissive: 0xfff8e1,
    emissiveIntensity: 1.6,
  });
  const lightBar = new THREE.Mesh(new THREE.BoxGeometry(8, 0.12, 1.2), lightMat);
  lightBar.position.set(0, 3.25, 0);
  g.add(lightBar);
  const innerLight = new THREE.PointLight(0xfff4d6, 30, 14, 1.8);
  innerLight.position.set(0, 3.0, 0);
  g.add(innerLight);
  return g;
}
