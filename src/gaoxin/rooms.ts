import * as T from 'three';
import { Kit } from '../world/architecture';
import { makeStudent } from '../world/character';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const wings = [65, 100, 135];
export const roomAt = (p: T.Vector3) =>
  wings.findIndex((z) => Math.abs(p.z - z) < 7 && Math.abs(p.x + 44) < 7);
export const gymAt = (p: T.Vector3) => Math.abs(p.x + 16) < 20 && Math.abs(p.z - 171) < 11.5;
export function rooms(scene: T.Scene, girl: T.Group) {
  const k = new Kit(scene, 0, 0),
    b = k.box.bind(k);
  const cream = 0xefe6cf,
    wood = 0xba8752,
    steel = 0x405566,
    blue = 0x7299a5,
    orange = 0xe35837;
  function solid(x: number, z: number, w: number, h: number, d: number, col: number) {
    b(x, h / 2, z, w, h, d, col);
    k.block(x, z, w, d, h);
  }
  function lamp(x: number, z: number, y: number) {
    b(x, y, z, 2.12, 0.12, 0.41, steel);
    k.light(x, y - 0.077, z, 2, 0.35);
  }
  const teachers: T.Group[] = [],
    pupils: T.Group[] = [];
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 320;
  const chalk = cv.getContext('2d')!,
    map = new T.CanvasTexture(cv);
  map.colorSpace = T.SRGBColorSpace;
  const panel = new T.MeshBasicMaterial({ map, toneMapped: false });
  for (const z of wings) {
    // This teaching bay sits inside the same shell as the street facade.
    for (const s of [-1, 1]) {
      const x = -44 + s * 21.5;
      solid(x, z, 29, 3.65, 14, cream);
      for (const side of [-1, 1]) {
        const front = z + side * 7;
        b(x, 1.85, front, 28.4, 1.92, 0.19, blue);
        b(x, 0.7, front, 28.6, 0.32, 0.2, 0xe4be66);
        for (let j = -8; j <= 8; j++) b(x + j * 1.72, 1.8, front, 0.16, 3.6, 0.37, cream);
      }
      const u = -44 + s * 4.35;
      solid(u, z + 6.9, 5.3, 0.94, 0.21, cream);
      k.block(u, z + 6.9, 5.3, 0.22, 3.65);
      k.pane(u, 1.94, z + 6.9, 5.3, 2.06);
      b(u, 3.3, z + 6.9, 5.3, 0.7, 0.21, cream);
      for (let j = -2; j <= 2; j++) b(u + j * 1.29, 1.95, z + 6.9, 0.073, 2.12, 0.17, steel);
      b(-44 + s * 1.7, 1.44, z + 6.9, 0.12, 2.88, 0.37, wood);
    }
    b(-44, 3.33, z + 6.9, 3.4, 0.76, 0.23, cream);
    b(-44, 3.08, z + 7.73, 5, 0.17, 1.8, orange);
    solid(-44, z - 6.88, 14, 3.65, 0.24, cream);
    b(-44, 0.012, z, 14, 0.024, 14, 0xe3cfab);
    for (let j = -6; j <= 6; j++) b(-44 + j, 0.028, z, 0.02, 0.006, 13.8, 0xc3a886);
    for (const side of [-1, 1]) {
      b(-44 + side * 6.92, 0.46, z, 0.14, 0.91, 13.6, 0x829e91);
      for (const d of [-4, 0, 4]) lamp(-44 + side * 3, z + d, 3.52);
    }
    const board = new T.Mesh(new T.PlaneGeometry(6.1, 1.91), panel);
    board.position.set(-44, 2, z - 6.68);
    scene.add(board);
    b(-44, 2, z - 6.72, 6.27, 2.07, 0.06, wood);
    solid(-44, z - 3.58, 1.9, 0.96, 0.69, wood);
    b(-44, 1, z - 3.58, 2.01, 0.08, 0.77, cream);
    const teacher = makeStudent({ top: 0x256961, ponytails: true, backpack: false });
    teacher.position.set(-45.44, 0.03, z - 4.6);
    teacher.scale.setScalar(0.54);
    teacher.name = 'lesson-teacher';
    teachers.push(teacher);
    scene.add(teacher);
    k.block(-45.44, z - 4.6, 0.42, 0.42, 1.85);
    for (const side of [-1, 1])
      for (let row = 0; row < 3; row++)
        for (let col = 0; col < 2; col++) {
          const x = -44 + side * (2 + col * 2.38),
            v = z - 1.63 + row * 2.55;
          b(x, 0.76, v, 1.45, 0.085, 0.77, 0xd29558);
          b(x, 0.61, v, 1.31, 0.23, 0.63, wood);
          b(x, 0.815, v, 0.42, 0.034, 0.31, side > 0 ? 0x5b9db2 : 0xc05942);
          b(x, 0.43, v + 0.78, 0.59, 0.08, 0.57, 0x508484);
          b(x, 0.7, v + 1.02, 0.59, 0.52, 0.08, 0x508484);
          for (const dx of [-1, 1])
            for (const dz of [-1, 1]) {
              b(x + dx * 0.62, 0.36, v + dz * 0.29, 0.05, 0.72, 0.05, steel);
              b(x + dx * 0.23, 0.23, v + 0.78 + dz * 0.21, 0.04, 0.46, 0.04, steel);
            }
          k.block(x, v + 0.34, 1.55, 1.51, 1.2);
          if ((side < 0 && row === 0 && col === 1) || (side > 0 && row === 2 && col === 0) || z !== 65)
            continue;
          const child = makeStudent({
            articulated: true,
            backpack: false,
            ponytails: col === 0,
            top: row === 1 ? 0xb53c33 : 0x3d6a91,
          });
          child.scale.setScalar(0.43);
          child.rotation.y = Math.PI;
          child.position.set(x, -0.09, v + 0.77);
          for (const leg of [child.userData.legL, child.userData.legR]) {
            leg.rotation.x = -1.46;
            leg.userData.knee.rotation.x = 1.48;
          }
          for (const arm of [child.userData.armL, child.userData.armR]) arm.rotation.x = -0.7;
          pupils.push(child);
          scene.add(child);
        }
  }
  // High clear-span hall with its entrance facing the courtyard.
  const gym = new Kit(scene, -16, 159.25, Math.PI);
  gym.sign(0, 4, 0, 6, 1.1, '体育馆', 'SPORTS HALL', '#16665f');
  gym.finish();
  for (const s of [-1, 1]) {
    solid(-16 + 11 * s, 159.5, 18, 8, 0.25, cream);
    solid(-16 + 19.9 * s, 171, 0.25, 8, 23, orange);
    for (let j = -4; j <= 4; j++) b(-16 + j * 4, 5.83, 171 + s * 11.5, 3.59, 2.6, 0.29, blue);
    const x = -16 + 14 * s;
    solid(x, 171, 0.15, 3.25, 0.15, steel);
    b(x - 0.5 * s, 3.28, 171, 1.08, 0.13, 0.12, steel);
    b(x - s, 3.42, 171, 0.1, 1.1, 1.83, cream);
    const rim = new T.Mesh(
      new T.TorusGeometry(0.235, 0.032, 6, 20),
      new T.MeshStandardMaterial({ color: 0xcf4f22 }),
    );
    rim.position.set(x - 1.31 * s, 3.05, 171);
    rim.rotation.x = Math.PI / 2;
    scene.add(rim);
    b(-16, 0.04, 171 + s * 7.5, 28, 0.01, 0.08, cream);
    b(x, 0.04, 171, 0.08, 0.01, 15, cream);
  }
  b(-16, 5.65, 159.5, 4, 4.7, 0.25, cream);
  solid(-16, 182.5, 40, 8, 0.25, cream);
  b(-16, 8.1, 171, 40.55, 0.28, 23.5, steel);
  b(-16, 0.015, 171, 40, 0.03, 23, 0xcca16e);
  b(-16, 0.045, 171, 0.075, 0.015, 15, cream);
  const ring = new T.Mesh(new T.RingGeometry(1.93, 2, 48), new T.MeshBasicMaterial({ color: cream }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(-16, 0.06, 171);
  scene.add(ring);
  for (let x = -32; x <= 0; x += 4) {
    b(x, 7.71, 171, 0.19, 0.51, 23, cream);
    for (const z of [165, 177]) lamp(x, z, 7.33);
  }
  // Carry the same object from the shoulder to the desk and back.
  const bag = new T.Group();
  bag.name = 'school-bag';
  function piece(w, h, d, x, y, z, color) {
    const mesh = new T.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.07), new T.MeshStandardMaterial({ color }));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    bag.add(mesh);
  }
  piece(0.91, 1, 0.45, 0, 1.68, -0.5, 0x142a4b);
  piece(0.76, 0.39, 0.21, 0, 1.46, -0.765, 0xf19d38);
  piece(0.36, 0.15, 0.05, 0, 1.95, -0.74, 0xfffadf);
  for (const s of [-1, 1]) piece(0.11, 0.85, 0.08, s * 0.33, 1.78, 0.3, 0x263753);
  k.finish();
  return {
    bagAt(i: number) {
      if (i < 0) {
        girl.children[0].add(bag);
        bag.position.set(0, 0, 0);
        bag.rotation.y = 0;
        bag.scale.setScalar(1);
      } else {
        scene.add(bag);
        bag.position.set(-41.57, 0.239, wings[i] + 3.15);
        bag.rotation.y = Math.PI;
        bag.scale.setScalar(0.48);
      }
      bag.children.slice(3).forEach((m) => (m.visible = i < 0));
    },
    board(title: string, line: string) {
      chalk.fillStyle = '#144a40';
      chalk.fillRect(0, 0, 1024, 320);
      chalk.textAlign = 'center';
      chalk.fillStyle = '#fff9d8';
      chalk.font = 'bold 97px sans-serif';
      chalk.fillText(title, 512, 154, 940);
      chalk.font = '48px sans-serif';
      chalk.fillText(line, 512, 252, 960);
      map.needsUpdate = true;
    },
    tick(t: number, p: T.Vector3) {
      for (const teacher of teachers) {
        teacher.visible = teacher.position.distanceToSquared(p) < 27 * 27;
        teacher.userData.armR.rotation.x = -0.73 + 0.55 * Math.sin(t * 2);
        teacher.userData.head.rotation.y = 0.25 * Math.cos(t);
      }
      for (const pupil of pupils) pupil.visible = pupil.position.distanceToSquared(p) < 30 * 30;
    },
  };
}
