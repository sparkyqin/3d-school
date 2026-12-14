import * as T from 'three';
import { MAIN } from './config';

// Lighting previews never advance the timetable, NPC schedules or saved story.
export const lighting = [
  ['自动', null],
  ['清晨', 7.4],
  ['午后', 14],
  ['日落', 17.94],
  ['夜晚', 20.4],
] as const;
export const dusk = { value: 0 };
export const sunRay = { value: new T.Vector3() };
export function updateDaylight(sun: T.DirectionalLight, night: number) {
  sunRay.value.subVectors(sun.position, sun.target.position).normalize();
  dusk.value = night;
}

// Project the actual window grid onto both desks and floor, including on devices
// without shadow maps. Keep hardware shadows for furniture and outdoor obstructions.
const aperture = `
uniform vec3 sunRay;
uniform float night;
varying vec3 schoolPos;
float clearPane(vec3 p){
  vec2 side = (sign(sunRay.xz)*vec2(${MAIN.w / 2}.,${MAIN.d / 2}.)-p.xz) /
               (sign(sunRay.xz+vec2(.00001))*max(abs(sunRay.xz),vec2(.0001)));
  if(abs(sunRay.x)<.0001)side.x=1.e4;
  if(abs(sunRay.z)<.0001)side.y=1.e4;
  float dist=max(0.,min(side.x,side.y));
  vec3 at=p+dist*sunRay;
  float edge=.034+.014*dist;
  if(side.x<side.y){
    float offset=abs(mod(at.z,4.)-2.);
    float gap=min(min(1.53-offset,offset-.058),min(at.y-2.02,4.52-at.y));
    return smoothstep(-edge,edge,gap);
  }
  if(sunRay.z<0.)return 0.;
  float gap=min(at.y-1.5,4.86-at.y);
  gap=min(gap,1.-abs(mod(at.x+1.,2.)-1.)-.085);
  if(abs(at.x)<3.)gap=min(at.y,5.1-at.y);
  return smoothstep(-edge,edge,gap);
}
`;
// Only attach this to materials local to the main classroom.
const receivers = new WeakSet<T.MeshStandardMaterial>();
export function classroomLight(m: T.MeshStandardMaterial) {
  if (receivers.has(m)) return m;
  receivers.add(m);
  const before = m.onBeforeCompile,
    cache = m.customProgramCacheKey();
  m.customProgramCacheKey = () => cache + '/classroom';
  m.onBeforeCompile = (shader, renderer) => {
    before.call(m, shader, renderer);
    shader.uniforms.sunRay = sunRay;
    shader.uniforms.night = dusk;
    shader.vertexShader =
      'varying vec3 schoolPos;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      vec4 wp=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        wp=instanceMatrix*wp;
      #endif
      schoolPos=(modelMatrix*wp).xyz-vec3(${MAIN.cx}.,0.,${MAIN.cz}.);
      #include <project_vertex>`,
      );
    shader.fragmentShader =
      aperture +
      shader.fragmentShader
        .replace(
          '#include <lights_fragment_begin>',
          T.ShaderChunk.lights_fragment_begin.replace(
            'getDirectionalLightInfo( directionalLight, directLight );',
            `getDirectionalLightInfo( directionalLight, directLight );
        directLight.color*=clearPane(schoolPos)*mix(1.42,0.,night);`,
          ),
        )
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
       float skyBounce=smoothstep(7.,19.,abs(schoolPos.x))+.46*smoothstep(7.,12.,schoolPos.z);
       reflectedLight.indirectDiffuse*=.74+.42*skyBounce;
       reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.38,.30,.21)*night;`,
        );
  };
  return m;
}

// Spill from shop windows, drawn as a single instanced pool per block, no extra point lights.
export function windowSpill(root: T.Object3D, points: number[][]) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!,
    img = ctx.createImageData(256, 128);
  for (let i = 0; i < 256 * 128; i++) {
    const u = (i % 256) / 128 - 1,
      v = Math.floor(i / 256) / 128;
    const soft = T.MathUtils.smoothstep(1 - Math.abs(u), 0, 0.4 + 0.43 * v);
    const frame = 1 - 0.61 * Math.exp(-Math.pow((Math.abs(u) - 0.45) / (0.017 + v * 0.08), 2));
    img.data.set([255, 183, 102, 255 * soft * frame * Math.pow(1 - v, 1.9)], 4 * i);
  }
  ctx.putImageData(img, 0, 0);
  const m = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const batch = new T.InstancedMesh(new T.PlaneGeometry(17.8, 5.83), m, points.length);
  const obj = new T.Object3D();
  points.forEach(([x, z, a], i) => {
    obj.rotation.set(-Math.PI / 2, a, 0, 'YXZ');
    obj.position.set(x + Math.sin(a) * 10.92, 0.163, z + Math.cos(a) * 10.92);
    obj.updateMatrix();
    batch.setMatrixAt(i, obj.matrix);
  });
  root.add(batch);
  return () => {
    batch.visible = dusk.value > 0.005;
    m.opacity = dusk.value * 0.58;
  };
}

// Small fixtures share a soft ground footprint and a depth-tested halo.
// Source and ground positions are recorded during construction, never searched each frame.
type Light = [number, number, number, number, number];
const lights: Light[] = [];
export function fixture(x: number, y: number, z: number, base: number, spread: number) {
  lights.push([x, y, z, base, spread]);
}
export function lightPools(root: T.Object3D) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!;
  const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, '#ffda93ff');
  grad.addColorStop(0.29, '#ffb85b9c');
  grad.addColorStop(0.72, '#ffae491f');
  grad.addColorStop(1, '#ff9e4000');
  c.fillStyle = grad;
  c.fillRect(0, 0, 128, 128);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  const m = new T.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const haloMat = m.clone();
  haloMat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      '#include <project_vertex>',
      `
     vec4 mvPosition = modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
     mvPosition.xy+=position.xy*2.68;
     mvPosition.z+=.46;
     gl_Position=projectionMatrix*mvPosition;`,
    );
  };
  const ground = new T.InstancedMesh(new T.PlaneGeometry(), m, lights.length);
  const glow = new T.InstancedMesh(new T.PlaneGeometry(), haloMat, lights.length);
  const o = new T.Object3D();
  lights.forEach(([x, y, z, h, r], i) => {
    o.rotation.x = -Math.PI / 2;
    o.position.set(x, h, z);
    o.scale.set(r, r, 1);
    o.updateMatrix();
    ground.setMatrixAt(i, o.matrix);
    o.position.y = y;
    o.updateMatrix();
    glow.setMatrixAt(i, o.matrix);
  });
  root.add(ground, glow);
  return () => {
    ground.visible = glow.visible = dusk.value > 0.003;
    m.opacity = 0.44 * dusk.value;
    haloMat.opacity = 0.59 * dusk.value;
  };
}
