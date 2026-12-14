import { classroomLight } from './daylight';
import * as T from 'three';
import city from '../assets/city.hdr?url';
import bistro from '../assets/bistro.glb?url';
import classroom from '../assets/classroom.glb?url';

const textures = new T.TextureLoader();
const files = import.meta.glob('../assets/*.webp', { eager: true, import: 'default' });
const cache = new Map<string, T.Texture>();
function surface(name: string, x: number, y: number, color = false) {
  const key = name + '/' + x + '/' + y;
  if (!cache.has(key)) {
    const t = textures.load(files['../assets/' + name + '.webp'] as string);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(x, y);
    t.anisotropy = 4;
    if (color) t.colorSpace = T.SRGBColorSpace;
    cache.set(key, t);
  }
  return cache.get(key)!;
}

const reflective = new Set<T.MeshStandardMaterial>();
export function reflect(m: T.MeshStandardMaterial) {
  reflective.add(m);
  return m;
}
export function loadLightProbe(renderer: T.WebGLRenderer) {
  if (!renderer.capabilities.isWebGL2 || !renderer.extensions.has('EXT_color_buffer_float')) return;
  import('three/examples/jsm/loaders/RGBELoader.js')
    .then(async ({ RGBELoader }) => {
      const source = await new RGBELoader().loadAsync(city);
      const pmrem = new T.PMREMGenerator(renderer);
      const env = pmrem.fromEquirectangular(source).texture;
      source.dispose();
      pmrem.dispose();
      for (const m of reflective) {
        m.envMap = env;
        m.envMapIntensity = m.transparent ? 1.25 : 0.28;
        m.needsUpdate = true;
      }
    })
    .catch((e) => console.warn('Using direct lighting only', e));
}
// A second, non-brick-sized field masks damp at the wall foot and narrow rain tracks.
// Its projection stays in world space, including on merged piers.
const deposits = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  let seed = 816;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1350; i++) {
    const x = rand() * 512,
      y = rand() * 512;
    const sx = i % 4 === 0 ? 1 + rand() * 5 : 3 + rand() * 32,
      sy = 5 + rand() * 106;
    g.save();
    g.translate(x, y);
    g.scale(sx, sy);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, i % 4 === 0 ? '#00000064' : '#0000001e');
    grad.addColorStop(1, '#00000000');
    g.fillStyle = grad;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }
  const map = new T.CanvasTexture(c);
  map.wrapS = map.wrapT = T.MirroredRepeatWrapping;
  return map;
})();
export function masonryMaterial() {
  const mat = reflect(
    new T.MeshStandardMaterial({
      map: surface('brick', 1, 1, true),
      normalMap: surface('brick-n', 1, 1),
      roughnessMap: surface('brick-r', 1, 1),
      normalScale: new T.Vector2(0.58, 0.58),
      side: T.DoubleSide,
    }),
  );
  mat.onBeforeCompile = (s) => {
    s.uniforms.deposits = { value: deposits };
    s.vertexShader =
      'varying vec3 facadePos;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec4 point=vec4(position,1.);
      #ifdef USE_INSTANCING
        point=instanceMatrix*point;
      #endif
      facadePos=(modelMatrix*point).xyz;`,
      );
    s.fragmentShader =
      'uniform sampler2D deposits; varying vec3 facadePos;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float wash=texture2D(deposits,vec2(facadePos.x+facadePos.z,facadePos.y)/8.9).r;
      float damp=1.-smoothstep(.18,1.93,facadePos.y+wash*.76);
      diffuseColor.rgb*=mix(.61,1.14,wash)*mix(vec3(1.),vec3(.46,.54,.53),damp);`,
      );
  };
  return mat;
}
export function oakMaterial(w: number, d: number) {
  const x = w / 10,
    y = d / 5;
  return reflect(
    new T.MeshStandardMaterial({
      map: surface('oak', x, y, true),
      normalMap: surface('oak-n', x, y),
      roughnessMap: surface('oak-r', x, y),
      normalScale: new T.Vector2(0.52, 0.52),
    }),
  );
}

