import * as T from 'three';

// All texture sizes are powers of two. Pavers and brick courses use world-space UVs.
function surface(w = 512, h = w) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext('2d')!;
}
function finish(c: CanvasRenderingContext2D, grain = 0) {
  if (grain) {
    const { width, height } = c.canvas,
      im = c.getImageData(0, 0, width, height);
    for (let i = 0; i < im.data.length; i += 4) {
      const n = (Math.random() - 0.5) * grain;
      for (let k = 0; k < 3; k++) im.data[i + k] += n;
    }
    c.putImageData(im, 0, 0);
  }
  const tex = new T.CanvasTexture(c.canvas);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
export function masonry(brick = false) {
  const c = surface(),
    w = brick ? 64 : 128,
    h = brick ? 26 : 64;
  c.fillStyle = brick ? '#c4a797' : '#666863';
  c.fillRect(0, 0, 512, 512);
  const rows = brick ? 20 : 8,
    dy = 512 / rows;
  for (let j = 0; j < rows; j++)
    for (let i = -1; i < 512 / w; i++) {
      const x = (i + (j % 2) / 2) * w,
        y = dy * j;
      const tone = Math.random();
      c.fillStyle = brick
        ? 'hsl(' + (12 + tone * 7) + ' 32% ' + (39 + tone * 15) + '%)'
        : 'hsl(38 9% ' + (62 + tone * 12) + '%)';
      c.fillRect(x + 1, y + 1, w - 2, dy - 2);
      c.fillStyle = '#ffffff44';
      c.fillRect(x + 1, y + 1, w - 2, 1.4);
      c.fillStyle = '#110e1138';
      c.fillRect(x + 1, y + dy - 2.5, w - 2, 1.5);
      for (let k = 0; k < 18; k++) {
        c.fillStyle = k % 2 ? '#3134390b' : '#ffffff0c';
        c.fillRect(
          x + Math.random() * w,
          y + Math.random() * h,
          Math.random() * w * 0.24,
          1 + Math.random() * 3,
        );
      }
    }
  return finish(c, 31);
}
export function stoneGeometry(w: number, h: number, d: number) {
  const g = new T.BoxGeometry(w, h, d),
    uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) * (i < 8 ? d : w)) / 5, (uv.getY(i) * (i >= 8 && i < 16 ? d : h)) / 5);
  }
  return g;
}
export function lawn() {
  const c = surface();
  c.fillStyle = '#768442';
  c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 32000; i++) {
    const x = Math.random() * 512,
      y = Math.random() * 512;
    c.fillStyle = ['#31422677', '#e6c36766', '#55733ecc', '#89974bcc'][i % 4];
    if (i < 2300) {
      c.globalAlpha = 0.12;
      c.fillRect(x, y, Math.random() * 34, Math.random() * 25);
    } else {
      c.globalAlpha = 1;
      c.fillRect(x, y, 1 + Math.random() * 2, Math.random() * 6);
    }
  }
  return finish(c, 32);
}
export function elevation() {
  const c = surface(1024, 256);
  c.drawImage(masonry(true).image, 0, 0, 512, 256);
  c.drawImage(c.canvas, 0, 0, 512, 256, 512, 0, 512, 256);
  for (let i = 0; i < 6; i++) {
    const x = 22 + i * 170;
    c.fillStyle = '#392f29';
    c.fillRect(x - 5, 41, 140, 151);
    const sky = c.createLinearGradient(0, 45, 0, 187);
    sky.addColorStop(0, '#233846');
    sky.addColorStop(0.41, '#8ca7b9');
    sky.addColorStop(0.69, '#566772');
    sky.addColorStop(1, '#293b3c');
    c.fillStyle = sky;
    c.fillRect(x, 46, 130, 142);
    for (let j = 0; j < 3; j++) {
      c.fillStyle = '#eee6d777';
      c.fillRect(x + j * 44, 46, 42, Math.random() * 65);
      c.fillStyle = '#ece6d9';
      c.fillRect(x + j * 44, 45, 3, 145);
    }
    c.fillStyle = '#fff6ec';
    c.fillRect(x, 85, 130, 4);
    c.fillStyle = '#27171388';
    c.fillRect(x - 10, 192, 150, 12);
    c.fillStyle = '#c4bcb0';
    c.fillRect(x - 10, 190, 150, 6);
  }
  const shade = c.createLinearGradient(0, 0, 0, 56);
  shade.addColorStop(0, '#130d0ba0');
  shade.addColorStop(1, '#130d0b00');
  c.fillStyle = shade;
  c.fillRect(0, 0, 1024, 56);
  return finish(c, 7);
}

