import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Kit } from './architecture';
import { reflect, oakMaterial } from './finishes';

const pine = 0x45675e,
  bronze = 0xb48a56,
  ivory = 0xf1e7cf,
  iron = 0x2b363b,
  wood = 0xa56a40;
type Block = (x: number, z: number, w: number, d: number) => void;
function porcelain() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#918e84';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 64; i++) {
    const x = (i % 8) * 64,
      y = Math.floor(i / 8) * 64;
    g.fillStyle = ['#c5d0c8', '#c0ccc6', '#c4cec5', '#d0d6ce'][(i * 13) % 4];
    g.fillRect(x + 1, y + 1, 62, 62);
    g.fillStyle = '#ffffff72';
    g.fillRect(x + 1, y + 1, 62, 2);
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return reflect(new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.014, roughness: 0.31 }));
}
export function flatDetails(k: Kit, block: Block) {
  const metal = reflect(new T.MeshStandardMaterial({ color: 0xb3bfc0, metalness: 0.76, roughness: 0.28 }));
  const ceramic = reflect(new T.MeshStandardMaterial({ color: ivory, roughness: 0.23 }));
  function add(g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, parent = k.group) {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  }
  const rounded = (w: number, h: number, d: number, r = 0.075) => new RoundedBoxGeometry(w, h, d, 2, r);
  function bowl(x: number, y: number, z: number, r: number, mat: T.Material, parent = k.group) {
    const g = new T.LatheGeometry(
      [
        [0, 0],
        [0.55, 0],
        [0.89, 0.24],
        [1, 0.46],
        [0.95, 0.5],
        [0.84, 0.35],
        [0.61, 0.13],
        [0, 0.13],
      ].map(([u, v]) => new T.Vector2(u * r, v * r)),
      28,
    );
    return add(g, mat, x, y, z, parent);
  }
  function tap(x: number, y: number, z: number) {
    const pipe = new T.CatmullRomCurve3(
      [
        [0, 0, 0],
        [0, 0.57, 0],
        [0, 0.74, 0.24],
        [0, 0.69, 0.48],
        [0, 0.53, 0.53],
      ].map((a) => new T.Vector3(...a)),
    );
    add(new T.TubeGeometry(pipe, 16, 0.047, 8, false), metal, x, y, z);
    k.box(x + 0.13, y + 0.26, z, 0.27, 0.059, 0.072, iron);
  }
  // The sliding bathroom door runs along the hallway wall, clear of the basin.
  const tiles = porcelain();
  for (const [x, z, w, d] of [
    [12.66, -1.33, 6.24, 0.24],
    [9.61, -0.57, 0.22, 1.46],
    [9.61, 4.06, 0.22, 1.68],
  ]) {
    k.box(x, 2.94, z, w, 5.88, d, ivory);
    block(x, z, w, d);
  }
  k.box(9.61, 5.12, 1.69, 0.23, 1.56, 3.12, ivory);
  for (const z of [0.16, 3.21]) k.box(9.61, 2.18, z, 0.36, 4.36, 0.11, wood);
  k.box(9.41, 4.4, 1.68, 0.14, 0.14, 6.12, iron);
  const doors = [-1, 1].map((side) => {
    const panel = new Kit(k.group, 9.39, 1.68 + side * 2.26);
    panel.box(0, 2.19, 0, 0.13, 4.23, 1.5, pine);
    for (let i = -3; i <= 3; i++) panel.box(-0.076, 2.21, i * 0.21, 0.042, 3.96, 0.052, 0x658578);
    for (const s of [-1, 1]) panel.box(s * 0.142, 2, -side * 0.54, 0.131, 0.83, 0.072, bronze);
    panel.finish();
    return { side, pos: panel.group.position };
  });
  add(new T.PlaneGeometry(5.92, 5.9), tiles, 12.76, 0.079, 1.8).rotation.x = -Math.PI / 2;
  add(new T.PlaneGeometry(5.95, 5.8), tiles, 12.77, 2.94, -1.195);
  add(new T.PlaneGeometry(5.95, 5.8), tiles, 15.74, 2.94, 1.82).rotation.y = -Math.PI / 2;
  k.box(11.47, 0.88, -0.51, 2.84, 1.4, 1.23, wood);
  block(11.47, -0.51, 2.92, 1.29);
  k.box(11.47, 1.63, -0.52, 2.97, 0.14, 1.35, ivory);
  bowl(11.47, 1.7, -0.45, 0.58, ceramic);
  tap(11.47, 1.69, -1.01);
  k.box(11.46, 3.45, -1.13, 2.47, 2.14, 0.084, bronze);
  add(rounded(2.36, 2.03, 0.06), metal, 11.46, 3.45, -1.064);
  k.light(11.46, 4.63, -0.97, 2.45, 0.29);
  block(13.28, -0.34, 0.1, 1.69);
  k.pane(13.28, 2.21, -0.34, 0.076, 4.31, 1.69);
  k.box(13.28, 4.38, -0.34, 0.09, 0.09, 1.72, iron);
  k.box(15.61, 2.52, 0.12, 0.12, 3.61, 0.12, iron);
  add(new T.CylinderGeometry(0.41, 0.41, 0.105, 20), metal, 15.11, 4.23, 0.12);
  k.box(15.39, 4.33, 0.12, 0.68, 0.08, 0.09, iron);
  add(rounded(1.23, 1.46, 0.55), ceramic, 14.78, 0.86, 4.26);
  add(rounded(1.16, 0.82, 1.68, 0.31), ceramic, 14.78, 0.53, 3.47);
  add(rounded(1.23, 0.11, 1.65, 0.055), ceramic, 14.78, 0.99, 3.43);
  block(14.78, 3.62, 1.26, 2.21);
  k.box(11.53, 3.21, 4.47, 2.18, 0.068, 0.092, bronze);
  for (let i = 0; i < 2; i++) k.box(11.04 + i, 2.56, 4.44, 0.87, 1.42, 0.17, i ? 0x88a9a5 : ivory);
  // Tall refrigerator, task lights, timber uppers and a stone worktop.
  for (let j = 0; j < 5; j++) {
    const x = 4.6 + j * 1.91;
    k.box(x, 4.46, -9.22, 1.89, 1.83, 0.93, wood);
    k.box(x, 4.46, -8.72, 1.81, 1.74, 0.087, j === 1 ? iron : ivory);
    k.box(x, 3.77, -8.63, 0.64, 0.052, 0.058, bronze);
    k.light(x, 3.51, -9.19, 1.86, 0.76);
    k.box(x, 1.11, -7.824, 1.76, 0.047, 0.046, iron);
  }
  k.box(8.42, 2.89, -9.6, 9.58, 1.51, 0.12, 0xbfc9bf);
  k.box(6.56, 3.46, -8.94, 2.73, 0.14, 1.67, iron);
  for (const s of [-1, 1]) {
    add(new T.TorusGeometry(0.417, 0.031, 6, 28), metal, 7 + s * 0.68, 2.256, -8.76).rotation.x =
      -Math.PI / 2;
  }
  tap(10.9, 2.24, -9.32);
  add(rounded(1.96, 0.084, 0.88), metal, 10.9, 2.27, -8.71);
  k.box(10.9, 2.319, -8.71, 1.74, 0.021, 0.72, iron);
  add(rounded(2.33, 5.08, 2.35, 0.138), metal, 14.43, 2.62, -8.43);
  block(14.42, -8.39, 2.36, 2.44);
  k.box(14.43, 1.9, -7.236, 2.31, 0.065, 0.08, iron);
  for (const y of [1.51, 2.64]) k.box(13.64, y, -7.17, 0.091, 0.65, 0.16, bronze);
  for (let i = 0; i < 3; i++)
    k.box(
      14.38 + 0.28 * i,
      3.62 + 0.19 * Math.sin(i * 4),
      -7.22,
      0.36,
      0.53,
      0.048,
      [0xfbd298, 0x82ac9d, 0xd98361][i],
    );
  // Dining chairs, pendants, turned dishware and a persistent meal.
  add(rounded(4.71, 0.19, 2.37), oakMaterial(4.7, 2.36), 6.4, 1.77, -2);
  block(6.4, -2, 4.7, 2.37);
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const x = 6.4 + s * 1.26,
        z = -2 + t * 1.86;
      k.box(6.4 + s * 2, 0.89, -2 + t * 0.9, 0.16, 1.78, 0.16, iron);
      k.seat(x, z, t);
      block(x, z, 1.01, 0.91);
      bowl(x, 1.88, -2 + t * 0.64, 0.4, ceramic);
      for (const u of [0.53, 0.61]) k.box(x + u, 1.9, -2 + t * 0.64, 0.033, 0.04, 0.69, wood);
    }
  for (const s of [-1, 1]) {
    const x = 6.4 + s * 1.27;
    k.box(x, 5.09, -2, 0.033, 1.72, 0.033, iron);
    add(new T.CylinderGeometry(0.14, 0.54, 0.46, 24), metal, x, 4.18, -2);
    k.light(x, 3.94, -2, 0.72, 0.72);
  }
  const meal = new T.Group();
  meal.name = 'family-meal';
  meal.visible = false;
  k.group.add(meal);
  bowl(5.4, 1.87, -2, 0.54, ceramic, meal);
  bowl(7.32, 1.87, -2, 0.54, ceramic, meal);
  const fruit = new T.MeshStandardMaterial({ color: 0xcb4127 });
  const greens = new T.MeshStandardMaterial({ color: 0x739948 });
  const petals = new T.MeshStandardMaterial({ color: 0xffbb55 });
  add(new T.CylinderGeometry(0.12, 0.24, 0.75, 16), ceramic, 6.42, 2.26, -2, meal);
  for (let j = 0; j < 5; j++) {
    const u = Math.cos(j * 1.257),
      v = Math.sin(j * 1.257);
    add(new T.IcosahedronGeometry(0.159, 1), fruit, 5.4 + u * 0.27, 2.135, -2 + v * 0.27, meal);
    add(new T.IcosahedronGeometry(0.18, 1), greens, 7.32 + u * 0.18, 2.1, -2 + v * 0.18, meal).scale.set(
      1,
      0.67,
      1.46,
    );
    const stem = add(
      new T.CylinderGeometry(0.016, 0.016, 0.7, 5),
      greens,
      6.42 + u * 0.105,
      2.91,
      -2 + v * 0.105,
      meal,
    );
    stem.rotation.set(v * 0.32, 0, -u * 0.32);
    add(new T.IcosahedronGeometry(0.13, 1), petals, 6.42 + u * 0.21, 3.24, -2 + v * 0.21, meal);
  }
  // Film on the wall display is drawn locally, with an actual off state.
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 256;
  const g = cv.getContext('2d')!,
    sky = g.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, '#336581');
  sky.addColorStop(0.63, '#ffc187');
  sky.addColorStop(1, '#56808b');
  g.fillStyle = sky;
  g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#ffe0a9';
  g.beginPath();
  g.arc(348, 121, 39, 0, Math.PI * 2);
  g.fill();
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 512; i++) {
      g.fillStyle = ['#8b8388', '#475c72', '#223e4a'][j];
      g.fillRect(i, 145 + j * 35 + Math.sin(i * 0.018 + j) * 22 + Math.cos(i * 0.048 + j) * 6, 1, 148);
    }
  g.fillStyle = 'white';
  g.font = 'bold 26px sans-serif';
  g.fillText('山海之间', 26, 51);
  g.font = '14px sans-serif';
  g.fillText('自然纪录片    /    第三集', 26, 78);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  const tv = add(new T.PlaneGeometry(5.79, 2.94), new T.MeshBasicMaterial({ map: tex }), -1.8, 2.64, -9.155);
  tv.name = 'living-TV';
  k.box(-1.8, 3.39, -9.55, 7.23, 5.21, 0.21, wood);
  for (let j = 0; j < 24; j++) k.box(-5.19 + j * 0.294, 3.37, -9.4, 0.129, 5.17, 0.11, 0x74442f);
  k.box(-1.8, 1.16, -8.36, 3.54, 0.23, 0.39, iron);
  const rug = new T.MeshStandardMaterial({ color: 0xb69a75, roughness: 1 });
  add(rounded(7.2, 0.043, 5.98, 0.02), rug, -1.45, 0.087, -0.69);
  for (const s of [-1, 1])
    for (const d of [0.16, 0.29]) k.box(-1.45, 0.111, -0.69 + s * (2.99 - d), 7.1, 0.009, 0.062, ivory);
  let open = true;
  return {
    meal,
    action(x: number, z: number) {
      if (Math.abs(x - 33.6) < 1.94 && Math.abs(z - 208.68) < 1.58 && (Math.abs(x - 33.39) > 0.73 || !open))
        return open ? '关上浴室移门' : '拉开浴室移门';
      if (Math.hypot(x - 22.2, z - 200.87) < 3.9) return tv.visible ? '关闭电视' : '打开电视';
      return '';
    },
    use(a: string) {
      if (a.includes('浴室')) open = !open;
      else if (a.includes('电视')) tv.visible = !tv.visible;
      else return false;
      return true;
    },
    tick(dt: number) {
      for (const { side, pos } of doors)
        pos.z += (1.68 + side * (open ? 2.26 : 0.75) - pos.z) * (1 - Math.exp(-dt * 12));
    },
    closed: () => !open,
  };
}
