// systems/pathfinding.ts —— A* 寻路（4m 格点网格，避开建筑，门洞走廊开凿）

import * as THREE from 'three';

export const PATH = { CELL: 4, MIN: -120, MAX: 120 };
export const PCOLS = (PATH.MAX - PATH.MIN) / PATH.CELL;
const blocked = new Uint8Array(PCOLS * PCOLS);

export function pidx(x: number, z: number): number {
  const cx = Math.floor((x - PATH.MIN) / PATH.CELL);
  const cz = Math.floor((z - PATH.MIN) / PATH.CELL);
  if (cx < 0 || cx >= PCOLS || cz < 0 || cz >= PCOLS) return -1;
  return cz * PCOLS + cx;
}
export function pcx(i: number): number { return PATH.MIN + (i % PCOLS) * PATH.CELL + PATH.CELL / 2; }
export function pcz(i: number): number { return PATH.MIN + Math.floor(i / PCOLS) * PATH.CELL + PATH.CELL / 2; }

export function blockRect(x0: number, x1: number, z0: number, z1: number) {
  const cx0 = Math.max(0, Math.floor((x0 - PATH.MIN) / PATH.CELL));
  const cx1 = Math.min(PCOLS - 1, Math.floor((x1 - PATH.MIN) / PATH.CELL));
  const cz0 = Math.max(0, Math.floor((z0 - PATH.MIN) / PATH.CELL));
  const cz1 = Math.min(PCOLS - 1, Math.floor((z1 - PATH.MIN) / PATH.CELL));
  for (let cx = cx0; cx <= cx1; cx++)
    for (let cz = cz0; cz <= cz1; cz++) blocked[cz * PCOLS + cx] = 1;
}

export function carveRect(x0: number, x1: number, z0: number, z1: number) {
  const cx0 = Math.max(0, Math.floor((x0 - PATH.MIN) / PATH.CELL));
  const cx1 = Math.min(PCOLS - 1, Math.floor((x1 - PATH.MIN) / PATH.CELL));
  const cz0 = Math.max(0, Math.floor((z0 - PATH.MIN) / PATH.CELL));
  const cz1 = Math.min(PCOLS - 1, Math.floor((z1 - PATH.MIN) / PATH.CELL));
  for (let cx = cx0; cx <= cx1; cx++)
    for (let cz = cz0; cz <= cz1; cz++) blocked[cz * PCOLS + cx] = 0;
}

const DR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function isOpen(i: number): boolean { return i >= 0 && !blocked[i]; }

// 点地行走：找 (x,z) 附近最近的未阻挡格（半径 10 环内）
export function nearestOpenCell(x: number, z: number): number {
  const cx0 = Math.floor((x - PATH.MIN) / PATH.CELL);
  const cz0 = Math.floor((z - PATH.MIN) / PATH.CELL);
  if (cx0 < 0 || cx0 >= PCOLS || cz0 < 0 || cz0 >= PCOLS) return -1;
  if (!blocked[cz0 * PCOLS + cx0]) return cz0 * PCOLS + cx0;
  for (let r = 1; r <= 10; r++) {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const cx = cx0 + dx, cz = cz0 + dz;
        if (cx < 0 || cx >= PCOLS || cz < 0 || cz >= PCOLS) continue;
        const i = cz * PCOLS + cx;
        if (!blocked[i]) return i;
      }
    }
  }
  return -1;
}

export function findPath(x0: number, z0: number, x1: number, z1: number): THREE.Vector3[] | null {
  const s = pidx(x0, z0), g = pidx(x1, z1);
  if (s < 0 || g < 0) return null;
  if (s === g) return [new THREE.Vector3(x1, 0, z1)];
  if (blocked[g]) return null;
  const cost = new Float32Array(blocked.length).fill(Infinity);
  const prev = new Int32Array(blocked.length).fill(-2);
  const open = [s]; cost[s] = 0; prev[s] = -1;
  let found = false;
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[bi]]) bi = i;
    const cur = open.splice(bi, 1)[0];
    if (cur === g) { found = true; break; }
    const cx = cur % PCOLS, cz = Math.floor(cur / PCOLS);
    for (const [dx, dz] of DR) {
      const nx = cx + dx, nz = cz + dz;
      if (nx < 0 || nx >= PCOLS || nz < 0 || nz >= PCOLS) continue;
      const ni = nz * PCOLS + nx;
      if (blocked[ni]) continue;
      const nc = cost[cur] + (dx && dz ? 1.414 : 1);
      if (nc < cost[ni]) { cost[ni] = nc; prev[ni] = cur; open.push(ni); }
    }
  }
  if (!found) return null;
  const cells: number[] = [];
  let ci = g;
  while (ci >= 0) { cells.push(ci); ci = prev[ci]; }
  cells.reverse();
  const way: THREE.Vector3[] = [];
  let prevDir: string | null = null;
  for (let i = 0; i < cells.length; i++) {
    const cx = cells[i] % PCOLS, cz = Math.floor(cells[i] / PCOLS);
    if (i < cells.length - 1) {
      const nx = cells[i + 1] % PCOLS, nz = Math.floor(cells[i + 1] / PCOLS);
      const dir = (nx - cx) + ':' + (nz - cz);
      if (dir !== prevDir) { way.push(new THREE.Vector3(pcx(cells[i]), 0, pcz(cells[i]))); prevDir = dir; }
    }
  }
  way.push(new THREE.Vector3(x1, 0, z1));
  return way;
}