// Forked sprays have an anchored stem, an asymmetric outline and lobed leaves.
// A fixed seed keeps branch silhouettes stable when switching quality or revisiting.
export function spray() {
  const c = surface(512);
  let seed = 54;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const outline = new Path2D(
    'M0 4 L-10 6 -8 1 -16 -6 -9 -7 -10 -15 -4 -11 0 -24 5 -10 10 -14 9 -6 15 -5 8 1 10 6 Z',
  );
  function twig(x: number, y: number, a: number, len: number, d: number) {
    const u = x + Math.sin(a) * len,
      v = y - Math.cos(a) * len;
    c.strokeStyle = d > 1 ? '#74563a' : '#a88d62';
    c.lineWidth = 1 + d * 1.28;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + (u - x) * 0.32, y + (v - y) * 0.61, u, v);
    c.stroke();
    if (d) {
      for (let t = -1; t <= 1; t++)
        twig(
          u,
          v,
          a * 0.84 + t * (0.58 + rnd() * 0.49) + rnd() * 0.57 - 0.28,
          len * (0.54 + rnd() * 0.21),
          d - 1,
        );
      return;
    }
    const shade = 49 + rnd() * 38;
    for (let j = 0; j < 6; j++) {
      c.save();
      c.translate(u + (rnd() - 0.5) * 67, v + (rnd() - 0.5) * 72);
      c.rotate(a + (rnd() - 0.5) * 4.7);
      const size = 0.47 + rnd() * 0.71;
      c.scale(size * (0.48 + rnd() * 0.63), size);
      c.fillStyle = 'hsl(' + (32 + rnd() * 20) + ' 20% ' + (shade + rnd() * 18) + '%)';
      c.fill(outline);
      c.fillStyle = '#60472140';
      c.fill(new Path2D('M0 4 L-10 6 -8 1 -16 -6 -9 -7 -10 -15 -4 -11 0 -24 Z'));
      c.strokeStyle = '#fff1b987';
      c.lineWidth = 0.86;
      c.beginPath();
      c.moveTo(0, 7);
      c.lineTo(0, -16);
      c.stroke();
      c.restore();
    }
  }
  for (const [x, y, a, len] of [
    [248, 484, -0.82, 103],
    [248, 484, 0.84, 94],
    [248, 484, 0.06, 150],
    [248, 408, -0.42, 119],
  ])
    twig(x, y, a, len, 3);
  const map = finish(c);
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping;
  map.anisotropy = 1;
  return map;
}

export function sprayShape() {
  // Curve both axes so even an edge-on branch has volume.
  const g = new T.PlaneGeometry(1, 1, 2, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i);
    p.setZ(i, 0.44 * x * x + 0.33 * y * y + 0.22 * x * y - 0.068);
  }
  g.computeVertexNormals();
  return g;
}
export function shade() {
  const c = surface();
  for (let i = 0; i < 10000; i++) {
    let a = Math.random() * 6.28,
      r = Math.sqrt(Math.random()) * 245;
    const x = 256 + Math.cos(a) * r,
      y = 256 + Math.sin(a) * r;
    c.fillStyle = 'rgba(14,25,42,' + 0.23 * (1 - r / 256) + ')';
    c.beginPath();
    c.ellipse(x, y, 4 + Math.random() * 11, 4 + Math.random() * 6, a, 0, Math.PI * 2);
    c.fill();
  }
  return finish(c);
}
