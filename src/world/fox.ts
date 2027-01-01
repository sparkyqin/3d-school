import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { companionRoute, type HomeLayout } from './companionRoute';
import { collidePlayer } from './collision';

// Assemble coloured surfaces by joint so moving ears, paws and tail stay inexpensive.
export function companion(scene: T.Scene, girl: T.Group, layout?: () => HomeLayout) {
  const route = layout && companionRoute(layout);
  let upstairs = false;
  const fox = new T.Group();
  fox.name = 'orchard-fox';
  scene.add(fox);
  const fur = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  const orange = 0xef762a,
    cream = 0xffefd1,
    brown = 0x472b32,
    coral = 0xf59783;
  const sphere = new T.SphereGeometry(1, 16, 12),
    cone = new T.ConeGeometry(1, 1, 12);
  let parts: T.BufferGeometry[] = [];
  function shape(
    color: number,
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    roll = 0,
    ear = false,
  ) {
    const g = (ear ? cone : sphere).toNonIndexed();
    g.scale(a, b, c);
    g.rotateZ(roll);
    g.translate(x, y, z);
    const rgb = new Float32Array(g.attributes.position.count * 3),
      tint = new T.Color(color);
    for (let i = 0; i < rgb.length; i += 3) tint.toArray(rgb, i);
    g.setAttribute('color', new T.BufferAttribute(rgb, 3));
    parts.push(g);
  }
  function joint(x = 0, y = 0, z = 0) {
    const node = new T.Mesh(mergeGeometries(parts), fur);
    parts = [];
    node.position.set(x, y, z);
    node.castShadow = true;
    fox.add(node);
    return node;
  }
  shape(orange, 0, 0.49, 0, 0.31, 0.34, 0.52);
  shape(cream, 0, 0.48, 0.32, 0.25, 0.29, 0.22);
  shape(0x198e88, 0, 0.72, 0.28, 0.34, 0.093, 0.33);
  shape(0xffcd54, 0, 0.65, 0.587, 0.068, 0.08, 0.055);
  joint();
  shape(orange, 0, 0.04, 0, 0.475, 0.4, 0.411);
  for (const side of [-1, 1]) {
    shape(orange, side * 0.319, 0.397, 0.001, 0.21, 0.52, 0.164, -side * 0.3, true);
    shape(coral, side * 0.321, 0.388, 0.079, 0.134, 0.385, 0.112, -side * 0.3, true);
    shape(cream, side * 0.23, -0.094, 0.145, 0.24, 0.155, 0.23, side * 0.27);
    shape(brown, side * 0.18, 0.043, 0.377, 0.051, 0.078, 0.048);
    shape(0xffffff, side * 0.18 - 0.012, 0.07, 0.418, 0.017, 0.019, 0.012);
    shape(coral, side * 0.3, -0.041, 0.319, 0.059, 0.031, 0.018);
  }
  shape(cream, 0, -0.102, 0.344, 0.193, 0.134, 0.175);
  shape(brown, 0, -0.052, 0.516, 0.065, 0.049, 0.04);
  const head = joint(0, 1.018, 0.35);
  shape(orange, 0, 0.17, -0.334, 0.24, 0.239, 0.446);
  shape(cream, 0, 0.18, -0.662, 0.183, 0.181, 0.258);
  const tail = joint(0, 0.45, -0.36);
  tail.rotation.x = 0.83;
  const feet = [];
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      shape(orange, 0, -0.115, 0, 0.104, 0.191, 0.107);
      shape(brown, 0, -0.26, 0.026, 0.11, 0.103, 0.136);
      feet.push(joint(s * 0.177, 0.365, t * 0.28));
    }
  let clock = 0,
    phase = 0,
    joy = 0;
  fox.visible = false;
  const dest = new T.Vector3(),
    delta = new T.Vector3();
  return {
    fox,
    cheer() {
      joy = 2;
    },
    tick(dt: number, active: boolean, yaw: number, atClub = false, trail?: T.Vector3) {
      const p = girl.position;
      if (!active) {
        fox.visible = false;
        return;
      }
      clock += dt;
      joy = Math.max(0, joy - dt);
      dest.set(
        p.x + 1.48 * Math.cos(yaw) + 0.98 * Math.sin(yaw),
        p.y,
        p.z - 1.48 * Math.sin(yaw) + 0.98 * Math.cos(yaw),
      );
      // Interior camera looks along local -Z. Keep the companion in the lower field of view.
      const home = route && !trail && p.y >= 5.8 && p.z > 196 && p.z < 218 && p.x > 8 && p.x < 40;
      if (!girl.visible && !atClub) {
        dest.set(
          p.x + 0.94 * Math.cos(yaw) - 4.6 * Math.sin(yaw),
          p.y,
          p.z - 0.94 * Math.sin(yaw) - 4.6 * Math.cos(yaw),
        );
        if (p.y < 0.15) {
          // Find a clear spot along the aisle without crossing shelving or a wall.
          const x = dest.x,
            z = dest.z;
          for (let i = 1; i <= 10; i++) {
            dest.set(p.x + ((x - p.x) * i) / 10, p.y, p.z + ((z - p.z) * i) / 10);
            const ox = dest.x,
              oz = dest.z;
            collidePlayer(dest);
            if (dest.x !== ox || dest.z !== oz) break;
          }
        }
      }
      if (document.body.classList.contains('feeding-cat')) dest.set(p.x + 2.15, 0, p.z + 0.5);
      if (trail) dest.copy(trail);
      else if (home) {
        if (atClub) dest.set(Math.max(9.4, p.x - 4.6), 6.08, 214.43);
        route(p, fox.position, dest, dt, !upstairs || !fox.visible);
      } else if (upstairs || !fox.visible || fox.position.distanceToSquared(dest) > 36) {
        fox.position.copy(dest);
      }
      upstairs = home;
      fox.scale.setScalar(home ? 0.73 : 1);
      fox.visible = true;
      delta.subVectors(dest, fox.position);
      delta.y = 0;
      const speed = Math.min(16, delta.length() * (trail ? 1 / Math.max(0.001, dt) : 5)),
        moving = speed > 0.6;
      fox.position.addScaledVector(delta, trail ? 1 : Math.min(dt * 5, 1));
      if (!trail && p.y < 0.1) collidePlayer(fox.position);
      phase += speed * dt * 2.8;
      fox.position.y =
        (trail ? trail.y : home ? 6.08 : p.y) +
        (joy > 0
          ? 0.41 * Math.abs(Math.sin(joy * Math.PI * 2))
          : moving
            ? 0.085 * Math.abs(Math.sin(phase))
            : 0);
      if (!moving) delta.subVectors(p, fox.position);
      const angle = Math.atan2(delta.x, delta.z) - fox.rotation.y;
      fox.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 9);
      head.rotation.z = 0.098 * Math.sin(clock * 2) + (joy > 0 ? 0.23 : 0);
      head.rotation.x = 0.07 * Math.cos(clock * 3) - (moving ? 0 : 0.27);
      tail.rotation.y = Math.sin(clock * (joy > 0 ? 13 : 5)) * 0.52;
      feet.forEach(
        (foot, i) => (foot.rotation.x = moving ? Math.sin(phase) * (i === 0 || i === 3 ? 0.64 : -0.64) : 0),
      );
    },
  };
}

