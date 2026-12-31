import { cameraStops } from './collision';
import { fixture } from './daylight';
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Kit } from './architecture';

const metal = 0x293638,
  cream = 0xf3e3bd,
  wood = 0x885735;
const painted = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.57, metalness: 0.16 });
function paintedParts() {
  const pieces: T.BufferGeometry[] = [];
  function put(shape: T.BufferGeometry, tint: number, x: number, y: number, z: number) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    g.deleteAttribute('uv');
    g.translate(x, y, z);
    const color = new T.Color(tint),
      rgb = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i);
    g.setAttribute('color', new T.BufferAttribute(rgb, 3));
    pieces.push(g);
  }
  function rod(x: number, y: number, u: number, v: number, r: number, z: number, tint: number) {
    const shape = new T.CylinderGeometry(r, r, Math.hypot(x - u, y - v), 6);
    shape.rotateZ(Math.atan2(v - y, u - x) - Math.PI / 2);
    put(shape, tint, (x + u) / 2, (y + v) / 2, z);
  }
  return { rod, put, finish: () => mergeGeometries(pieces) };
}

// The two wheels, chain, wire basket and enamel frame share one draw call.
function bicycle() {
  const { put, rod, finish } = paintedParts();
  const teal = 0x37786e,
    silver = 0x939995;
  for (const x of [-1.12, 1.12]) {
    put(new T.TorusGeometry(0.636, 0.062, 6, 28), 0x1c2024, x, 0.7, 0);
    put(new T.TorusGeometry(0.57, 0.029, 4, 24), silver, x, 0.7, 0);
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI) / 7,
        u = 0.55 * Math.cos(a),
        v = 0.55 * Math.sin(a);
      rod(x - u, 0.7 - v, x + u, 0.7 + v, 0.009, 0, 0x858d8f);
    }
    put(new T.CylinderGeometry(0.078, 0.078, 0.23, 8).rotateX(Math.PI / 2), metal, x, 0.7, 0);
  }
  for (const [x, y, u, v] of [
    [-1.12, 0.7, -0.48, 1.58],
    [-1.12, 0.7, -0.08, 0.64],
    [-0.08, 0.64, -0.52, 1.74],
    [-0.38, 1.44, 0.78, 1.66],
    [-0.08, 0.64, 0.83, 1.49],
    [0.74, 1.87, 1.12, 0.7],
  ])
    rod(x, y, u, v, 0.052, 0, teal);
  rod(0.76, 1.83, 0.61, 2.17, 0.044, 0, silver);
  put(new T.CylinderGeometry(0.049, 0.049, 0.82, 8).rotateX(Math.PI / 2), metal, 0.61, 2.17, 0);
  put(new T.SphereGeometry(1, 12, 6).scale(0.32, 0.093, 0.21), 0x603720, -0.53, 1.77, 0);
  put(new T.TorusGeometry(0.197, 0.028, 5, 16), silver, -0.08, 0.64, 0.143);
  rod(-1.12, 0.78, -0.08, 0.84, 0.024, 0.14, metal);
  rod(-1.12, 0.62, -0.08, 0.45, 0.024, 0.14, metal);
  rod(-0.08, 0.64, 0.09, 0.48, 0.03, 0.21, silver);
  put(new T.BoxGeometry(0.21, 0.07, 0.22), metal, 0.09, 0.48, 0.28);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 7; j++) rod(0.96 + j * 0.082, 1.55, 0.89 + j * 0.105, 2.02, 0.012, s * 0.25, metal);
    for (const y of [1.56, 1.75, 2.02]) rod(0.89, y, 1.53, y, 0.018, s * 0.25, metal);
    rod(-1.12, 0.7, -1.4, 1.44, 0.021, s * 0.095, metal);
  }
  for (const x of [0.9, 1.52]) put(new T.BoxGeometry(0.04, 0.04, 0.55), metal, x, 2, 0);
  put(new T.BoxGeometry(1.02, 0.055, 0.31), metal, -1.11, 1.47, 0);
  return finish();
}
const bike = bicycle();
function awning() {
  const g = new T.PlaneGeometry(14, 1, 132, 9);
  const a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i),
      row = Math.floor(i / 133),
      t = Math.min(1, row / 7);
    const hem = 0.5 + 0.5 * Math.cos(((x + 7) * 22 * Math.PI) / 7);
    a.setXYZ(
      i,
      x,
      4.57 - 0.62 * t - 0.09 * Math.sin(t * Math.PI) - (row === 9 ? 0.38 - 0.11 * hem : row === 8 ? 0.12 : 0),
      8.33 + t * 1.98 + 0.024 * Math.sin(t * Math.PI) * hem,
    );
  }
  // Plane rows run back to front: recalculate normals after rolling the valance.
  g.computeVertexNormals();
  return g;
}
const canopy = awning(),
  fabrics = new Map<string, T.MeshStandardMaterial>();
