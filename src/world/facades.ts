import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Kit } from './architecture';
import { stoneGeometry } from './surfaces';
import { masonryMaterial } from './finishes';

const graphite = 0x29393b,
  brass = 0xb59767,
  cream = 0xe4d8c3,
  walnut = 0x905533;
// One texture fetch for variable aggregate, fine streaks and soiling on large architectural surfaces.
function grainMap() {
  const data = new Uint8Array(256 * 256);
  let seed = 196;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let x = 0; x < 256; x++) {
    let run = rand();
    for (let y = 0; y < 256; y++) {
      run = 0.955 * run + 0.045 * rand();
      data[y * 256 + x] = Math.min(255, 141 + rand() * 86 + run * 58 + 9 * Math.sin(0.1 * x + 0.02 * y));
    }
  }
  const t = new T.DataTexture(data, 256, 256, T.RedFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipMapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
const grain = grainMap();
export function plaster() {
  const mat = new T.MeshStandardMaterial({ roughness: 0.8 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.grain = { value: grain };
    s.vertexShader =
      'varying vec3 vWall;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
     vec3 local = (instanceMatrix*vec4(position,1.)).xyz;
     vec3 span = abs(vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z));
     vWall.xy = (abs(normal.x)>.5?local.zy:abs(normal.y)>.5?local.xz:local.xy);
     vWall.z = min(1.,max(span.x,max(span.y,span.z))*.43) * (1.-abs(normal.y)) * (position.y+.5);`,
      );
    s.fragmentShader =
      'uniform sampler2D grain; varying vec3 vWall;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
     float dirt=texture2D(grain,vWall.xy*.31).r;
     float run = texture2D(grain,vWall.xy*vec2(.112,.015)).r;
     float shade = .67+.35*smoothstep(.0,.19,vWall.z);
     shade*=1.-.26*smoothstep(.68,1.,vWall.z)*(1.-smoothstep(.53,.88,run));
     diffuseColor.rgb *= mix(1., shade*(.51+.59*dirt), step(.0001,vWall.z));`,
      );
  };
  return mat;
}

