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
    for (let x = 20; x <= 72; x += 10) trees.push([s * x, -21, 6 + rand() * 3]);
  }
  for (const [x, z, h] of trees)
    treeBounds.push(new T.Box3(new T.Vector3(x - 0.53, 0, z - 0.53), new T.Vector3(x + 0.53, h, z + 0.53)));
  // School radio festival. Each row shares the same cloth and cable geometry.
  const rows = [5, 22, 40, 58, 84];
  const cloth = new T.BufferGeometry();
  cloth.setAttribute(
    'position',
    new T.Float32BufferAttribute([-0.39, 0, 0, 0, -0.84, 0.11, 0.39, 0, 0], 3),
  );
  cloth.computeVertexNormals();
  const flags = batch(cloth, rows.length * 13, (i) => {
    const x = (i % 13) - 6;
    tmp.position.set(x, 5.52 + x * x * 0.026, rows[Math.floor(i / 13)]);
    tmp.rotation.y = Math.sin(i) * 0.3;
    return [0xe44436, 0xffc13e, 0xfff5d9, 0x15878d, 0x285d82][i % 5];
  });
  flags.material.side = T.DoubleSide;
  batch(new T.BoxGeometry(), rows.length * 14, (i) => {
    const x = (i % 14) - 6.5;
    tmp.position.set(x, 5.52 + x * x * 0.026, rows[Math.floor(i / 14)]);
    tmp.rotation.z = Math.atan(0.052 * x);
    tmp.scale.set(1.08, 0.038, 0.04);
    return 0x45362a;
  });
  batch(new T.CylinderGeometry(0.067, 0.095, 6.9, 8), rows.length * 2, (i) => {
    tmp.position.set(i % 2 ? 7 : -7, 3.45, rows[Math.floor(i / 2)]);
    return 0x304658;
  });
  batch(new T.CylinderGeometry(0.22, 0.51, 1, 8), trees.length, (i) => {
    const [x, z, h] = trees[i];
    tmp.position.set(x, h / 2, z);
    tmp.scale.y = h;
    return 0x654339;
  });
  batch(new T.CylinderGeometry(0.11, 0.24, 1, 6), trees.length * 4, (i) => {
    const [x, z, h] = trees[i >> 2];
    tmp.position.set(x - 1.1 * Math.cos(i * 1.57), h * 0.86, z + 1.1 * Math.sin(i * 1.57));
    tmp.rotation.set(0, i * 1.57, 0.7, 'YXZ');
    tmp.scale.y = 4.6;
    return 0x674034;
  });
  batch(new T.DodecahedronGeometry(1, 1), trees.length * 17, (i) => {
    const [x, z, h] = trees[Math.floor(i / 17)],
      a = i * 2.4,
      r = rand() * 3.4;
    tmp.position.set(x + Math.sin(a) * r, h + 2 - r * 0.65 + rand() * 1.8, z + Math.cos(a) * r);
    tmp.rotation.y = a;
    tmp.scale.set(2.1 + rand(), 1.5 + rand(), 2.4);
    return [0xd25229, 0xf69a2e, 0xffc542, 0xed7626, 0xb54325, 0xfab43b][
      (Math.floor(i / 17) * 2 + Math.floor(rand() * 3)) % 6
    ];
  });
  // Smaller outer sprays break up the canopy silhouette.
  batch(new T.IcosahedronGeometry(1, 0), trees.length * 96, (i) => {
    const [x, z, h] = trees[Math.floor(i / 96)],
      a = i * 2.4,
      r = 3.5 + rand() * 2.4;
    tmp.position.set(x + Math.sin(a) * r, h + 3 - r * 0.67 + rand() * 2.05, z + Math.cos(a) * r);
    tmp.rotation.set(rand(), a, rand());
    tmp.scale.set(0.45 + rand() * 0.58, 0.33 + rand() * 0.42, 0.75);
    return [0xc95021, 0xef7c21, 0xffb326, 0xffcf4d][Math.floor(rand() * 4)];
  });
  batch(new T.CircleGeometry(1, 5), 1800, (i) => {
    const [x, z] = trees[i % trees.length];
    tmp.position.set(x + rand() * 14 - 7, 0.062 + rand() * 0.013, z + rand() * 14 - 7);
    tmp.rotation.set(-Math.PI / 2, 0, rand() * 6);
    tmp.scale.set(0.06 + rand() * 0.13, 0.065, 1);
    return [0xffbd39, 0xd75823, 0xf58f31][i % 3];
  }).castShadow = false;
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
  function shadow(x: number, z: number, size: number) {
    const m = new T.Mesh(new T.PlaneGeometry(size, size * 0.72), shadowMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.081, z);
    scene.add(m);
    return m;
  }
  trees.forEach(([x, z]) => shadow(x + 1, z + 1, 13));
  const feet = shadow(0, 0, 2.8);
  const inner = hero.children[0];
  function pack(w, h, d, x, y, z, color) {
    const m = new T.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.08), new T.MeshStandardMaterial({ color }));
    m.position.set(x, y, z);
    m.castShadow = true;
    inner.add(m);
  }
  pack(0.91, 1, 0.45, 0, 1.68, -0.5, 0x142a4b);
  pack(0.76, 0.39, 0.21, 0, 1.46, -0.765, 0xf19d38);
  pack(0.35, 0.16, 0.04, 0, 1.96, -0.74, 0xfff8dd);
  for (const s of [-1, 1]) pack(0.13, 0.32, 0.34, s * 0.35, 2.12, -0.29, 0x233653);
  const dust = new T.BufferGeometry(),
    p = new Float32Array(3 * 240);
  for (let i = 0; i < p.length; i += 3) {
    p[i] = rand() * 90 - 45;
    p[i + 1] = rand() * 13;
    p[i + 2] = rand() * 115 - 25;
  }
  dust.setAttribute('position', new T.BufferAttribute(p, 3));
  const motes = new T.Points(dust, new T.PointsMaterial({ size: 0.115, color: 0xffda80 }));
  scene.add(motes);
  const sky = new T.Mesh(
    new T.SphereGeometry(760, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { tint: { value: new T.Color() }, horizon: { value: new T.Color() } },
      vertexShader:
        'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 v;uniform vec3 tint,horizon;void main(){
    vec3 n=normalize(v);float a=max(0.,dot(n,normalize(vec3(-.43,.21,-1.))));
    gl_FragColor=vec4(mix(horizon,tint,smoothstep(0.,.55,n.y))+horizon*(.8*pow(a,23.)+3.*pow(a,850.)+6.*smoothstep(.9987,.9989,a)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`,
    }),
  );
  sky.renderOrder = -10;
  scene.add(sky);
  hemi.groundColor.set(0xc79d87);
  hemi.color.set(0xfff5ef);
  Object.assign(sun.shadow.camera, { left: -47, right: 47, top: 47, bottom: -47 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.045;
  scene.fog = new T.Fog(0xffddbc, 38, 195);
  return (dt: number, cam: T.Camera, golden: boolean) => {
    feet.position.set(hero.position.x, 0.083, hero.position.z);
    for (let i = 0; i < p.length; i += 3) {
      p[i] += dt * 0.64;
      p[i + 1] -= dt * (0.5 + (i % 5) * 0.15);
      if (p[i + 1] < 0) {
        p[i + 1] = 13;
        p[i] = rand() * 90 - 45;
      }
    }
    dust.attributes.position.needsUpdate = true;
    sky.position.copy(cam.position);
    if (golden) {
      scene.fog.color.set(0xffd09e);
      sun.position.copy(hero.position).add(new T.Vector3(-80, 85, -126));
      sun.intensity = 2.65;
      sun.color.set(0xffd097);
      hemi.intensity = 1.76;
    } else {
      hemi.intensity *= 2;
      sun.intensity *= 2;
    }
    sky.material.uniforms.tint.value.copy(scene.background);
    if (golden) sky.material.uniforms.tint.value.set(0x588ccc);
    sky.material.uniforms.horizon.value.copy(scene.fog.color);
  };
}
