import * as T from 'three';

// Local axes follow the main stretch of Keji 3rd Rd. North points up and left.
export function ground(scene: T.Scene) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 3072;
  const c = canvas.getContext('2d')!;
  c.scale(6, 6);
  c.translate(256, 204);
  const rect = (x: number, z: number, w: number, h: number, col: string) => {
    c.fillStyle = col;
    c.fillRect(x - w / 2, z - h / 2, w, h);
  };
  function path(points: number[], w: number, col: string, dashes: number[] = []) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.setLineDash(dashes);
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.stroke();
    c.setLineDash([]);
  }
  rect(0, 52, 512, 512, '#869565');
  rect(-4, 100, 182, 170, '#d4cabb');
  rect(33, -76, 245, 120, '#b5b3a8');
  rect(123, 129, 78, 228, '#b8b0a2');
  rect(-130, 58, 62, 93, '#92996d');
  for (let j = 0; j < 2; j++) {
    const z = 82.5 + j * 35;
    rect(-44, z, 73, 21, '#d3c5ad');
    for (let i = 0; i < 6; i++) {
      c.fillStyle = ['#c57562', '#ecad5a', '#79a7ae', '#e9dfb6', '#da8883', '#809c77'][i];
      c.beginPath();
      c.arc(-60 + i * 8, z + Math.sin(i * 2) * 3, 4, 0, Math.PI * 2);
      c.fill();
    }
  }
  for (let j = 0; j < 2; j++)
    path([-2, 61 + j * 2, 11, 58 + j * 2, 24, 63 + j * 2, 65, 60 + j * 2], 1.9, j ? '#729aa9' : '#dd9063');
  const road = '#646972',
    paint = '#efece1';
  for (const [line, width] of [
    [[163, -210, 163, 310], 23],
    [[-100, -210, -100, 0], 14],
    [[-256, 82, -100, 0, 260, 0], 16],
    [[-256, 280, 260, 280], 24],
  ] as [number[], number][]) {
    path(line, width + 13, '#c8c4b9');
    path(line, width + 0.65, paint);
    path(line, width, road);
    for (const d of [-1, 1]) {
      const a = line.slice();
      for (let i = 0; i < a.length; i += 2) {
        if (line[0] === line[2]) a[i] += (d * width) / 4;
        else a[i + 1] += (d * width) / 4;
      }
      path(a, 0.16, paint, [4, 5]);
    }
    path(line, 0.34, '#ecc460');
  }
  for (const x of [-100, 163]) {
    rect(x, 0, 26, 19, road);
    for (let i = -7; i <= 7; i++)
      for (const s of [-1, 1]) {
        rect(x + s * 15, i, 4, 0.48, paint);
        if (x > 0 || s < 0) rect(x + i * 1.45, s * 13, 0.7, 4, paint);
      }
  }
  for (const x of [-20, 66]) for (let i = 0; i < 5; i++) rect(x + i * 0.68, 0, 0.31, 15, paint);
  for (let i = -10; i < 10; i++) {
    const u = i * 2;
    for (const s of [-1, 1]) path([u, 1, u + s * 6, 7], 0.11, '#e8b644');
  }
  // Oval running lanes, two half pitches and the eastern row of courts.
  rect(47, 126, 71, 117, '#688e76');
  function oval(r: number, col: string, fill = false) {
    c.beginPath();
    c.arc(35, 98, r, Math.PI, Math.PI * 2);
    c.arc(35, 154, r, 0, Math.PI);
    c.closePath();
    c.lineWidth = 0.14;
    c.strokeStyle = c.fillStyle = col;
    if (fill) c.fill();
    else c.stroke();
  }
  oval(22, '#c56752', true);
  oval(15.7, '#629269', true);
  for (let i = 0; i <= 5; i++) oval(16 + 1.13 * i, paint);
  for (let i = 0; i < 12; i++) rect(35, 102 + i * 4, 28, 4, i % 2 ? '#5e905d' : '#659969');
  function court(x: number, z: number, w: number, d: number, basket = false) {
    if (basket) rect(x, z, w + 2, d + 2, '#407b75');
    c.strokeStyle = paint;
    c.lineWidth = 0.18;
    c.strokeRect(x - w / 2, z - d / 2, w, d);
    rect(x, z, w, 0.17, paint);
    c.beginPath();
    c.arc(x, z, w * 0.135, 0, Math.PI * 2);
    c.stroke();
    for (const s of [-1, 1]) c.strokeRect(x - w * 0.21, z + (s * d) / 2, w * 0.42, -s * d * 0.18);
  }
  court(35, 126, 26, 48);
  for (let j = 0; j < 3; j++) court(69, 94 + j * 31, 14, 27, true);
  for (const x of [-15, 2]) court(x, -70, 14, 27, true);
  const data = c.getImageData(0, 0, 3072, 3072);
  for (let i = 0; i < data.data.length; i += 4) {
    const d = 11 * (Math.random() - 0.5);
    for (let j = 0; j < 3; j++) data.data[i + j] += d;
  }
  c.putImageData(data, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const plane = new T.Mesh(new T.PlaneGeometry(512, 512), new T.MeshStandardMaterial({ map }));
  plane.rotation.x = -Math.PI / 2;
  plane.position.z = 52;
  plane.receiveShadow = true;
  scene.add(plane);
}