// Batch the three-dimensional brick piers separately to preserve metric mortar courses.
let brick: T.Material;
function piers(k: Kit, parts: number[][]) {
  const geo = parts.map(([x, y, z, w, h, d]) => stoneGeometry(w, h, d).translate(x, y, z));
  const mesh = new T.Mesh(mergeGeometries(geo), (brick ??= masonryMaterial()));
  mesh.castShadow = mesh.receiveShadow = true;
  k.group.add(mesh);
}
function clock(k: Kit, x: number, y: number, z: number, size: number) {
  const group = new T.Group();
  group.position.set(x, y, z);
  group.scale.setScalar(size);
  k.group.add(group);
  const face = document.createElement('canvas');
  face.width = face.height = 384;
  const p = face.getContext('2d')!;
  p.translate(192, 192);
  p.fillStyle = '#273a38';
  p.fillRect(-192, -192, 384, 384);
  for (const [r, c] of [
    [179, '#bca06f'],
    [173, '#fff7df'],
  ] as const) {
    p.beginPath();
    p.arc(0, 0, r, 0, Math.PI * 2);
    p.fillStyle = c;
    p.fill();
  }
  p.fillStyle = '#213431';
  for (let j = 0; j < 60; j++) {
    p.rotate(Math.PI / 30);
    p.fillRect(j % 5 ? -1.5 : -4, -163, j % 5 ? 3 : 8, j % 5 ? 9 : 25);
  }
  p.textAlign = 'center';
  p.font = 'bold 24px serif';
  p.fillText('明 德', 0, 87);
  const map = new T.CanvasTexture(face);
  map.colorSpace = T.SRGBColorSpace;
  const plate = new T.Mesh(new T.CircleGeometry(1, 48), new T.MeshBasicMaterial({ map }));
  group.add(plate);
  const black = new T.MeshBasicMaterial({ color: 0x1c2b30 });
  const hands = [0.49, 0.77].map((len, i) => {
    const hand = new T.Mesh(
      new T.BoxGeometry(i ? 0.042 : 0.074, len + 0.12, 0.035).translate(0, (len - 0.12) * 0.5, 0),
      black,
    );
    hand.position.z = 0.04 + i * 0.04;
    group.add(hand);
    return hand;
  });
  return (hour: number) => {
    hands[0].rotation.z = (-hour * Math.PI) / 6;
    hands[1].rotation.z = -hour * 2 * Math.PI;
  };
}
export function mainHall(k: Kit) {
  const pillars: number[][] = [];
  for (const s of [-1, 1]) {
    // Brick infill, recessed glazing, limestone caps and louvres over each bay.
    for (const x of [3.69, 10.99, 18.49]) {
      pillars.push([s * x, 3.36, 12.28, 1.14, 6.72, 0.88]);
      for (const [y, h, t] of [
        [0.44, 0.88, 0x564f45],
        [0.96, 0.17, cream],
        [5.96, 0.23, cream],
      ])
        k.box(s * x, y, 12.33, 1.26, h, 0.97, t);
      k.patches.push([s * x, 0.082, 12.58, 2.8, 2.68]);
    }
    for (const x of [7.35, 14.74]) {
      pillars.push([s * x, 0.73, 12.14, 6.57, 1.46, 0.45]);
      k.box(s * x, 1.46, 12.31, 6.47, 0.16, 0.65, cream);
      k.box(s * x, 1.34, 12.31, 6.47, 0.09, 0.55, graphite);
      for (let i = 0; i < 5; i++) k.box(s * x, 5.12 + i * 0.19, 12.22, 6.6, 0.089, 0.34, 0x967653);
      k.box(s * x, 4.97, 12.37, 6.53, 0.18, 0.63, graphite);
      k.patches.push([s * x, 0.07, 12.23, 11, 2.8]);
    }
    for (const x of [6.36, 12.6, 18.7]) {
      pillars.push([s * x, 24.46, 12.29, 0.92, 35.1, 0.68]);
      k.box(s * x, 24.46, 12.67, 0.16, 35.1, 0.11, cream);
    }
    // Fluted columns and reveal lighting under the entrance canopy.
    for (let i = 0; i < 7; i++) k.box(s * (3.22 + i * 0.15), 3.14, 12.8, 0.095, 4.19, 0.16, walnut);
    k.box(s * 3.71, 4.25, 12.93, 0.34, 1.02, 0.21, graphite);
    k.lit.push([s * 3.71, 4.24, 13.05, 0.21, 0.75, 0.06, 0xffddb0]);
    k.box(s * 4.9, 5.22, 13.51, 0.12, 0.15, 3.51, graphite);
    for (let j = 0; j < 7; j++) k.box(s * (2.9 + j * 0.3), 5.41, 13.47, 0.24, 0.13, 3.36, walnut);
    k.box(s * 2.69, 5.33, 13.47, 0.12, 0.12, 3.25, graphite);
    k.light(s * 2.69, 5.25, 13.47, 0.063, 3.14);
  }
  for (let floor = 1; floor <= 5; floor++) {
    const y = floor * 7;
    k.box(0, y + 0.83, 12.11, 37.77, 1.68, 0.32, 0xc4b29a);
    k.box(0, y + 1.64, 12.28, 38.34, 0.21, 0.82, cream);
    k.box(0, y + 1.42, 12.27, 38.26, 0.16, 0.51, 0x605448);
    k.box(0, y + 5.65, 12.21, 38.2, 0.21, 0.58, graphite);
    for (let i = -7; i <= 7; i++) {
      const x = (i * 38) / 15;
      k.box(x, y + 4.94, 12.17, 2.46, 0.12, 0.23, 0x47575a);
      k.box(x - 0.84, y + 3.64, 12.17, 0.087, 3.81, 0.18, 0x465253);
      // Varied rolled blinds, behind the glass.
      const h = 0.26 + 0.97 * (0.5 + 0.5 * Math.cos(i * 7 + floor * 5));
      k.box(x, y + 5.43 - h / 2, 11.59, 2.36, h, 0.055, 0xc1baa4);
    }
  }
  piers(k, pillars);
  k.box(0, 42.13, 0, 38.69, 0.47, 24.86, graphite);
  k.box(0, 42.58, 12, 0.39 + 38, 0.61, 0.55, cream);
  k.box(0, 5.82, 15.34, 10.28, 0.48, 0.22, graphite);
  k.box(0, 5.69, 15.47, 10.16, 0.043, 0.06, brass);
  k.patches.push([0, 0.084, 13.46, 13.4, 7.47]);
  k.box(0, 9.97, 12.59, 4.34, 5.88, 0.59, graphite);
  for (const s of [-1, 1]) k.box(s * 2.18, 9.97, 12.86, 0.11, 5.92, 0.17, brass);
  return clock(k, 0, 10.15, 12.919, 1.86);
}

