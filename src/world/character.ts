import * as THREE from 'three';
/* ============================================================
   角色工厂（玩家 + NPC 共用）
============================================================ */
export interface StudentOptions {
  skin?: number;
  hair?: number;
  top?: number;
  bottom?: number;
  shoe?: number;
  ponytails?: boolean;
  mouth?: boolean;
  articulated?: boolean;
  backpack?: boolean;
  cap?: boolean;
  ribbon?: boolean;
}

import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const fabric = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
const ball = new THREE.SphereGeometry(1, 16, 12);
const tube = new THREE.CylinderGeometry(1, 1, 1, 14);
const partsCache = new Map<string, THREE.BufferGeometry>();

// Bake rigid details together per joint; animated limbs remain independent.
export function makeStudent(o: StudentOptions = {}) {
  const g = new THREE.Group(),
    inner = new THREE.Group();
  inner.position.y = 0.53;
  g.add(inner);
  const hair = o.hair ?? 0x462933,
    skin = o.skin ?? 0xffcfaa,
    coat = o.top ?? 0x316ca7,
    navy = o.bottom ?? 0x223456,
    shoe = o.shoe ?? 0x253451,
    ivory = 0xfff4dc,
    ink = 0x281b2b;
  const pieces: THREE.BufferGeometry[] = [];
  function put(
    geo: THREE.BufferGeometry,
    col: number,
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    roll = 0,
  ) {
    const h = geo.index ? geo.toNonIndexed() : geo.clone();
    h.scale(a, b, c);
    h.rotateZ(roll);
    h.translate(x, y, z);
    const tint = new THREE.Color(col),
      rgb = new Float32Array(h.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) tint.toArray(rgb, i);
    h.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    pieces.push(h);
  }
  function bake(parent: THREE.Object3D, key?: string) {
    let geometry = key && partsCache.get(key);
    if (!geometry) {
      geometry = mergeGeometries(pieces);
      if (key) partsCache.set(key, geometry);
    }
    pieces.length = 0;
    const mesh = new THREE.Mesh(geometry, fabric);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const head = new THREE.Group();
  head.position.y = 2.59;
  head.scale.set(0.77, 0.84, 0.8);
  inner.add(head);
  put(ball, skin, 0, 0, 0, 0.585, 0.57, 0.54);
  put(ball, hair, 0, 0.095, -0.15, 0.64, 0.65, 0.536);
  put(ball, hair, 0, 0.38, -0.018, 0.628, 0.39, 0.54);
  for (const s of [-1, 1]) {
    put(ball, skin, 0.56 * s, -0.065, 0.025, 0.094, 0.135, 0.079);
    put(ball, hair, 0.514 * s, 0.103, 0.205, 0.096, 0.29, 0.14, 0.17 * s);
    put(ball, 0xf18e75, 0.337 * s, -0.136, 0.419, 0.088, 0.036, 0.032);
    put(ball, hair, 0.208 * s, 0.119, 0.499, 0.084, 0.018, 0.022, -0.14 * s);
  }
  for (let i = -2; i <= 2; i++)
    put(ball, hair, i * 0.19, 0.371 + 0.033 * i, 0.395 - 0.038 * i * i, 0.154, 0.21, 0.121, -0.59);
  if (o.cap) {
    put(ball, 0x174058, 0, 0.488, -0.05, 0.677, 0.38, 0.63);
    put(ball, 0x087373, 0, 0.397, 0.457, 0.684, 0.068, 0.52);
    put(ball, ivory, 0, 0.618, 0.549, 0.107, 0.088, 0.031);
  }
  if (o.ribbon)
    for (const s of [-1, 1])
      put(ball, 0xffb632, 0.497 + s * 0.089, 0.31, 0.34, 0.13, 0.081, 0.064, 0.42 * s);
  for (const s of [-1, 1]) put(ball, 0xad4043, 0.047 * s, -0.213, 0.498, 0.057, 0.017, 0.025, 0.4 * s);
  bake(head);
  for (const s of [-1, 1]) {
    put(ball, ink, 0.212 * s, -0.045, 0.51, 0.06, 0.096, 0.035);
    put(ball, 0xffffff, 0.212 * s - 0.013, -0.008, 0.544, 0.021, 0.024, 0.011);
  }
  const eyes = bake(head, 'eyes');
  put(tube, skin, 0, 2.16, 0, 0.19, 0.35, 0.19);
  put(ball, coat, 0, 1.766, 0, 0.499, 0.552, 0.402);
  put(new THREE.CylinderGeometry(0.417, 0.494, 1, 20), coat, 0, 1.7, 0, 1, 0.681, 0.81);
  put(new THREE.CylinderGeometry(0.436, 0.614, 1, 16), navy, 0, 1.116, 0, 1, 0.57, 0.786);
  put(tube, ivory, 0, 0.906, 0, 0.598, 0.035, 0.473);
  for (const s of [-1, 1]) {
    put(ball, ivory, s * 0.146, 2.051, 0.329, 0.178, 0.117, 0.077, 0.46 * s);
    put(ball, 0xb52b32, s * 0.082, 1.959, 0.418, 0.113, 0.063, 0.044, s * 0.32);
  }
  for (let i = 0; i < 3; i++) put(ball, ivory, 0, 1.8 - i * 0.15, 0.4, 0.026, 0.026, 0.02);
  if(o.articulated && o.backpack!==false){
    for(const s of [-1,1]){
      put(ball,navy,.31*s,1.8,.276,.054,.433,.053,-s*.18);
      put(ball,ivory,.335*s,1.68,.315,.061,.065,.052)
    }
    put(ball,navy,0,1.71,-.39,.469,.52,.24);
    put(ball,coat,0,1.56,-.555,.392,.248,.113);
    put(ball,ivory,0,1.6,-.668,.26,.026,.017);
  }
  bake(inner);
  const arms = [],
    legs = [],
    tails = [];
  for (const s of [-1, 1]) {
    const leg = o.articulated?new THREE.Bone():new THREE.Group();
    leg.position.set(s * 0.222, 0.85, 0);
    inner.add(leg);
    legs.push(leg);
    put(tube, skin, 0, -0.358, 0, 0.136, 0.716, 0.137);
    const knee = new THREE.Bone();
    if (o.articulated) {
      put(ball, skin, 0, -0.63, 0, 0.135, 0.13, 0.13);
      bake(leg);
      knee.position.y = -0.63;
      leg.add(knee);
      leg.userData.knee = knee;
    }
    put(tube, ivory, 0, -0.916, 0, 0.122, 0.63, 0.124);
    put(tube, navy, 0, -0.677, 0, 0.125, 0.052, 0.127);
    put(ball, shoe, 0, -1.236, 0.068, 0.166, 0.148, 0.289);
    put(ball, ivory, 0, -1.331, 0.068, 0.171, 0.058, 0.294);
    for (let k = 0; k < 2; k++)
      put(ball, ivory, 0, -1.118 - 0.018 * k, 0.2 + k * 0.042, 0.099, 0.017, 0.021);
    if (o.articulated) {
      for (const piece of pieces) piece.translate(0, 0.63, 0);
      bake(knee);
    } else bake(leg, 'leg' + [skin, navy, shoe].join('/'));
    const arm = new THREE.Group();
    arm.position.set(0.468 * s, 2.026, 0);
    arm.rotation.z = 0.155 * s;
    inner.add(arm);
    arms.push(arm);
    put(ball, coat, 0, -0.204, 0, 0.161, 0.371, 0.16);
    put(tube, coat, 0, -0.608, 0, 0.128, 0.505, 0.13);
    put(tube, ivory, 0, -0.832, 0, 0.136, 0.104, 0.137);
    put(ball, skin, 0, -0.969, 0.023, 0.117, 0.155, 0.13);
    if (o.articulated) {
      // Blend the sleeve across the elbow. Bind in arm-local space before animation.
      const geometry=mergeGeometries(pieces);
      pieces.length=0;
      const pos=geometry.attributes.position;
      const weights=new Float32Array(4*pos.count),indices=new Uint16Array(4*pos.count);
      for(let i=0;i<pos.count;i++){
        const t=THREE.MathUtils.smoothstep(-pos.getY(i),.36,.61);
        weights[i*4]=1-t;weights[i*4+1]=t;indices[i*4+1]=1;
      }
      geometry.setAttribute('skinWeight',new THREE.BufferAttribute(weights,4));
      geometry.setAttribute('skinIndex',new THREE.BufferAttribute(indices,4));
      const shoulder=new THREE.Bone(),elbow=new THREE.Bone();
      shoulder.name='Shoulder';elbow.name='Elbow';elbow.position.y=-.49;shoulder.add(elbow);
      const sleeve=new THREE.SkinnedMesh(geometry,fabric);
      sleeve.add(shoulder);sleeve.updateMatrixWorld(true);
      sleeve.bind(new THREE.Skeleton([shoulder,elbow]));
      sleeve.castShadow=sleeve.receiveShadow=true;
      arm.userData.elbow=elbow;arm.add(sleeve);
    } else bake(arm, 'arm' + [skin, coat].join('/'));
    if (o.ponytails) {
      const tail = new THREE.Group();
      tail.position.set(0.534 * s, 0, -0.235);
      head.add(tail);
      put(ball, hair, 0.048 * s, 0.016, 0, 0.207, 0.209, 0.206);
      put(ball, 0xffad30, 0.071 * s, -0.146, 0, 0.155, 0.054, 0.145);
      put(ball, hair, 0.089 * s, -0.427, -0.064, 0.162, 0.332, 0.17, 0.138 * s);
      bake(tail);
      tails.push({ side: s, tail });
    }
  }
  g.userData = { legL: legs[0], legR: legs[1], armL: arms[0], armR: arms[1], tails, head, eyes };
  return g;
}
