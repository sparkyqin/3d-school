import { branches, blocks } from './landscape';
import { spray, sprayShape, shade } from './surfaces';
import { treeBounds } from '../ui/camera';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// Late autumn. Static props share instanced geometry, including their ground shadows.
export function autumn(scene: T.Scene, hero: T.Group, sun: T.DirectionalLight, hemi: T.HemisphereLight) {
  let seed = 1742;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tmp = new T.Object3D();
  function batch(geo: T.BufferGeometry, count: number, paint: (i: number) => number) {
    const m = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ roughness: 0.89 }), count);
    for (let i = 0; i < count; i++) {
      tmp.rotation.set(0, 0, 0);
      tmp.scale.setScalar(1);
      m.setColorAt(i, new T.Color(paint(i)));
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    }
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    return m;
  }
  const trees: number[][] = [];
  for (let s of [-1, 1]) {
    for (let z of [-11, 0, 11, 22, 33, 48, 61, 81, 94])
      if (s > 0 || z !== 61) trees.push([s * (8 + rand() * 2), z, 6 + rand() * 3]);
    for (let x = 20; x <= 72; x += 10) if (s < 0 || x !== 20) trees.push([s * x, -21, 6 + rand() * 3]);
  }
  for (const [x, z] of [
    [-28, -50],
    [-40, -25],
    [-42, 12],
    [42, -12],
    [-40, -45],
    [-23, 52],
    [0, -58],
    [-20, 60],
    [20, -60],
    [50, 68],
    [-50, 20],
    [30, -40],
    [-30, 68],
    [68, 30],
    [-24, 129.9],
    [41, 129.9],
    [-41, 129.9],
    [64, 129.9],
    [-109.9, 64],
    [-109.9, 34],
    [-109.9, -27],
    [-109.9, -61],
  ])
    trees.push([x, z, 7 + rand() * 4]);
  for (const [x, z, h] of trees)
    treeBounds.push(new T.Box3(new T.Vector3(x - 0.53, 0, z - 0.53), new T.Vector3(x + 0.53, h, z + 0.53)));
  // School radio festival. Each row shares the same cloth and cable geometry.
  const rows = [23, 40, 84];
  const cloth = new T.BufferGeometry();
  cloth.setAttribute('position', new T.Float32BufferAttribute([-0.39, 0, 0, 0, -0.84, 0.11, 0.39, 0, 0], 3));
  cloth.computeVertexNormals();
  const flags = batch(cloth, rows.length * 13, (i) => {
    const x = (i % 13) - 6;
    tmp.position.set(x, 6.25 + x * x * 0.026, rows[Math.floor(i / 13)]);
    tmp.rotation.y = Math.sin(i) * 0.3;
    return [0xe44436, 0xffc13e, 0xfff5d9, 0x15878d, 0x285d82][i % 5];
  });
  flags.material.side = T.DoubleSide;
  batch(new T.BoxGeometry(), rows.length * 14, (i) => {
    const x = (i % 14) - 6.5;
    tmp.position.set(x, 6.25 + x * x * 0.026, rows[Math.floor(i / 14)]);
    tmp.rotation.z = Math.atan(0.052 * x);
    tmp.scale.set(1.08, 0.038, 0.04);
    return 0x45362a;
  });
  batch(new T.CylinderGeometry(0.067, 0.095, 7.54, 8), rows.length * 2, (i) => {
    tmp.position.set(i % 2 ? 7 : -7, 3.77, rows[Math.floor(i / 2)]);
    return 0x304658;
  });
  for (const x of [10.7, 37.3]) for (const z of [185, 191]) trees.push([x, z, 6.65]);
  for (const z of [221, 258])
    for (const x of [-96, -60, -36, -12, 12, 36, 60, 96]) trees.push([x, z, 6.2 + rand() * 1.85]);
  for (const z of [-70, -38, 38, 70]) trees.push([109.9, z, 7 + rand() * 2]);
  branches(scene, trees);
  // Foliage clusters in three dimensions; transparent gaps allow sun and sky through.
  const leaves = spray(),
    colours = [0xd3ae40, 0xe2923f, 0x8e9a46, 0xbdb646, 0xbb5e2d, 0xe7ba53];
  const sprayGeo = sprayShape();
  const crown = batch(sprayGeo, trees.length * 58, (i) => {
    const k = Math.floor(i / 58),
      [x, z, h] = trees[k],
      j = i % 58;
    // Follow the eight trunk forks, with a few vertical shoots at the top.
    const fork = j % 8,
      tip = j >= 48;
    const a = (fork + k) * 2.4 + (rand() - 0.5) * 0.95;
    const r = tip ? rand() * 2 : 2.35 + rand() * 2.1;
    const y = (tip ? 11.86 : 8.32 + fork * 0.47) + rand() * 1.92 - 1.07;
    tmp.position.set(x + r * Math.sin(a), (h * y) / 8, z + r * Math.cos(a));
    tmp.rotation.set(0.25 + rand() * 1.26, a, (rand() - 0.5) * 1.93, 'YXZ');
    tmp.scale.set(2.7 + rand() * 1.8, 2.76 + rand() * 1.63, 2.97);
    const colour = new T.Color(colours[(k * 7 + Math.floor(rand() * 2)) % colours.length]);
    return colour.multiplyScalar(0.49 + 0.13 * (y - 6) + 0.53 * rand()).getHex();
  });
  crown.material.map = leaves;
  crown.material.alphaTest = 0.31;
  crown.material.side = T.DoubleSide;
  crown.material.roughness = 1;
  blocks(scene, crown);
  crown.material.emissive.set(0x493312);
  crown.material.emissiveIntensity = 0.48;
  const wind = { value: 0 };
  crown.material.onBeforeCompile = (shader) => {
    shader.uniforms.wind = wind;
    shader.vertexShader =
      'uniform float wind;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    vec3 transformed=vec3(position);
    transformed.x+=.028*sin(wind*1.8+instanceMatrix[3].z*.49+position.y*2.);
    transformed.y+=.013*cos(wind*2.7+instanceMatrix[3].x+position.x*2.);`,
      );
  };
  const shrubs = batch(sprayGeo, trees.length * 12, (i) => {
    const [x, z] = trees[Math.floor(i / 12)],
      a = i * 2.4;
    tmp.position.set(x + Math.sin(a) * 0.91, 0.54, z + Math.cos(a) * 1.09);
    tmp.rotation.set(0.74, a, (rand() - 0.5) * 0.7, 'YXZ');
    tmp.scale.setScalar(1.46 + rand() * 0.42);
    return [0x5d742f, 0x7b8b42, 0x4d642d][i % 3];
  });
  shrubs.material.emissive.set(0x0e1606);
  shrubs.material.map = leaves;
  shrubs.material.alphaTest = 0.39;
  shrubs.material.side = T.DoubleSide;
  blocks(scene, shrubs);
  const curb = new T.LatheGeometry(
    [
      [1.7, 0.17],
      [1.7, 0.27],
      [1.73, 0.31],
      [1.88, 0.31],
      [1.91, 0.275],
      [1.91, 0],
    ].map(([x, y]) => new T.Vector2(x, y)),
    24,
  );
  const rims = batch(curb, trees.length, (i) => {
    const [x, z] = trees[i];
    tmp.position.set(x, 0, z);
    return i % 2 ? 0x948676 : 0x80796e;
  });
  rims.material.side = T.DoubleSide;
  blocks(scene, rims);
  batch(new T.CylinderGeometry(1.78, 1.8, 0.22, 20), trees.length, (i) => {
    const [x, z] = trees[i];
    tmp.position.set(x, 0.13, z);
    return 0x463728;
  });
  const fallen = batch(
    new T.ShapeGeometry(
      new T.Shape(
        [
          [0, -0.7],
          [-0.85, -0.44],
          [-0.49, -0.13],
          [-0.97, 0.4],
          [-0.34, 0.33],
          [0, 1],
          [0.26, 0.28],
          [0.92, 0.39],
          [0.45, -0.17],
          [0.74, -0.44],
        ].map(([x, y]) => new T.Vector2(x, y)),
      ),
    ),
    1560,
    (i) => {
      const [x, z] = trees[i % trees.length];
      const street = z > 110 || Math.abs(x) > 94,
        sz = street ? 2.55 : 7.8;
      tmp.position.set(
        x + (rand() * 2 - 1) * sz,
        (street ? 0.158 : 0.062) + rand() * 0.013,
        z + (rand() * 2 - 1) * sz,
      );

      tmp.rotation.set(-Math.PI / 2, 0, rand() * 6);
      tmp.scale.set(0.106 + rand() * 0.14, 0.16 + rand() * 0.128, 1);
      return [0xffbd39, 0xd75823, 0xf58f31][i % 3];
    },
  );
  fallen.castShadow = false;
  blocks(scene, fallen);
  // Tile joints, granite edging and inset brass guide strips
  batch(new T.BoxGeometry(), 250, (i) => {
    tmp.position.set(i % 2 ? 4.88 : -4.88, 0.066, 107 - Math.floor(i / 2));
    tmp.scale.set(0.22, 0.044, 0.98);
    return i % 8 < 2 ? 0xf5bd57 : 0x6d6870;
  });
  batch(new T.BoxGeometry(), 124, (i) => {
    tmp.position.set(0, 0.045, 107 - i);
    tmp.scale.set(9.6, 0.006, 0.016);
    return 0x8b7862;
  }).castShadow = false;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!,
    g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, '#24142eaa');
  g.addColorStop(1, '#27182a00');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  const shadowMat = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
  });
  let walkers: T.Object3D[] | undefined;
  const feet = new T.InstancedMesh(new T.PlaneGeometry(2.55, 1.85), shadowMat, 64);
  feet.frustumCulled = false;
  scene.add(feet);
  const dapple = new T.InstancedMesh(
    new T.PlaneGeometry(14, 16),
    new T.MeshBasicMaterial({ map: shade(), transparent: true, opacity: 0.47, depthWrite: false }),
    trees.length,
  );
  trees.forEach(([x, z], i) => {
    tmp.position.set(x - 6.6, Math.abs(z) > 110 || Math.abs(x) > 95 ? 0.151 : 0.079, z + 2.6);
    tmp.scale.setScalar(0.92 + rand() * 0.27);
    tmp.rotation.set(-Math.PI / 2, 0, rand() * 3);
    tmp.updateMatrix();
    dapple.setMatrixAt(i, tmp.matrix);
  });
  scene.add(dapple);

  const inner = hero.children[0];
  const bag = new T.Group();
  bag.name = 'school-bag';
  inner.add(bag);
  function pack(w, h, d, x, y, z, color) {
    const m = new T.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.08), new T.MeshStandardMaterial({ color }));
    m.position.set(x, y, z);
    m.castShadow = true;
    if (z > 0) m.name = 'strap';
    bag.add(m);
  }
  pack(0.91, 1, 0.45, 0, 1.68, -0.5, 0x142a4b);
  pack(0.76, 0.39, 0.21, 0, 1.46, -0.765, 0xf19d38);
  pack(0.35, 0.16, 0.04, 0, 1.96, -0.74, 0xfff8dd);
  for (const s of [-1, 1]) pack(0.13, 0.32, 0.34, s * 0.35, 2.12, -0.29, 0x233653);
  for (const s of [-1, 1]) pack(0.105, 0.85, 0.08, s * 0.33, 1.78, 0.3, 0x263753);
  const dust = new T.BufferGeometry(),
    p = new Float32Array(3 * 240);
  for (let i = 0; i < p.length; i += 3) {
    p[i] = rand() * 90 - 45;
    p[i + 1] = rand() * 13;
    p[i + 2] = rand() * 115 - 25;
  }
  dust.setAttribute('position', new T.BufferAttribute(p, 3));
  const motes = new T.Points(dust, new T.PointsMaterial({ size: 0.075, color: 0xffda80 }));
  scene.add(motes);
  const sky = new T.Mesh(
    new T.SphereGeometry(760, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        tint: { value: new T.Color() },
        horizon: { value: new T.Color() },
        wind,
        direction: { value: new T.Vector3() },
      },
      vertexShader:
        'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 v;uniform vec3 tint,horizon,direction;
    uniform float wind;
    float h(vec2 p){return fract(sin(dot(p,vec2(41.37,79.23)))*4563.73);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);
    }
    void main(){
    vec3 n=normalize(v);float a=max(0.,dot(n,direction));
    gl_FragColor=vec4(mix(horizon,tint,smoothstep(0.,.55,n.y))+horizon*(.8*pow(a,23.)+3.*pow(a,850.)+6.*smoothstep(.9987,.9989,a)),1.);
    if(n.y>.02){
      vec2 uv=n.xz/(n.y+.08)*2.3+vec2(.013*wind,0.);
      float f=noise(uv)*.54+noise(uv*2.1)*.26+noise(uv*4.4)*.13+noise(uv*9.)*.07;
      gl_FragColor.rgb=mix(gl_FragColor.rgb,horizon*(1.08+f*.48),smoothstep(.53,.77,f)*smoothstep(.02,.22,n.y)*.81);
    }
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`,
    }),
  );
  sky.renderOrder = -10;
  scene.add(sky);
  hemi.groundColor.set(0xc79d87);
  hemi.color.set(0xd5e5ff);
  Object.assign(sun.shadow.camera, { left: -47, right: 47, top: 47, bottom: -47 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.045;
  // Keep the fog distance paired with the active camera far plane.
  const foliage = scene.children.filter(
    (m): m is T.InstancedMesh =>
      m instanceof T.InstancedMesh &&
      (m.material === crown.material || m.material === fallen.material || m.material === shrubs.material),
  );
  const arrays = foliage.map((m) => m.instanceColor!.array.slice());
  const palettes = [
    [0xff9bb4, 0xffb8c9, 0x8dbf4d, 0xe494b9, 0xaaca5a, 0xffcbd5],
    [0x307745, 0x539636, 0x226040, 0x60903b, 0x407f32, 0x7cad36],
    colours,
    [0xcce4ed, 0xe9f6ff, 0xa2b9c4, 0xf2fbff, 0xbfd4df, 0xfafcff],
  ];
  let previous = -1;
  return (dt: number, cam: T.Camera, golden: boolean, season = 2) => {
    if (previous !== season) {
      previous = season;
      const shade = new T.Color();
      foliage.forEach((mesh, j) => {
        const attr = mesh.instanceColor!,
          src = arrays[j];
        if (mesh.material === fallen.material) mesh.visible = season !== 1;
        if (season === 2) attr.array.set(src);
        else
          for (let i = 0; i < mesh.count; i++) {
            const ground = mesh.material === fallen.material;
            const col = ground
              ? season === 3
                ? 0xf1fbff
                : 0xffb7d0
              : mesh.material === shrubs.material && season !== 3
                ? 0x659848
                : palettes[season][(j + Math.floor(i / 58)) % 6];
            const light = Math.max(src[i * 3], src[i * 3 + 1], src[i * 3 + 2]);
            shade
              .set(col)
              .multiplyScalar(ground ? 1 : season === 3 ? 0.68 + light * 0.54 : 0.5 + light * 0.82);
            mesh.setColorAt(i, shade);
          }
        attr.needsUpdate = true;
      });
      crown.material.emissive.set([0x492327, 0x103709, 0x493312, 0x737f90][season]);
      motes.material.color.set([0xffb4cf, 0xf5ff8c, 0xffda80, 0xffffff][season]);
      motes.material.size = [0.119, 0.052, 0.075, 0.13][season];
      motes.name = 'season-drift';
      motes.userData.season = season;
    }
    motes.visible = hero.visible;
    motes.position.set(hero.position.x, hero.position.y, hero.position.z - 12);
    motes.scale.set(0.38, 1, 0.4);

    wind.value += dt;
    dapple.visible = !sun.castShadow;
    dapple.material.opacity = golden ? 0.61 : Math.min(0.54, sun.intensity * 0.4);
    walkers ??= scene.children.filter((o) => o.userData.legL);
    let count = 0;
    for (const actor of walkers) {
      const { x, y, z } = actor.position;
      if (!actor.visible || y > 3 || count >= feet.instanceMatrix.count) continue;
      const sidewalk =
        (z > 128 && z < 134 && Math.abs(x) < 90) ||
        (Math.abs(x) > 108 && Math.abs(x) < 114 && Math.abs(z) < 107);
      const park = z > 180 && z < 196 && Math.abs(x - 24) < 16;
      tmp.position.set(x, sidewalk ? 0.156 : park ? 0.126 : 0.104, z);
      tmp.scale.setScalar(1 - Math.max(y, 0) * 0.18);
      tmp.rotation.set(-Math.PI / 2, 0, 0);
      tmp.updateMatrix();
      feet.setMatrixAt(count++, tmp.matrix);
    }
    feet.count = count;
    feet.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < p.length; i += 3) {
      p[i] += dt * (season === 3 ? 0.33 : 0.64);
      p[i + 1] -= dt * (season === 3 ? 2.4 : season === 1 ? 0.08 : 0.5 + (i % 5) * 0.15);
      if (p[i + 1] < 0) {
        p[i + 1] = 13;
        p[i] = rand() * 90 - 45;
      }
    }
    dust.attributes.position.needsUpdate = true;
    sky.position.copy(cam.position);
    sky.scale.setScalar(Math.min(1, (cam as T.PerspectiveCamera).far / 800));
    if (golden) {
      scene.fog.color.set([0xf7e1da, 0xcde8ee, 0xe3d5c0, 0xe5eff8][season]);
      sun.position.set(148, 73, -58).add(sun.target.position);
      sun.intensity = 3.08;
      sun.color.set([0xfff1db, 0xfff9e3, 0xffdfb3, 0xe8f3ff][season]);
      hemi.intensity = 1.44;
    } else {
      hemi.intensity *= 2;
      sun.intensity *= 2;
    }
    sky.material.uniforms.direction.value.subVectors(sun.position, sun.target.position).normalize();
    sky.material.uniforms.tint.value.copy(scene.background);
    if (golden) sky.material.uniforms.tint.value.set(0x4d88c7);
    sky.material.uniforms.horizon.value.copy(scene.fog.color);
  };
}
