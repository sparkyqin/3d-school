import * as T from 'three';
import { Kit } from '../world/architecture';

// Front elevation, seen from across Keji 3rd Road. All lettering is drawn locally.
export function frontage(scene: T.Scene, k: Kit) {
  const box = k.box.bind(k),
    red = 0xe04727,
    joint = 0xa43725,
    dark = 0x25303a,
    limestone = 0xe2dacc;
  function printFace(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    draw: (c: CanvasRenderingContext2D) => void,
    angle = Math.PI,
  ) {
    const canvas = document.createElement('canvas');
    canvas.width = w > 4 ? 1536 : 384;
    canvas.height = Math.round((canvas.width * h) / w);
    const c = canvas.getContext('2d')!;
    c.scale(canvas.width / w, canvas.height / h);
    draw(c);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const face = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
    face.position.set(x, y, z);
    face.rotation.y = angle;
    scene.add(face);
  }
  function panel(x: number, z: number, w: number, h: number, d: number, color: number) {
    box(x, h / 2, z, w, h, d, color);
    k.block(x, z, w, d, h);
    const f = z - d / 2 - 0.007;
    for (let i = 1; i < Math.round(w / 1.25); i++)
      box(
        x - w / 2 + (i * w) / Math.round(w / 1.25),
        h / 2,
        f,
        0.018,
        h,
        0.018,
        color === red ? joint : 0xa89e90,
      );
    for (let i = 1; i < h / 0.72; i++) box(x, 0.72 * i, f, w, 0.015, 0.018, color === red ? joint : 0xa89e90);
  }
  // Red ceramic panels, two lines of English type, recessed unlit LED board.
  panel(-13.45, 19.6, 16, 6.95, 1.14, red);
  box(-13.45, 6.98, 19.6, 16.16, 0.12, 1.25, 0xee5b32);
  printFace(-9.7, 4.27, 18.97, 8.14, 3.4, (c) => {
    c.shadowColor = '#622317';
    c.shadowOffsetX = 5;
    c.shadowOffsetY = 9;
    c.shadowBlur = 6;
    c.fillStyle = '#fffaf0';
    c.font = 'bold .94px sans-serif';
    c.fillText('西安高新第一小学', 0.13, 1.03, 7.86);
    c.font = 'bold .49px Arial, sans-serif';
    c.fillText('XIAN GAOXIN', 0.2, 2.29);
    c.fillText('NO.1 PRIMARY SCHOOL', 0.2, 2.91);
  });
  box(-17.43, 4.03, 18.93, 6.22, 3.34, 0.19, 0x512b27);
  box(-17.43, 4.03, 18.82, 6, 3.14, 0.08, 0x242328);
  for (let i = 0; i < 3; i++) box(-15.4 - i * 1.84, 1.71, 18.96, 0.33, 0.18, 0.22, limestone);
  box(-5.05, 2.81, 20.8, 1.42, 5.62, 1.78, red);
  k.block(-5.05, 20.8, 1.42, 1.78, 5.62);
  panel(-15.65, 23.3, 4.1, 19, 5.1, limestone);
  // Clock tower and the shorter stair glazing set back behind the wall.
  for (const s of [-1, 1]) {
    const x = s === 1 ? 9.45 : -10.65,
      h = s === 1 ? 20.8 : 17.8,
      z = s === 1 ? 22.6 : 21.6;
    panel(x - s * 0.84, z + 5.4, 5.2, h + 1.75, 8, red);
    box(x - s * 2.14, (h + 1.74) * 0.5, z + 5.45, 0.34, h + 1.74, 8.12, red);
    if (s === 1) box(x + 1.22, h + 1.43, z + 4.85, 0.69, 5.21, 2.9, red);
    box(x, h / 2, z + 0.91, 3.74, h, 2.04, dark);
    k.block(x, z + 0.91, 3.74, 2.04, h);
    const rows = Math.ceil(h / 0.59);
    for (let j = 0; j < rows; j++) {
      const y = ((j + 0.5) * h) / rows;
      const tint = new T.Color(0x344655)
        .lerp(new T.Color(0x97b6ca), (j / rows) * 0.95 + 0.04 * Math.sin(j))
        .getHex();
      box(x, y, z - 0.128, 3.6, h / rows - 0.055, 0.06, tint);
      box(x - s * 1.88, y, z + 0.76, 0.06, h / rows - 0.055, 1.59, 0x455863);
    }
    k.pane(x, h / 2, z - 0.17, 3.6, h);
    for (let j = -1; j < 2; j++) box(x + j * 0.93, h / 2, z - 0.21, 0.059, h, 0.083, dark);
    box(x, h - 0.1, z + 0.66, 4.05, 0.44, 2.95, dark);
  }
  const cx = 9.45,
    cy = 18.05;
  printFace(cx, cy, 22.31, 2.05, 2.05, (c) => {
    c.fillStyle = '#fcf8e8';
    c.fillRect(0, 0, 2.05, 2.05);
    c.translate(1.025, 1.025);
    c.fillStyle = '#14212b';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold .29px Arial,sans-serif';
    for (let j = 1; j <= 12; j++) {
      const a = (j * Math.PI) / 6;
      c.fillText(String(j), 0.76 * Math.sin(a), -0.76 * Math.cos(a));
    }
  });
  const hands = [0.48, 0.7].map((length, i) => {
    const g = new T.BoxGeometry(0.074, length, 0.04);
    g.translate(0, length / 2, 0);
    const hand = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x18202b }));
    hand.position.set(cx, cy, 22.24 - i * 0.05);
    hand.name = i ? 'tower-minute' : 'tower-hour';
    scene.add(hand);
    return hand;
  });
  // Glazed reception pavilion and folded telescopic metal gates.
  panel(16.55, 21.65, 10.2, 4.25, 5.5, limestone);
  box(16.55, 2.28, 18.84, 7.6, 2.5, 0.15, dark);
  k.pane(16.55, 2.28, 18.73, 7.55, 2.42);
  for (let j = 0; j < 6; j++) box(12.85 + j * 1.48, 2.28, 18.7, 0.08, 2.5, 0.1, 0x797f7b);
  box(16.55, 2.1, 18.69, 7.5, 0.07, 0.11, 0x797f7b);
  box(15.1, 4.3, 20.1, 13.45, 0.24, 5.4, limestone);
  for (const x of [9, 11]) {
    box(x, 2, 18, 0.18, 4.2, 0.18, dark);
    k.block(x, 18, 0.18, 0.18, 4.2);
  }
  for (const x of [-3.8, 5.04]) {
    for (let j = -4; j <= 4; j++) box(x + j * 0.133, 0.7, 21.1, 0.066, 1.38, 0.51, 0x555a56);
    for (const y of [0.24, 0.98, 1.37]) box(x, y, 21.1, 1.21, 0.064, 0.55, 0x8e9996);
    k.block(x, 21.1, 1.22, 0.55, 1.4);
  }
  // Fixed stone spheres with a clear central walking gap.
  const stone = new T.SphereGeometry(0.31, 16, 10),
    granite = new T.MeshStandardMaterial({ color: 0xb5aea0 });
  for (let i = -4; i <= 4; i++)
    if (i) {
      const x = i * 2.33,
        orb = new T.Mesh(stone, granite);
      orb.position.set(x, 0.365, 16);
      orb.castShadow = true;
      scene.add(orb);
      box(x, 0.06, 16, 0.52, 0.12, 0.52, 0x867d70);
      k.block(x, 16, 0.61, 0.61, 0.68);
    }
  for (const s of [-1, 1]) {
    const x = -61 * s,
      z = s * 9.12;
    box(x, 1.67, z, 0.105, 3.34, 0.105, 0x899499);
    k.block(x, z, 0.16, 0.16, 3.3);
    printFace(
      x,
      3.32,
      z,
      1.16,
      1.75,
      (c) => {
        c.fillStyle = '#ffe047';
        c.fillRect(0, 0, 1.16, 1.75);
        c.fillStyle = '#c22626';
        c.beginPath();
        c.arc(0.58, 0.59, 0.53, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = 'white';
        c.beginPath();
        c.arc(0.58, 0.59, 0.435, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#171c21';
        c.textAlign = 'center';
        c.font = 'bold .57px sans-serif';
        c.fillText('30', 0.58, 0.79);
        c.font = 'bold .25px sans-serif';
        c.fillText('学校区域', 0.58, 1.53);
      },
      (-s * Math.PI) / 2,
    );
  }
  return (time: string) => {
    const [h, m] = time.split(':').map(Number);
    hands[0].rotation.z = ((h + m / 60) * Math.PI) / 6;
    hands[1].rotation.z = (m * Math.PI) / 30;
  };
}
