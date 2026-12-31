import { gallery } from './gallery';
import { classroomDetails } from './studio';
import { roomWindows, type Bay } from './windows';
import { classroomLight, dusk, windowSpill, fixture, lightPools } from './daylight';
import { storefront, windowDetail, serviceLane } from './streetlife';
import { mainHall, portico, plaster } from './facades';
import { blocks, bushes, pots, hedge, contacts, type Patch } from './landscape';
import * as T from 'three';
import {
  windowLight,
  bakeFloor,
  furniture,
  masonryMaterial,
  oakMaterial,
  reflect,
  type Footprint,
} from './finishes';
import { MAIN, LIB, GYM, CAF, ADMIN, DORM, LAB } from './config';
import { addCollider } from './collision';
import { masonry, stoneGeometry } from './surfaces';

const iron = 0x26363e,
  oak = 0x996341,
  ash = 0xd8b386,
  stone = 0xdcd7c9,
  ivory = 0xf5f0df,
  bronze = 0xb78c55,
  teal = 0x215451;
const goods = [0xa7573a, 0xe8b751, 0x608082, 0xe1c6a0, 0x284359, 0x8d3831, 0x637444];
const foliage = new T.IcosahedronGeometry(1, 1);
const cube = new T.BoxGeometry(),
  mat = plaster(),
  classMat = classroomLight(plaster()),
  shopMat = plaster();
shopMat.emissive.set(0xffbc75);
shopMat.emissiveIntensity = 0;
const glazing = new T.MeshStandardMaterial({
  color: 0x8bb3c2,
  roughness: 0.18,
  metalness: 0.13,
  opacity: 0.32,
  transparent: true,
  depthWrite: false,
});
reflect(glazing);
const lamp = new T.MeshBasicMaterial({ color: 0xffefd6 });
type Box = [number, number, number, number, number, number, number];
function instances(
  root: T.Object3D,
  parts: Box[],
  material: T.Material = mat,
  geometry: T.BufferGeometry = cube,
) {
  if (!parts.length) return;
  const m = new T.InstancedMesh(geometry, material, parts.length);
  const transform = new T.Matrix4();
  parts.forEach(([x, y, z, w, h, d, col], i) => {
    m.setMatrixAt(i, transform.makeScale(w, h, d).setPosition(x, y, z));
    m.setColorAt(i, new T.Color(col));
  });
  m.castShadow = m.receiveShadow = material === mat || material === classMat || material === shopMat;
  root.add(m);
  if (parts.length > 95) blocks(root, m);
}
export class Kit {
  group = new T.Group();
  finishType: 'regular' | 'school' | 'shop' = 'regular';
  leaves: Box[] = [];
  bushes: number[][] = [];
  planters: number[][] = [];
  patches: Patch[] = [];
  ground?: T.Mesh<T.PlaneGeometry, T.MeshStandardMaterial>;
  footprints: Footprint[] = [];
  solid: Box[] = [];
  bays: Bay[] = [];
  glass: Box[] = [];
  lit: Box[] = [];
  constructor(
    parent: T.Object3D,
    x: number,
    z: number,
    public angle = 0,
  ) {
    this.group.rotation.y = angle;
    this.group.position.set(x, 0, z);
    parent.add(this.group);
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: number) {
    this.solid.push([x, y, z, w, h, d, c]);
  }
  pane(x: number, y: number, z: number, w: number, h: number, d = 0.042) {
    this.glass.push([x, y, z, w, h, d, 0xffffff]);
  }
  light(x: number, y: number, z: number, w: number, d: number) {
    this.lit.push([x, y, z, w, 0.045, d, 0xffffff]);
  }
  finish() {
    if (this.ground) bakeFloor(this.ground, this.footprints);
    roomWindows(this.group, this.bays);
    pots(this.group, this.planters);
    bushes(this.group, this.bushes);
    contacts(this.group, this.patches);
    instances(this.group, this.leaves, mat, foliage);
    instances(
      this.group,
      this.solid,
      this.finishType === 'school' ? classMat : this.finishType === 'shop' ? shopMat : mat,
    );
    instances(this.group, this.glass, glazing);
    instances(this.group, this.lit, lamp);
  }
  block(x: number, z: number, w: number, d: number, height = 10) {
    const ca = Math.cos(this.angle),
      sa = Math.sin(this.angle);
    const X = this.group.position.x + x * ca + z * sa,
      Z = this.group.position.z + z * ca - x * sa;
    const hw = (Math.abs(w * ca) + Math.abs(d * sa)) / 2,
      hd = (Math.abs(d * ca) + Math.abs(w * sa)) / 2;
    addCollider(X - hw, X + hw, Z - hd, Z + hd, height);
  }
  sign(x: number, y: number, z: number, w: number, h: number, title: string, sub: string, bg: string) {
    const cv = document.createElement('canvas');
    cv.width = 768;
    cv.height = 192;
    const c = cv.getContext('2d')!;
    c.fillStyle = bg;
    c.fillRect(0, 0, 768, 192);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#fff4d8';
    c.font = '600 85px sans-serif';
    c.fillText(title, 384, 73, 710);
    c.fillStyle = '#f1cc90';
    c.font = 'bold 29px sans-serif';
    c.fillText(sub, 384, 151, 695);
    const tex = new T.CanvasTexture(cv);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, toneMapped: false }));
    m.position.set(x, y, z);
    this.group.add(m);
    this.box(x, y, z - 0.09, w + 0.1, h + 0.1, 0.15, iron);
  }
  // Shop fittings are placed relative to the door, with a clear central aisle.
  shelf(x: number, z: number, w: number, kind: number) {
    this.box(x, 1.68, z, w, 3.32, 0.1, oak);
    for (const s of [-1, 1]) this.box(x + s * (w / 2 - 0.05), 1.68, z + 0.26, 0.1, 3.35, 0.64, ash);
    for (let i = 0; i < 5; i++) {
      const y = 0.34 + i * 0.62;
      this.box(x, y, z + 0.28, w, 0.075, 0.66, ash);
      const n = Math.floor((w - 0.25) / (kind === 0 ? 0.19 : 0.46));
      for (let j = 0; j < n; j++) {
        const a = x + ((j - (n - 1) / 2) * (w - 0.26)) / n;
        const b = kind === 0 ? 0.4 + 0.13 * Math.sin(i * 7 + j) : 0.34;
        const tint = goods[(i * 3 + Math.floor(j / 3) + kind) % goods.length];
        this.box(
          a,
          y + b / 2 + 0.04,
          z + 0.32,
          ((w - 0.26) / n) * 0.91,
          b,
          0.42,
          kind === 2 ? 0xe5a357 : tint,
        );
        this.box(a, y + 0.15, z + 0.536, ((w - 0.26) / n) * 0.7, 0.054, 0.012, ivory);
      }
    }
  }
  table(x: number, z: number, w: number, d: number, y = 1.56) {
    this.footprints.push([x, z, w, d]);
    this.box(x, y, z, w, 0.13, d, ash);
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        this.box(x + s * (w / 2 - 0.12), y / 2, z + t * (d / 2 - 0.12), 0.085, y, 0.085, iron);
  }
  seat(x: number, z: number, side: number) {
    this.box(x, 0.88, z, 1.03, 0.14, 0.9, oak);
    this.box(x, 1.38, z + side * 0.41, 1.02, 0.92, 0.1, 0x557675);
    for (const s of [-1, 1])
      for (const t of [-1, 1]) this.box(x + s * 0.39, 0.44, z + t * 0.33, 0.068, 0.85, 0.068, iron);
  }
  pot(x: number, z: number, y = 0) {
    this.planters.push([x, y, z]);
  }
}

