import * as T from 'three';
import type { Kit } from './architecture';

// A small neighbourhood print gallery. Prints wrap the side walls, with
// a central bench and a clear path down either side.
export function gallery(k: Kit) {
  const bronze = 0xb99b6b,
    white = 0xf0eada,
    ink = 0x293632;
  const scenes = [
    ['#ffdfad', '#d08957', '#963f32', '#323f46'],
    ['#d2e9df', '#87b8b7', '#537e92', '#264355'],
    ['#eed8b2', '#aaa86f', '#4c7062', '#274b41'],
    ['#ebc3b2', '#bb7580', '#734563', '#26293a'],
  ];
  function print(x: number, z: number, angle: number, index: number, scale: number) {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 384;
    const c = cv.getContext('2d')!,
      palette = scenes[index % 4];
    c.fillStyle = palette[0];
    c.fillRect(0, 0, 512, 384);
    c.fillStyle = '#fffbe3';
    c.beginPath();
    c.arc(115 + ((index * 117) % 263), 121, 58, 0, Math.PI * 2);
    c.fill();
    for (let j = 1; j <= 3; j++) {
      c.fillStyle = palette[j];
      for (let u = 0; u < 512; u++) {
        const y =
          81 +
          j * 64 +
          Math.sin(u * 0.016 + index + j * 2) * 44 +
          Math.sin(u * 0.039 + j + index * 3) * 13 +
          Math.sin(u * 7) * 3;
        c.fillRect(u, y, 1, 384 - y);
        if (index % 2 && j === 2 && u % 29 === 0) c.fillRect(u, y - 35 - 17 * Math.cos(u), 27, 118);
      }
    }
    c.strokeStyle = '#fff5e6';
    c.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const u = 250 + 31 * i,
        v = 63 + Math.sin(i * 5 + index) * 36;
      c.beginPath();
      c.moveTo(u - 11, v);
      c.lineTo(u, v + 6);
      c.lineTo(u + 13, v - 2);
      c.stroke();
    }
    const map = new T.CanvasTexture(cv);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const plane = new T.Mesh(
      new T.PlaneGeometry(3.44 * scale, 2.58 * scale),
      new T.MeshBasicMaterial({ map, toneMapped: false }),
    );
    plane.rotation.y = angle;
    plane.position.set(x, 3.01, z);
    if (angle === 0) plane.name = 'little-artist';
    k.group.add(plane);
    for (const [d, w, h, col] of [
      [0.08, 3.84, 2.98, white],
      [0.16, 4, 3.14, bronze],
    ]) {
      k.box(
        x - d * Math.sin(angle),
        3.01,
        z - d * Math.cos(angle),
        angle ? 0.128 : w * scale,
        h * scale,
        angle ? w * scale : 0.128,
        col,
      );
    }
  }
  print(0, -7.39, 0, 1, 1.44);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) print(s * 6.66, -5.05 + 5 * i, (-s * Math.PI) / 2, (s + 1) * 1.5 + i, 1);
    k.box(s * 6.48, 5.26, 0, 0.1, 0.11, 14, ink);
    for (let i = 0; i < 3; i++) k.light(s * 6.45, 5.16, -5 + i * 5, 0.41, 0.64);
    k.pot(s * 5.34, 6.33);
    k.box(s * 4.48, 1.31, 6.38, 1.28, 2.54, 1.28, white);
    k.block(s * 4.48, 6.38, 1.28, 1.28);
    const sculpture = new T.Mesh(
      new T.TorusKnotGeometry(0.64, 0.159, 72, 8, 2, s < 0 ? 3 : 5),
      new T.MeshStandardMaterial({ color: s < 0 ? 0xb87242 : 0x368a7b, metalness: 0.39, roughness: 0.27 }),
    );
    sculpture.position.set(s * 4.48, 3.59, 6.38);
    sculpture.rotation.y = s * 0.63;
    k.group.add(sculpture);
  }
  k.box(0, 0.86, -1.7, 5.13, 0.22, 1.47, 0x825637);
  for (const x of [-2, 2]) k.box(x, 0.42, -1.7, 0.23, 0.84, 1.3, ink);
  k.block(0, -1.7, 5.13, 1.47, 1.1);
  k.footprints.push([0, -1.7, 5.13, 1.47]);
}
