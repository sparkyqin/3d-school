import * as T from 'three';
import { Kit } from '../world/architecture';
import { branches } from '../world/landscape';
import { spray, sprayShape } from '../world/surfaces';
import { ground } from './ground';
import { makeCar } from '../world/vehicles';

const ivory = 0xe9dfca,
  brick = 0xe25935,
  metal = 0x364954,
  stone = 0x978d7f,
  milk = 0xf4f2e5;
export function city(scene: T.Scene) {
  ground(scene);
  const k = new Kit(scene, 0, 0),
    b = k.box.bind(k);
  function sign(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    text: string,
    sub: string,
    angle = 0,
    color = '#255851',
  ) {
    const q = new Kit(scene, x, z, angle);
    q.sign(0, y, 0, w, h, text, sub, color);
    q.finish();
  }
  function solid(x: number, z: number, w: number, h: number, d: number, col: number) {
    b(x, h / 2, z, w, h, d, col);
    k.block(x, z, w, d, h);
  }
  function building(x: number, z: number, w: number, d: number, n: number, kind = 'school') {
    const school = kind === 'school',
      glass = kind === 'office',
      step = school ? 3.65 : 3.2,
      H = n * step;
    const col = school ? ivory : glass ? 0x557482 : 0xc7ae92;
    solid(x, z, w, H, d, col);
    b(x, H + 0.31, z, w + 0.48, 0.62, d + 0.48, school ? brick : stone);
    b(x, H + 0.65, z, w + 0.7, 0.14, d + 0.66, ivory);
    b(x - w * 0.27, H + 1.6, z, w * 0.19, 2.1, d * 0.52, col);
    for (const s of [-1, 1]) {
      const f = z + (s * d) / 2;
      for (let j = 0; j < n; j++) {
        const y = step * (j + 0.54);
        b(x, y, f, w - 0.7, step * (glass ? 0.91 : 0.59), 0.17, j % 4 === 0 ? 0x405965 : 0x526974);
        b(x, y - step * 0.3, f, w + 0.22, 0.15, 0.56, glass ? metal : milk);
        if (school) {
          b(x, y + 0.75, f, w - 0.4, 0.07, 0.23, ivory);
          if (j > 0) b(x, y - 1.59, f, w - 0.58, 0.72, 0.155, 0xefd774);
        }
        b(x + (s * w) / 2, y, z, 0.2, step * 0.61, d - 0.98, glass ? 0x526a7a : 0x47606a);
      }
      const count = Math.ceil(w / (school ? 3.3 : 4.5));
      for (let j = 0; j <= count; j++) {
        let a = x - w / 2 + (w * j) / count;
        b(a, H / 2, f, H > 65 ? 0.22 : j % 4 ? 0.33 : 1, H, 0.52, glass ? 0xa5b1ae : j % 4 ? ivory : brick);
        if (school && j < count) b(a + w / count / 2, H / 2, f, 0.09, H, 0.26, milk);
      }
      for (let j = -2; j <= 2; j++)
        b(
          x + (s * w) / 2,
          H / 2,
          z + j * d * 0.2,
          0.43,
          H,
          school ? 1.3 : 0.56,
          glass ? ivory : school ? brick : col,
        );
      if (school) {
        b(x + w * 0.32, H / 2, f, 5, H + 0.8, 1, brick);
        b(x, 1.6, f + s * 0.18, 5, 3.2, 0.41, metal);
        b(x, 3.4, f + s * 1.24, 7, 0.24, 2.74, ivory);
        for (const v of [-1, 1]) b(x + v, 1.51, f + s * 0.42, 1.86, 2.9, 0.1, 0x7496a0);
      }
    }
  }
  // Three parallel teaching wings and the galleries linking their courtyards.
  for (let i = 0; i < 3; i++) {
    const z = 65 + i * 35;
    building(-44, z, 72, 14, 5);
    sign(-44, 4.35, z + 7.42, 6, 1.37, '教学楼  ' + (i + 1), 'GAOXIN   /   0' + (i + 1), 0, '#963d2d');
    for (const x of [-71, -18])
      if (i < 2) {
        for (let j = 1; j < 5; j++) {
          b(x, j * 3.65, z + 17.5, 3.4, 0.38, 21, ivory);
          for (const s of [-1, 1]) b(x + s * 1.53, j * 3.65 + 0.69, z + 17.5, 0.18, 1.1, 21, brick);
        }
        for (const t of [11, 17.5, 24]) solid(x, z + t, 0.68, 14.6, 0.7, ivory);
      }
  }
  building(-42, 32, 58, 21, 5);
  building(24, 35, 34, 19, 5);
  building(52, 43, 19, 26, 3);
  building(-16, 171, 40, 23, 2);
  building(-58, 177, 33, 13, 3);
  building(-48, -65, 28, 68, 6);
  // Leave an archway from the bridge landing to the northern court.
  building(-22, -36, 24, 15, 6);
  building(8, -36, 22, 15, 6);
  b(-6.5, 13.05, -36, 7, 17.7, 14.8, ivory);
  for (let j = 1; j < 6; j++)
    for (const side of [-1, 1]) b(-6.5, 3.65 * (j + 0.54), -36 + side * 7.4, 6, 2.1, 0.15, 0x496580);
  building(25, -66, 13, 63, 5);
  building(93, -41, 91, 26, 8, 'home');
  for (const z of [48, 130]) building(121, z, 35, 58, 23, 'office');
  building(112, 222, 61, 52, 26, 'office');
  sign(112, 15, 248.38, 28, 4, '万科金域国际', 'JINYU INTERNATIONAL');
  sign(121, 6, 18.56, 23, 3, '万科金域国际', 'JINYU INTERNATIONAL', Math.PI);
  for (let j = 0; j < 4; j++) {
    building(-151, -48 - j * 38, 57, 19, 8, 'home');
    building(208, -85 + j * 78, 31, 52, 14, 'home');
    building(-70 + j * 43, 228, 32, 22, 7, 'home');
    building(-77 + j * 57, -156, 46, 29, 11, 'home');
  }
  for (let j = 0; j < 4; j++) {
    building(-213, 4 + j * 53, 32, 38, 9 + j, 'office');
    building(190 - j * 82, -185, 54, 19, 12, 'home');
  }
  building(-155, 99, 46, 24, 13, 'home');
  building(-149, 164, 55, 19, 12, 'home');
  sign(-151, 6, -38.15, 19, 3, '枫叶新新家园', 'FENGYE');
  // Metal pickets with masonry bases, separate collision spans at entrances.
  function fence(x: number, z: number, len: number, side = false) {
    const edge = (a: number, y: number, w: number, h: number, d: number, c: number) =>
      b(x + (side ? 0 : a), y, z + (side ? a : 0), side ? d : w, h, side ? w : d, c);
    edge(0, 0.24, len, 0.48, 0.46, stone);
    edge(0, 1.89, len, 0.09, 0.14, metal);
    for (let j = 0; j <= len * 3; j++) edge(j / 3 - len / 2, 1.18, 0.048, 1.82, 0.055, metal);
    for (let j = 0; j <= len; j += 5) edge(j - len / 2, 1.1, 0.55, 2.2, 0.55, ivory);
    k.block(x, z, side ? 0.54 : len, side ? len : 0.54, 2.2);
  }
  fence(-41, 20, 66);
  fence(48, 20, 80);
  fence(88, 107, 174, true);
  fence(-1, 194, 178);
  fence(-90, 126, 136, true);
  fence(-82, 58, 16);
  fence(-74, 35, 30, true);
  fence(-69, -21, 38);
  fence(-7, -21, 66);
  fence(94, -21, 108);
  // The entrance is open between two orange stair towers, not an arch.
  const red = 0xe34722;
  for (const side of [-1, 1]) {
    const x = side > 0 ? 9.3 : -10.4,
      z = side > 0 ? 25 : 24;
    solid(x, z + 3, 5.5, 20.8, 8, red);
    solid(x + side * 0.65, z - 1.6, 3.66, 18.5, 1.52, 0x273642);
    for (let j = 0; j < 31; j++) {
      b(x + side * 0.65, 0.4 + j * 0.58, z - 2.4, 3.54, 0.515, 0.12, j % 3 ? 0x658699 : 0x4f7588);
    }
    for (let i = -1; i <= 1; i++) b(x + side * 0.65 + i * 0.9, 9.2, z - 2.51, 0.068, 18.4, 0.08, metal);
    b(x, 20.89, z - 0.48, 5.8, 0.23, 1.85, red);
    b(x + side * 0.65, 18.37, z - 2.4, 4.05, 0.42, 0.92, metal);
    if (side > 0) {
      const clock = new T.Group();
      clock.position.set(x + 0.65, 15.89, z - 2.65);
      scene.add(clock);
      b(x + 0.65, 15.89, z - 2.57, 2.36, 2.36, 0.14, milk);
      const ink = new T.MeshBasicMaterial({ color: 0x1b3240 });
      for (let j = 0; j < 14; j++) {
        const a = (j * Math.PI) / 6,
          h = j === 12 ? 0.54 : j === 13 ? 0.85 : 0.14,
          r = j < 12 ? 0.96 : h / 2;
        const mark = new T.Mesh(new T.BoxGeometry(0.085, h, 0.06), ink);
        mark.position.set(Math.sin(a) * r, Math.cos(a) * r, -0.04);
        mark.rotation.z = -a;
        clock.add(mark);
      }
    }
  }
  solid(-13.2, 19.6, 15, 5.24, 1.14, red);
  for (let j = 1; j < 15; j++) b(-20.7 + j, 2.62, 19.017, 0.021, 5.22, 0.034, 0xb73622);
  for (let j = 1; j <= 8; j++) b(-13.2, j * 0.6, 19.01, 15, 0.022, 0.033, 0xb73622);
  sign(
    -9.61,
    3.24,
    18.96,
    7.52,
    2.15,
    '西安高新第一小学',
    'XI’AN GAOXIN   NO. 1   PRIMARY SCHOOL',
    Math.PI,
    '#dc4222',
  );
  sign(-16.93, 3.15, 18.93, 5.58, 2.55, '欢迎返校', '科技三路 10 号', Math.PI, '#252c34');
  solid(-13.21, 18.24, 14.95, 0.49, 0.89, ivory);
  for (let j = 0; j < 66; j++)
    k.leaves.push([
      -20.26 + j * 0.216,
      0.68,
      18.21,
      0.28,
      0.25 + 0.09 * Math.sin(j * 3),
      0.34,
      j % 3 ? 0x617642 : 0x9e3030,
    ]);
  for (const side of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const x = side * (4 + i * 1.42);
      solid(x, 16, 0.2, 0.76, 0.2, metal);
      for (const y of [0.31, 0.56]) b(x, y, 16, 0.215, 0.124, 0.215, 0xffc547);
    }
  // Extend the teaching block's coloured fins around the ends of the wings.
  for (const z of [65, 100, 135]) {
    solid(-9.84, z, 5.34, 19.7, 14.4, red);
    for (let f = 0; f < 5; f++)
      for (let j = 0; j < 4; j++) {
        b(-7.125, 2 + f * 3.64, z - 4.5 + j * 3, 0.22, 2.6, 2.52, 0x45606a);
        b(-6.98, 2 + f * 3.64, z - 4.5 + j * 3, 0.06, 0.07, 2.52, milk);
      }
  }
  // Overpass. The staircases run parallel to the two pavements.
  b(34, 5.72, 0, 5, 0.56, 33, stone);
  for (const s of [-1, 1]) {
    const z = 14 * s;
    solid(34, z, 1.23, 5.5, 1.85, ivory);
    for (let i = 0; i < 36; i++) {
      const h = 6 - i / 6,
        x = 36.5 + (i + 0.5) * 0.4;
      b(x, h - 0.24, z, 0.406, 0.48, 4.2, stone);
      for (const j of [-1, 1]) {
        b(x, h + 0.54, z + j * 2, 0.065, 1.12, 0.065, metal);
        b(x, h + 1.1, z + j * 2, 0.41, 0.1, 0.12, ivory);
      }
    }
    b(34, 7.1, s * 16.37, 5, 0.11, 0.12, metal);
    for (let i = 0; i <= 16; i++) b(31.6 + i * 0.3, 6.52, s * 16.37, 0.05, 1.14, 0.06, metal);
    const len = s < 0 ? 33 : 23.8;
    b(34 + s * 2.41, 7.11, 0, 0.12, 0.13, len, metal);
    for (let j = -len / 2; j <= len / 2; j += 0.32) b(34 + s * 2.41, 6.56, j, 0.043, 1.12, 0.05, metal);
  }
  sign(31.43, 5.88, 0, 10, 1.2, '高新一小人行天桥', '科技三路', -Math.PI / 2, '#265672');
  for (const x of [-88, 147])
    for (const s of [-1, 1]) {
      solid(x, 10 * s, 0.17, 4, 0.17, metal);
      sign(x, 3.54, 10 * s - s * 0.18, 5.2, 1.1, '科技三路', 'KEJI 3RD RD', s > 0 ? Math.PI : 0, '#235a88');
    }
  for (const [x, z, name] of [
    [150, 22, '高新一路'],
    [-88, -18, '高新二路'],
  ] as const) {
    solid(x, z, 0.18, 4, 0.18, metal);
    sign(x, 3.5, z + 0.2, 5.1, 1.1, name, x > 0 ? 'GAOXIN 1ST RD' : 'GAOXIN 2ND RD', 0, '#235a88');
  }
  for (const z of [94, 125, 156, -70])
    for (const x of z < 0 ? [-15, 2] : [69])
      for (const s of [-1, 1]) {
        const a = z + 14.1 * s;
        solid(x, a, 0.17, 3.3, 0.18, 0x276559);
        b(x, 3.35, a - s * 0.71, 0.14, 0.16, 1.6, metal);
        b(x, 3.45, a - s * 1.5, 1.84, 1.12, 0.1, milk);
        const rim = new T.Mesh(
          new T.TorusGeometry(0.23, 0.035, 6, 20),
          new T.MeshStandardMaterial({ color: brick }),
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.set(x, 3.05, a - s * 1.81);
        scene.add(rim);
      }
  for (const z of [102, 150]) {
    for (const x of [32, 38]) solid(x, z, 0.13, 2.2, 0.13, milk);
    b(35, 2.21, z, 6.1, 0.14, 0.14, milk);
  }
  for (const z of [75, 111, 145]) {
    for (const x of [-4, 8]) {
      solid(x, z, 1, 0.48, 4, 0x9e6c47);
      b(x + (x < 0 ? -0.45 : 0.45), 0.77, z, 0.12, 0.58, 4, 0x9e6c47);
    }
  }
  for (let i = -3; i <= 5; i++)
    for (const s of [-1, 1]) {
      const x = i * 26 + 11;
      if (x > 26 && x < 58) continue;
      solid(x, s * 9, 0.15, 6, 0.15, metal);
      b(x, 6, s * 8.3, 0.14, 0.14, 1.55, metal);
      b(x, 5.87, s * 7.57, 0.51, 0.16, 0.88, milk);
    }
  const trees: number[][] = [];
  function tree(x: number, z: number, h = 5) {
    trees.push([x, z, h + 0.66 * Math.sin(x + z)]);
    k.block(x, z, 0.59, 0.59, 8);
  }
  for (let x = -80; x < 149; x += 8)
    if (Math.abs(x) > 10 && (x < 28 || x > 54)) {
      tree(x, 10);
      tree(x, -10);
    }
  for (let z = 55; z < 190; z += 9) {
    tree(84, z);
    tree(-86, z);
    if (z < 151 && z !== 73 && z !== 109 && z !== 145) tree(9, z, 3.7);
  }
  for (let x = -80; x < 85; x += 8) tree(x, 190);
  for (let z = -125; z < 225; z += 10) if (Math.abs(z) > 19) tree(149, z);
  for (let z = 37; z < 190; z += 8) tree(-106, z);
  for (const z of [81, 119]) for (const x of [-65, -29, -10]) tree(x, z, 3.6);
  // Small planting beds along the sides of the main walk.
  for (const x of [-5.8, 6.5])
    for (const z of [67, 101, 135]) {
      solid(x, z, 1.35, 0.36, 10, stone);
      for (let j = 0; j < 24; j++)
        k.leaves.push([
          x,
          0.55,
          z - 4.6 + j * 0.4,
          0.69,
          0.47 + 0.05 * Math.cos(j),
          0.6,
          j % 3 ? 0x517d35 : 0x71923d,
        ]);
    }
  for (let x = -80; x < 143; x += 8)
    if (Math.abs(x) > 12 && !(x >= 27 && x <= 53)) {
      for (const side of [-1, 1]) {
        const z = 10 * side;
        solid(x, z, 2.1, 0.18, 1.44, 0x827867);
        for (let j = -2; j <= 2; j++)
          k.leaves.push([x + j * 0.37, 0.35, z, 0.42, 0.27, 0.43, j % 2 ? 0x668239 : 0x48692a]);
      }
    }
  branches(scene, trees);
  const leaves = new T.InstancedMesh(
    sprayShape(),
    new T.MeshStandardMaterial({ map: spray(), side: T.DoubleSide, alphaTest: 0.34 }),
    trees.length * 29,
  );
  const tmp = new T.Object3D();
  for (let i = 0; i < leaves.count; i++) {
    const [x, z, h] = trees[Math.floor(i / 29)],
      a = i * 2.4,
      r = (i % 5) * 0.78;
    tmp.position.set(x + r * Math.cos(a), h * 1.48 + Math.sin(i * 25) * 1.34, z + r * Math.sin(a));
    tmp.rotation.set(0.75 + Math.sin(i), a, 0.76 * Math.sin(i * 4));
    tmp.scale.setScalar(3.65);
    tmp.updateMatrix();
    leaves.setMatrixAt(i, tmp.matrix);
    leaves.setColorAt(i, new T.Color([0x548147, 0x76994d, 0x889f49, 0x467343][i % 4]));
  }
  leaves.castShadow = true;
  scene.add(leaves);
  k.finish();
  const cars = Array.from({ length: 8 }, (_, i) => {
    const car = makeCar([0xe5e6dd, 0x3f5967, 0xa5b2b6, 0x912e2c, 0x286c63][i % 5]);
    car.scale.setScalar(0.75);
    scene.add(car);
    car.rotation.y = i % 2 ? Math.PI : 0;
    return car;
  });
  return (time: number) =>
    cars.forEach((car, i) => {
      const s = i % 2 ? -1 : 1,
        x = ((time * 6 + Math.floor(i / 2) * 127) % 508) - 254;
      car.position.set(s > 0 ? x : -x, 0, s * (i % 4 < 2 ? 2 : 5.5));
      if (car.position.x < -100) {
        car.position.z += (-100 - car.position.x) * 0.525;
        car.rotation.y = (s > 0 ? 0 : Math.PI) + 0.484;
      } else car.rotation.y = s > 0 ? 0 : Math.PI;
    });
}
