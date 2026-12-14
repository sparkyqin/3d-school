import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeStudent } from './character';

export const catalogue = [
  '🪑 木椅',
  '📚 书柜',
  '🪴 绿植',
  '🛋️ 沙发',
  '💡 落地灯',
  '🧸 小熊',
  '🧁 蛋糕台',
  '🌷 花篮',
  '🎹 小钢琴',
];
export type Piece = { id: number; slot: number; turn: number };
export const starter: Piece[] = [
  { id: 1, slot: 0, turn: 0 },
  { id: 5, slot: 1, turn: 0 },
  { id: 3, slot: 3, turn: 0 },
  { id: 4, slot: 5, turn: 0 },
  { id: 2, slot: 12, turn: 2 },
  { id: 0, slot: 15, turn: 2 },
];
export const isAisle = (slot: number) => slot >= 6 && slot < 12;
export const clubBounds: [number, number, number, number][] = [];
export const pals = [
  {
    name: '果果',
    icon: '🧁',
    place: 'campus',
    job: '点心师',
    x: 3.7,
    z: 50.8,
    color: 0xd86348,
    thanks: '你的蛋糕台已经送到小屋啦。上次的草莓蛋糕，大家一口也没剩！',
  },
  {
    name: '小雨',
    icon: '🌷',
    place: 'garden',
    job: '花艺师',
    x: 25.6,
    z: 186.1,
    color: 0x208974,
    thanks: '还记得我们的花束吗？我把最后一朵压成了书签。花篮留给你啦。',
  },
  {
    name: '安安',
    icon: '🎹',
    place: 'bridge',
    job: '小乐手',
    x: -1.18,
    z: 236.25,
    color: 0x685ba6,
    thanks: '上次你弹的曲子，我回家还在哼。小钢琴放进家具箱啦！',
  },
];

