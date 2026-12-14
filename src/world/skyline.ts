import * as T from 'three';
import { addCollider } from './collision';
import { dusk } from './daylight';
import { blocks } from './landscape';
import { plaster } from './facades';

// Storeys are measured in world units on all four elevations. Shadow reveals,
// glazing, roller shades and room lights share a single program across the city.
function elevation() {
  const mat = new T.MeshStandardMaterial({ roughness: 0.77 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.twilight = dusk;
    const decl = 'varying vec3 bay; varying float address;\n';
    s.vertexShader =
      decl +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
   #include <begin_vertex>
   vec3 ext=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
   float span=abs(normal.x)>.5?ext.z:ext.x;
   address=fract(dot(instanceMatrix[3].xz,vec2(.7171,.2837)));
   bay=vec3(uv*vec2(floor(span/3.9+.5),floor(ext.y/4.7+.5)),1.-abs(normal.y));`,
      );
    s.fragmentShader =
      decl +
      'uniform float twilight;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
   #include <color_fragment>
   vec2 cell=floor(bay.xy),q=fract(bay.xy);
   float seed=fract(sin(dot(cell+address,vec2(47.32,17.53)))*1344.191);
   vec2 p=abs(q-.5);
   float paneWidth=address<.35?.44:.347;
   float aa=clamp(fwidth(bay.x)*.48,.003,.065);
   vec2 e=vec2(paneWidth,.324)-p;
   float rim=min(e.x,e.y);
   float pane=smoothstep(0.,aa,rim)*bay.z;
   float glint=smoothstep(.0,1.,q.y);
   float blind=step(1.-seed*.42,q.y)*step(.31,seed);
   vec3 tint=mix(vec3(.029,.066,.082),vec3(.214,.31,.35),glint)*(.61+.5*seed);
   tint=mix(tint,vec3(.28,.264,.209),blind*.76);
   float bars=smoothstep(.012,.012+aa,min(abs(q.x-.5),abs(q.y-.663)));
   float reveal=smoothstep(.0,.049,rim)*bars;
   float on=step(.52,seed)*twilight;
   vec3 lit=mix(vec3(.97,.53,.206),vec3(.89,.78,.57),fract(seed*27.));
   totalEmissiveRadiance+=lit*on*reveal*pane*(.62+.45*seed)*(1.-.48*blind);
   totalEmissiveRadiance+=tint*reveal*pane*.18*(1.-twilight);
   diffuseColor.rgb*=.83+.16*smoothstep(.0,.1,q.y)+.044*seed;
   diffuseColor.rgb*=1.-.34*step(-.044,rim)*bay.z;
   diffuseColor.rgb=mix(diffuseColor.rgb,tint*(.19+.81*reveal),pane);
   `,
      );
  };
  return mat;
}
type Part = [number, number, number, number, number, number, number];
const cube = new T.BoxGeometry();
function batch(scene: T.Scene, parts: Part[], mat: T.Material) {
  const mesh = new T.InstancedMesh(cube, mat, parts.length),
    m = new T.Matrix4();
  parts.forEach(([x, y, z, w, h, d, c], i) => {
    mesh.setMatrixAt(i, m.makeScale(w, h, d).setPosition(x, y, z));
    mesh.setColorAt(i, new T.Color(c));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  blocks(scene, mesh);
}

export function skyline(scene: T.Scene) {
  const towers: Part[] = [],
    frame: Part[] = [],
    base: Part[] = [];
  const cream = 0xd2c6af,
    dark = 0x344348,
    bronze = 0xa78057;
  const palette = [0xbda587, 0xa87559, 0xd9d1bd, 0x799092, 0x87786d, 0xd2b898];
  function plot(x: number, z: number, w: number, d: number, floors: number, face: number) {
    const id = Math.floor(Math.abs(Math.sin(x * 35.67 + z * 5.719)) * 65521),
      kind = id % 4,
      tone = palette[id % palette.length];
    const roof = 5 + floors * 4.7;
    addCollider(x - w / 2, x + w / 2, z - d / 2, z + d / 2, roof);
    base.push([x, 2.5, z, w, 5, d, kind === 2 ? 0x765a46 : 0x576263]);
    towers.push([x, (5 + roof) / 2, z, w - 0.28, roof - 5, d - 0.28, tone]);
    for (let i = 0; i <= floors; i += kind === 1 ? 2 : 1)
      frame.push([x, 5 + 4.7 * i, z, w + 0.34, 0.23, d + 0.34, kind === 2 ? dark : cream]);
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        frame.push([
          x + a * (w / 2 - 0.22),
          roof / 2,
          z + b * (d / 2 - 0.22),
          0.63,
          roof,
          0.63,
          kind === 1 ? bronze : cream,
        ]);
    frame.push([x, roof + 0.19, z, w + 0.77, 0.51, d + 0.77, dark]);
    if (kind === 0 || kind === 3) {
      towers.push([x, roof + 2.72, z, w * 0.76, 4.7, d * 0.76, tone]);
      frame.push([x, roof + 5.18, z, w * 0.8, 0.29, d * 0.8, cream]);
    }
    const h = roof + (kind === 0 || kind === 3 ? 5.34 : 0.45);
    frame.push(
      [x + w * 0.13, h + 1.14, z, w * 0.37, 2.28, d * 0.38, 0x817e77],
      [x + w * 0.13, h + 2.33, z, w * 0.39, 0.18, d * 0.41, dark],
    );
    if (kind === 1) frame.push([x, h + 4, z, 0.15, 8, 0.15, dark]);
    // Continuous arcade edge, entry transom, metal sills and fluted piers.
    const side = Math.abs(face) === 2,
      sign = Math.sign(face);
    const span = side ? d : w,
      offset = (side ? w : d) / 2;
    function trim(u: number, y: number, v: number, a: number, b: number, c: number, color: number) {
      const f = sign * (offset + v);
      frame.push([x + (side ? f : u), y, z + (side ? u : f), side ? c : a, b, side ? a : c, color]);
    }
    trim(0, 4.51, 0.37, span, 0.39, 1.35, cream);
    trim(0, 4.27, 0.66, span, 0.1, 0.81, bronze);
    trim(0, 2.16, 0.046, span - 0.9, 3.93, 0.11, 0x20383f);
    trim(0, 3.28, 0.14, span - 0.6, 0.115, 0.15, bronze);
    const n = Math.floor(span / 3.75);
    for (let i = 0; i <= n; i++) {
      const u = (i / n - 0.5) * (span - 1);
      trim(u, 2.13, 0.17, 0.31, 4.26, 0.36, cream);
      if (i < n) trim(u + (span - 1) / n / 2, 2.13, 0.16, 0.066, 4.23, 0.18, 0x809296);
      if (kind !== 0 && i > 0 && i < n)
        trim(u, (roof + 5) / 2, 0.006, 0.24, roof - 5, 0.57, kind === 1 ? dark : cream);
    }
    trim(0, 3.94, 0.96, 5.74, 0.19, 2.06, dark);
    trim(0, 0.27, 0.17, span, 0.49, 0.36, 0x60554a);
    if (z >= 269) {
      trim(0, 3.79, 0.145, span - 0.76, 0.89, 0.23, [0x704534, 0x214948, 0x8d6744, 0x345468][kind]);
      for (const s of [-1, 1]) {
        trim(s * 1.73, 1.85, 0.26, 0.16, 3.34, 0.25, bronze);
        trim(s * 0.27, 1.7, 0.33, 0.069, 0.9, 0.086, cream);
        for (let i = 0; i < 4; i++)
          trim(
            s * (3.45 + i * 0.89),
            1.43,
            0.16,
            0.6,
            0.63 + 0.55 * Math.sin(i + id) ** 2,
            0.14,
            i % 2 ? bronze : tone,
          );
      }
    }
    if (kind === 0) {
      for (let i = 0; i < floors; i++) {
        const y = 5 + 4.7 * i,
          u = span * 0.25 * (i % 2 ? 1 : -1);
        trim(u, y + 0.37, 0.52, 6, 0.28, 1.54, cream);
        trim(u, y + 1.76, 1.18, 6, 0.1, 0.12, dark);
        for (let j = -3; j <= 3; j++) trim(u + j * 0.96, y + 1.05, 1.17, 0.059, 1.42, 0.093, dark);
      }
    }
  }
  for (const s of [-1, 1]) {
    for (let j = -4; j <= 4; j++) {
      const a = j * 21,
        f = 4 + (Math.abs(j * 13 + s * 29) % 9);
      if (s < 0 || a < 0 || a > 48) plot(a, s * 191, 18, 17, f, -s);
      plot(s * 185, a, 16, 18, f + 2, -s * 2);
      if (j && s < 0 && j < 0) plot(s * 133, a, 16, 18, 3 + Math.abs(j), -s * 2);
    }
    for (let j = -5; j <= 5; j++) {
      const a = j * 24;
      plot(
        a,
        s < 0 ? -231 : 269 + (j % 2 ? 2 : 0),
        j % 2 ? 17 : 21,
        18,
        3 + (Math.abs(j * 7 + s * 13) % 11),
        -s,
      );
      plot(s * 227, a, 19, 20, 5 + (Math.abs(j * 5 + 2) % 12), -s * 2);
    }
    for (const j of [0, 2]) {
      plot(s * 132, j * 24 + 145, 18, 17, 5 + (Math.abs(j * 3) % 7), s * 2);
      plot(s * 132, -j * 24 - 145, 18, 17, 5 + (Math.abs(j * 3) % 7), s * 2);
    }
  }
  for (let i = 0; i < 8; i++) plot(-77 + i * 22, -145, 19, 18, 5 + (i % 3), 1);
  batch(scene, towers, elevation());
  batch(scene, frame, plaster());
  batch(scene, base, plaster());
}