function fabric(bg: string, striped: boolean) {
  const key = bg + striped;
  if (fabrics.has(key)) return fabrics.get(key)!;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const g = canvas.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#f3e3bd';
  g.fillRect(0, 0, striped ? 127 : 4, 128);
  g.fillStyle = '#fff5d376';
  g.fillRect(0, 118, 256, 2);
  for (let j = 0; j < 128; j += 2) {
    g.fillStyle = '#ffffff12';
    g.fillRect(0, j, 256, 1);
  }
  for (let i = 0; i < 256; i += 4) {
    g.fillStyle = '#15141414';
    g.fillRect(i, 0, 1, 128);
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.repeat.x = 11;
  const m = new T.MeshStandardMaterial({ map: tex, side: T.DoubleSide, roughness: 0.98 });
  fabrics.set(key, m);
  return m;
}

function display(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  bg: string,
  draw: (p: CanvasRenderingContext2D) => void,
  side = false,
) {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 512;
  const p = c.getContext('2d')!;
  p.fillStyle = bg;
  p.fillRect(0, 0, 384, 512);
  p.fillStyle = p.strokeStyle = '#fff4d9';
  p.lineWidth = 4;
  p.strokeRect(14, 14, 356, 484);
  p.textAlign = 'center';
  p.textBaseline = 'middle';
  draw(p);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new T.MeshBasicMaterial({ map, toneMapped: false });
  for (const d of side ? [-1, 1] : [0]) {
    const panel = new T.Mesh(new T.PlaneGeometry(w, h), material);
    panel.rotation.y = (d * Math.PI) / 2;
    panel.position.set(x + 0.084 * d, y, z);
    k.group.add(panel);
  }
}
export function storefront(k: Kit, index: number, kind: number, name: string, bg: string) {
  const guard=(u:number,v:number,w:number,d:number,bottom:number,height:number)=>{
    const c=Math.cos(k.angle),s=Math.sin(k.angle);
    const x=k.group.position.x+c*u+s*v,z=k.group.position.z+c*v-s*u;
    const hw=(Math.abs(w*c)+Math.abs(d*s))/2,hd=(Math.abs(w*s)+Math.abs(d*c))/2;
    cameraStops.push({x0:x-hw,x1:x+hw,z0:z-hd,z1:z+hd,bottom,height});
  };
  guard(0,7.94,14.6,.32,0,6.1);
  guard(0,9.29,14.1,2.19,3.53,4.75);
  const awn = new T.Mesh(canopy, fabric(bg, kind === 2 || kind === 4 || kind === 1));
  awn.castShadow = true;
  awn.receiveShadow = true;
  k.group.add(awn);
  k.patches.push([0, 0.154, 8.77, 23.2, 6.8], [0, 0.158, 8.38, 17.6, 2.78]);
  for (const s of [-1, 1]) {
    k.box(s * 6.91, 2.35, 8.31, 0.69, 4.7, 0.24, 0x453327);
    for (let i = 0; i < 6; i++) k.box(s * (6.64 + 0.11 * i), 2.36, 8.46, 0.071, 4.68, 0.083, wood);
    k.box(s * 4.25, 0.92, 8.22, 4.89, 0.15, 0.44, 0xbca47b);
    k.box(s * 4.28, 0.21, 8.17, 4.97, 0.19, 0.27, metal);
    k.box(s * 4.25, 4.32, 8.34, 4.71, 0.13, 0.31, metal);
    k.light(s * 4.25, 4.24, 8.34, 4.66, 0.085);
    k.box(s * 6.85, 3.95, 9.33, 0.067, 0.08, 2.08, metal);
    k.box(s * 6.88, 4.03, 8.48, 0.15, 0.65, 0.29, metal);
  }
  k.box(0, 6.12, 8.31, 14.77, 0.21, 0.84, metal);
  k.box(0, 5.99, 8.42, 14.51, 0.054, 0.12, cream);
  k.box(0, 3.92, 10.25, 14.06, 0.076, 0.073, metal);
  // Projecting blade visible in both directions. Keep posts and boards off the walking line.
  const sx = index % 2 ? -6.82 : 6.82;
  guard(sx,10.72,.23,1.46,3.56,5.96);
  k.box(sx, 5.84, 9.9, 0.13, 0.12, 3.11, metal);
  for (const dz of [-0.45, 0.45]) k.box(sx, 5.58, 10.72 + dz, 0.047, 0.53, 0.052, metal);
  k.box(sx, 4.52, 10.72, 0.155, 1.78, 1.35, metal);
  display(
    k,
    sx,
    4.52,
    10.72,
    1.31,
    1.74,
    bg,
    (p) => {
      p.font = 'bold 114px serif';
      p.fillText(name.slice(-2), 192, 218, 315);
      p.font = '36px sans-serif';
      p.fillText('Nº  ' + String(11 + index * 2), 192, 359);
    },
    true,
  );
  const bx = -3.62;
  for (const t of [-1, 1]) k.box(bx + t * 0.723, 1.24, 8.88, 0.106, 2.27, 0.16, wood);
  k.box(bx, 1.45, 8.9, 1.52, 1.93, 0.16, wood);
  k.box(bx, 0.41, 8.74, 1.25, 0.08, 0.61, wood);
  k.block(bx, 8.9, 1.52, 0.48, 2.52);
  display(k, bx, 1.45, 9, 1.36, 1.77, '#253933', (p) => {
    const menu =
      name === '东街美术馆'
        ? ['今日展览', '山海来信', '免费参观']
        : [
            ['本周新书', '山野图鉴', '城市漫步'],
            ['今日推荐', '人气单品', '新品到店'],
            ['今日出炉', '牛角面包', '海盐吐司'],
            ['店内推荐', '招牌特调', '今日限定'],
            ['鲜花到店', '小雏菊', '洋桔梗'],
          ][kind];
    p.font = 'bold 65px serif';
    p.fillText(menu[0], 192, 93, 326);
    p.fillRect(51, 155, 282, 3);
    p.font = '45px serif';
    p.fillText(menu[1], 192, 221);
    p.fillText(menu[2], 192, 300);
    p.font = 'bold 35px sans-serif';
    p.fillStyle = '#e5b872';
    p.fillText('O P E N', 192, 422);
  });
  k.patches.push([bx, 0.154, 8.9, 2.75, 1.43]);
  if (index % 2 === 0) {
    const cycle = new T.Mesh(bike, painted);
    cycle.position.set(4.12, 0.123, 8.99);
    cycle.rotation.y = -0.069;
    cycle.castShadow = true;
    k.group.add(cycle);
    k.block(4.12, 9, 3.64, 0.65, 2.2);
    k.patches.push([4.12, 0.158, 9, 5.79, 1.48]);
  }
}

export function windowDetail(k: Kit, x: number, y: number, z: number, id: number) {
  const side = id % 2 ? 1 : -1;
  const h = 0.29 + Math.abs(Math.sin(id * 3.6)) * 0.89;
  k.box(x, y + 4.36 - h * 0.5, z + 0.201, 3.38, h, 0.012, [0x908373, 0x908d81, 0x8a9393][id % 3]);
  for (let i = 1; i <= h / 0.16; i++) k.box(x, y + 4.36 - i * 0.16, z + 0.219, 3.38, 0.027, 0.022, 0x4d5654);
  k.box(x + side * 1.65, y + 2.96, z + 0.25, 0.18, 3.15, 0.18, cream);
  k.box(x - side * 1.65, y + 2.96, z + 0.25, 0.18, 3.15, 0.18, cream);
  k.box(x, y + 4.53, z + 0.32, 3.9, 0.15, 0.73, 0xb3a18c);
  if (id % 4 !== 0) return;
  const a = x + 0.56;
  k.box(a, y + 0.69, z + 0.42, 1.78, 1.07, 0.75, 0xbbb8ab);
  for (let j = -5; j <= 5; j++)
    k.box(a - 0.13, y + 0.66 + j * 0.077, z + 0.816, 1.26, 0.041, 0.066, 0x374141);
  for (const s of [-1, 1]) k.box(a + s * 0.65, y + 0.144, z + 0.49, 0.111, 0.132, 0.83, metal);
  k.box(a + 0.63, y + 0.94, z + 0.82, 0.26, 0.14, 0.034, 0x436277);
}

// Service side of the south shops, in street coordinates. Leave the entire passage open.
export function serviceLane(k: Kit) {
  for (const [i, x] of [-73, -32, -16, 16, 35, 73].entries()) {
    const accent = i % 2 ? 0x365d56 : 0x465665;
    k.box(x, 0.41, 150.06, 14.62, 0.82, 0.22, 0x675f53);
    k.box(x, 5.67, 150.21, 14.68, 0.21, 0.83, metal);
    for (const s of [-1, 1]) {
      const u = x + s * 6.82;
      k.box(u, 5.41, 150.18, 0.154, 10.62, 0.156, 0x74716a);
      for (let j = 0; j < 5; j++) k.box(u, 1 + 2 * j, 150.18, 0.216, 0.11, 0.22, metal);
    }
    for (let j = 0; j < 2 + (i % 3); j++) {
      const y = 6.1 + j * 5.3;
      for (const s of [-1, 0, 1]) {
        const u = x + s * 4.53;
        k.box(u, y + 2.8, 149.9, 3.29, 2.98, 0.16, metal);
        k.bays.push([u, y + 2.81, 150.01, 3.07, 2.79, 0]);
        k.box(u, y + 2.8, 150.08, 0.124, 2.9, 0.146, cream);
        k.box(u, y + 3.51, 150.08, 3.16, 0.09, 0.146, cream);
        k.box(u, y + 1.26, 150.17, 3.58, 0.14, 0.6, 0xb3a89a);
      }
    }
    const door = x + (i % 2 ? -3.5 : 3.5);
    k.box(door, 2.16, 150.18, 2.57, 4.28, 0.34, metal);
    k.box(door, 2.1, 150.38, 2.31, 4.1, 0.11, accent);
    k.box(door, 3.16, 150.48, 1.77, 1.39, 0.16, metal);
    k.box(door, 3.16, 150.58, 1.62, 1.24, 0.06, 0x91a4a3);
    k.box(door - 0.89, 1.96, 150.59, 0.106, 0.74, 0.18, cream);
    for (let j = 0; j < 5; j++) k.box(door, 0.43 + j * 0.12, 150.46, 1.71, 0.072, 0.07, metal);
    k.box(door, 4.91, 150.84, 3.69, 0.23, 1.85, metal);
    k.light(door, 4.78, 150.96, 1.41, 0.19);
    fixture(door, 4.78, 150.96, 0.112, 9);
    k.sign(door + 1.94, 3.49, 150.21, 1.03, 0.71, String(11 + i * 2).padStart(2, '0'), '梧 桐 里', '#254f4d');
    const bins = x + (i % 2 ? 3.5 : -3.5);
    k.box(bins, 3.88, 150.16, 4.9, 1.84, 0.28, metal);
    for (let j = -1; j <= 1; j++) {
      k.bays.push([bins + j * 1.56, 3.88, 150.33, 1.45, 1.62, 0]);
      k.box(bins + j * 1.56, 4.17, 150.38, 1.54, 0.07, 0.054, metal);
    }
    k.box(bins, 2.94, 150.31, 5.02, 0.11, 0.57, cream);
    for (let j = -1; j <= 1; j++) {
      const u = bins + 1.53 * j,
        c = [0x406b58, 0x375577, 0x4f5354][j + 1];
      k.box(u, 0.96, 150.94, 1.24, 1.61, 1.09, c);
      k.box(u, 1.84, 150.94, 1.37, 0.16, 1.23, metal);
      k.box(u, 1.94, 151.44, 0.58, 0.095, 0.19, c);
      k.box(u, 1.13, 151.51, 0.59, 0.56, 0.05, cream);
      k.box(u, 1.13, 151.55, 0.36, 0.36, 0.04, c);
      for (const side of [-1, 1]) k.box(u + side * 0.5, 0.16, 151.21, 0.18, 0.31, 0.29, metal);
    }
    k.block(bins, 150.95, 4.52, 1.23, 2);
    k.patches.push(
      [bins, 0.102, 151.15, 7.59, 3.4],
      [door, 0.104, 150.83, 5.11, 4.75],
      [x, 0.097, 150, 23, 3.68],
    );
  }
  k.sign(25.45, 5.31, 150.55, 4.49, 1.03, '梧 桐 里', '南门商业街   ↑   SOUTH GATE', '#244a46');
  for (const x of [23.45, 27.47]) {
    k.box(x, 5.02, 150.03, 0.11, 0.12, 1.09, metal);
    k.box(x, 5.52, 150.03, 0.11, 0.12, 1.09, metal);
  }
  for (const z of [137.6, 143.6, 149.6]) {
    k.box(25.5, 5.84, z, 4.65, 0.077, 0.077, metal);
    for (let j = -3; j <= 3; j++) {
      const x = 25.5 + j * 0.55;
      k.box(x, 5.69, z, 0.051, 0.32, 0.051, metal);
      k.lit.push([x, 5.47, z, 0.142, 0.174, 0.149, 0xffdf99]);
    }
  }
  for (const s of [-1, 1]) {
    const x = 25.4 + s * 3.87;
    k.box(x, 0.41, 156, 2.29, 0.68, 5.4, 0x877360);
    k.box(x, 0.78, 156, 2.11, 0.1, 5.18, 0x49382f);
    k.block(x, 156, 2.28, 5.38, 1.6);
    for (let i = 0; i < 17; i++)
      k.bushes.push([
        x + 0.66 * Math.sin(i * 2.41),
        0.78,
        153.87 + i * 0.26,
        0.77,
        0.66 + (i % 3) * 0.25,
        0.72,
        0x619052,
      ]);
    k.patches.push([x, 0.108, 156, 4.9, 9.12]);
  }
}
