import * as THREE from 'three';
/* ============================================================
   纹理工具
============================================================ */
export function makeGroundTexture(base, dotFn) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = base;
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) {
    x.fillStyle = dotFn(Math.floor(Math.random() * 80));
    x.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
export function makeWallTexture(baseColor, winColor = '#bfe3ff', cols = 6, rows = 1) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = baseColor;
  x.fillRect(0, 0, 512, 128);
  const margin = 30,
    gap = 14;
  const ww = (512 - margin * 2 - gap * (cols - 1)) / cols;
  const wh = (128 - margin * 2 - gap * (rows - 1)) / rows;
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < cols; i++) {
      const wx = margin + i * (ww + gap),
        wy = margin + r * (wh + gap);
      x.fillStyle = '#ffffff';
      x.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
      x.fillStyle = winColor;
      x.fillRect(wx, wy, ww, wh);
      x.fillStyle = 'rgba(255,255,255,0.3)';
      x.beginPath();
      x.moveTo(wx, wy + wh);
      x.lineTo(wx + ww * 0.4, wy + wh);
      x.lineTo(wx + ww * 0.05, wy);
      x.lineTo(wx, wy);
      x.fill();
    }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}
export function makeCityWindowTexture(baseColor, lit = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = baseColor;
  x.fillRect(0, 0, 256, 256);
  const cols = 8,
    rows = 8,
    margin = 12,
    gap = 8;
  const ww = (256 - margin * 2 - gap * (cols - 1)) / cols;
  const wh = (256 - margin * 2 - gap * (rows - 1)) / rows;
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < cols; i++) {
      const wx = margin + i * (ww + gap),
        wy = margin + r * (wh + gap);
      x.fillStyle = '#3a4a5a';
      x.fillRect(wx, wy, ww, wh);
      if (lit && Math.random() > 0.5) {
        x.fillStyle = ['#ffe082', '#fff59d', '#ffd54f'][Math.floor(Math.random() * 3)];
        x.fillRect(wx, wy, ww, wh);
      }
    }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const streets = new Map<boolean, THREE.CanvasTexture>();
export function makeRoadTexture(horizontal = true) {
  const cached = streets.get(horizontal);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = c.height = 768;
  const g = c.getContext('2d')!;
  let seed = 741;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  if (!horizontal) {
    g.translate(768, 0);
    g.rotate(Math.PI / 2);
  }
  // Continuous tyre wear, crumbled paint, and patches of fresh bitumen.
  g.fillStyle = '#54575a';
  g.fillRect(0, 0, 768, 768);
  for (const y of [0, 768, 96, 216, 278, 336, 432, 490, 552, 672]) {
    const width = y === 0 || y === 768 ? 70 : 39;
    const track = g.createLinearGradient(0, y - width, 0, y + width);
    track.addColorStop(0, '#11172400');
    track.addColorStop(0.5, width === 70 ? '#14171982' : '#14171941');
    track.addColorStop(1, '#11172400');
    g.fillStyle = track;
    g.fillRect(0, y - width, 768, 2 * width);
  }
  for (let i = 0; i < 125; i++) {
    g.fillStyle = i % 2 ? '#e4ddc108' : '#141d2510';
    g.beginPath();
    g.ellipse(rand() * 768, rand() * 768, rand() * 95, 2 + rand() * 18, 0.07 * rand(), 0, Math.PI * 2);
    g.fill();
  }
  for (const y of [52, 716]) {
    for (let j = 0; j < 2; j++) {
      g.beginPath();
      let x = 48 + j * 395 + 56 * rand(),
        v = y;
      g.moveTo(x, v);
      for (let i = 0; i < 36; i++) {
        x += rand() * 8;
        v += (rand() - 0.5) * 15;
        g.lineTo(x, v);
      }
      g.strokeStyle = '#1f21249c';
      g.lineWidth = 1.25;
      g.stroke();
    }
  }
  g.fillStyle = '#dcac57';
  for (const y of [374, 389]) g.fillRect(0, y, 768, 5);
  g.fillStyle = '#dfdcd0';
  for (const y of [33, 729]) g.fillRect(0, y, 768, 6);
  for (const y of [186, 576]) g.fillRect(0, y, 348, 5);
  for (let i = 0; i < 5500; i++) {
    g.fillStyle = '#47454492';
    g.fillRect(rand() * 768, rand() * 768, 1 + 4 * rand(), 1 + rand() * 3);
  }
  const im = g.getImageData(0, 0, 768, 768);
  for (let i = 0; i < im.data.length; i += 4) {
    const d = (rand() + rand() - 1) * 37;
    for (let j = 0; j < 3; j++) im.data[i + j] += d;
  }
  g.putImageData(im, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  streets.set(horizontal, tex);
  return tex;
}
