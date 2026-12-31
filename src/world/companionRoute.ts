import type { Vector3 } from 'three';

export type Rect = [number, number, number, number];
export type HomeLayout = {
  walls: Rect[];
  pieces: Rect[];
  door: Rect;
  bathClosed: boolean;
};

// A quarter-unit grid in the upstairs flat. Rebuild only when doors or decor change.
// The footprint includes the muzzle and the swept tail, not just the paws.
const width = 129,
  height = 81,
  count = width * height;
// Centre a column in the narrow aisle between the bed and bedroom wall (x = 17.125).
const xOf = (i: number) => 8.125 + (i % width) / 4;
const zOf = (i: number) => 197 + Math.floor(i / width) / 4;
const margin = 0.78;
export function companionRoute(layout: () => HomeLayout) {
  const blocked = new Uint8Array(count),
    parent = new Int32Array(count),
    queue = new Int32Array(count);
  let key = '',
    boxes: Rect[] = [],
    target = -1,
    waypoint = -1,
    cooldown = 0;
  let goalX = Infinity,
    goalZ = Infinity;
  let lastX = Infinity,
    lastZ = Infinity;
  function refresh() {
    const { walls, pieces, door, bathClosed } = layout();
    const revision = door.join() + bathClosed + pieces.map((p) => p.join()).join('|');
    if (revision === key) return;
    key = revision;
    boxes = [...walls, ...pieces, door, [24, 216.55, 5.7, 1.2]];
    if (bathClosed) boxes.push([33.39, 208.68, 0.16, 3.08]);
    for (let i = 0; i < count; i++) {
      const x = xOf(i),
        z = zOf(i);
      blocked[i] = +(
        x < 9 ||
        x > 39 ||
        z < 198 ||
        z > 216 ||
        boxes.some(([u, v, w, d]) => Math.abs(x - u) < w / 2 + margin && Math.abs(z - v) < d / 2 + margin)
      );
    }
    target = waypoint = -1;
  }
  // Slab test on the whole movement segment, so a turn can never cut through a corner.
  function clear(x: number, z: number, u: number, v: number, pad = margin) {
    for (const [a, b, w, d] of boxes) {
      const dx = u - x,
        dz = v - z,
        rx = w / 2 + pad,
        rz = d / 2 + pad;
      if (
        Math.max(x, u) < a - rx ||
        Math.min(x, u) > a + rx ||
        Math.max(z, v) < b - rz ||
        Math.min(z, v) > b + rz
      )
        continue;
      const tx = (a - x) / (dx || 1e-9),
        tz = (b - z) / (dz || 1e-9);
      const sx = rx / Math.abs(dx || 1e-9),
        sz = rz / Math.abs(dz || 1e-9);
      if (Math.max(0, tx - sx, tz - sz) <= Math.min(1, tx + sx, tz + sz)) return false;
    }
    return true;
  }
  function nearest(x: number, z: number) {
    let best = Infinity,
      result = -1;
    for (let i = 0; i < count; i++) {
      if (blocked[i]) continue;
      const d = (xOf(i) - x) ** 2 + (zOf(i) - z) ** 2;
      if (d < best) {
        best = d;
        result = i;
      }
    }
    return result;
  }
  function plan(p: Vector3, fox: Vector3, want: Vector3) {
    // Project the camera-relative offset onto the reachable side of furniture.
    const start = nearest(fox.x, fox.z);
    parent.fill(-1);
    parent[start] = start;
    queue[0] = start;
    let best = Infinity,
      end = 1;
    target = start;
    for (let i = 0; i < end; i++) {
      const at = queue[i],
        x = xOf(at),
        z = zOf(at);
      const score = (x - want.x) ** 2 + (z - want.z) ** 2;
      if (score < best && clear(p.x, p.z, x, z, 0.1)) {
        best = score;
        target = at;
      }
      for (const next of [at - 1, at + 1, at - width, at + width]) {
        if (blocked[next] || parent[next] !== -1) continue;
        queue[end++] = next;
        parent[next] = at;
      }
    }
    // If a door closed behind us, wait on this side until it reopens.
    if (best === Infinity) {
      for (let i = 0; i < end; i++) {
        const at = queue[i],
          score = (xOf(at) - p.x) ** 2 + (zOf(at) - p.z) ** 2;
        if (score < best) {
          best = score;
          target = at;
        }
      }
    }
    waypoint = target;
    while (waypoint !== start && !clear(fox.x, fox.z, xOf(waypoint), zOf(waypoint)))
      waypoint = parent[waypoint];
  }
  return function route(p: Vector3, fox: Vector3, want: Vector3, dt: number, enter: boolean) {
    refresh();
    const relocated = enter || Math.hypot(lastX - p.x, lastZ - p.z) > 2;
    if (relocated || !clear(fox.x, fox.z, fox.x, fox.z)) {
      const origin = relocated ? p : fox;
      const cell = nearest(origin.x, origin.z);
      fox.set(xOf(cell), 6, zOf(cell));
      waypoint = -1;
    }
    lastX = p.x;
    lastZ = p.z;
    cooldown -= dt;
    if (
      waypoint < 0 ||
      (cooldown <= 0 && (target !== waypoint || Math.hypot(goalX - want.x, goalZ - want.z) > 0.1)) ||
      (waypoint !== target && Math.hypot(fox.x - xOf(waypoint), fox.z - zOf(waypoint)) < 0.08)
    ) {
      goalX = want.x;
      goalZ = want.z;
      plan(p, fox, want);
      cooldown = 0.16;
    }
    want.set(xOf(waypoint), 6, zOf(waypoint));
  };
}
