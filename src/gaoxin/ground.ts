import * as T from 'three';

// Local axes follow the main stretch of Keji 3rd Rd. North points up and left.
export function ground(scene: T.Scene) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 3072;
  const c = canvas.getContext('2d')!;
  c.scale(3072 / 560, 3072 / 560);
  c.translate(280, 210);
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
  rect(0, 70, 560, 560, '#869565');
  rect(-4, 100, 182, 170, '#d4cabb');
  rect(33, -76, 245, 120, '#b5b3a8');
  rect(123, 156, 78, 282, '#b8b0a2');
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
  // The patterned courts and the blue curve are visible from the gallery.
  for (const [x, z, r] of [
    [-47, 83, 4],
    [-35, 119, 4],
    [-54, 118, 5],
  ]) {
    for (let j = 0; j < 4; j++) {
      c.beginPath();
      c.strokeStyle = '#fff3d1';
      c.lineWidth = 0.16;
      c.arc(x, z, r + j * 0.52, 0, Math.PI * 2);
      c.stroke();
    }
  }
  for (const [r, col] of [
    [9, '#356594'],
    [6, '#86c7da'],
  ] as const) {
    c.beginPath();
    c.arc(11, 65, r, Math.PI, Math.PI * 2);
    c.fillStyle = col;
    c.fill();
  }
  path([-106, 17, -181, 56], 5, '#c6bca8');
  for (const z of [201, 235, 275]) path([-120, z, 34, z], 4, '#b2ac9f');
  path([38, 202, 38, 298, 140, 298], 6, '#a8a8a2');
  for (const x of [-118, -161, 36, 142]) path([x, -15, x, -124], 4, '#b6b4a9');
  for (let i = 0; i < 25; i++) rect(-100 + 4 * i, 232, 3, 0.14, '#ebe4ce');
  // East access lane curves round the south edge of the school.
  const lane = [
    95, 8, 95, 188, 94, 195, 90, 199, 84, 201, -82, 201, -92, 198, -96, 190, -96, 68, -83, 38, -83, 12,
  ];
  path(lane, 11, '#cec8b9');
  path(lane, 6.7, '#8b8b89');

  path([43, 201, 43, 286, 50, 300], 5, '#959187');
  path([-80, 149, -5, 149, 2, 153, 9, 159, 11, 192], 4, '#e5daca');
  for (const x of [-71, -18]) path([x, 42, x, 146], 3.6, '#c6baac');
  const road = '#646972',
    paint = '#efece1';
  for (const [line, width] of [
    [[163, -210, 163, 350], 23],
    [[-282, 344, -182, 323, 45, 319, 282, 319], 22],
    [[-100, -210, -100, 0], 14],
    [[-280, 94.5, -100, 0, 280, 0], 16],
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
        rect(x + s * 15, i + (x === -100 && s === -1 ? 7.875 : 0), 4, 0.48, paint);
        if (x > 0 || s < 0) rect(x + i * 1.45, s * 13, 0.7, 4, paint);
      }
  }
  for (const x of [-20, 66]) for (let i = 0; i < 5; i++) rect(x + i * 0.68, 0, 0.31, 15, paint);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 5; j++) rect(s * (50 + j * 0.78), s * 4, 0.25, 7.43, paint);
    rect(0, s * 7.62, 34, 0.18, '#e7c47b');
    for (let i = -7; i <= 7; i++)
      for (const dir of [-1, 1])
        path([2 * i, 0, 2 * i + dir * 3.6, s * 3.8, 2 * i, s * 7.6], 0.125, '#efcc87');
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
  // Keep joint widths independent of the overview texture resolution.
  const pavement = new T.MeshStandardMaterial({ map });
  pavement.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      #include <map_fragment>
      vec2 pos = (vMapUv - .5) * vec2(560.,-560.) + vec2(0.,70.);
      float road = max(0.,(-100.-pos.x)*.525);
      float edge = abs(pos.y-road);
      bool plaza = pos.x > -90. && pos.x < 87. && pos.y>15. && pos.y<185.;
      bool field = pos.x>11. && pos.y>67.;
      bool sidewalk = edge>8.36 && edge<14.3 && abs(pos.x-163.)>12. && abs(pos.x+100.)>8.;
      if((plaza&&!field)||sidewalk){
        vec2 tile=pos*vec2(1.15,2.3);
        tile.x+=.5*mod(floor(tile.y),2.);
        vec2 size=fwidth(pos)*vec2(1.15,2.3);
        vec2 seam=abs(fract(tile)-.5);
        vec2 line=smoothstep(.481-size*.55,.5+size*.55,seam);
        float noise=fract(sin(dot(floor(tile),vec2(17.24,47.11)))*3456.32);
        float fade=1.-smoothstep(.2,1.,max(size.x,size.y));
        diffuseColor.rgb*=1.+fade*((noise-.5)*.079-.24*max(line.x,line.y));
      }
    `,
    );
  };
  const plane = new T.Mesh(new T.PlaneGeometry(560, 560), pavement);
  plane.rotation.x = -Math.PI / 2;
  plane.position.z = 70;
  plane.receiveShadow = true;
  scene.add(plane);
}