export type Footprint = [number, number, number, number];
// Bake a separate non-repeating floor shade layer. Plane +V points to local -Z.
export function bakeFloor(mesh: T.Mesh<T.PlaneGeometry, T.MeshStandardMaterial>, objects: Footprint[]) {
  const { width: w, height: d } = mesh.geometry.parameters;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 256, 256);
  ctx.translate(128, 128);
  ctx.scale(256 / w, 256 / d);
  function shadow(x: number, z: number, a: number, b: number, alpha: number) {
    ctx.save();
    ctx.translate(x, z);
    ctx.scale(a, b);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, 'rgba(0,0,0,' + alpha + ')');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  for (const s of [-1, 1]) {
    shadow((s * w) / 2, 0, 1.45, d * 2, 0.52);
    shadow(0, (s * d) / 2, w * 2, 1.34, 0.48);
  }
  for (const [x, z, a, b] of objects) shadow(x, z, a * 0.72 + 0.44, b * 0.73 + 0.42, 0.61);
  const ao = new T.CanvasTexture(canvas);
  ao.channel = 1;
  mesh.geometry.setAttribute('uv1', mesh.geometry.attributes.uv);
  mesh.material.aoMap = ao;
}

const models = { bistro, classroom };
const loaded = new Map<string, Promise<T.Group>>();
function load(url: string) {
  if (!loaded.has(url)) {
    loaded.set(
      url,
      import('three/examples/jsm/loaders/GLTFLoader.js').then(async ({ GLTFLoader }) => {
        const asset = await new GLTFLoader().loadAsync(url);
        asset.scene.updateMatrixWorld();
        return asset.scene;
      }),
    );
  }
  return loaded.get(url)!;
}
export function furniture(parent: T.Group, fallback: T.Group, type: keyof typeof models, points: number[][]) {
  let requested = false;
  const fine = new T.Group();
  fine.name = type + '-detail';
  parent.add(fine);
  return (viewer: T.Vector3) => {
    const dist = parent.position.distanceToSquared(viewer);
    if (dist < 38 * 38 && !requested) {
      requested = true;
      load(models[type])
        .then((source) => {
          source.traverse((node) => {
            if (!(node instanceof T.Mesh)) return;
            const material =
              type === 'classroom' &&
              parent.position.y === 0 &&
              node.material instanceof T.MeshStandardMaterial
                ? classroomLight(node.material.clone())
                : node.material;
            const batch = new T.InstancedMesh(node.geometry, material, points.length);
            const transform = new T.Matrix4();
            points.forEach(([x, z], i) =>
              batch.setMatrixAt(i, transform.makeTranslation(x, 0.065, z).multiply(node.matrixWorld)),
            );
            batch.castShadow = batch.receiveShadow = true;
            fine.add(batch);
          });
        })
        .catch((e) => console.warn('Using simplified furniture', e));
    }
    fine.visible = fine.children.length > 0 && dist < (fine.visible ? 31 : 27) ** 2;
    fallback.visible = !fine.visible;
  };
}

// Soft daylight footprint for the shopfront glazing.
// Baked once per layout, independent of the repeating albedo coordinates.
const daylightMaps = new Map<string, T.CanvasTexture>();
export function windowLight(mesh: T.Mesh<T.PlaneGeometry, T.MeshStandardMaterial>) {
  const { width: w, height: h } = mesh.geometry.parameters;
  const key = [w, h].join('/');
  if (!daylightMaps.has(key)) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.scale(c.width / w, c.height / h);
    ctx.filter = 'blur(3px)';
    const light = (width: number, panes: number, len: number) => {
      const grad = ctx.createLinearGradient(0, 0, 0, len);
      grad.addColorStop(0, '#fff0d5');
      grad.addColorStop(0.6, '#e9c791');
      grad.addColorStop(1, '#000');
      ctx.fillStyle = grad;
      ctx.transform(1, 0, 0.36, 1, 0, 0);
      const span = width / panes;
      for (let i = 0; i < panes; i++) {
        ctx.fillRect(i * span + 0.18, 0.16, span - 0.34, len * 0.35);
        ctx.fillRect(i * span + 0.18, len * 0.35 + 0.32, span - 0.34, len * 0.65);
      }
    };
    ctx.save();
    ctx.translate(w, h);
    ctx.rotate(Math.PI);
    light(w, 6, 5.8);
    ctx.restore();
    const map = new T.CanvasTexture(c);
    map.channel = 1;
    daylightMaps.set(key, map);
  }
  mesh.material.lightMap = daylightMaps.get(key)!;
}