// Bake each toy once. Placements reuse geometry, even when the room is rearranged.
function model(id: number) {
  const parts: T.BufferGeometry[] = [];
  function shape(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    round = false,
    tilt = 0,
  ) {
    const g = round ? new T.SphereGeometry(0.5, 14, 10) : new RoundedBoxGeometry(1, 1, 1, 2, 0.095);
    g.scale(w, h, d);
    g.rotateZ(tilt);
    g.translate(x, y, z);
    const rgb = new Float32Array(g.attributes.position.count * 3);
    const tint = new T.Color(c);
    for (let j = 0; j < rgb.length; j += 3) tint.toArray(rgb, j);
    g.setAttribute('color', new T.BufferAttribute(rgb, 3));
    parts.push(g.index ? g.toNonIndexed() : g);
  }
  const oak = 0xb47443,
    cream = 0xffe8bb,
    dark = 0x443338,
    pink = 0xe37477,
    green = 0x2b8572,
    blue = 0x467f9d;
  const box = shape;
  const ball = (x: number, y: number, z: number, w: number, h: number, d: number, c: number, a = 0) =>
    shape(x, y, z, w, h, d, c, true, a);
  if ([0, 3, 6, 8].includes(id)) {
    for (const s of [-1, 1]) for (const t of [-1, 1]) box(s * 0.48, 0.375, t * 0.4, 0.11, 0.75, 0.12, oak);
    box(0, 0.79, 0, 1.29, 0.16, 1.1, id === 8 ? dark : oak);
  }
  if (id === 0 || id === 3) {
    box(0, 1.43, -0.46, 1.28, 1.23, 0.22, id === 0 ? oak : green);
    box(0, 0.97, 0.07, 1.17, 0.25, 0.9, id === 0 ? cream : green);
    if (id === 3) {
      for (const s of [-1, 1]) box(s * 0.56, 1.22, 0.02, 0.22, 0.55, 1.06, green);
      ball(0.11, 1.52, -0.18, 0.72, 0.71, 0.33, 0xffbb57, 0.16);
    }
  }
  if (id === 1) {
    box(0, 1.43, -0.36, 1.35, 2.86, 0.13, oak);
    for (const s of [-1, 1]) box(s * 0.633, 1.43, 0, 0.1, 2.86, 0.85, oak);
    for (let n = 0; n < 4; n++) {
      box(0, 0.08 + n * 0.91, 0, 1.36, 0.12, 0.86, oak);
      if (n < 3)
        for (let j = 0; j < 6; j++) {
          const h = 0.48 + 0.11 * ((j + n) % 3);
          box(
            -0.46 + j * 0.185,
            0.14 + 0.91 * n + h / 2,
            0.045,
            0.17,
            h,
            0.51,
            [green, cream, pink, blue, oak][(n * 3 + j) % 5],
          );
          box(-0.46 + j * 0.185, 0.28 + 0.91 * n, 0.306, 0.125, 0.04, 0.016, cream);
        }
    }
  }
  if (id === 2 || id === 7) {
    box(0, 0.37, 0, 0.91, 0.74, 0.89, id === 7 ? oak : 0xb3563c);
    box(0, 0.71, 0, 1, 0.12, 1, cream);
    for (let n = 0; n < 9; n++) {
      const a = n * 2.4,
        x = Math.sin(a) * 0.4,
        z = Math.cos(a) * 0.38,
        y = 1.35 + (n % 3) * 0.22;
      ball(x * 0.6, 1.1, z * 0.6, 0.29, 0.96, 0.29, n % 2 ? green : 0x72a245, -x);
      if (id === 7) {
        box(x, y - 0.33, z, 0.036, 0.68, 0.036, green);
        ball(x, y, z, 0.35, 0.41, 0.34, [pink, cream, 0xfbb13c][n % 3]);
      }
    }
  }
  if (id === 4) {
    box(0, 0.08, 0, 0.79, 0.12, 0.79, dark);
    box(0, 1.37, 0, 0.078, 2.65, 0.078, oak);
    ball(0, 2.59, 0, 0.89, 0.74, 0.89, 0xffdc87);
    for (let j = 0; j < 5; j++) {
      const radius = 0.895 - 0.085 * Math.abs(2 - j);
      ball(0, 2.39 + j * 0.1, 0, radius, 0.04, radius, 0xf2bc6c);
    }
    box(0, 2.98, 0, 0.24, 0.09, 0.24, oak);
    box(0, 2.17, 0, 0.53, 0.08, 0.53, oak);
  }
  if (id === 5) {
    ball(0, 0.63, 0, 0.91, 1.24, 0.83, oak);
    ball(0, 0.62, 0.26, 0.69, 0.87, 0.43, cream);
    ball(0, 1.42, 0, 1.11, 0.92, 0.94, oak);
    for (const s of [-1, 1]) {
      ball(0.43 * s, 1.78, 0, 0.43, 0.45, 0.28, oak);
      ball(0.43 * s, 1.78, 0.08, 0.29, 0.3, 0.23, pink);
      ball(0.43 * s, 0.28, 0.24, 0.43, 0.5, 0.62, oak);
      ball(0.45 * s, 0.83, 0.11, 0.37, 0.72, 0.38, oak, s * 0.44);
      ball(0.21 * s, 1.49, 0.43, 0.107, 0.13, 0.09, dark);
    }
    ball(0, 1.32, 0.44, 0.51, 0.33, 0.19, cream);
    ball(0, 1.39, 0.55, 0.14, 0.109, 0.1, dark);
  }
  if (id === 6) {
    for (let n = 0; n < 4; n++)
      box(0, 0.96 + n * 0.19, 0, 1.04 - n * 0.1, 0.2, 1.04 - n * 0.1, n % 2 ? cream : pink);
    for (const s of [-1, 0, 1]) ball(s * 0.27, 1.68, 0, 0.25, 0.28, 0.28, 0xd73743);
  }
  if (id === 8) {
    box(0, 1.59, -0.22, 1.32, 1.54, 0.55, dark);
    box(0, 2.39, -0.21, 1.36, 0.11, 0.67, oak);
    for (let j = 0; j < 8; j++) {
      box(-0.55 + j * 0.156, 1.36, 0.28, 0.146, 0.12, 0.47, cream);
      if (![2, 6, 7].includes(j)) box(-0.473 + j * 0.156, 1.44, 0.195, 0.08, 0.06, 0.245, dark);
    }
  }
  return mergeGeometries(parts);
}
export function clubhouse(scene: T.Scene, girl: T.Group) {
  const nook = finishNook(scene);
  const room = new T.Group();
  room.name = 'fox-club';
  scene.add(room);
  const material = new T.MeshStandardMaterial({ vertexColors: true });
  const glowing = material.clone();
  glowing.emissive.set(0x814407);
  const shapes = new Map<number, T.BufferGeometry>();
  function arrange(items: Piece[]) {
    room.clear();
    clubBounds.length = 0;
    for (const { slot, id, turn } of items) {
      if (!shapes.has(id)) shapes.set(id, model(id));
      const m = new T.Mesh(shapes.get(id), material);
      m.position.set(9.34 + (slot % 6) * 1.85, 6.065, slot < 6 ? 212.94 : 215.91);
      m.rotation.y = (turn * Math.PI) / 2;
      m.castShadow = m.receiveShadow = true;
      m.userData.kind = id;
      m.name = 'club-slot-' + slot;
      room.add(m);
      clubBounds.push([m.position.x, m.position.z, 1.32, 1.22]);
    }
  }
  const friends = pals.map(({ x, z, color, name }, i) => {
    const friend = makeStudent({
      articulated: true,
      top: color,
      ponytails: i !== 2,
      cap: i === 2,
      mouth: true,
    });
    friend.name = 'pal-' + i;
    friend.position.set(x, 0, z);
    scene.add(friend);
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 96;
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = '#163936ee';
    ctx.beginPath();
    ctx.roundRect(26, 9, 204, 78, 36);
    ctx.fill();
    ctx.fillStyle = '#fff3c9';
    ctx.font = 'bold 49px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(name, 128, 65);
    const map = new T.CanvasTexture(cv);
    map.colorSpace = T.SRGBColorSpace;
    const tag = new T.Sprite(new T.SpriteMaterial({ map, toneMapped: false, depthWrite: false }));
    tag.position.y = 4.13;
    tag.scale.set(1.94, 0.73, 1);
    friend.add(tag);
    return friend;
  });
  let time = 0,
    celebrate = 0;
  function wave(g: T.Group, amount: number) {
    const u = g.userData;
    u.armR.rotation.z = 0.155 + amount * (1.93 + 0.24 * Math.sin(time * 8));
    u.armR.userData.elbow.rotation.x = -0.16 - 0.63 * amount;
    u.armL.rotation.z = -0.155 - amount * 0.36;
  }
  return {
    arrange,
    inRoom() {
      const p = girl.position;
      return p.y >= 5.8 && p.z > 211.96 && p.z < 217 && p.x < 22.25 && p.x > 8;
    },
    light(on: boolean) {
      room.children.forEach((m) => {
        if (m instanceof T.Mesh && m.userData.kind === 4) m.material = on ? glowing : material;
      });
    },
    cheer() {
      celebrate = 2.25;
    },
    tick(active: boolean, dt: number) {
      const p = girl.position;
      time += dt;
      room.visible = active && p.y >= 5.8 && p.z > 196 && p.z < 218;
      nook.visible = room.visible;
      let closest = -1;
      friends.forEach((f, i) => {
        const dist = f.position.distanceTo(p);
        f.visible = active && dist < 33;
        if (!f.visible) return;
        f.rotation.y = Math.atan2(p.x - f.position.x, p.z - f.position.z);
        f.userData.head.rotation.z = 0.09 * Math.sin(time * 2 + i);
        wave(f, Math.max(0, Math.min(1, (8 - dist) / 2)));
        if (dist < 5.7) closest = i;
      });
      if (celebrate > 0 && active && girl.visible && !girl.userData.sitting)
        wave(girl, Math.min(1, celebrate * 3, (2.25 - celebrate) * 4));
      celebrate = Math.max(0, celebrate - dt);
      return closest;
    },
  };
}

