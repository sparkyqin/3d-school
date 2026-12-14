import * as T from 'three';
import type { Kit } from './architecture';
import { classroomLight } from './daylight';

// Pleated panels gather at a fabric tie; the open central panes stay unobstructed.
export function classroomDetails(k: Kit) {
  const fabric = new T.PlaneGeometry(1, 1, 24, 9);
  const p = fabric.attributes.position;
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i),
      v = 0.5 - p.getY(i);
    const phase = u * 26 + 0.33 * Math.cos(v * 5 + u);
    const tuck = Math.exp(-Math.pow((v - 0.68) * 10, 2));
    const fold = Math.cos(phase);
    p.setXYZ(
      i,
      u * (1.08 - 0.61 * tuck + 0.15 * v),
      5.48 - v * 3.48 + 0.033 * v * fold,
      0.09 * Math.sin(phase) * (1 - 0.42 * tuck) + v * 0.064,
    );
    const value = 0.78 + 0.17 * fold;
    colors.push(value * 0.79, value * 0.96, value);
  }
  fabric.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  fabric.computeVertexNormals();
  const material = new T.MeshStandardMaterial({
    color: 0x8bb6b1,
    side: T.DoubleSide,
    roughness: 1,
    vertexColors: true,
  });
  const panels = new T.InstancedMesh(fabric, material, 10);
  let n = 0;
  for (const side of [-1, 1]) {
    k.box(side * 18.15, 5.52, 0, 0.13, 0.13, 23.6, 0x795635);
    for (let j = -2; j <= 2; j++) {
      const z = j * 4;
      const m = new T.Matrix4().makeRotationY((-side * Math.PI) / 2).setPosition(18.09 * side, 0, z);
      panels.setMatrixAt(n++, m);
      k.box(side * 18.04, 3.12, z, 0.23, 0.15, 0.65, 0xc38c49);
    }
    for (const z of [-9.22, 2.73, 9.29]) k.planters.push([17.99 * side, 1.98, z]);
  }
  panels.receiveShadow = panels.castShadow = true;
  k.group.add(panels);
  // Folded exercise books, ruled paper and handwriting on alternate desks.
  const sheet = new T.PlaneGeometry(1.28, 0.922, 20, 1);
  const pos = sheet.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = Math.abs(pos.getX(i));
    pos.setZ(i, 0.064 * Math.sin(Math.PI * Math.pow(u / 0.64, 0.63)) + 0.011 * u);
  }
  sheet.computeVertexNormals();
  sheet.rotateX(-Math.PI / 2);
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 384;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#fff6d9';
  ctx.fillRect(0, 0, 512, 384);
  for (const x of [0, 256]) {
    ctx.fillStyle = '#ad493c';
    ctx.font = 'bold 24px serif';
    ctx.fillText(x ? '秋日观察' : '课堂笔记', x + 29, 46);
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = '#82a7b0';
      ctx.fillRect(x + 20, 69 + 30 * i, 216, 2);
    }
    ctx.strokeStyle = '#364a67';
    ctx.lineWidth = 2;
    for (let j = 0; j < (x ? 2 : 7); j++) {
      ctx.beginPath();
      ctx.moveTo(x + 29, 89 + j * 30);
      for (let i = 0; i < 61 - 7 * (j % 3); i++)
        ctx.lineTo(x + 31 + 3 * i, 90 + Math.sin(i * 2.9 + j * 3) * 6 + Math.cos(i * 5) * 5 + j * 30);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#b9612f';
  ctx.beginPath();
  ctx.ellipse(372, 218, 39, 68, 0.58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#68452d';
  ctx.beginPath();
  ctx.moveTo(321, 293);
  ctx.lineTo(401, 169);
  ctx.stroke();
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const books = new T.InstancedMesh(
    sheet,
    classroomLight(new T.MeshStandardMaterial({ map: tex, roughness: 0.91 })),
    8,
  );
  const colorsOfBottle = [0x448989, 0x9f5045, 0xd4ac52, 0x4776a3];
  const bottle = new T.LatheGeometry(
    [
      [0, 0],
      [0.134, 0],
      [0.141, 0.041],
      [0.141, 0.494],
      [0.109, 0.52],
      [0.109, 0.55],
      [0.138, 0.55],
      [0.138, 0.66],
      [0.102, 0.68],
      [0, 0.68],
    ].map(([x, y]) => new T.Vector2(x, y)),
    12,
  );
  bottle.scale(0.76, 0.84, 0.76);
  const bottles = new T.InstancedMesh(
    bottle,
    classroomLight(new T.MeshStandardMaterial({ metalness: 0.18, roughness: 0.35 })),
    4,
  );
  for (let i = 0; i < 8; i++) {
    const s = i < 4 ? -1 : 1,
      z = -4.3 + (i % 4) * 3.55,
      x = s * 13.4;
    books.setMatrixAt(
      i,
      new T.Matrix4()
        .makeRotationY(Math.sin(i * 7) * 0.126)
        .setPosition(x + (i % 2 ? 0.81 : -0.81), 2.009, z + 0.021),
    );
    if (i % 2 === 1) {
      bottles.setMatrixAt((i - 1) / 2, new T.Matrix4().makeTranslation(x - 1.43, 1.916, z - 0.466));
      bottles.setColorAt((i - 1) / 2, new T.Color(colorsOfBottle[(i - 1) / 2]));
    }
  }
  books.receiveShadow = bottles.castShadow = bottles.receiveShadow = true;
  k.group.add(books, bottles);
}
