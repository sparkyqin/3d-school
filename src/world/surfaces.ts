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

// A spray of individually shaded leaves with visible twigs and gaps between them.
export function spray() {
  const c = surface(256);
  function twig(x: number, y: number, a: number, len: number, depth: number) {
    const u = x + Math.cos(a) * len,
      v = y + Math.sin(a) * len;
    c.strokeStyle = '#67533b';
    c.lineWidth = depth * 0.94 + 0.55;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
    if (depth > 0) {
      for (let k = -1; k <= 1; k++)
        twig(u, v, a + k * 0.73 + Math.random() * 0.44 - 0.22, len * 0.68, depth - 1);
    } else
      for (let i = 0; i < 11; i++) {
        c.save();
        c.translate(u + Math.random() * 34 - 17, v + Math.random() * 32 - 16);
        c.rotate(Math.random() * 6.28);
        c.fillStyle = 'hsl(48 22% ' + (46 + Math.random() * 52) + '%)';
        c.beginPath();
        c.moveTo(-7, 0);
        c.quadraticCurveTo(1, -8, 9, 0);
        c.quadraticCurveTo(2, 6, -7, 0);
        c.fill();
        c.restore();
      }
  }
  for (let i = 0; i < 6; i++) twig(128, 128, i * 1.047, 37, 3);
  const map = finish(c);
  map.anisotropy = 1;
  return map;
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