// Paint the reading nook directly on the end wall and the long wall above the shelves.
function finishNook(scene: T.Scene) {
  const group = new T.Group();
  scene.add(group);
  function textile(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext('2d')!);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return new T.MeshBasicMaterial({ map, toneMapped: false });
  }
  const sky = textile(768, 960, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 960);
    g.addColorStop(0, '#20475c');
    g.addColorStop(0.62, '#61a5a2');
    g.addColorStop(1, '#f1bb79');
    c.fillStyle = g;
    c.fillRect(0, 0, 768, 960);
    function dot(x: number, y: number, r: number, color: string) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    for (let i = 0; i < 74; i++) dot((i * 181) % 768, (i * 317) % 586, 1 + (i % 4), '#ffe7b8');
    dot(552, 340, 110, '#ffde93');
    for (let j = 0; j < 3; j++) {
      c.fillStyle = ['#50847c', '#336567', '#153e49'][j];
      c.beginPath();
      c.moveTo(0, 960);
      for (let x = 0; x <= 768; x += 6) c.lineTo(x, 500 + j * 145 + Math.sin(j * 1.6 + x * 0.008) * 90);
      c.lineTo(768, 960);
      c.fill();
    }
    for (let j = 0; j < 11; j++) {
      const x = j * 79,
        h = 136 + ((j * 57) % 220),
        y = 775 + Math.cos(j) * 100;
      c.fillStyle = j % 2 ? '#123e45' : '#1a5055';
      for (let t = 0; t < 3; t++) {
        c.beginPath();
        c.moveTo(x, y - h + t * 50);
        c.lineTo(x - 56, y - 98 + t * 60);
        c.lineTo(x + 56, y - 98 + t * 60);
        c.fill();
      }
    }
    c.textAlign = 'center';
    c.fillStyle = '#fff5d3';
    c.font = 'bold 78px sans-serif';
    c.fillText('狐 狐 小 屋', 384, 185);
    c.font = 'bold 26px sans-serif';
    c.fillText('L I T T L E    F O X    C L U B', 384, 242);
  });
  const mural = new T.Mesh(new T.PlaneGeometry(4.63, 5.82), sky);
  mural.position.set(8.42, 9, 214.42);
  mural.rotation.y = Math.PI / 2;
  group.add(mural);
  const bunting = textile(1536, 384, (c) => {
    c.fillStyle = '#e7cda5';
    c.fillRect(0, 0, 1536, 384);
    c.fillStyle = '#376662';
    c.fillRect(0, 325, 1536, 59);
    for (let j = 0; j < 18; j++) {
      const x = j * 86 + 38,
        y = 64 + Math.sin((j * Math.PI) / 8) ** 2 * 76;
      c.fillStyle = ['#b45038', '#e19a38', '#247569', '#fff4dc'][j % 4];
      c.beginPath();
      c.moveTo(x - 39, y);
      c.lineTo(x + 39, y);
      c.lineTo(x, y + 100);
      c.fill();
      c.fillStyle = '#754c39';
      c.fillRect(x - 2, 0, 4, y);
    }
  });
  const band = new T.Mesh(new T.PlaneGeometry(11.84, 2.7), bunting);
  band.position.set(14.12, 10.45, 212.05);
  group.add(band);
  const rug = new T.Mesh(
    new T.PlaneGeometry(11.45, 1.52),
    textile(1024, 144, (c) => {
      c.fillStyle = '#ad4f3b';
      c.fillRect(0, 0, 1024, 144);
      c.strokeStyle = '#ffe2aa';
      c.lineWidth = 4;
      c.strokeRect(9, 8, 1006, 128);
      for (let i = 0; i < 16; i++) {
        c.save();
        c.translate(32 + i * 64, 72);
        c.rotate(Math.PI / 4);
        c.fillStyle = i % 2 ? '#e5b578' : '#f3ddbb';
        c.fillRect(-15, -15, 30, 30);
        c.restore();
      }
    }),
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(14.32, 6.076, 214.43);
  group.add(rug);
  return group;
}
