import type {HomeLayout} from './companionRoute';
import { clubBounds } from './club';
import { market } from './market';
import { flatDetails } from './flat';
import { lawn, masonry } from './surfaces';
import { residence } from './facades';
import { hedge } from './landscape';
import { bedroom } from './textiles';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Kit, spaces } from './architecture';
import { oakMaterial, furniture, bakeFloor } from './finishes';
import { addCollider } from './collision';
import { neighbours } from './neighbours';

const cream = 0xe6deca,
  green = 0x396158,
  dark = 0x28373e,
  wood = 0x995d38,
  white = 0xf6efdf,
  amber = 0xda993d;
type Rect = [number, number, number, number];
const rooms: Rect[] = [],
  flat: Rect[] = [];
function repel(p: T.Vector3, rects: Rect[]) {
  for (const [x, z, w, d] of rects) {
    const a = w / 2 + 0.52 - Math.abs(p.x - x),
      b = d / 2 + 0.52 - Math.abs(p.z - z);
    if (a > 0 && b > 0) {
      if (a < b) p.x += p.x < x ? -a : a;
      else p.z += p.z < z ? -b : b;
    }
  }
}
function floor(k: Kit, w: number, d: number, objects: Rect[]) {
  const m = new T.Mesh(new T.PlaneGeometry(w, d), oakMaterial(w, d));
  m.receiveShadow = true;
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.051;
  k.group.add(m);
  bakeFloor(m, objects);
}
function windowRow(k: Kit, z: number, w: number, h: number, n: number) {
  k.box(0, 0.85, z, w, 1.7, 0.29, cream);
  k.box(0, h - 0.7, z, w, 1.4, 0.29, cream);
  k.pane(0, h / 2 + 0.15, z, w, h - 3.1);
  for (let i = 0; i <= n; i++) {
    const x = w * (i / n - 0.5);
    k.box(x, h / 2, z, i % 3 ? 0.11 : 0.41, h, 0.34, i % 3 ? dark : cream);
  }
  k.box(0, h - 2.35, z, w, 0.095, 0.34, dark);
  k.box(0, 1.69, z, w, 0.14, 0.73, white);
}
function school(scene: T.Scene) {
  const shell = new Kit(scene, 0, -30);
  const levels: ((p: T.Vector3) => void)[] = [];
  const names = ['', '自然科学', '美术教室', '音乐教室', '地理教室', '阅览室'];
  for (let n = 1; n <= 5; n++) {
    const y = n * 7,
      end = n % 2 ? -10 : 10,
      layer = new Kit(shell.group, 0, 0);
    layer.group.position.y = y;
    layer.box(0, -0.16, 0, 38.6, 0.32, 24.6, cream);
    for (const s of [-1, 1]) windowRow(layer, s * 11.9, 38, 7, 15);
    layer.box(-18.85, 3.5, 0, 0.3, 7, 24, cream);
    layer.box(18.85, 3.5, -Math.sign(end) * 2, 0.3, 7, 20, cream);
    layer.box(18.85, 5.8, end, 0.3, 2.4, 4, cream);
    layer.finish();
    const createInterior = () => {
      const record = rooms.length === 0;
      const k = new Kit(scene, 0, -30);
      k.group.position.y = y;
      k.box(0, 6.8, 0, 37.6, 0.12, 23.7, white);
      // Three rooms share a corridor along the front, plus an east access aisle.
      for (const x of [-8, 3, 14]) {
        k.box(x, 3.4, -2.5, 0.24, 6.8, 19, cream);
        k.box(x, 1, -2.5, 0.27, 2, 19, green);
        if (record) rooms.push([x, -32.5, 0.24, 19]);
      }
      const proxy = new Kit(k.group, 0, 0),
        pts: number[][] = [];
      for (let i = 0; i < 3; i++) {
        const x = -13.5 + i * 11;
        for (const s of [-1, 1]) {
          k.box(x + s * 3.55, 3.35, 7, 3.9, 6.7, 0.28, cream);
          k.box(x + s * 3.55, 1, 7, 3.9, 2, 0.34, green);
          k.box(x + s * 1.62, 2.22, 7, 0.18, 4.44, 0.38, wood);
          if (record) rooms.push([x + s * 3.55, -23, 3.9, 0.28]);
        }
        k.box(x, 5.58, 7, 3.35, 2.4, 0.28, cream);
        k.sign(
          x,
          5.33,
          7.25,
          3.52,
          0.83,
          n + '0' + (i + 1) + '  ' + names[n],
          'MINGDE    /    ' + n + 'F',
          '#214742',
        );
        k.sign(
          x,
          3.44,
          -11.37,
          7.25,
          2.15,
          names[n],
          ['', '植物的生长', '色彩与光影', '节奏与旋律', '河流与城市', '安静阅读'][n],
          '#21433b',
        );
        for (const z of [-8, -2, 4, 9]) k.light(x, 6.65, z, 3.2, 0.64);
        for (const z of [-5, 0.5])
          for (const s of [-1, 1]) {
            const dx = x + s * 2.66;
            pts.push([dx, z]);
            proxy.table(dx, z, 3.34, 1.4, 1.78);
            proxy.seat(dx, z + 1.1, 1);
            if (record) rooms.push([dx, z - 30, 3.32, 1.82]);
            if (n === 3)
              for (let j = 0; j < 9; j++)
                k.box(dx - 1.26 + j * 0.3, 1.91, z - 0.49, 0.26, 0.09, 0.32, j % 3 ? white : dark);
            if (n === 1) k.pot(dx - 0.94, z - 0.29, 1.93);
          }
        for (const side of [-1, 1]) {
          for (let j = 0; j < 5; j++)
            k.box(x + side * (4.68 - 0.21 * j), 3.49, -11.45, 0.25, 5.75, 0.18 + 0.16 * (j % 2), 0xb9cbbf);
          k.box(x + side * 5.32, 1, -2, 0.12, 2, 17, green);
        }
        if (n === 2)
          for (let j = 0; j < 3; j++) {
            const xx = x - 2.9 + j * 2.9;
            k.box(xx, 1.54, -8.7, 0.14, 3.08, 0.14, wood);
            for (const s of [-1, 1]) k.box(xx + 0.78 * s, 0.68, -8.7, 0.12, 1.36, 0.18, wood);
            k.box(xx, 1.26, -8.6, 2.46, 0.14, 0.54, wood);
            k.leaves.push([xx + 0.49, 2.51, -8.4, 0.24, 0.24, 0.06, 0xffdda4]);
            k.box(xx, 2.17, -8.57, 2.2, 1.7, 0.12, white);
            k.box(xx, 2.17, -8.48, 1.95, 1.43, 0.05, [0xdb8742, 0x62848f, 0xb56b62][j]);
            for (let q = 0; q < 7; q++)
              k.box(xx + (q - 3) * 0.25, 1.8, -8.44, 0.26, 0.32 + 0.38 * Math.sin(q + j) ** 2, 0.04, green);
          }
        if (n >= 4) for (const s of [-1, 1]) k.shelf(x + s * 2.81, 5.92, 2.6, 0);
      }
      floor(
        k,
        37.6,
        23.68,
        pts.map(([x, z]) => [x, z, 3.5, 2.8]),
      );
      proxy.finish();
      k.finish();
      return { k, update: furniture(k.group, proxy.group, 'classroom', pts) };
    };
    let cell: ReturnType<typeof createInterior> | undefined;
    levels.push((p: T.Vector3) => {
      const close = Math.abs(p.y - y) < 6.96 && Math.abs(p.z + 30) < 40 && Math.abs(p.x) < 48;
      if (close && !cell) cell = createInterior();
      if (!cell) return;
      cell.k.group.visible = close;
      if (close) cell.update(p);
    });
  }
  // Sloped stringers carry the treads; the handrails follow the exact rise/run.
  const beams = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial({ roughness: 0.56 }), 20);
  const beam = new T.Object3D();
  let part = 0;
  shell.group.add(beams);
  beams.castShadow = beams.receiveShadow = true;
  // Alternating east flights; landings are clear across both lanes.
  for (let n = 0; n <= 5; n++) {
    const end = n % 2 ? -10 : 10,
      y = n * 7;
    shell.box(23.5, y - 0.15, end, 9, 0.3, 4.1, cream);
    shell.box(27.9, y + 2, end, 0.2, 4, 4, green);
    if (n !== 0) shell.box(23.5, y + 1.26, end * 1.19, 9, 2.52, 0.18, cream);
    const sign = new Kit(shell.group, 23.4, end * 1.168, end > 0 && n > 0 ? Math.PI : 0);
    sign.sign(0, y + (n ? 3.55 : 5.15), 0, 3.7, 1.1, n + 1 + ' F', 'EAST   STAIR', '#274246');
    sign.finish();
    if (n === 5) break;
    const x = n % 2 ? 25.7 : 21.3;
    for (const side of [-1, 1]) {
      for (const rail of [false, true]) {
        beam.position.set(x + side * (rail ? 2.11 : 1.92), y + 3.5 + (rail ? 2.16 : -0.31), 0);
        beam.rotation.x = (n % 2 ? -1 : 1) * Math.atan2(7, 16);
        beam.scale.set(rail ? 0.154 : 0.34, rail ? 0.128 : 0.52, Math.hypot(7, 16) + 0.31);
        beam.updateMatrix();
        beams.setMatrixAt(part, beam.matrix);
        beams.setColorAt(part++, new T.Color(rail ? wood : dark));
      }
    }
    for (let j = 0; j < 22; j++) {
      const z = (n % 2 ? 1 : -1) * (-8 + ((j + 0.5) * 16) / 22),
        h = y + ((j + 1) * 7) / 22;
      shell.box(x, h - 0.16, z, 4.36, 0.32, 0.75, 0xb7afa2);
      shell.box(x, h, z, 4.36, 0.032, 0.112, 0xe5c071);
      for (const side of [-1, 1]) {
        shell.box(x + side * 2.11, h + 1, z, 0.062, 2, 0.07, dark);
      }
    }
  }
  for (const z of [-11.85, -6, 0, 6, 11.85]) {
    shell.box(27.94, 20, z, 0.35, 40, 0.38, dark);
    if (Math.abs(z) > 11) shell.box(19.08, 20, z, 0.31, 40, 0.38, dark);
  }
  for (let y = 0; y <= 35; y += 7) {
    shell.box(27.94, y + 0.17, 0, 0.42, 0.34, 24, cream);
    shell.box(27.94, y + 2.2, 0, 0.19, 0.14, 24, dark);
  }
  shell.pane(27.97, 20, 0, 0.1, 40, 23.6);
  // Continue the outside paving into the stairwell. The landing slab used to sit below the lawn.
  const tiles = masonry();
  tiles.repeat.set(1.52, 4.37);
  const apron = new T.Mesh(
    new T.PlaneGeometry(8.87, 25.98),
    new T.MeshStandardMaterial({ map: tiles, roughness: 0.81 }),
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(23.48, 0.069, 1);
  apron.receiveShadow = true;
  shell.group.add(apron);
  shell.patches.push([21.2, 0.079, 8.2, 8.1, 4.48], [23.5, 0.077, 11.9, 11, 6.35]);
  for (const s of [-1, 1]) {
    const x = 23.47 + s * 4.36;
    shell.box(x, 2.91, 12.18, 0.39, 5.82, 0.59, dark);
    shell.box(x, 0.57, 12.18, 0.55, 1.14, 0.71, cream);
    shell.box(x, 3.11, 12.51, 0.28, 1.09, 0.16, dark);
    shell.lit.push([x, 3.11, 12.61, 0.17, 0.88, 0.06, 0xffdc93]);
    shell.box(23.4 + s * 1.53, 5.76, 11.68, 0.063, 0.39, 0.075, dark);
    shell.light(23.4 + s * 2.79, 5.73, 12.46, 0.21, 2.16);
  }
  for (let i = -9; i <= 9; i++) shell.box(23.45 + i * 0.45, 5.76, 12.6, 0.26, 0.119, 2.56, wood);
  shell.box(23.45, 5.92, 12.6, 9.4, 0.26, 2.8, green);
  shell.box(23.45, 5.92, 14.05, 9.44, 0.35, 0.12, dark);
  shell.box(23.45, 5.88, 14.13, 9.4, 0.046, 0.065, amber);
  shell.box(23.45, 39.8, 0, 9.4, 0.42, 24.4, cream);
  shell.finish();
  addCollider(19, 28, -42, -38);
  return (p: T.Vector3) => {
    for (const update of levels) update(p);
  };
}

