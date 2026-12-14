import * as T from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { Kit } from './architecture';
import { addCollider } from './collision';
import { dusk, fixture } from './daylight';
import { masonry } from './surfaces';
import { oakMaterial } from './finishes';

function canal(scene: T.Scene) {
  const geometry = new T.PlaneGeometry(216, 24);
  const phase = { value: 0 },
    sky = { value: new T.Color() };
  const vertexShader = `
   uniform mat4 textureMatrix;
   varying vec4 mirror;
   varying vec3 point;
   void main(){
     mirror=textureMatrix*vec4(position,1.);
     point=(modelMatrix*vec4(position,1.)).xyz;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`;
  const fragmentShader = `
   uniform sampler2D tDiffuse;
   uniform float clock,twilight;
   uniform vec3 sky;
   varying vec4 mirror;
   varying vec3 point;
   float hash(vec2 p){
     vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
   }
   float noise(vec2 p){
     vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
     return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
   }
   void main(){
     vec3 ray=normalize(cameraPosition-point);
     vec2 uv=vec2(point.x+.21*point.z,point.z-.21*point.x);
     float wave=noise(uv*vec2(.9,4.)+vec2(clock*.39,-clock*.46))-.5;
     float ripple=noise(uv*vec2(2.2,12.)+vec2(-clock*.47,clock*.72))-.5;
     float n=wave+.45*ripple;
     float fresnel=.25+.55*pow(1.-clamp(ray.y,0.,1.),3.);
     vec3 bed=mix(vec3(.029,.164,.163),vec3(.008,.024,.041),twilight);
     #ifdef REAL_MIRROR
       vec2 st=mirror.xy/max(.001,mirror.w)+vec2(.006*wave,.036*n);
       vec3 reflection=texture2D(tDiffuse,clamp(st,.001,.999)).rgb;
     #else
       vec3 reflection=sky*mix(.24,.64,smoothstep(-.51,.54,n));
       float bank=abs(point.z-240.)/12.;
       vec2 reflected=vec2(point.x-ray.x*8.+wave*.85,point.z+n*.74);
       float windowBand=step(.21,fract(reflected.x*.24))*step(.32,fract(reflected.y*.67));
       reflection*=1.-.42*bank*(.82-.62*windowBand);
       float shore=abs(point.z-240.)/12.;
       float light=pow(max(0.,cos(point.x*.524+1.42*n)),12.);
       reflection+=twilight*vec3(1.,.48,.16)*light*pow(shore,2.)*(.8+n);
     #endif
     vec3 col=mix(bed,reflection,fresnel)*(.86+.37*n);
     col+=vec3(.64,.76,.78)*smoothstep(.47,.694,n)*(.64-.43*twilight);
     gl_FragColor=vec4(col,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`;
  const uniforms = {
    clock: phase,
    twilight: dusk,
    sky,
    textureMatrix: { value: new T.Matrix4() },
    tDiffuse: { value: null },
    color: { value: null },
  };
  const cheap = new T.Mesh(geometry, new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader }));
  cheap.rotation.x = -Math.PI / 2;
  cheap.position.set(0, 0.062, 240);
  cheap.name = 'Canal';
  scene.add(cheap);
  let fine: Reflector | undefined;
  return (dt: number, p: T.Vector3, high: boolean) => {
    phase.value += dt;
    sky.value.copy(scene.background as T.Color);
    const close = Math.abs(p.x) < 147 && p.z > 110;
    const real = high && close && p.z > 205 && Math.abs(p.x) < 119;
    if (real && !fine) {
      fine = new Reflector(geometry, {
        textureWidth: 512,
        textureHeight: 288,
        multisample: 0,
        clipBias: 0.001,
        shader: { uniforms, vertexShader, fragmentShader: '#define REAL_MIRROR\n' + fragmentShader },
      });
      Object.assign((fine.material as T.ShaderMaterial).uniforms, { clock: phase, twilight: dusk, sky });
      fine.name = 'ReflectedCanal';
      fine.position.copy(cheap.position);
      fine.rotation.copy(cheap.rotation);
      scene.add(fine);
    }
    if (fine) fine.visible = real;
    cheap.visible = close && !real;
  };
}

