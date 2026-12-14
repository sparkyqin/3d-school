import * as T from 'three';
import { Kit, spaces } from './architecture';
import { masonry, stoneGeometry } from './surfaces';
import { masonryMaterial } from './finishes';
import { fixture } from './daylight';

const brass = 0xbd8954,
  pine = 0x194742,
  iron = 0x284045,
  cream = 0xf4e3bc;
const stalls = [
  ['鲜果铺', '苹果', 0xb93925, 0xe4a539, '#a84532'],
  ['青蔬摊', '青菜', 0x5e8d36, 0xa0bd52, '#315d49'],
  ['花房', '鲜花', 0xffb454, 0xed7b86, '#835063'],
] as const;
const centers = [-34, -23, -12];
export function market(scene: T.Scene) {
  const k = new Kit(scene, -23, 210);
  k.finishType = 'shop';
  spaces.push({ x: -23, z: 210, hw: 16.9, hd: 7.96, top: 9.5 });
  const tiles = masonry();
  tiles.repeat.set(6, 3);
  const floor = new T.Mesh(
    new T.PlaneGeometry(34, 16),
    new T.MeshStandardMaterial({ map: tiles, bumpMap: tiles, bumpScale: 0.013 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.086;
  floor.receiveShadow = true;
  k.group.add(floor);
  k.ground = floor;
  const rear = new T.Mesh(stoneGeometry(34, 6.9, 0.42), masonryMaterial());
  rear.position.set(0, 3.45, -7.8);
  rear.castShadow = rear.receiveShadow = true;
  k.group.add(rear);
  k.block(0, -7.8, 34, 0.42);
  for (const s of [-1, 1]) {
    k.box(0, 6.63, s * 7.9, 34.6, 0.39, 0.43, iron);
    k.box(0, 6.43, s * 7.9, 34.61, 0.085, 0.47, brass);
    k.box(s * 16.79, 1.07, -4.46, 0.42, 2.14, 6.8, pine);
    k.block(s * 16.79, -4.46, 0.42, 6.8);
    k.pane(s * 16.79, 4.31, -4.46, 0.11, 4.26, 6.7);
  }
  // Three vaulted bays with exposed steel ribs and clerestory strips.
  const roof = new T.CylinderGeometry(6.84, 6.84, 16.68, 28, 1, true, -0.975, 1.95);
  roof.rotateX(-Math.PI / 2);
  const roofMat = new T.MeshStandardMaterial({
    color: 0x4f736c,
    metalness: 0.31,
    roughness: 0.62,
    side: T.DoubleSide,
  });
  const rib = new T.TorusGeometry(6.72, 0.094, 6, 32, 1.95).rotateZ(Math.PI / 2 - 0.975);
  const steel = new T.MeshStandardMaterial({ color: iron, roughness: 0.62, metalness: 0.36 });
  const ribs = new T.InstancedMesh(rib, steel, 15);
  k.group.add(ribs);
  for (let j = 0; j < 4; j++) {
    const x = -16.5 + 11 * j;
    for (const z of [-7.35, 0.09, 7.73]) {
      k.box(x, 3.28, z, 0.32, 6.56, 0.32, pine);
      k.box(x, 0.6, z, 0.58, 1.2, 0.58, iron);
      k.box(x, 1.25, z, 0.64, 0.12, 0.64, brass);
      k.block(x, z, 0.57, 0.57);
      k.patches.push([x, 0.113, z, 2, 2]);
    }
    k.box(x, 6.5, 0, 0.43, 0.45, 16.54, iron);
    k.box(x, 3.32, 8, 0.16, 6.56, 0.19, brass);
    k.pot(x, 8.54, 0.07);
  }
  const fruit: number[][] = [];
  for (const [i, [name, , a, b, bg]] of stalls.entries()) {
    const x = centers[i] + 23;
    const vault = new T.Mesh(roof, roofMat);
    vault.position.set(x, 2.9, 0);
    vault.castShadow = true;
    k.group.add(vault);
    for (let n = 0; n < 5; n++)
      ribs.setMatrixAt(5 * i + n, new T.Matrix4().makeTranslation(x, 2.91, n * 4.09 - 8.18));
    for (const u of [-4, -2, 0, 2, 4])
      k.box(x + u, 2.89 + Math.sqrt(45 - u * u), 0, 0.13, 0.13, 16.47, cream);
    for (const z of [-4, 3]) {
      k.box(x, 7.61, z, 0.067, 3.9, 0.067, iron);
      k.box(x, 5.77, z, 3.47, 0.21, 0.7, iron);
      k.light(x, 5.63, z, 3.29, 0.5);
      fixture(x - 23, 5.62, 210 + z, 0.114, 9);
    }
    k.sign(
      x,
      5.32,
      0.42,
      5.5,
      1.25,
      name,
      ['01    /    FRUIT', '02    /    GREENS', '03    /    FLOWERS'][i],
      bg,
    );
    for (const s of [-1, 1]) k.box(x + s * 2.27, 6.9, 0.32, 0.046, 2.68, 0.046, brass);
    for (let j = -6; j <= 6; j++) {
      k.box(x + j * 0.736, 4.89, -2.6, 0.737, 0.14, 3.26, j % 2 ? cream : new T.Color(bg).getHex());
      k.box(x + j * 0.736, 4.61, -0.96, 0.737, 0.57, 0.089, j % 2 ? cream : new T.Color(bg).getHex());
    }
    for (const s of [-1, 1]) k.box(x + s * 4.59, 2.43, -3.85, 0.126, 4.9, 0.12, iron);
    k.box(x, 0.86, -2.42, 9.24, 1.62, 2.96, 0x70462b);
    k.box(x, 1.67, -2.42, 9.44, 0.12, 3.12, 0xc29863);
    k.block(x, -2.42, 9.4, 3.08);
    k.footprints.push([x, -2.42, 9.4, 3.08]);
    for (let j = -12; j <= 12; j++)
      k.box(x + j * 0.365, 0.89, -0.92, 0.318, 1.4, 0.09, j % 3 ? 0xa97441 : 0x96633c);
    for (let j = -1; j <= 1; j++) {
      const u = x + j * 3;
      for (const s of [-1, 1]) {
        k.box(u + s * 1.42, 1.94, -2.4, 0.078, 0.54, 2.7, 0xd4aa7b);
        k.box(u, 1.88, -2.4 + s * 1.32, 2.85, 0.37, 0.084, 0xbd8551);
      }
      k.sign(
        u,
        1.49,
        -0.77,
        1.54,
        0.63,
        [
          ['红富士', '脐橙', '蜜柚'],
          ['油麦菜', '生菜', '小青菜'],
          ['金盏花', '月季', '洋甘菊'],
        ][i][j + 1],
        '今日鲜选',
        '#25443b',
      );
      for (let t = 0; t < 25; t++) {
        const dx = u + ((t % 5) - 2) * 0.51,
          z = -2.4 + (Math.floor(t / 5) - 2) * 0.48;
        if (i === 0)
          fruit.push([dx, 1.97 + 0.12 * Math.cos(t * 2.1) ** 2, z, j === 0 ? b : j < 0 ? a : 0xe2c44b]);
        else {
          k.bushes.push([dx, 1.77, z, 0.39, i === 1 ? 0.71 : 1.05, 0.38, t % 2 ? 0x43662a : 0x699340]);
          if (i === 2)
            fruit.push([dx, 2.55 + 0.23 * Math.cos(t * 3.49), z, j === 1 ? cream : j === 0 ? b : a]);
        }
      }
    }
    k.shelf(x, -7.4, 8.31, i === 0 ? 2 : 1);
    k.block(x, -7.1, 8.4, 0.8);
  }
  const apples = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshStandardMaterial({ roughness: 0.49 }),
    fruit.length,
  );
  fruit.forEach(([x, y, z, c], i) => {
    const r = i < 75 ? 0.249 : 0.157;
    apples.setMatrixAt(i, new T.Matrix4().makeScale(r, r * (1 + 0.1 * Math.sin(i)), r).setPosition(x, y, z));
    apples.setColorAt(i, new T.Color(c).multiplyScalar(0.68 + 0.4 * Math.sin(i * 8) ** 2));
  });
  apples.castShadow = apples.receiveShadow = true;
  k.group.add(apples);
  k.sign(0, 6.86, 8.32, 10.19, 1.83, '河畔集市', 'RIVERSIDE    /    MARKET', '#1c4843');
  k.finish();
  const hud = document.createElement('div');
  hud.id = 'errand';
  hud.hidden = true;
  document.body.append(hud);
  let bag = 0;
  try {
    bag = Number(localStorage.getItem('riverside-basket')) & 15;
  } catch {}
  function at(p: T.Vector3, h: number) {
    if (h === 6 && Math.hypot(p.x - 30.4, p.z - 205) < 4.12) return 3;
    if (h === 0 && p.z >= 209 && p.z < 213) return centers.findIndex((x) => Math.abs(x - p.x) < 4.77);
    return -1;
  }
  function action(p: T.Vector3, h: number) {
    const i = at(p, h);
    if (i < 0 || bag === 15) return '';
    if (i === 3) return bag === 7 ? '摆好晚餐和鲜花' : '';
    return bag & (1 << i) ? '' : '带上' + stalls[i][1];
  }
  return {
    action,
    use(p: T.Vector3, h: number) {
      if (!action(p, h)) return false;
      bag |= 1 << at(p, h);
      try {
        localStorage.setItem('riverside-basket', String(bag));
      } catch {}
      return true;
    },
    tick(p: T.Vector3, table: T.Group) {
      k.group.visible = p.distanceToSquared(k.group.position) < 114 ** 2;
      table.visible = bag === 15;
      const inside = Math.abs(p.x + 23) < 17.9 && Math.abs(p.z - 210) < 10;
      const home = p.y >= 6 && p.z > 197 && p.z < 212 && p.x > 18 && p.x < 40;
      hud.hidden = !(inside || (home && bag > 0));
      if (hud.hidden) return;
      const msg =
        bag === 15
          ? '晚餐已备好 · 鲜花已插瓶'
          : bag === 7
            ? '回梧桐苑二楼餐桌摆晚餐'
            : '晚餐清单　' + stalls.map((s, i) => (bag & (1 << i) ? '✓' : '○') + s[1]).join('　');
      if (msg !== hud.textContent) hud.textContent = msg;
    },
  };
}
