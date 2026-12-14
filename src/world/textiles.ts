import * as T from 'three';
import type { Kit } from './architecture';

// Yarn variation and narrow bands woven into the coverlet.
function weave() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#c99a6c';
  c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 512; i++) {
    c.fillStyle = i % 3 ? '#49281313' : '#ffecd82a';
    c.fillRect(0, i, 512, 1);
    c.fillRect(i, 0, 1, 512);
  }
  for (const i of [0, 128, 256, 384, 512]) {
    c.fillStyle = '#6438184a';
    c.fillRect(i - 14, 0, 28, 512);
    c.fillRect(0, i - 14, 512, 28);
    c.fillStyle = '#fff0ceab';
    for (const d of [-19, 19]) {
      c.fillRect(i + d, 0, 3, 512);
      c.fillRect(0, i + d, 512, 3);
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(2.6, 0.61);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
export function bedroom(k: Kit, shades: T.MeshStandardMaterial[]) {
  const cloth = new T.PlaneGeometry(8.6, 1.95, 96, 28);
  const pos = cloth.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i),
      v = pos.getY(i);
    const edge = Math.max(0, Math.abs(u) - 3.08);
    const fold = 0.04 * Math.sin(u * 7 + v) + 0.016 * Math.cos(15 * u - v * 3);
    const x = Math.sign(u) * (Math.min(3.08, Math.abs(u)) + 0.28 * Math.tanh(edge * 4) + edge * 0.048);
    pos.setXYZ(
      i,
      x,
      1.84 + fold - (edge * edge) / (edge + 0.22) + 0.014 * Math.cos(v * 14),
      -v + 0.04 * Math.sin(u * 4),
    );
  }
  cloth.computeVertexNormals();
  const blanket = new T.Mesh(
    cloth,
    new T.MeshStandardMaterial({ map: weave(), side: T.DoubleSide, roughness: 0.96 }),
  );
  blanket.name = 'woven-cover';
  blanket.position.set(-11, 0, -1.15);
  blanket.receiveShadow = blanket.castShadow = true;
  k.group.add(blanket);
  k.box(-11, 5.19, -9.33, 9.46, 0.064, 0.064, 0xa88450);
  const panels: T.Mesh[] = [];
  const linen = new T.MeshStandardMaterial({ color: 0x86a39b, roughness: 1, side: T.DoubleSide });
  for (const s of [-1, 1]) {
    const g = new T.PlaneGeometry(1, 4.71, 88, 14);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5,
        v = p.getY(i),
        phase = u * 44 + 0.15 * v;
      p.setXYZ(
        i,
        -s * (u + 0.006 * Math.sin(v * 1.65 + u * 4)),
        v + 0.036 * Math.cos(phase),
        (0.13 - 0.016 * v) * Math.sin(phase),
      );
    }
    g.computeVertexNormals();
    const panel = new T.Mesh(g, linen);
    panel.name = 'Curtain' + s;
    panel.position.set(-11 + s * 4.56, 2.77, -9.49);
    panel.scale.x = 1.4;
    k.group.add(panel);
    panels.push(panel);
    for (let j = 0; j < 2; j++) {
      k.box(-11 + s * 4, 0.38 + j * 0.58, 2.65, 1.24, 0.51, 0.068, 0xb87950);
      k.box(-11 + s * 4, 0.48 + j * 0.58, 2.58, 0.36, 0.068, 0.1, 0xc39c64);
    }
  }
  for (let i = 0; i < 5; i++) {
    const h = 0.83 + 0.15 * Math.cos(i * 4);
    k.box(
      -9.33 + i * 0.19,
      1.82 + h * 0.5,
      -8.48,
      0.178,
      h,
      0.59,
      [0x974b39, 0xf1dfba, 0x495f69, 0x967648, 0x375346][i],
    );
    k.box(-9.33 + i * 0.19, 2.01, -8.178, 0.17, 0.05, 0.018, 0xeed8ad);
  }
  k.box(-11, 1.84, -7.69, 1.74, 0.06, 0.54, 0x35363a);
  for (let i = 0; i < 14; i++)
    for (let j = 0; j < 4; j++)
      k.box(-11.77 + i * 0.118, 1.88, -7.86 + j * 0.11, 0.099, 0.032, 0.088, 0xadb6b5);
  k.box(-15.69, 0.21, -2.4, 0.12, 0.32, 14, 0x94694b);
  k.box(-11, 0.21, -9.65, 9.7, 0.32, 0.12, 0x94694b);
  let closed = false,
    lit = true;
  return {
    action(x: number, z: number) {
      if (Math.hypot(x - 13, z - 200) < 3.3) return closed ? '拉开窗帘' : '拉上窗帘';
      if (Math.hypot(Math.abs(x - 13) - 4, z - 210.38) < 2.85) return lit ? '关闭床头灯' : '打开床头灯';
      return '';
    },
    toggle(a: string) {
      if (a.includes('窗帘')) closed = !closed;
      else lit = !lit;
    },
    tick(dt: number) {
      const f = 1 - Math.exp(-dt * 5);
      for (const p of panels) p.scale.x += ((closed ? 4.58 : 1.4) - p.scale.x) * f;
      for (const m of shades) m.emissiveIntensity += ((lit ? 0.77 : 0) - m.emissiveIntensity) * f;
      k.group.userData.light = lit;
      k.group.userData.curtain = panels[0].scale.x;
    },
  };
}