export function quay(scene: T.Scene) {
  const water = canal(scene);
  for (const z of [221, 258])
    for (const x of [-96, -60, -36, -12, 12, 36, 60, 96])
      addCollider(x - 1.44, x + 1.44, z - 1.44, z + 1.44, 2.7);
  const steel = 0x294247,
    oak = 0x945937,
    cream = 0xcebea5,
    brass = 0xd5a75f;
  const k = new Kit(scene, 0, 240);
  const paving = masonry();
  paving.repeat.set(36, 1.3);
  const pavement = new T.MeshStandardMaterial({
    map: paving,
    bumpMap: paving,
    bumpScale: 0.017,
    roughness: 0.84,
  });
  const deck = oakMaterial(7, 24);
  for (const s of [-1, 1]) {
    const walk = new T.Mesh(new T.PlaneGeometry(218, 7.58), pavement);
    walk.rotation.x = -Math.PI / 2;
    walk.position.set(0, 0.087, s * 15.7);
    walk.receiveShadow = true;
    k.group.add(walk);
    k.box(0, 0.09, s * 12, 216, 0.16, 0.53, cream);
    k.box(s * 108, 0.22, 0, 0.6, 0.44, 24, cream);
    for (const [a, b] of [
      [-108, -75.5],
      [-68.5, -3.5],
      [3.5, 68.5],
      [75.5, 108],
    ]) {
      const x = (a + b) / 2,
        w = b - a;
      if (s === 1) addCollider(a, b, 228, 252, 1.48);
      for (const y of [0.46, 0.95, 1.44]) k.box(x, y, s * 12.22, w, 0.083, 0.097, y > 1 ? oak : steel);
      const count = Math.ceil(w / 3);
      for (let j = 0; j <= count; j++) k.box(a + (w * j) / count, 0.8, s * 12.22, 0.116, 1.49, 0.134, steel);
    }
    for (let x = -102; x <= 102; x += 12) {
      const z = s * 13.12;
      k.box(x, 2.43, z, 0.14, 4.84, 0.14, steel);
      k.box(x, 0.49, z, 0.39, 0.98, 0.39, steel);
      k.box(x, 4.83, z, 0.67, 0.11, 0.67, brass);
      k.lit.push([x, 5.29, z, 0.51, 0.83, 0.51, 0xffdfac]);
      k.box(x, 5.76, z, 0.81, 0.12, 0.81, steel);
      fixture(x, 5.29, z + 240, 0.119, 9);
      k.block(x, z, 0.38, 0.38, 5.82);
      if (x % 24 === 6 || x % 24 === -6) {
        for (let j = -2; j <= 2; j++) k.box(x, 0.86, s * 18.28 + j * 0.22, 4.18, 0.095, 0.19, oak);
        for (const u of [-1.64, 1.64]) k.box(x + u, 0.47, s * 18.28, 0.14, 0.81, 1.14, steel);
        for (let j = 0; j < 4; j++) k.box(x, 1.12 + j * 0.22, s * 18.83, 4.18, 0.184, 0.093, oak);
        k.block(x, s * 18.28, 4.18, 1.21, 1.91);
        k.patches.push([x, 0.11, s * 18.28, 6.11, 2.46]);
      }
    }
  }
  for (const x of [-72, 0, 72]) {
    const slab = new T.Mesh(new T.PlaneGeometry(7, 24.6), deck);
    slab.rotation.x = -Math.PI / 2;
    slab.position.set(x, 0.19, 0);
    slab.receiveShadow = true;
    k.group.add(slab);
    for (const s of [-1, 1]) {
      k.box(x + s * 3.44, 0.24, 0, 0.27, 0.39, 24.54, steel);
      k.box(x + s * 3.44, 1.83, 0, 0.21, 0.16, 24.51, oak);
      for (let i = -12; i <= 12; i++) {
        k.box(x + s * 3.44, 1.05, i, 0.104, 1.48, 0.094, steel);
        if (i % 4 === 0) k.lit.push([x + s * 3.44, 1.98, i, 0.21, 0.19, 0.21, 0xffdeaa]);
      }
      k.block(x + s * 3.44, 0, 0.19, 24.4, 1.9);
    }
  }
  k.finish();
  return (dt: number, p: T.Vector3, high: boolean) => {
    k.group.visible = p.z > 105 && Math.abs(p.x) < 210;
    water(dt, p, high);
  };
}