function wallPrint(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  yaw: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = Math.round((768 * h) / w);
  const ctx = c.getContext('2d')!;
  draw(ctx);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const frame = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshStandardMaterial({ map: tex, roughness: 0.84 }),
  );
  frame.position.set(x, y, z);
  frame.rotation.y = yaw;
  k.group.add(frame);
}

function bistroInterior(k: Kit) {
  for (const s of [-1, 1]) {
    k.box(s * 6.89, 1.1, 0, 0.13, 2.2, 15.45, 0x27443e);
    k.box(s * 6.78, 2.2, 0, 0.32, 0.14, 15.45, oak);
    k.box(s * 6.8, 0.22, 0, 0.21, 0.29, 15.45, 0x392e28);
    for (let i = -7; i <= 7; i++) k.box(s * 6.79, 1.2, i, 0.085, 1.91, 0.085, 0x456154);
    for (let i = 0; i < 3; i++) {
      const z = 3.46 - i * 3.85;
      k.box(s * 6.86, 3.86, z, 0.19, 2.67, 2.12, 0x442e22);
      wallPrint(k, s * 6.74, 3.86, z, 1.96, 2.52, (-s * Math.PI) / 2, (c) => {
        c.fillStyle = '#ffefcf';
        c.fillRect(0, 0, 768, 988);
        c.fillStyle = ['#c2673c', '#35615b', '#e6aa4b'][i];
        c.beginPath();
        c.arc(384, 403, 288, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#f7deac';
        c.beginPath();
        c.arc(386, 439, 169, 0, Math.PI);
        c.fill();
        c.strokeStyle = c.fillStyle;
        c.lineWidth = 26;
        c.beginPath();
        c.arc(552, 491, 50, -1.65, 1.82);
        c.stroke();
        for (let t = -1; t < 2; t++) {
          const x = 380 + t * 73;
          c.beginPath();
          c.moveTo(x, 386);
          c.bezierCurveTo(x + 67, 337, x - 49, 285, x + 7, 230);
          c.stroke();
        }
        c.fillStyle = '#293b36';
        c.font = 'bold 77px serif';
        c.textAlign = 'center';
        c.fillText(['ESPRESSO', 'FLAT WHITE', 'MOCHA'][i], 384, 836);
        c.font = '32px sans-serif';
        c.fillText('W U T O N G    /    C O F F E E', 384, 906);
      });
    }
  }
}
const pendant = new T.LatheGeometry(
  [
    [0.045, 0.44],
    [0.11, 0.44],
    [0.115, 0.31],
    [0.21, 0.29],
    [0.42, 0.14],
    [0.51, 0.012],
    [0.51, -0.045],
    [0.48, -0.045],
    [0.46, 0.01],
    [0.34, 0.14],
    [0.09, 0.22],
  ].map(([x, y]) => new T.Vector2(x, y)),
  24,
);
const enamel = reflect(
  new T.MeshStandardMaterial({ color: 0x224941, roughness: 0.31, metalness: 0.34, side: T.DoubleSide }),
);
const diffuser = new T.CylinderGeometry(0.44, 0.44, 0.039, 24);

export const visits: Record<string, [string, number, number, number, number?]> = {
  club: ['狐狐小屋', 21.02, 214.43, Math.PI / 2, 6],
  home: ['梧桐苑 · 卧室', 9.75, 202.65, -2.27, 6],
  living: ['客厅', 26.14, 210.09, 0.47, 6],
  kitchen: ['厨房与餐桌', 27.68, 207.91, -0.72, 6],
  bath: ['洗手间', 34.89, 209.92, -0.51, 6],
  market: ['河畔集市', -37.12, 215.68, -0.91],
  quay: ['滨河步道', -14, 225.47, -2.42],
  bridge: ['木桥', 0, 232, Math.PI],
  boulevard: ['东环街区', 112.39, 66, -0.81],
  gallery: ['东街美术馆', 116.21, 62, -Math.PI / 2],
  garden: ['小区花园', 24, 182, Math.PI],
  yard: ['梧桐苑 · 门厅', 23.8, 191.6, Math.PI],
  lane: ['梧桐里', 25.4, 157, 0],
  stairs: ['教学楼东梯', 21.4, -16, 0],
  studio: ['美术教室', -12, -26, 0, 14],
  desk: ['窗边书桌', 13, 202.05, 0, 6],
  traffic: ['南门接送区', -20, 129.35, 0],
  court: ['庭院踢球', 31, 192, 0],
  campus: ['校园广场', 2, 55, 0],
  school: ['教学楼', 3.4, -9, 0.2],
  library: ['图书馆', -58, -24, 0],
  lunch: ['学生食堂', -55, 73, 0],
  lab: ['实验楼', -58, 15, 0],
  gym: ['体育馆', 60, -20, 0],
  dorm: ['宿舍', 40, 71, 0],
  office: ['行政楼', -10, 86, 0],
  street: ['南门商业街', -12, 129.9, 2.44],
  west: ['西门生活街', -110.8, 83, 1.16],
  books: ['街角书店', -16, 129, Math.PI],
  assembly: ['升旗广场', 0, 10, 0],
  cafe: ['梧桐咖啡', 16, 129, Math.PI],
  lesson: ['二楼课堂', 8.5, -25.9, 0, 7],
  study: ['一楼教室', 0, -20, 0],
  bookstore: ['书店内', -16, 136, Math.PI],
  coffee: ['咖啡馆内', 16, 136, Math.PI + 0.22],
  lobby: ['南街公寓', 0, 129, Math.PI],
};
export const shops: {x:number; z:number; a:number; kind:number; name:string}[]=[];
export const spaces: { x: number; z: number; hw: number; hd: number; top: number; bedroom?: T.Group }[] = [];
export function architecture(scene: T.Scene, towers: any[]) {
  let updateClock: (hour: number) => void;
  const doors: { x: number; z: number; angle: number; half: number; panels: T.Group[]; open: number }[] = [];
  const zones: { group: T.Group; range: number }[] = [];
  const tile = masonry(),
    brick = masonryMaterial();
  const daylit: T.MeshStandardMaterial[] = [];
  const details: ReturnType<typeof furniture>[] = [];
  function fit(k: Kit, type: 'classroom' | 'bistro') {
    const proxy = new Kit(k.group, 0, 0);
    const points: number[][] = [];
    details.push(furniture(k.group, proxy.group, type, points));
    return { proxy, points };
  }
  function zone(k: Kit, range = 64) {
    k.finish();
    zones.push({ group: k.group, range });
  }
  function space(x: number, z: number, w: number, d: number, top: number) {
    spaces.push({ x, z, hw: w / 2, hd: d / 2, top });
  }
  function entrance(k: Kit, z: number, width: number, height = 4.28) {
    const half = width / 2,
      panels = [];
    for (const s of [-1, 1]) {
      k.box(s * (half + 0.095), height / 2, z, 0.19, height, 0.38, iron);
      const leaf = new Kit(k.group, (s * half) / 2, z + 0.18);
      for (const t of [-1, 1]) leaf.box(t * (half / 2 - 0.059), height / 2, 0, 0.118, height, 0.135, iron);
      for (const [y, h] of [
        [0.17, 0.34],
        [height - 0.09, 0.18],
        [1.2, 0.084],
      ])
        leaf.box(0, y, 0, half, h, 0.14, iron);
      leaf.pane(0, height / 2, 0, half - 0.17, height - 0.16);
      leaf.box(0, 2.4, 0, half - 0.15, 0.078, 0.066, 0xe0d6bd);
      for (const t of [-1, 1]) {
        leaf.box(-s * (half / 2 - 0.28), 1.97, t * 0.155, 0.058, 1.12, 0.068, bronze);
        for (const y of [1.47, 2.47])
          leaf.box(-s * (half / 2 - 0.28), y, t * 0.092, 0.06, 0.06, 0.15, bronze);
      }
      for (let j = -4; j <= 4; j++) leaf.box(j * half * 0.09, 2.29, 0, 0.056, 0.054, 0.076, 0xffffff);
      leaf.box(0, 0.32, 0.083, half - 0.28, 0.045, 0.04, bronze);
      leaf.finish();
      panels.push(leaf.group);
    }
    for (const side of [-1, 1]) {
      k.box(side * (half + 0.16), height * 0.5, z + 0.22, 0.087, height, 0.08, bronze);
      k.box(0, 0.11, z + side * 0.12, width, 0.04, 0.055, iron);
    }
    k.box(0, height + 0.075, z, width + 0.55, 0.25, 0.47, iron);
    k.box(0, height + 0.06, z + 0.27, 0.55, 0.14, 0.12, 0x141f25);
    k.box(0, 0.04, z - 0.72, width, 0.035, 1.42, 0x474947);
    for (let i = -4; i <= 4; i++) k.box((i * width) / 10, 0.062, z - 0.72, 0.024, 0.01, 1.37, 0x7e817c);
    doors.push({
      x: k.group.position.x + Math.sin(k.angle) * z,
      z: k.group.position.z + Math.cos(k.angle) * z,
      angle: k.angle,
      half,
      panels,
      open: 0,
    });
  }
  function floor(k: Kit, w: number, d: number, y: number, wood = false) {
    const tex = tile.clone();
    tex.repeat.set(w / (wood ? 8 : 6), d / (wood ? 2 : 6));
    const plane = new T.Mesh(
      new T.PlaneGeometry(w - 0.68, d - 0.68),
      wood ? oakMaterial(w, d) : new T.MeshStandardMaterial({ map: tex, color: 0xe6e5dc, roughness: 0.68 }),
    );
    if (d > 7) k.ground = plane;
    if (w === MAIN.w) classroomLight(plane.material);
    if (w === 14.6) {
      windowLight(plane);
      daylit.push(plane.material);
    }
    plane.position.y = y;
    plane.rotation.x = -Math.PI / 2;
    plane.receiveShadow = true;
    k.group.add(plane);
  }
  function ceiling(k: Kit, w: number, d: number, h: number) {
    k.box(0, h, 0, w - 0.48, 0.12, d - 0.48, ivory);
    for (let x = -w / 2 + 1; x < w / 2 - 0.5; x += 2) k.box(x, h - 0.075, 0, 0.035, 0.035, d - 0.7, 0x9c9f98);
    for (let z = -d / 2 + 1; z < d / 2 - 0.5; z += 2) k.box(0, h - 0.075, z, w - 0.7, 0.035, 0.035, 0x9c9f98);
    const n = Math.max(2, Math.round(w / 6));
    for (let j = 0; j < n; j++)
      for (let z = -d / 2 + 3; z < d / 2 - 1; z += 5) {
        const x = ((j + 0.5) * w) / n - w / 2;
        k.box(x, h - 0.15, z, 2.84, 0.13, 0.64, iron);
        k.light(x, h - 0.23, z, 2.69, 0.51);
      }
  }
  function wall(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number) {
    const m = new T.Mesh(stoneGeometry(w, h, d), brick);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    k.group.add(m);
  }
  const buildings: [typeof LIB, number, string, string, number][] = [
    [MAIN, 6, '明德楼', '01    /    CLASSROOMS', 6.78],
    [LIB, 6, '图书馆', '02    /    LIBRARY', 6.2],
    [CAF, 12, '学生食堂', '03    /    DINING HALL', 5.89],
    [LAB, 4, '科学楼', '04    /    SCIENCE', 6.2],
    [GYM, 6, '体育馆', '05    /    SPORTS HALL', 9.75],
    [DORM, 4, '宿舍', '06    /    DORMITORY', 6.2],
    [ADMIN, 4, '行政楼', '07    /    STUDENT SERVICES', 6.2],
  ];
  for (const [b, width, title, sub, h] of buildings) {
    const { cx, cz, w, d } = b,
      z = d / 2;
    space(cx, cz, w, d, h);
    const k = new Kit(scene, cx, cz);
    entrance(k, z, width, b === MAIN ? 5.2 : 4.35);
    if (b === MAIN) updateClock = mainHall(k);
    else portico(k, w, z, width);
    const level = b === MAIN ? 6.81 : 5.45;
    k.sign(
      0,
      level,
      z + (b === MAIN ? 3.38 : 0.46),
      b === MAIN ? 10.08 : 5.9,
      b === MAIN ? 1.54 : 1.02,
      title,
      sub,
      '#193a42',
    );
    for (const side of [-1, 1]) {
      k.box(side * (width / 2 + 0.63), 2.24, z + 0.23, 0.49, 4.48, 0.56, stone);
      k.pot(side * (width / 2 + 1.62), z + 0.96);
      k.light((side * width) / 3, b === MAIN ? 5.44 : 4.39, z + 1.14, 1.1, 0.25);
    }
    // Deep reveals over the solid upper brickwork.
    const roof = b === DORM ? 28 : b === LAB ? 21 : b === LIB || b === ADMIN ? 14 : 0;
    for (let y = 7.95; y + 1.6 < roof; y += 5) {
      for (const side of [-1, 1]) {
        for (let j = 0; j < Math.floor(d / 5); j++) {
          const zz = d * ((j + 0.5) / Math.floor(d / 5) - 0.5);
          k.box((side * w) / 2, y, zz, 0.22, 3, 3.4, iron);
          k.bays.push([side * (w / 2 + 0.125), y, zz, 3.18, 2.76, (side * Math.PI) / 2]);
          k.box(side * (w / 2 + 0.18), y, zz, 0.12, 2.79, 0.11, ivory);
          k.box(side * (w / 2 + 0.19), y + 0.7, zz, 0.13, 0.09, 3.25, ivory);
          k.box(side * (w / 2 + 0.21), y - 1.52, zz, 0.61, 0.18, 3.7, stone);
        }
        if (y < 10) continue;
        for (let j = 0; j < Math.floor(w / 5); j++) {
          const xx = w * ((j + 0.5) / Math.floor(w / 5) - 0.5);
          k.box(xx, y, side * z, 3.46, 3, 0.22, iron);
          k.bays.push([xx, y, side * (z + 0.125), 3.24, 2.78, side < 0 ? Math.PI : 0]);
          k.box(xx, y, side * (z + 0.18), 0.12, 2.78, 0.12, ivory);
          k.box(xx, y + 0.7, side * (z + 0.19), 3.25, 0.09, 0.13, ivory);
          k.box(xx, y - 1.52, side * (z + 0.21), 3.74, 0.18, 0.61, stone);
        }
      }
    }
    k.finish();
    const r = new Kit(scene, cx, cz);
    if (b === MAIN) r.finishType = 'school';
    ceiling(r, w, d, h);
    if (b !== GYM) floor(r, w, d, 0.062, b === LIB || b === DORM);
    for (const side of [-1, 1]) {
      r.box(side * (w / 2 - 0.49), 1.02, 0, 0.14, 1.44, d - 0.85, b === MAIN ? 0x627b73 : 0xb29b80);
      r.box(side * (w / 2 - 0.49), 1.76, 0, 0.19, 0.09, d - 0.85, oak);
      r.box(side * (w / 2 - 0.49), 0.43, 0, 0.19, 0.16, d - 0.85, iron);
    }
    if (b === MAIN) {
      for (const side of [-1, 1]) {
        for (let j = 0; j < 6; j++) {
          const zz = -10 + j * 4;
          for (let n = 0; n < 5 + ((j * 5) % 4); n++)
            r.box(side * 18.56, 5.24 - 0.122 * n, zz, 0.234, 0.074, 3.51, 0xe0d6be);
          for (const off of [-1.46, 1.46]) r.box(side * 18.46, 4.63, zz + off, 0.043, 1.68, 0.026, 0x716254);
          r.box(side * 18.46, 1.91, zz, 0.54, 0.11, 3.97, 0xa8896a);
        }
        for (let j = 0; j < 4; j++) {
          const x = side * 13.4,
            zz = -4.3 + j * 3.55;
          r.patches.push([x, 0.078, zz + 0.46, 5.33, 3.86]);
          for (const t of [-1, 1]) {
            const u = x + t * 0.81;
            r.box(u, 1.99, zz, 0.51, 0.017, 0.17, ivory);
            r.box(u + 0.54, 1.88, zz, 0.061, 0.065, 0.68, 0xc69643);
            r.box(u + 0.54, 1.88, zz + 0.36, 0.068, 0.072, 0.09, 0xa86757);
          }
        }
      }
      for (const [x, zz] of [
        [0, 7],
        [-5, 6],
        [5, 6],
        [-9, 3],
        [9, 3],
        [-5, 2],
        [5, 2],
        [-9, -1],
        [9, -1],
      ])
        r.patches.push([x, 0.076, zz + 0.37, 4, 3.7]);
      wallPrint(r, 0, 3.86, -z + 0.85, 10, 2.94, 0, (c) => {
        c.fillStyle = '#1c4139';
        c.fillRect(0, 0, 768, 226);
        c.fillStyle = '#f5ebc9';
        c.font = 'bold 31px serif';
        c.fillText('江 南', 318, 49);
        c.font = '23px serif';
        c.fillText('江南可采莲，莲叶何田田。', 213, 103);
        c.fillText('鱼戏莲叶间。', 282, 150);
        c.strokeStyle = '#abcda4';
        c.lineWidth = 2;
        for (const x of [118, 626]) {
          c.beginPath();
          c.ellipse(x, 126, 56, 17, 0.12, 0, 2 * Math.PI);
          c.stroke();
          c.beginPath();
          c.moveTo(x, 126);
          c.lineTo(x - 11, 206);
          c.stroke();
        }
      });
      classroomDetails(r);
      const { proxy, points } = fit(r, 'classroom');
      for (const [x, z] of [
        [0, 7],
        [-5, 6],
        [5, 6],
        [-9, 3],
        [9, 3],
        [-5, 2],
        [5, 2],
        [-9, -1],
        [9, -1],
      ])
        r.footprints.push([x, z, 2.6, 2.1]);
      for (const side of [-1, 1]) {
        for (let j = 0; j < 4; j++) {
          const x = side * (3.5 + j * 4.18);
          r.box(x, 4.21, -z + 0.54, 3.82, 3.25, 0.12, 0x315b51);
          r.box(x, 2.59, -z + 0.69, 3.95, 0.12, 0.27, oak);
          if (j > 1)
            r.sign(
              x,
              4.36,
              -z + 0.66,
              3.44,
              1.12,
              j === 2 ? '本周值日' : '读书角',
              j === 2 ? 'MON   TUE   WED   THU   FRI' : 'READ  ·  SHARE',
              '#356556',
            );
        }
        for (let i = 0; i < 4; i++) {
          const x = side * 13.4,
            zz = -4.3 + i * 3.55;
          points.push([x, zz]);
          r.footprints.push([x, zz + 0.48, 3.34, 2.57]);
          proxy.table(x, zz, 3.34, 1.4, 1.78);
          r.block(x, zz, 3.3, 1.38);
          for (const t of [-1, 1]) {
            proxy.seat(x + t * 0.81, zz + 1.14, 1);
            proxy.box(x + t * 0.81, 1.89, zz, 1, 0.08, 0.75, goods[(i + 3) % 7]);
            proxy.box(x + t * 0.81, 1.94, zz, 0.91, 0.025, 0.67, ivory);
          }
        }
      }
      proxy.finish();
      r.sign(0, 5.91, -z + 0.73, 7.3, 0.83, '好 奇  ·  求 真  ·  互 助', 'LEARN   TOGETHER', '#264742');
    } else if (b === LIB) {
      r.sign(0, 4.38, -z + 0.58, 5, 1, '阅览室', 'QUIET   PLEASE', '#344b45');
      for (const side of [-1, 1]) {
        r.table(side * 5, 5, 5, 1.6, 1.75);
        r.block(side * 5, 5, 5, 1.6);
        for (const s of [-1, 1]) {
          r.seat(side * 5 + s * 1.3, 6.22, 1);
          r.box(side * 5 + s * 1.3, 1.85, 5, 1.13, 0.07, 0.68, ivory);
        }
        r.box(side * 5, 2.2, 5, 0.09, 0.87, 0.1, bronze);
        r.box(side * 5, 2.68, 5, 1.37, 0.29, 0.49, teal);
      }
    } else if (b === LAB) {
      r.sign(0, 4.61, -z + 0.56, 6, 1.2, '科学探索室', 'OBSERVE   ·   EXPERIMENT', '#224d61');
      for (const side of [-1, 1]) {
        r.shelf(side * 5, -z + 0.64, 5, 1);
        r.table(side * 5, 1, 4.6, 1.7, 1.82);
        r.block(side * 5, 1, 4.6, 1.7);
        for (let j = 0; j < 4; j++) {
          const x = side * 5 - 1.5 + j;
          r.box(x, 2.2, 1, 0.44, 0.58, 0.42, [0x73a2ae, 0x316381, 0xd69256, 0x758876][j]);
          r.box(x, 2.56, 1, 0.2, 0.19, 0.18, ivory);
        }
      }
    } else if (b === CAF) {
      for (let j = 0; j < 3; j++)
        r.sign(
          (j - 1) * 6,
          4.48,
          -z + 1.85,
          5.67,
          1.12,
          ['面食', '家常菜', '水果 · 牛奶'][j],
          ['01   NOODLES', '02   HOT MEALS', '03   FRESH'][j],
          '#21504c',
        );
      for (const s of [-1, 1])
        for (const zz of [-3, 1, 5]) {
          r.table(s * 8, zz, 4.48, 1.55, 1.66);
          r.block(s * 8, zz, 4.48, 1.55);
          for (const t of [-1, 1]) for (const v of [-1, 1]) r.seat(s * 8 + v, zz + t * 1.26, t);
        }
    } else if (b === DORM) {
      for (const side of [-1, 1])
        for (let i = 0; i < 6; i++) {
          const x = side * (4 + i * 1.27);
          r.box(x, 2, -z + 1, 1.22, 3.68, 1.11, i % 2 ? 0x82968f : 0x657d80);
          r.box(x + 0.4, 2, -z + 1.6, 0.06, 0.46, 0.08, iron);
          for (let n = 0; n < 3; n++) r.box(x, 3.2 + n * 0.11, -z + 1.57, 0.62, 0.04, 0.04, iron);
        }
    } else if (b === ADMIN) {
      r.sign(0, 3.95, -z + 0.56, 6.9, 1.4, '学生服务中心', 'INFORMATION   DESK', '#303f51');
      for (const side of [-1, 1]) {
        r.shelf(5 * side, -z + 0.64, 4, 1);
        r.pot(4 * side, 1, 0.33);
      }
      r.box(0, 1.1, 0, 5, 1.61, 1.65, oak);
      r.block(0, 0, 5, 1.65);
      r.box(0, 1.94, 0, 5.32, 0.12, 1.82, ivory);
      r.box(-1, 2.53, 0, 1.45, 0.91, 0.16, iron);
      r.box(-1, 2.21, 0, 0.18, 0.69, 0.15, iron);
    } else {
      r.sign(0, 6.76, -z + 0.64, 7, 2.4, '08    :    12', 'HOME          GUEST', '#182732');
      for (const side of [-1, 1])
        for (let row = 0; row < 3; row++)
          r.box(
            side * (w / 2 - 1 - row * 1.35),
            1.98 - row * 0.55,
            0,
            1.34,
            3.28 - row * 1.1,
            19,
            row % 2 ? 0x346387 : 0xb98143,
          );
    }
    zone(r, 46);
  }
  // Shopfront coordinate system: +Z points from the interior toward the pavement.
  const storefronts: [number, number, number, string, string, string, number][] = [
    [-73, 142, Math.PI, '远山户外', 'TRAIL   /   SPORT', '#344f44', 1],
    [-32, 142, Math.PI, '南风面包房', 'SOUTH WIND   ·   BAKERY', '#8f422c', 2],
    [-16, 142, Math.PI, '街角书店', 'PAPER   &   INK', '#234840', 0],
    [16, 142, Math.PI, '梧桐咖啡', 'WUTONG   COFFEE', '#613f2b', 3],
    [35, 142, Math.PI, '拾光文具', 'PENCILS   &   PAPER', '#27506b', 1],
    [73, 142, Math.PI, '花间集', 'GARDEN   /   STUDIO', '#476342', 4],
    [122, -78, -Math.PI / 2, '东街园艺', 'GREENHOUSE', '#3d5541', 4],
    [122, -62, -Math.PI / 2, '晨间食堂', 'BREAKFAST', '#77452a', 3],
    [122, -46, -Math.PI / 2, '良品杂货', 'GENERAL STORE', '#3c5868', 1],
    [122, -30, -Math.PI / 2, '松风书社', 'SONGFENG BOOKS', '#2e5144', 0],
    [122, 30, -Math.PI / 2, '小麦工坊', 'BAKEHOUSE', '#916037', 2],
    [122, 46, -Math.PI / 2, '白鹭花铺', 'EGRET FLORAL', '#69414e', 4],
    [122, 62, -Math.PI / 2, '东街美术馆', 'EAST GALLERY', '#244151', 1],
    [122, 78, -Math.PI / 2, '北岸咖啡', 'NORTH COFFEE', '#4e332b', 3],
    ...(['知味面馆', '河畔书局', '清晨便利', '榆树花房', '白露茶社', '小满烘焙'].map((name, i) => [
      -122,
      26 + i * 15,
      Math.PI / 2,
      name,
      ['NOODLE HOUSE', 'RIVER BOOKS', 'MARKET', 'FLORIST', 'TEA ROOM', 'BAKERY'][i],
      ['#733522', '#294960', '#345546', '#4b6041', '#465348', '#975027'][i],
      [3, 0, 1, 4, 3, 2][i],
    ]) as [number, number, number, string, string, string, number][]),
  ];
  const spill = windowSpill(
    scene,
    storefronts.map(([x, z, a]) => [x, z, a]),
  );
  function upper(
    k: Kit,
    w: number,
    d: number,
    base: number,
    count: number,
    storey: number,
    index: number,
    occupied: boolean,
  ) {
    const tint = [0xc7b69e, 0xdbd6c8, 0xa89b87, 0xbab7aa][index % 4];
    for (let n = 0; n < count; n++) {
      const y = base + n * storey;
      k.box(0, y + 0.12, 0, w + 0.35, 0.24, d + 0.35, 0xb7b4ac);
      if (!occupied) k.box(0, y + storey / 2, 0, w - 0.35, storey - 0.09, d - 0.35, tint);
      else {
        for (const s of [-1, 1]) {
          k.box(s * (w / 2 - 0.14), y + storey / 2, 0, 0.28, storey, d, tint);
          k.box(0, y + 0.8, s * (d / 2 - 0.1), w, 1.6, 0.24, tint);
          k.box(0, y + storey - 0.31, s * (d / 2 - 0.1), w, 0.62, 0.24, tint);
          k.pane(0, y + storey / 2 + 0.47, s * (d / 2 - 0.12), w, storey - 2.2);
          for (let i = -3; i <= 3; i++)
            k.box((w * i) / 6, y + storey / 2, (s * d) / 2, 0.16, storey, 0.25, iron);
        }
        k.box(0, y + storey - 0.08, 0, w, 0.16, d, stone);
        k.light(0, y + storey - 0.18, 0, 2.6, 0.52);
        k.box(-w / 2 + 1.1, y + 0.6, -1, 1.72, 1.12, 4.7, oak);
        k.box(-w / 2 + 1.1, y + 1.22, -1, 1.69, 0.24, 4.62, index % 2 ? 0x527d7c : ash);
        k.box(-w / 2 + 0.5, y + 1.61, -1, 0.46, 1.12, 4.64, 0x476364);
        k.box(w / 2 - 1, y + 0.88, 0, 1.4, 1.64, 4.8, oak);
        k.box(w / 2 - 1, y + 1.72, 0, 1.48, 0.12, 4.89, ivory);
        k.box(w / 2 - 0.64, y + 2.4, 0, 0.14, 1.05, 1.73, iron);
        k.box(w / 2 - 2.34, y + 0.61, 0, 1, 1, 1, teal);
      }
      if (!occupied) {
        for (let i = -1; i <= 1; i++) {
          const x = i * w * 0.31;
          k.box(x, y + 2.94, d / 2 - 0.02, 3.65, 3.13, 0.34, iron);
          k.bays.push([x, y + 2.96, d / 2 + 0.16, 3.41, 2.87, 0]);
          k.box(x, y + 2.93, d / 2 + 0.23, 0.1, 2.94, 0.12, stone);
          k.box(x, y + 3.75, d / 2 + 0.23, 3.52, 0.09, 0.11, stone);
          k.box(x, y + 1.34, d / 2 + 0.2, 3.98, 0.18, 0.56, stone);
          windowDetail(k, x, y, d / 2, 1 + i + n * 3 + index * 17);
          if ((n + index + i) % 3 === 0) {
            k.box(x, y + 1.15, d / 2 + 0.7, 4.16, 0.26, 1.74, stone);
            k.box(x, y + 2.49, d / 2 + 1.48, 4.13, 0.09, 0.1, iron);
            for (let q = -5; q <= 5; q++)
              k.box(x + q * 0.4, y + 1.85, d / 2 + 1.48, 0.042, 1.31, 0.045, iron);
            k.pot(x + 1.34, d / 2 + 0.75, y + 1.27);
          }
        }
      }
    }
    const h = base + count * storey;
    k.box(0, h, 0, w + 0.66, 0.39, d + 0.66, stone);
    k.box(w * 0.22, h + 0.94, -2, 3.5, 1.74, 2.8, 0x858680);
    for (let j = 0; j < 5; j++) k.box(w * 0.22, h + 0.49 + j * 0.22, -0.55, 2.87, 0.11, 0.1, iron);
  }
  storefronts.forEach(([x, z, a, name, sub, bg, kind], idx) => {
    const k = new Kit(scene, x, z, a),
      w = 14.6,
      d = 16;
    space(x, z, a === Math.PI ? w : d, a === Math.PI ? d : w, 5.86);
    wall(k, 0, 3, -7.88, w, 6, 0.24);
    k.block(0, -7.88, w, 0.24);
    for (const s of [-1, 1]) {
      wall(k, s * 7.13, 3, 0, 0.34, 6, d);
      k.block(s * 7.13, 0, 0.34, d);
      k.block(s * 4.54, 7.92, 5.48, 0.25);
      k.box(s * 4.5, 0.43, 7.91, 5.4, 0.86, 0.38, 0x605c54);
      k.box(s * 6.89, 2.66, 7.91, 0.66, 5.32, 0.58, stone);
      k.pane(s * 4.3, 2.54, 7.95, 4.78, 3.6);
      k.box(s * 4.32, 2.64, 7.96, 0.09, 3.66, 0.19, iron);
      k.box(s * 4.3, 3.85, 7.98, 4.76, 0.09, 0.17, iron);
      k.box(s * 4.34, 4.41, 7.95, 5.14, 0.15, 0.36, iron);
      k.pot(s * 6.19, 8.91, 0.12);
      k.block(s*6.19,8.91,.9,.9,2.1);
    }
    entrance(k, 8, 3.6);
    k.box(0, 5.26, 7.92, w, 1.54, 0.51, oak);
    k.sign(0, 5.3, 8.28, 13.88, 1.45, name, sub, bg);
    const frontage = new Kit(scene, x, z, a);
    storefront(frontage, idx, kind, name, bg);
    zone(frontage, 52);
    upper(k, w, d, 6, 2 + (idx % 3), 5.3, idx, false);
    zone(k, 153);
    const r = new Kit(scene, x, z, a);
    r.finishType = 'shop';
    floor(r, w, d, 0.051, kind !== 1);
    ceiling(r, w, d, 5.86);
    if (name === '东街美术馆') {
      gallery(r);
      zone(r, 42);
      return;
    }
    shops.push({x,z,a,kind,name});
    if (name.endsWith('咖啡')) bistroInterior(r);
    for (const s of [-1, 1]) {
      r.shelf(s * 3.65, -7.61, 5.76, kind);
      r.block(s * 3.65, -7.2, 5.8, 0.82);
      r.table(s * 4.64, 6.5, 3.4, 1.32, 1.32);
      r.block(s * 4.64, 6.5, 3.4, 1.35);
      if (kind === 4) {
        for (let j = 0; j < 3; j++) r.pot(s * 4.64 + (j - 1), 6.56, 1.41);
      } else
        for (let i = 0; i < 5; i++) {
          const h = kind === 0 ? 0.78 : kind === 2 ? 0.24 : 0.48;
          r.box(
            s * 4.64 + (i - 2) * 0.59,
            1.4 + h / 2,
            6.5,
            0.49,
            h,
            0.43,
            kind === 2 ? 0xd4974a : goods[(i + kind) % 7],
          );
          r.box(s * 4.64 + (i - 2) * 0.59, 1.58, 6.73, 0.36, 0.12, 0.04, ivory);
        }
    }
    r.sign(0, 4.35, -7.61, 5.9, 1.44, name, sub, bg);
    r.box(3.94, 1.01, -3.99, 5.7, 1.92, 1.55, oak);
    r.box(3.94, 2, -3.99, 5.91, 0.16, 1.71, stone);
    r.block(3.94, -3.99, 5.9, 1.7);
    r.box(2.57, 2.52, -4, 1.24, 0.81, 0.22, iron);
    r.box(2.57, 2.52, -3.87, 1.11, 0.7, 0.04, 0x648988);
    r.footprints.push([3.94, -3.99, 5.9, 1.7]);
    const seating = kind === 2 || kind === 3 ? fit(r, 'bistro') : null;
    for (const s of [-1, 1])
      for (const zz of [-0.7, 3.4]) {
        const xx = s * 4.53;
        if (kind === 0 || kind === 1) {
          r.shelf(xx, zz, 3.94, kind);
          r.block(xx, zz + 0.25, 4, 0.72);
        } else if (kind === 4) {
          r.block(xx,zz,5.4,.96,2.1);
          for (let j = 0; j < 4; j++) r.pot(xx + (j - 1.5), zz);
        } else {
          const { proxy, points } = seating!;
          points.push([xx, zz]);
          r.footprints.push([xx, zz, 2.2, 3.55]);
          proxy.table(xx, zz, 2.6, 1.42);
          r.block(xx, zz, 2.15, 2.98);
          for (const t of [-1, 1]) {
            proxy.seat(xx, zz + 1.24 * t, t);
            proxy.box(xx + t * 0.57, 1.79, zz, 0.27, 0.31, 0.27, ivory);
          }
        }
        r.box(xx, 5.11, zz, 0.035, 1.48, 0.035, iron);
        const shade = new T.Mesh(pendant, enamel),
          bulb = new T.Mesh(diffuser, lamp);
        shade.position.set(xx, 4.35, zz);
        bulb.position.set(xx, 4.33, zz);
        r.group.add(shade, bulb);
      }
    seating?.proxy.finish();
    zone(r, 35);
  });
  towers.forEach((b, i) => {
    const { x, z, w, d } = b,
      k = new Kit(scene, x, z, Math.PI);
    space(x, z, w, d, b.h);
    const depth = d / 2;
    floor(k, w, d, 0.046);
    wall(k, 0, 2.5, -depth + 0.22, w, 5, 0.44);
    for (const side of [-1, 1]) {
      wall(k, side * (w / 2 - 0.22), 2.5, 0, 0.44, 5, d);
      k.pane(side * (1 + w / 4), 2.27, depth, w / 2 - 2, 4.45);
      k.box(side * (w / 2 - 0.34), 2.45, depth, 0.72, 4.9, 0.53, stone);
      k.box(side * 2.46, 2.35, -depth + 0.63, 0.21, 4.6, 0.38, bronze);
      k.box(side * 1.05, 2.05, -depth + 0.58, 2.04, 4, 0.26, 0x737f83);
      k.pot(side * (w / 2 - 1.38), depth - 1.49);
    }
    k.box(0, 4.66, depth, w, 0.74, 0.47, iron);
    entrance(k, depth, 4, 4.16);
    k.sign(0, 4.45, -depth + 0.79, 3, 0.6, '电梯', 'LIFT    01', '#242e35');
    k.sign(0, 5.64, depth + 0.58, w * 0.75, 1.36, b.name, 'N° 0' + (i + 1) + '    /    LOBBY', '#32424a');
    k.box(0, 4.34, depth + 1.13, w - 0.4, 0.14, 2.58, bronze);
    // Lobby directory, call button, waiting bench, timber wall ribs.
    k.sign(-3.85, 2.77, -depth + 0.51, 2, 2.43, '楼层索引', '01  /  LOBBY', '#31404a');
    k.box(2.88, 2.18, -depth + 0.51, 0.38, 0.78, 0.16, iron);
    k.light(2.88, 2.33, -depth + 0.61, 0.14, 0.08);
    for (let rib = 0; rib < 8; rib++) k.box(3.36 + 0.27 * rib, 2.4, -depth + 0.51, 0.15, 4.74, 0.17, oak);
    for (const side of [-1, 1]) {
      const xx = side * (w / 2 - 1.38);
      k.box(xx, 0.64, 0, 1.53, 1.02, 4.7, oak);
      k.box(xx, 1.15, 0, 1.59, 0.26, 4.72, teal);
      k.box(xx + side * 0.63, 1.69, 0, 0.28, 1.11, 4.71, teal);
      k.block(xx, 0, 1.58, 4.7);
    }
    k.light(0, 4.77, 0, 3, 1);
    upper(k, w, d, 5, b.h / 5 - 1, 5, i, true);
    zone(k, 178);
  });
  // Continuous sidewalks, kerbs and bus shelters outside the two gates.
  function pavement(x: number, z: number, angle: number, size: number) {
    const k = new Kit(scene, x, z, angle);
    floor(k, size + 1, 6.5, 0.118);
    for (const s of [-1, 1]) k.box(0, 0.072, s * 2.88, size, 0.15, 0.22, stone);
    k.box(0, 0.127, 0.43, size, 0.011, 0.48, 0xd6a84b);
    for (let i = -Math.floor(size / 4); i <= Math.floor(size / 4); i++) {
      k.box(i * 2, 0.151, 2.88, 0.032, 0.021, 0.23, iron);
      if (i % 9 === 4 || i % 9 === -4) {
        k.box(i * 2, 0.108, 3.52, 1.65, 0.031, 0.71, iron);
        for (let j = -6; j <= 6; j++) k.box(i * 2 + j * 0.119, 0.134, 3.52, 0.045, 0.035, 0.63, 0x76766d);
      }
    }
    const gaps =
      angle < 0
        ? [-86, -70, -54, -38, -22, 22, 38, 54, 70, 86]
        : angle === Math.PI
          ? [-84, -64, -41, -24, -8, 8, 24, 41, 68, 84]
          : [-94, -79, -64, -49, -34, -11, 10, 27, 44, 61, 78, 95];
    for (const gap of gaps) {
      if (
        angle < 0
          ? [-70, -38, 38, 70].includes(gap)
          : (angle === Math.PI ? [24, -41, 41, -64] : [-64, -34, 27, 61]).includes(gap)
      ) {
        k.block(gap, 1.1, 2.22, 2.22, 1.48);
        continue;
      }
      const j = gap - 1.6;
      k.block(j, 2, 0.54, 0.54, 1);
      k.block(j + 3, 1.8, 3.6, 1.36, 1.55);
      k.box(j, 0.41, 2, 0.54, 0.8, 0.54, iron);
      k.box(j, 3.9, 2, 0.14, 7.7, 0.14, iron);
      k.box(j, 7.8, 2.9, 0.48, 0.17, 2.43, iron);
      k.light(j, 7.68, 3.47, 0.35, 1.19);
      fixture(
        x + j * Math.cos(angle) + 3.47 * Math.sin(angle),
        7.68,
        z + 3.47 * Math.cos(angle) - j * Math.sin(angle),
        0.169,
        12,
      );
      k.box(j + 3, 0.48, 1.8, 3.6, 0.89, 1.36, stone);
      for (const s of [-1, 1]) {
        k.box(j + 3, 0.95, 1.8 + s * 0.64, 3.7, 0.114, 0.135, 0x857668);
        for (let i = 0; i < 16; i++)
          k.box(j + 1.3 + i * 0.226, 0.567, 1.8 + s * 0.697, 0.195, 0.59, 0.042, 0x996341);
      }
      k.box(j + 3, 0.9, 1.8, 3.45, 0.08, 1.26, 0x392e24);
      k.box(j + 3, 0.19, 1.8, 3.67, 0.14, 1.4, 0x71695a);
      hedge(k, j + 3, 0.91, 1.8, 3.26);
      k.patches.push([j + 3, 0.156, 1.8, 6.8, 3], [j, 0.158, 2, 1.85, 1.73]);
    }
    k.finish();
  }
  const alley = new Kit(scene, 0, 0);
  serviceLane(alley);
  alley.finish();
  pavement(0, 131, Math.PI, 178);
  pavement(-111, 0, Math.PI / 2, 214);
  pavement(111, 0, -Math.PI / 2, 214);
  for (const [x, z, a] of [
    [-60, 131, Math.PI],
    [-111, 21, Math.PI / 2],
    [111, 10, -Math.PI / 2],
  ]) {
    const k = new Kit(scene, x, z, a);
    k.block(0, -1.56, 9, 0.15);
    k.block(1.4, -0.66, 5.23, 1.12);
    k.pane(0, 2.25, -1.56, 9, 4.4);
    for (const u of [-4.5, 0, 4.5]) k.box(u, 2.58, -1.61, 0.18, 5.12, 0.2, iron);
    k.box(0, 5.1, 0, 9.7, 0.24, 3.91, iron);
    k.light(0, 4.95, 0, 6, 0.47);
    k.box(1.4, 0.97, -0.66, 5.23, 0.16, 1.12, oak);
    for (const u of [-0.66, 3.43]) k.box(u, 0.51, -0.66, 0.14, 0.94, 0.9, iron);
    k.sign(-2.95, 2.84, -1.33, 2.59, 1.79, '校园站', '06   /   18   /   27', '#1a5055');
    k.sign(0, 4.76, 1.95, 9.4, 0.86, '梧桐路   ·   学校', 'WUTONG ROAD    /    SCHOOL', '#174240');
    k.finish();
  }
  for (const z of [137.6, 143.6, 149.6]) fixture(25.5, 5.47, z, 0.102, 6.5);
  let pools: ReturnType<typeof lightPools>;
  const fill = new T.PointLight(0xffe4c1, 0, 12, 2);
  scene.add(fill);
  const local = new T.Vector3();
  return (dt: number, people: T.Object3D[], daylight = 1, hour = 8) => {
    updateClock(hour);
    spill();
    (pools ??= lightPools(scene))();
    lamp.color.setRGB(1.53 + dusk.value * 1.22, 1.32 + dusk.value * 0.67, 1.05 + dusk.value * 0.28);
    shopMat.emissiveIntensity = 0.086 * dusk.value;
    for (const m of daylit) m.lightMapIntensity = daylight * 1.75;
    const p = people[0].position;
    const room = spaces.find(
      (r) => Math.abs(p.x - r.x) < r.hw && Math.abs(p.z - r.z) < r.hd && p.y < r.top - 0.1,
    );
    for (const update of details) update(p);
    if (room) {
      const level =
        room.top === 42
          ? 7 * Math.floor(p.y / 7)
          : room.top === 12
            ? 6 * Math.floor(p.y / 6)
            : room.top > 10
              ? 5 * Math.floor(p.y / 5)
              : 0;
      fill.position.set(room.x, level + Math.min(4.45, room.top - 0.5), room.z);
    }
    let strength = room ? 22 : 0;
    if (room?.bedroom && p.y >= 6 && p.x < 18.2 && p.z < 211.9) {
      const { light, curtain } = room.bedroom.userData;
      fill.position.set(13, 9.65, light ? 209 : 201);
      strength = (light ? 36 : 0) + daylight * (4.6 - curtain) * 4;
    }
    fill.intensity += (strength - fill.intensity) * (1 - Math.exp(-6 * dt));
    alley.group.visible = p.z > 132 && p.z < 207;
    for (const zone of zones) zone.group.visible = zone.group.position.distanceToSquared(p) < zone.range ** 2;
    for (const door of doors) {
      const near = people.some((actor) => {
        if ((actor !== people[0] && !actor.visible) || actor.position.y > 3.9) return false;
        local.copy(actor.position);
        local.x -= door.x;
        local.z -= door.z;
        const c = Math.cos(door.angle),
          s = Math.sin(door.angle);
        return (
          Math.abs(c * local.x - s * local.z) < door.half + 1 && Math.abs(s * local.x + c * local.z) < 5.6
        );
      });
      const target = near ? 1 : 0;
      if (door.open === target) continue;
      door.open += (target - door.open) * (1 - Math.exp(-dt * (near ? 16 : 6)));
      if (Math.abs(door.open - target) < 0.001) door.open = target;
      door.panels.forEach((leaf, i) => (leaf.position.x = (i ? 1 : -1) * door.half * (0.5 + door.open)));
    }
  };
}
