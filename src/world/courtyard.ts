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
    body.setTranslation({ x: 31, y: 1, z: 189.7 }, true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
  let elapsed = 0;
  const near = (p: T.Vector3) => p.distanceTo(mesh.position) < 2.9;
  return {
    near,
    reset,
    kick(yaw: number) {
      body.setLinvel({ x: -7 * Math.sin(yaw), y: 5.5, z: -7 * Math.cos(yaw) }, true);
      body.setAngvel({ x: -8 * Math.cos(yaw), y: 2, z: 8 * Math.sin(yaw) }, true);
    },
    tick(dt: number, p: T.Vector3) {
      elapsed += dt;
      while (elapsed >= 1 / 60) {
        world.step();
        elapsed -= 1 / 60;
      }
      const v = body.translation();
      if (v.y < -0.4 || v.x < 26 || v.x > 38 || v.z < 181 || v.z > 195) reset();
      else if (p.y < 1 && Math.hypot(v.x - p.x, v.z - p.z) < 0.93 && v.y < 2) {
        body.setLinvel({ x: (v.x - p.x) * 5, y: 1, z: (v.z - p.z) * 5 }, true);
      }
      mesh.position.copy(body.translation());
      mesh.quaternion.copy(body.rotation());
    },
  };
}