function apartment(scene: T.Scene) {
  const outer = new Kit(scene, 24, 207);
  for (const h of [0, 6, 12]) outer.box(0, h - 0.13, 0, 32.8, 0.26, 20.65, cream);
  for (const s of [-1, 1]) {
    outer.box(15.9 * s, 6, 0, 0.28, 12, 20, cream);
    outer.box(s * 9, 3, -10, 14, 6, 0.29, cream);
    outer.block(9 * s, -10, 14, 0.3);
    outer.block(15.9 * s, 0, 0.3, 20);
    outer.box(s * 2.1, 2.2, -10, 0.22, 4.4, 0.52, green);
    outer.pot(3.3 * s, -10.85);
  }
  // Continuous rear passage to the towpath. The lift stays in the middle.
  outer.block(-4.5,10,23,.3);
  outer.block(13.5,10,5,.3);
  outer.box(0, 5.2, -10, 4, 1.6, 0.3, cream);
  // Both lift lobbies face the same river bank (+Z).
  const rearWest=new Kit(outer.group,-4.5,0), rearEast=new Kit(outer.group,13.5,0);
  windowRow(rearWest,9.9,23,6,10);
  windowRow(rearEast,9.9,5,6,2);
  rearWest.finish();
  rearEast.finish();
  outer.box(9,5.32,9.9,4,1.36,.3,cream);
  for(const x of [7,11])outer.box(x,2.32,9.9,.2,4.64,.48,green);
  const exit=new Kit(outer.group,9,9.69,Math.PI);
  exit.sign(0,5.25,0,3.9,1.03,'通往河畔','RIVERSIDE', '#235746');
  exit.finish();

  outer.sign(0, 5.1, -9.73, 4, 1.1, '梧桐苑', '01  /  LOBBY', '#274641');
  const entry = new Kit(outer.group, 0, -10.91, Math.PI);
  entry.sign(0, 5.15, 0, 6.7, 1.2, '梧桐苑 · 1号楼', 'WUTONG   RESIDENCE', '#274641');
  entry.finish();
  const k = new Kit(outer.group, 0, 0);
  k.group.position.y = 6;
  for (const s of [-1, 1]) windowRow(k, s * 9.9, 32, 6, 14);
  for (const l of [outer, k]) {
    l.box(0,3,9.86,5.7,6,.29,cream);
    const lift = new Kit(l.group, 0, 9.54, Math.PI);
    lift.box(0, 2.55, 0, 5, 5.1, 0.48, dark);
    for (const s of [-1, 1]) lift.box(s * 1.05, 2.15, 0.32, 2.04, 4.29, 0.21, 0x929b9b);
    lift.sign(0, 4.84, 0.35, 3, 0.64, l === k ? '2F  电梯' : '1F  电梯', 'LIFT', '#142838');
    lift.box(2.68, 2.2, 0.34, 0.31, 0.66, 0.21, amber);
    lift.finish();
    for (const x of [-10, 0, 10]) for (const z of [-6, 0, 6]) l.light(x, 5.72, z, 2.5, 0.56);
  }
  for (const s of [-1, 1]) {
    outer.table(s * 9, 1, 5, 2);
    outer.block(s * 9, 1, 5, 2);
    outer.pot(s * 6, 7);
    outer.pot(s * 12, 7);
  }
  residence(outer);
  outer.finish();
  const block = (x: number, z: number, w: number, d: number) => flat.push([24 + x, 207 + z, w, d]);
  function partition(x: number, z: number, w: number, d: number) {
    k.box(x, 2.95, z, w, 5.9, d, cream);
    block(x, z, w, d);
  }
  // Shared lift corridor and front door, bedroom to the west.
  for (const s of [-1, 1]) {
    partition(9 * s, 4.9, 14, 0.25);
    k.box(s * 2, 2.22, 4.9, 0.18, 4.44, 0.39, wood);
  }
  k.box(0, 5.1, 4.9, 4, 1.75, 0.25, cream);
  k.sign(3.6, 3, 5.12, 2, 0.74, '201', 'WELCOME', '#264139');
  partition(-5.9, -6.4, 0.24, 7.2);
  partition(-5.9, 2.96, 0.24, 3.9);
  k.box(-5.9, 5, -0.91, 0.24, 2.05, 3.85, cream);
  k.box(-11, 0.57, 1, 6.5, 1.14, 6.7, wood);
  const cushion = (x: number, y: number, z: number, w: number, h: number, d: number, colour: number) => {
    const o = new T.Mesh(
      new RoundedBoxGeometry(w, h, d, 3, Math.min(0.21, h * 0.46)),
      new T.MeshStandardMaterial({ color: colour, roughness: 0.92 }),
    );
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    k.group.add(o);
    return o;
  };
  const shades: T.MeshStandardMaterial[] = [];
  cushion(-11, 1.29, 1, 6.38, 0.48, 6.53, white);
  for (const side of [-1, 1]) {
    block(-11+side*4,3.38,1.41,1.49);
    k.box(-11 + side * 4, 0.64, 3.38, 1.35, 1.24, 1.43, wood);
    k.box(-11 + side * 4, 1.29, 3.38, 1.41, 0.09, 1.49, cream);
    k.box(-11 + side * 4, 1.7, 3.38, 0.086, 0.86, 0.086, dark);
    const shade = new T.Mesh(
      new T.CylinderGeometry(0.32, 0.51, 0.63, 24),
      new T.MeshStandardMaterial({ color: 0xffdda5, emissive: 0xffb567, emissiveIntensity: 0.58 }),
    );
    shade.position.set(-11 + side * 4, 2.21, 3.38);
    k.group.add(shade);
    shades.push(shade.material);
  }
  for (let i = 0; i < 3; i++) {
    const x = -13.2 + 2.2 * i;
    k.box(x, 3.96, 4.69, 1.81, 2.06, 0.11, wood);
    k.box(x, 3.96, 4.61, 1.65, 1.91, 0.07, white);
    k.box(x, 3.96, 4.55, 1.44, 1.69, 0.04, [0x93a8a1, 0xc5ae89, 0x8da7ba][i]);
    k.leaves.push([x + 0.26, 4.26, 4.49, 0.25, 0.25, 0.06, 0xffdf99]);
    for (let j = 0; j < 9; j++)
      k.box(
        x - 0.63 + j * 0.157,
        3.4 + 0.14 * Math.sin(i + j * 0.55),
        4.49,
        0.158,
        0.56 + 0.28 * Math.sin(i + j * 0.55),
        0.04,
        0x355654,
      );
  }
  k.box(-11, 5.8, 0, 9.8, 0.12, 9, white);
  k.light(-11, 5.69, 0, 2.49, 0.9);
  for (const side of [-1, 1]) k.box(-5.9, 2, side * 1.9 - 0.9, 0.42, 4.12, 0.18, wood);
  k.box(-5.9, 4.03, -0.9, 0.42, 0.23, 4.03, wood);
  k.box(-11, 0.26, 4.68, 9.84, 0.38, 0.14, wood);
  cushion(-11, 1.58, 0.04, 6.52, 0.33, 4.51, 0x547e82);
  const decor = bedroom(k, shades);
  cushion(-11, 1.76, 1.91, 6.45, 0.21, 0.71, 0xa6c8c2);
  k.box(-11, 1.46, 4.43, 6.62, 2.38, 0.32, wood);
  for (const x of [-12.5, -9.5]) cushion(x, 1.76, 3.29, 2.42, 0.49, 1.43, white).rotation.x = -0.16;
  block(-11, 1, 6.55, 6.72);
  k.table(-11, -8.2, 6, 2, 1.73);
  k.seat(-11, -6.9, 1);
  block(-11,-6.9,1.12,.96);
  block(-11, -8.2, 6, 2);
  k.box(-11, 2.56, -8.53, 2.5, 1.48, 0.19, dark);
  k.box(-11, 2.57, -8.41, 2.33, 1.28, 0.06, 0x497b93);
  const screen = document.createElement('canvas');
  screen.width = 640;
  screen.height = 360;
  const ctx = screen.getContext('2d')!;
  const sky = ctx.createLinearGradient(0, 0, 0, 360);
  sky.addColorStop(0, '#365475');
  sky.addColorStop(1, '#ffd2a0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 640, 360);
  ctx.fillStyle = '#fff4cf';
  ctx.beginPath();
  ctx.arc(508, 147, 46, 0, Math.PI * 2);
  ctx.fill();
  for (let j = 0; j < 4; j++) {
    ctx.fillStyle = ['#806572', '#544963', '#35465a', '#192e3e'][j];
    ctx.beginPath();
    ctx.moveTo(0, 360);
    for (let x = 0; x <= 640; x += 8)
      ctx.lineTo(x, 196 + 32 * j + 35 * Math.sin(x * 0.014 + j * 2) + 5 * Math.cos(x * 0.078 + j));
    ctx.lineTo(640, 360);
    ctx.fill();
  }
  ctx.fillStyle = 'white';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('秋日音乐会', 39, 75);
  ctx.font = '24px sans-serif';
  ctx.fillText('演出回顾  /  南门小剧场', 40, 119);
  const wallpaper = new T.CanvasTexture(screen);
  wallpaper.colorSpace = T.SRGBColorSpace;
  const monitor = new T.Mesh(
    new T.PlaneGeometry(2.31, 1.26),
    new T.MeshBasicMaterial({ map: wallpaper, toneMapped: false }),
  );
  monitor.name = 'desk-picture';
  monitor.position.set(-11, 2.57, -8.372);
  k.group.add(monitor);
  k.pot(-13.33, -8.29, 1.83);
  // Sofa, tea table, television, dining area and fitted kitchen.
  k.box(-1.9, 0.52, 0.84, 5.53, 1.04, 2.14, green);
  k.box(-1.9, 1.38, 1.83, 5.58, 1.74, 0.42, green);
  for (let j = 0; j < 3; j++) cushion(-3.63 + j * 1.73, 1.16, 0.71, 1.68, 0.34, 1.69, 0xa6b3a3);
  block(-1.9, 0.84, 5.53, 2.14);
  k.table(-1.8, -2.85, 4, 1.53, 1.21);
  block(-1.8, -2.85, 4, 1.53);
  k.pot(-3, -2.85, 1.32);
  k.box(-1.8, 2.64, -9.36, 6, 3.1, 0.22, dark);
  k.box(-1.8, 2.64, -9.21, 5.79, 2.94, 0.08, 0x415362);
  k.box(-1.8, 0.52, -9, 7, 1, 1.57, wood);
  block(-1.8, -9, 7, 1.57);
  for (let i = 0; i < 5; i++) {
    const x = 4.6 + i * 1.91;
    k.box(x, 1, -8.77, 1.87, 2, 1.82, 0x53766e);
    k.box(x, 2.06, -8.77, 1.91, 0.18, 2, white);
    k.box(x, 1.73, -7.81, 0.65, 0.07, 0.1, amber);
  }
  block(9.3, -8.77, 11.5, 2);
  k.box(7, 2.2, -8.76, 2.8, 0.07, 1.24, dark);
  k.box(10.9, 2.2, -8.76, 2.45, 0.09, 1.1, 0x8c9b9d);
  const fitout = flatDetails(k, block);
  k.pot(-4.55, -8.48);
  floor(
    k,
    31.7,
    19.7,
    flat.map(([x, z, w, d]) => [x - 24, z - 207, w, d]),
  );
  k.finish();
  const door = new Kit(k.group, -2, 4.9);
  door.box(2, 2.13, 0, 3.93, 4.26, 0.19, wood);
  for (const y of [1.13, 3.18]) door.box(2, y, 0, 3.45, 1.71, 0.24, 0x814629);
  door.box(3.54, 2.17, 0, 0.41, 0.12, 0.54, amber);
  door.finish();
  return { door: door.group, room: k.group, decor, fitout };
}

function streets(scene: T.Scene) {
  const k = new Kit(scene, 0, 0);
  const grass = lawn();
  grass.repeat.set(1.7, 2);
  const turf = new T.MeshStandardMaterial({ map: grass, roughness: 0.98 });
  for (const side of [-1, 1]) {
    const x = 24 + side * 9;
    const lawnBed = new T.Mesh(new T.PlaneGeometry(13, 16), turf);
    lawnBed.position.set(x, 0.114, 188);
    lawnBed.rotation.x = -Math.PI / 2;
    lawnBed.receiveShadow = true;
    k.group.add(lawnBed);
    k.box(x, 0.063, 188, 13, 0.095, 16, 0x6e8648);
    for (const z of [182, 194]) {
      k.box(x, 0.27, z, 10, 0.48, 1.73, cream);
      k.block(x, z, 10, 1.73, 1);
      k.box(x, 0.51, z, 9.86, 0.07, 1.61, 0x49372c);
      hedge(k, x, 0.55, z, 9.66);
      k.patches.push([x, 0.124, z, 14, 3.5]);
    }
    for (const z of [185, 191]) {
      const u = 24 + side * 13.3;
      k.block(u, z, 1, 1);
    }
    const bench = 24 + side * 4.76;
    for (let i = 0; i < 5; i++) k.box(bench + side * (i - 2) * 0.23, 0.98, 188, 0.2, 0.14, 5, wood);
    for (let i = 0; i < 3; i++) k.box(bench + 0.58 * side, 1.34 + i * 0.28, 188, 0.11, 0.22, 5, wood);
    for (const s of [-1, 1]) k.box(bench, 0.51, 188 + s * 2, 0.89, 0.99, 0.13, dark);
    k.patches.push([bench, 0.13, 188, 2.78, 8.6]);
    k.block(bench, 188, 1.25, 5, 2);
    k.box(24 + side * 3.28, 2, 180, 0.49, 4, 0.57, green);
    k.box(24 + side * 3.28, 0.45, 180, 0.63, 0.89, 0.73, dark);
    for (const s of [-1, 1]) {
      k.box(24 + side * 3.28, 2.69, 180 + 0.32 * s, 0.33, 1.13, 0.12, dark);
      k.lit.push([24 + side * 3.28, 2.69, 180 + 0.39 * s, 0.23, 0.84, 0.056, 0xffdbab]);
    }
    k.box(24 + side * 10.5, 2.26, 180, 14.08, 0.12, 0.58, dark);
    for (let i = 0; i < 7; i++) k.box(24 + side * (4.34 + 2 * i), 1.13, 180, 0.24, 2.24, 0.35, 0xb6a991);
    k.patches.push([24 + side * 3.28, 0.112, 180, 2.2, 2.12]);
    k.block(24 + side * 3.28, 180, 0.5, 0.57);
    k.box(24 + side * 10.5, 1.13, 180, 14, 2.23, 0.25, cream);
    k.block(24 + side * 10.5, 180, 14, 0.25);
  }
  k.box(24, 4.89, 180, 8.39, 0.24, 2.19, dark);
  k.box(24, 4.88, 180, 8.46, 0.055, 2.25, amber);
  const gate = new Kit(k.group, 24, 180, Math.PI);
  gate.sign(0, 4.28, 0, 7.16, 0.94, '梧桐苑', 'COURTYARD  01', '#21463e');
  gate.finish();
  k.sign(24, 4.28, 180.21, 7.16, 0.94, '慢行 · 礼让', 'SCHOOL   CROSSING', '#21463e');
  for (const [z, d] of [
    [188, 18],
    [154, 14],
    [141, 12],
  ]) {
    k.box(z === 188 ? 24 : 25.4, 0.039, z, z === 188 ? 5.8 : 4, 0.067, d, 0xb5ab99);
    const paving = masonry();
    paving.repeat.set(1, d / 5);
    const slab = new T.Mesh(
      new T.PlaneGeometry(z === 188 ? 5.8 : 4, d),
      new T.MeshStandardMaterial({ map: paving, roughness: 0.86 }),
    );
    slab.rotation.x = -Math.PI / 2;
    slab.position.set(z === 188 ? 24 : 25.4, 0.086, z);
    slab.receiveShadow = true;
    k.group.add(slab);
  }
  k.box(12, 0.053, 131, 24, 0.04, 2, 0xa49987);
  const signals: T.MeshBasicMaterial[] = [];
  for (const [x, z] of [
    [24.9, 170],
    [0, 119],
  ]) {
    if (z === 170) for (let i = 0; i < 12; i++) k.box(x, 0.107, z - 8.25 + i * 1.5, 5.4, 0.016, 0.77, white);
    for (const side of [-1, 1]) {
      const u = x + side * 3.84,
        v = z + side * 9.11;
      k.box(u, 3.45, v, 0.136, 6.9, 0.136, dark);
      k.block(u, v, 0.22, 0.22, 7);
      k.box(u, 5.59, v, 0.89, 2.34, 0.63, dark);
      for (const t of [-1, 1]) {
        const m = new T.MeshBasicMaterial();
        const bulb = new T.Mesh(new T.SphereGeometry(0.29, 12, 8), m);
        bulb.position.set(u, 5.6 + t * 0.47, v - side * 0.28);
        k.group.add(bulb);
        signals.push(m);
      }
      k.box(x + side * 6.4, 4.17, z + side * 9.15, 0.18, 8.34, 0.16, dark);
      k.box(x + side * 6.4, 8.28, z + side * 8.04, 0.52, 0.17, 2.55, dark);
      k.light(x + side * 6.4, 8.17, z + side * 7.03, 0.46, 0.83);
    }
  }
  for (const z of [137, 142, 147]) {
    k.box(27.56, 3, z, 0.21, 6, 0.2, 0x8a8c86);
    k.box(27.37, 3.5, z, 0.47, 1.64, 2.53, cream);
    for (let j = 0; j < 9; j++) k.box(27.08, 2.89 + j * 0.15, z, 0.08, 0.041, 2.12, dark);
  }
  k.finish();
  let time = 0;
  return (dt: number) => {
    time = (time + dt) % 18;
    const walk = time < 9;
    signals.forEach((m, i) =>
      m.color.setHex(i % 2 ? (walk ? 0x421e1c : 0xff3414) : walk ? 0x27ff96 : 0x124036),
    );
    return time < 9 || time > 16;
  };
}
export function district(scene: T.Scene) {
  const schoolTick = school(scene),
    home = apartment(scene),
    shopping = market(scene),
    traffic = streets(scene);
  spaces.push(
    { x: 24, z: 207, hw: 16, hd: 10, top: 12, bedroom: home.room },
    { x: 0, z: -30, hw: 19, hd: 12, top: 42 },
    { x: 23.5, z: -30, hw: 4.6, hd: 12, top: 42 },
  );
  const people = neighbours(scene);
  let open = false,
    stop = true,
    loading = false;
  let play: Awaited<ReturnType<(typeof import('./courtyard'))['makePlay']>> | undefined;
  const near = (p: T.Vector3, x: number, z: number, r: number) => Math.hypot(p.x - x, p.z - z) < r;
  function action(p: T.Vector3, h: number) {
    if (h === 6 && p.z < 213.15 && near(p, 24, 211.9, 3.2) && (!open || Math.abs(p.z - 211.9) > 0.55))
      return open ? '关闭家门' : '打开家门';
    if ((h === 0 || h === 6) && near(p, 24, 215.3, 2.58)) return h ? '乘电梯到一楼' : '乘电梯到二楼';
    const buy = shopping.action(p, h);
    if (buy) return buy;
    if (h === 6) return home.fitout.action(p.x, p.z) || home.decor.action(p.x, p.z);
    if (h === 0 && play?.near(p)) return '踢球';
    return '';
  }
  function use(p: T.Vector3, h: number, yaw: number) {
    const a = action(p, h);
    if (shopping.use(p, h) || home.fitout.use(a)) return h;
    if (a.includes('床头灯') || a.includes('窗帘')) {
      home.decor.toggle(a);
      return h;
    }
    if (a === '踢球') {
      play!.kick(yaw);
      return h;
    }
    if (a.includes('家门')) {
      open = !open;
      return h;
    }
    if (a.includes('电梯')) {
      p.set(24, h ? 0 : 6, 213.95);
      return p.y;
    }
    return null;
  }
  function homeLayout(): HomeLayout {
    return { walls:flat, pieces:clubBounds, bathClosed:home.fitout.closed(),
      door:open ? [22,209.9,.19,4] : [24,211.9,4,.2] };
  }
  function surface(p: T.Vector3, h: number, oldX: number, oldZ: number) {
    if (h === 6 && Math.abs(p.x - 24) < 17 && p.z > 195) {
      p.x = T.MathUtils.clamp(p.x, 8.78, 39.22);
      p.z = T.MathUtils.clamp(p.z, 197.8, 216.18);
      repel(p, flat);
      if (p.x < 20 && p.z > 211 && document.body.classList.contains('kids')) repel(p, clubBounds);
      if (home.fitout.closed()) repel(p, [[33.39, 208.68, 0.16, 3.08]]);
      repel(p,[homeLayout().door]);
      if (Math.abs(p.x - 24) < 3.2) p.z = Math.min(p.z, 215.33);
      return h;
    }
    if (p.z > 195 && p.z < 217 && Math.abs(p.x - 24) < 3.2 && oldZ < 216) p.z = Math.min(p.z, 215.33);
    if (h === 0 && p.z < 185.5 && p.z > 182)
      repel(p, [
        [32.3, 183.1, 5.5, 0.1],
        [29.6, 183.7, 0.17, 1.3],
        [35, 183.7, 0.17, 1.3],
      ]);
    // Track the current flight by height. Never snap to a crossing flight above.
    if (h > 0 && oldX < 19 && p.z < -16) {
      p.z = T.MathUtils.clamp(p.z, -41.24, -18.76);
      p.x = Math.max(-18.24, p.x);
      const landing = Math.round(h / 7) % 2 ? -40 : -20;
      if (Math.abs(p.z - landing) > 1.48) p.x = Math.min(p.x, 18.28);
      repel(p, rooms);
      if (p.x < 19) return h;
    }
    if (
      (p.x >= 19 && p.x < 28.6 && p.z <= -18 && p.z >= -42) ||
      (oldX >= 19 && oldX < 28.6 && h > 0 && oldZ < 0)
    ) {
      if (h === 0 && (oldX >= 28.6 || oldZ < -42)) {
        p.x = oldX;
        p.z = oldZ;
        return 0;
      }
      if (h > 0 && p.x < 19.62 && Math.abs(p.z - (Math.round(h / 7) % 2 ? -40 : -20)) < 1.48 && h % 7 === 0)
        return h;
      p.x = T.MathUtils.clamp(p.x, 19.62, 27.25);
      p.z = T.MathUtils.clamp(p.z, -41.24, h === 0 ? -18 : -18.76);
      const flight = Math.round((h - 3.5) / 7);
      if (oldZ < -22 && oldZ > -38 && h % 7 !== 0) {
        p.x = flight % 2 ? Math.max(24.04, p.x) : Math.min(22.96, p.x);
      }
      if (p.z <= -38 || p.z >= -22) return Math.round(h / 7) * 7;
      let n = Math.floor(h / 7);
      if (h % 7 === 0) {
        if (p.x > 23.5 !== !!(n % 2)) n--;
        if (n < 0 || n >= 5) {
          p.z = oldZ;
          return h;
        }
      }
      const next = 7 * (n + (n % 2 ? (p.z + 38) / 16 : (-22 - p.z) / 16));
      if (Math.abs(next - h) > 0.55) {
        p.z = oldZ;
        return h;
      }
      return next;
    }
    return h;
  }
  return {
    action,
    use,
    surface,
    homeLayout,
    actors: people.actors,
    get swing() {
      return play?.swing ?? 0;
    },
    get aim() {
      return play?.aim ?? 0;
    },
    tick(dt: number, p: T.Vector3, hour: number) {
      stop = traffic(dt);
      schoolTick(p);
      people.tick(dt, p, hour);
      home.room.visible = near(p, 24, 207, 54);
      shopping.tick(p, home.fitout.meal);
      if (home.room.visible) {
        home.decor.tick(dt);
        home.fitout.tick(dt);
      }
      home.door.rotation.y += ((open ? Math.PI / 2 : 0) - home.door.rotation.y) * (1 - Math.exp(-dt * 10));
      if (near(p, 31, 188, 46) && !loading) {
        loading = true;
        import('./courtyard')
          .then((m) => m.makePlay(scene))
          .then((r) => (play = r))
          .catch((e) => {
            console.warn('Courtyard unavailable', e);
          });
      }
      play?.tick(dt, p);
    },
    speed(r: { road: string; t: number; dir: number }, p: T.Vector3) {
      const crossing = r.road === 'S' ? 0 : r.road === 'Oz170' ? 24.9 : undefined;
      if (crossing === undefined) return 1;
      const dist = (crossing - r.t) * r.dir;
      if (dist < 4.6 || dist > 19) return 1;
      const z = r.road === 'S' ? 119 : 170;
      return stop || near(p, crossing, z, 8) ? T.MathUtils.clamp((dist - 6.1) / 10, 0, 1) : 1;
    },
  };
}
