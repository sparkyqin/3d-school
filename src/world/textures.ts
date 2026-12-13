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
  c.width=c.height=256
  const ctx=c.getContext('2d')!
  ctx.fillStyle='#43484b';ctx.fillRect(0,0,256,256)
  for(let i=0;i<20000;i++){
    ctx.fillStyle=i%2?'#ffffff0d':'#161b1e1c'
    ctx.fillRect(Math.random()*256,Math.random()*256,1,1)
  }
  if(!horizontal){ctx.translate(256,0);ctx.rotate(Math.PI/2)}
  ctx.fillStyle='#e5b456'
  for(const y of [124,130])ctx.fillRect(0,y,256,2.4)
  ctx.fillStyle='#e6e4dc'
  for(const y of [12,242])ctx.fillRect(0,y,256,3)
  for(const y of [66,188])ctx.fillRect(0,y,116,2.6)
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=4
  return tex
}
