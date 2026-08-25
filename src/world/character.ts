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
}

export function makeStudent(o: StudentOptions = {}) {
  const g = new THREE.Group();
  // inner 抬高 0.53：原模型脚底（鞋）在局部 y≈-0.53，抬高后脚底落到局部 0，
  // 使 girl.position.y(=floorLevel) 时鞋正好踩地，不再"陷进泥地"。
  const inner = new THREE.Group();
  inner.position.y = 0.53;
  g.add(inner);
  const skinMat = new THREE.MeshStandardMaterial({ color: o.skin ?? 0xffd5b0, roughness: 0.7 });
  const hairMat = new THREE.MeshStandardMaterial({ color: o.hair ?? 0x4e342e, roughness: 0.8 });
  const topMat = new THREE.MeshStandardMaterial({ color: o.top ?? 0x1976d2, roughness: 0.7 });
  const bottomMat = new THREE.MeshStandardMaterial({ color: o.bottom ?? 0x37474f, roughness: 0.7 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: o.shoe ?? 0x4a148c, roughness: 0.6 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.5 });

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 16), skinMat);
  head.position.y = 2.55; head.castShadow = true; inner.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.6, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.75), hairMat);
  hair.position.set(0, 2.6, -0.05); hair.castShadow = true; inner.add(hair);
  [-0.2, 0.2].forEach(x => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), eyeMat);
    eye.position.set(x, 2.58, 0.5); inner.add(eye);
  });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.9, 12), topMat);
  torso.position.y = 1.75; torso.castShadow = true; inner.add(torso);
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.8, 16), bottomMat);
  skirt.position.y = 1.2; skirt.castShadow = true; inner.add(skirt);

  const legs = [], arms = [];
  function makeLeg(side) {
    const leg = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.7, 8), skinMat);
    upper.position.y = -0.35; upper.castShadow = true; leg.add(upper);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.6, 8), skinMat);
    lower.position.y = -0.95; lower.castShadow = true; leg.add(lower);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.45), shoeMat);
    shoe.position.set(0, -1.3, 0.08); shoe.castShadow = true; leg.add(shoe);
    leg.position.set(side * 0.22, 0.85, 0);
    return leg;
  }
  legs.push(makeLeg(-1), makeLeg(1)); inner.add(legs[0], legs[1]);
  function makeArm(side) {
    const arm = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.6, 8), skinMat);
    upper.position.y = -0.3; upper.castShadow = true; arm.add(upper);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.55, 8), skinMat);
    lower.position.y = -0.85; lower.castShadow = true; arm.add(lower);
    arm.position.set(side * 0.55, 2.15, 0); arm.rotation.z = side * 0.12;
    return arm;
  }
  arms.push(makeArm(-1), makeArm(1)); inner.add(arms[0], arms[1]);

  const tails = [];
  if (o.ponytails) {
    [-1, 1].forEach(side => {
      const pt = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), hairMat);
      pt.position.set(side * 0.55, 2.55, -0.1); pt.castShadow = true; inner.add(pt);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 10), hairMat);
      tail.position.set(side * 0.6, 2.1, -0.35); tail.rotation.x = Math.PI * 0.35; tail.castShadow = true; inner.add(tail);
      tails.push({ side, tail });
    });
  }
  if (o.mouth) {
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xd84a7a, roughness: 0.6 }));
    mouth.position.set(0, 2.4, 0.53); inner.add(mouth);
  }
  g.userData = { legL: legs[0], legR: legs[1], armL: arms[0], armR: arms[1], tails, head, torso, inner, armL0: arms[0].rotation.x, armR0: arms[1].rotation.x };
  return g;
}