// Only the player's meshes are recoloured. NPC arm and leg geometry may be shared.
export function clothes(girl: T.Group) {
  const channels = [0xc93b35, 0x223553].map((c) => new T.Color(c));
  const sets: { buf: T.BufferAttribute; indices: number[][] }[] = [];
  girl.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    const attr = obj.geometry.getAttribute('color');
    if (!attr) return;
    const indices: number[][] = [[], []];
    const col = new T.Color();
    for (let i = 0; i < attr.count; i++) {
      col.fromBufferAttribute(attr, i);
      channels.forEach((c, n) => {
        if (Math.abs(c.r - col.r) + Math.abs(c.g - col.g) + Math.abs(c.b - col.b) < 0.00001)
          indices[n].push(i);
      });
    }
    if (indices.some((a) => a.length)) {
      obj.geometry = obj.geometry.clone();
      sets.push({ buf: obj.geometry.getAttribute('color'), indices });
    }
  });
  return (top: string, skirt: string) => {
    const colors = [new T.Color(top), new T.Color(skirt)];
    for (const { buf, indices } of sets) {
      indices.forEach((ids, n) => {
        const c = colors[n];
        for (const i of ids) buf.setXYZ(i, c.r, c.g, c.b);
      });
      buf.needsUpdate = true;
    }
  };
}

// Story keepsakes live in world space and return with the child's local save.
export function keepsakes(scene: T.Scene, colors: string[]) {
  const arch = new T.Group();
  arch.name = 'campus-rainbow';
  arch.position.set(0, 0.12, 4);
  scene.add(arch);
  colors.forEach((color, i) => {
    const outer = 19 - i * 0.58;
    const ribbon = new T.Mesh(
      new T.RingGeometry(outer - 0.59, outer, 96, 1, 0, Math.PI),
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.6,
        side: T.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    arch.add(ribbon);
  });
  const monitor = scene.getObjectByName('desk-picture') as T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  const flower = new T.Group();
  flower.name = 'desk-sunflower';
  monitor.parent!.add(flower);
  flower.position.set(-13.33, 1.83, -8.29);
  flower.scale.setScalar(0.88);
  const seed = new T.SphereGeometry(1, 12, 8),
    petals: T.BufferGeometry[] = [];
  function part(x: number, y: number, z: number, w: number, h: number, d: number, r: number, color: number) {
    const g = seed.toNonIndexed();
    g.scale(w, h, d);
    g.rotateZ(r);
    g.translate(x, y, z);
    const rgb = new Float32Array(g.attributes.position.count * 3),
      c = new T.Color(color);
    for (let j = 0; j < rgb.length; j += 3) c.toArray(rgb, j);
    g.setAttribute('color', new T.BufferAttribute(rgb, 3));
    petals.push(g);
  }
  part(0, 1.06, 0, 0.034, 0.91, 0.034, 0, 0x497343);
  part(0, 1.97, 0, 0.24, 0.24, 0.14, 0, 0x723c1a);
  for (let j = 0; j < 16; j++) {
    const a = (Math.PI * j) / 8;
    part(
      Math.sin(a) * 0.33,
      1.97 + Math.cos(a) * 0.33,
      0,
      0.083,
      0.238,
      0.06,
      -a,
      j % 2 ? 0xf9b52d : 0xffd855,
    );
  }
  flower.add(new T.Mesh(mergeGeometries(petals), new T.MeshStandardMaterial({ vertexColors: true })));
  const curtain = scene.getObjectByName('Curtain1') as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
  const cover = scene.getObjectByName('woven-cover') as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
  return {
    update(stage: number, enabled: boolean) {
      arch.visible = enabled && stage === 8;
      flower.visible = stage >= 4;
    },
    decorate(a: string, b: string) {
      curtain.material.color.set(a);
      cover.material.color.set(b);
    },
    picture(texture: T.Texture) {
      monitor.material.map = texture;
      monitor.material.needsUpdate = true;
    },
  };
}
