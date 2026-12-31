import * as T from 'three';
import { makeStudent } from './character';
type Stop = [number, number, number];
export function neighbours(scene: T.Scene) {
  const paths: Stop[][] = [
    [
      [24, 196, 1],
      [24, 188, 2],
      [24, 181, 1],
      [24, 188, 1],
      [21.5, 188, 4],
      [24, 188, 1],
    ],
    [
      [-39, 131, 14], [-24, 131, 4], [-9, 131, 18], [-24, 131, 5],
    ],
    [
      [10, 131.4, 8], [24, 131.4, 16], [41, 131.4, 11], [24, 131.4, 3],
    ],
    [
      [-112, 41, 8], [-112, 56, 12], [-112, 83, 14], [-112, 56, 3],
    ],
    [
      [5, -11, 2],
      [16, -11, 1],
      [21.4, -11, 1],
      [21.4, -17, 3],
      [21.4, -11, 1],
      [16, -11, 1],
    ],
    [
      [-24, 213, 3],
      [-23, 213, 1],
      [-12, 213, 4],
      [-23, 213, 0],
    ],
    [
      [-44, 224, 2],
      [0, 224, 1],
      [0, 255, 1],
      [12, 255, 3],
      [0, 255, 1],
      [0, 224, 0],
    ],
    [
      [45, 224, 1],
      [23, 224, 3],
      [7, 224, 0],
      [23, 224, 2],
    ],
  ];
  const agents = paths.map((path, i) => {
    const group = makeStudent({
      top: [0x356481, 0x8b482e, 0x387160, 0x594375, 0xcd7f38, 0xa76457, 0x428183, 0x486498][i],
      articulated: true,
      cap: i % 2 === 0,
      ponytails: i % 2 === 1,
    });
    group.position.set(path[0][0], 0, path[0][1]);
    group.name = 'Neighbour' + i;
    scene.add(group);
    return { group, path, index: 1, wait: 0, phase: 0 };
  });
  return {
    actors: agents.map((a) => a.group),
    tick(dt: number, p: T.Vector3, hour: number) {
      for (const a of agents) {
        const g = a.group,
          u = g.userData,
          q = g.position;
        g.visible = p.distanceToSquared(q) < 52 ** 2 && hour < 21.5;
        if (!g.visible) continue;
        const [x, z, pause] = a.path[a.index];
        const d = Math.hypot(x - q.x, z - q.z),
          close = p.distanceToSquared(q) < 4.6;
        let speed = 0;
        if (a.wait > 0) a.wait = Math.max(0, a.wait - dt);
        else if (d < 0.06) {
          a.index = (a.index + 1) % a.path.length;
          a.wait = pause;
        } else if (!close) {
          speed = Math.min(d / dt, hour < 9 ? 4.3 : 3.1);
          const yaw = Math.atan2(x - q.x, z - q.z);
          g.rotation.y +=
            Math.atan2(Math.sin(yaw - g.rotation.y), Math.cos(yaw - g.rotation.y)) * (1 - Math.exp(-12 * dt));
          q.x += ((x - q.x) * speed * dt) / d;
          q.z += ((z - q.z) * speed * dt) / d;
          a.phase += dt * speed * 2.62;
        }
        u.head.rotation.y = close
          ? T.MathUtils.clamp(Math.sin(Math.atan2(p.x - q.x, p.z - q.z) - g.rotation.y), -0.77, 0.77)
          : 0;
        const stride = speed ? Math.sin(a.phase) * 0.49 : 0;
        for (const [leg, arm, s] of [
          [u.legL, u.armL, 1],
          [u.legR, u.armR, -1],
        ] as const) {
          const bend = speed ? Math.max(0, s * Math.cos(a.phase)) * 0.75 : 0;
          leg.rotation.x = stride * s - bend * 0.42;
          leg.userData.knee.rotation.x = bend;
          arm.rotation.x = -stride * s * 0.8;
          arm.userData.elbow.rotation.x = close ? -0.8 : -0.23;
        }
        if (close) u.armR.rotation.z = 1.24 + 0.24 * Math.sin(performance.now() * 0.009);
        else u.armR.rotation.z = 0.155;
      }
    },
  };
}
