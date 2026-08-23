import * as THREE from 'three';
/* ============================================================
   纹理工具
============================================================ */
export function makeGroundTexture(base, dotFn) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) {
    x.fillStyle = dotFn(Math.floor(Math.random() * 80));
    x.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
export function makeWallTexture(baseColor, winColor = '#bfe3ff', cols = 6, rows = 1) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = baseColor; x.fillRect(0, 0, 512, 128);
  const margin = 30, gap = 14;
  const ww = (512 - margin * 2 - gap * (cols - 1)) / cols;
  const wh = (128 - margin * 2 - gap * (rows - 1)) / rows;
  for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
    const wx = margin + i * (ww + gap), wy = margin + r * (wh + gap);
    x.fillStyle = '#ffffff'; x.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
    x.fillStyle = winColor; x.fillRect(wx, wy, ww, wh);
    x.fillStyle = 'rgba(255,255,255,0.3)';
    x.beginPath(); x.moveTo(wx, wy + wh); x.lineTo(wx + ww * 0.4, wy + wh);
    x.lineTo(wx + ww * 0.05, wy); x.lineTo(wx, wy); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t;
}
export function makeCityWindowTexture(baseColor, lit = false) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = baseColor; x.fillRect(0, 0, 256, 256);
  const cols = 8, rows = 8, margin = 12, gap = 8;
  const ww = (256 - margin * 2 - gap * (cols - 1)) / cols;
  const wh = (256 - margin * 2 - gap * (rows - 1)) / rows;
  for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
    const wx = margin + i * (ww + gap), wy = margin + r * (wh + gap);
    x.fillStyle = '#3a4a5a'; x.fillRect(wx, wy, ww, wh);
    if (lit && Math.random() > 0.5) {
      x.fillStyle = ['#ffe082', '#fff59d', '#ffd54f'][Math.floor(Math.random() * 3)];
      x.fillRect(wx, wy, ww, wh);
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export function makeRoadTexture(horizontal = true) {
  const c = document.createElement('canvas');
  if (horizontal) { c.width = 64; c.height = 256; }
  else { c.width = 256; c.height = 64; }
  const x = c.getContext('2d');
  x.fillStyle = '#33373d'; x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 1500; i++) {
    const g = 40 + Math.floor(Math.random() * 30);
    x.fillStyle = `rgb(${g},${g},${g + 2})`;
    x.fillRect(Math.random() * c.width, Math.random() * c.height, 2, 2);
  }
  x.fillStyle = '#f4d03f';
  if (horizontal) { for (let i = 0; i < 256; i += 48) x.fillRect(30, i, 4, 24); }
  else { for (let i = 0; i < 256; i += 48) x.fillRect(i, 30, 24, 4); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
