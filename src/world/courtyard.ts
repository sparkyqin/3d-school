import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
export async function makePlay(scene: T.Scene) {
  await R.init();
  const world = new R.World({ x: 0, y: -18, z: 0 });
  const fixed = (x: number, y: number, z: number, w: number, h: number, d: number) =>
    world.createCollider(
      R.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
        .setTranslation(x, y, z)
        .setRestitution(0.35),
    );
  fixed(32, 0, 188, 12, 0.22, 14);
  for (const z of [182, 194]) fixed(33, 0.55, z, 10, 1.1, 1.73);
  fixed(28.76, 0.77, 188, 1.25, 1.55, 5);
  for (const z of [185, 191]) fixed(37.3, 3, z, 0.47, 6, 0.47);
  const body = world.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .setTranslation(31, 0.62, 189.7)
      .setLinearDamping(0.58)
      .setAngularDamping(0.85)
      .setCcdEnabled(true),
  );
  world.createCollider(R.ColliderDesc.ball(0.49).setRestitution(0.79).setFriction(0.65), body);
  const mesh = new T.Mesh(
    new T.DodecahedronGeometry(0.49, 1),
    new T.MeshStandardMaterial({ color: 0xfff6dc }),
  );
  const panels = new T.Mesh(
    new T.IcosahedronGeometry(0.523),
    new T.MeshStandardMaterial({ color: 0x19425a }),
  );
  mesh.add(panels);
  mesh.name = 'CourtyardBall';
  mesh.castShadow = true;
  scene.add(mesh);
  function reset() {
    body.setTranslation({ x: 31, y: 0.61, z: 189.7 }, true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
  const white = new T.MeshStandardMaterial({ color: 0xfff8ec });
  const group = new T.Group();
  scene.add(group);
  for (const x of [29.6, 35]) {
    const post = new T.Mesh(new T.CylinderGeometry(0.086, 0.086, 3, 12), white);
    post.position.set(x, 1.6, 184.3);
    group.add(post);
    fixed(x, 1.6, 184.3, 0.17, 3, 0.17);
    fixed(x, 1.6, 183.72, 0.08, 3, 1.08);
  }
  const bar = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 5.56, 12), white);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(32.3, 3.1, 184.3);
  group.add(bar);
  fixed(32.3, 3.1, 184.3, 5.56, 0.18, 0.18);
  fixed(32.3, 1.6, 183.1, 5.4, 3, 0.1);
  fixed(32.3, 3.1, 183.7, 5.4, 0.08, 1.2);
  const lines: number[] = [];
  for (let i = 0; i <= 20; i++) {
    const x = 29.6 + i * 0.27;
    lines.push(x, 0.11, -1.2, x, 3.1, -1.2, x, 3.1, -1.2, x, 3.1, 0);
  }
  for (let i = 0; i <= 12; i++) {
    const y = 0.11 + (i * 2.99) / 12;
    lines.push(29.6, y, -1.2, 35, y, -1.2);
    for (const x of [29.6, 35]) lines.push(x, y, 0, x, y, -1.2);
  }
  for (let i = 1; i < 5; i++) {
    const z = -0.24 * i;
    lines.push(29.6, 3.1, z, 35, 3.1, z);
    for (const x of [29.6, 35]) lines.push(x, 0.11, z, x, 3.1, z);
  }
  const net = new T.LineSegments(
    new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(lines, 3)),
    new T.LineBasicMaterial({ color: 0xfffdf6, transparent: true, opacity: 0.66 }),
  );
  net.position.z = 184.3;
  group.add(net);
  for (const [x, z, w, d] of [
    [32.3, 184.3, 7.2, 0.09],
    [32.3, 187.8, 7.2, 0.09],
    [28.75, 186, 0.09, 3.6],
    [35.85, 186, 0.09, 3.6],
    [31, 189.7, 0.45, 0.18],
  ]) {
    const stripe = new T.Mesh(new T.PlaneGeometry(w, d), white);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(x, 0.146, z);
    group.add(stripe);
  }
  const shadow = new T.Mesh(
    new T.CircleGeometry(0.53, 24),
    new T.MeshBasicMaterial({ color: 0x15291d, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  group.add(shadow);
  const target = new T.Mesh(
    new T.TorusGeometry(0.66, 0.072, 8, 36),
    new T.MeshBasicMaterial({ color: 0xffb533 }),
  );
  group.add(target);
  const targets = [31, 33.8, 32.3, 30.65, 33.55];
  const hud = document.createElement('div');
  hud.id = 'goalScore';
  hud.style.cssText =
    'position:fixed;top:calc(12px + env(safe-area-inset-top));left:3%;z-index:14;color:white;background:#102833da;border-radius:12px;font:bold 13px/1.6 system-ui;padding:7px 12px;pointer-events:none;white-space:pre-line';
  document.body.append(hud);
  let elapsed = 0,
    age = -1,
    aim = 0,
    shots = 0,
    points = 0,
    goal = false,
    bonus = false;
  let best = Number(localStorage.getItem('courtBest')) || 0;
  const near = (p: T.Vector3) => age < 0 && p.distanceTo(mesh.position) < 2.9;
  const zero = { x: 0, y: 0, z: 0 };
  function launch() {
    body.setLinvel({ x: -9 * Math.sin(aim), y: 6, z: -9 * Math.cos(aim) }, true);
    body.setAngvel({ x: -12 * Math.cos(aim), y: 2, z: 12 * Math.sin(aim) }, true);
  }
  reset();
  return {
    near,
    get swing() {
      return age > 0 && age < 0.5 ? age / 0.5 : 0;
    },
    get aim() {
      return aim;
    },
    kick(yaw: number) {
      if (age >= 0) return;
      if (shots === 5) shots = points = 0;
      aim = yaw;
      age = 0;
      goal = bonus = false;
    },
    tick(dt: number, p: T.Vector3) {
      const dist = Math.hypot(p.x - 31, p.z - 190);
      hud.hidden = dist > 6 || p.y > 3;
      group.visible = mesh.visible = dist < 70;
      if (!group.visible && age < 0) return;
      elapsed += dt;
      while (elapsed >= 1 / 60) {
        if (age >= 0) {
          const before = age;
          age += 1 / 60;
          if (before < 0.23 && age >= 0.23) launch();
        }
        const z = body.translation().z;
        world.step();
        const v = body.translation();
        if (
          age > 0.23 &&
          !goal &&
          z >= 183.81 &&
          v.z < 183.81 &&
          v.x > 30.09 &&
          v.x < 34.51 &&
          v.y < 2.61
        ) {
          goal = true;
          bonus = Math.abs(v.x - targets[shots]) < 0.66;
          points += bonus ? 2 : 1;
        }
        if (age > 2.18 || v.y < -0.4 || v.x < 26 || v.x > 38 || v.z < 181 || v.z > 195) {
          if (age >= 0 && ++shots === 5) {
            best = Math.max(best, points);
            localStorage.setItem('courtBest', String(best));
          }
          age = -1;
          reset();
        }
        elapsed -= 1 / 60;
      }
      const v = body.translation();
      mesh.position.copy(v);
      mesh.quaternion.copy(body.rotation());
      shadow.position.set(v.x, 0.155, v.z);
      shadow.material.opacity = 0.38 / Math.max(1, v.y);
      target.position.set(targets[shots % 5], 0.93, 184.33);
      target.visible = age < 0;
      net.scale.z =
        age > 0 && goal ? 1 + 0.22 * Math.exp(-5 * Math.abs(age - 1.07)) * Math.sin((age - 1) * 22) : 1;
      const result =
        age >= 0
          ? goal
            ? bonus
              ? '命中金环 +2'
              : '进球 +1'
            : age > 1.42
              ? '偏出'
              : '射门中'
          : near(p)
            ? '转视角瞄准 · 交互 / E 射门'
            : '靠近白点射门';
      const label =
        shots === 5
          ? '本轮 ' + points + ' / 10 · 最佳 ' + best + '\n再踢一轮 · 交互 / E'
          : '第 ' + (shots + 1) + ' / 5 球  ·  ' + points + ' 分\n' + result;
      if (!hud.hidden && hud.textContent !== label) hud.textContent = label;
    },
  };
}