export function portico(k: Kit, w: number, z: number, door: number) {
  const edge = door / 2 + 0.94;
  for (const s of [-1, 1]) {
    k.box(s * edge, 2.18, z + 0.54, 0.57, 4.36, 1.13, 0x8d7966);
    k.box(s * edge, 0.43, z + 0.62, 0.73, 0.86, 1.23, 0x4e4b43);
    for (let i = 0; i < 4; i++)
      k.box(s * (edge - 0.18 + i * 0.12), 2.57, z + 1.15, 0.054, 3.27, 0.092, brass);
    const width = w / 2 - edge - 0.21;
    const x = s * (edge + 0.21 + width / 2);
    for (const h of [1.93, 5.12]) {
      k.box(x, h, z + 0.12, width, 0.14, 0.55, cream);
      k.box(x, h - 0.13, z + 0.09, width, 0.09, 0.38, 0x62564c);
    }
    k.patches.push([x, 0.077, z, width * 1.52, 3.25]);
  }
  k.box(0, 4.59, z + 1.21, door + 3, 0.29, 2.72, graphite);
  k.box(0, 4.53, z + 2.61, door + 3.04, 0.095, 0.11, brass);
  k.patches.push([0, 0.086, z + 1.36, door * 1.66 + 3, 5.29]);
}

export function residence(k: Kit) {
  const parts: number[][] = [];
  for (const side of [-1, 1]) {
    for (const x of [2.39, 8.05, 15.52]) {
      parts.push([side * x, 6, -10.16, 1, 12, 0.77]);
      k.box(side * x, 0.54, -10.19, 1.18, 1.08, 0.91, graphite);
    }
    for (let i = 0; i < 2; i++) {
      const x = side * (5.18 + i * 6.49);
      k.box(x, 3.14, -10.17, 4.24, 3.38, 0.13, graphite);
      k.bays.push([x, 3.14, -10.25, 3.98, 3.08, Math.PI]);
      for (const d of [-1, 1]) k.box(x + d * 0.66, 3.14, -10.34, 0.077, 3.13, 0.12, cream);
      k.box(x, 3.95, -10.36, 4.19, 0.085, 0.15, cream);
      k.box(x, 1.44, -10.42, 4.42, 0.16, 0.66, cream);
      k.box(x, 4.84, -10.45, 4.42, 0.16, 0.77, graphite);
      for (let j = 0; j < 7; j++) k.box(x, 4.71 - j * 0.106, -10.36, 3.96, 0.052, 0.067, 0xb7ae93);
    }
    k.box(side * 2.29, 3.32, -10.67, 0.31, 1.22, 0.26, graphite);
    k.lit.push([side * 2.29, 3.33, -10.82, 0.21, 0.89, 0.07, 0xffddb2]);
    k.patches.push([side * 9, 0.115, -10, 21, 4]);
  }
  for (const side of [-1, 1]) {
    for (const h of [0.54, 6, 11.98]) {
      k.box(side * 16.12, h, 0, 0.64, h < 1 ? 1.08 : 0.26, 20.6, h === 6 ? cream : graphite);
    }
    for (const y of [3.14, 9.14]) {
      for (const z of [-6.42, 0, 6.42]) {
        k.box(side * 16.12, y, z, 0.14, 3, 3.95, graphite);
        k.bays.push([side * 16.2, y, z, 3.72, 2.78, side * Math.PI / 2]);
        k.box(side * 16.27, y, z, 0.12, 2.86, 0.09, cream);
        k.box(side * 16.28, y + 0.75, z, 0.12, 0.09, 3.86, cream);
        k.box(side * 16.31, y - 1.49, z, 0.71, 0.16, 4.22, cream);
      }
    }
    for (const x of [4, 11.5]) {
      k.box(x * side, 3.1, 10.12, 4.7, 3.1, 0.17, graphite);
      k.bays.push([x * side, 3.1, 10.22, 4.47, 2.88, 0]);
      k.box(x * side, 3.1, 10.29, 0.09, 3, 0.12, cream);
      k.box(x * side, 1.56, 10.32, 4.92, 0.17, 0.73, cream);
    }
  }
  k.box(0, 6.02, 10.19, 32.3, 0.3, 0.72, cream);
  piers(k, parts);
  k.box(0, 6.01, -10.38, 32.7, 0.24, 1, cream);
  k.box(0, 5.84, -11.72, 8.6, 0.3, 3.57, graphite);
  k.box(0, 5.77, -13.53, 8.66, 0.084, 0.12, brass);
  k.box(0, 11.99, -10.19, 32.8, 0.28, 0.97, graphite);
  k.patches.push([0, 0.12, -11.63, 12, 6]);
}
