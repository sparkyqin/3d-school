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

// ---------------------------------------------------------------------------
// A* 实现
// 性能：cost/prev 为模块级复用缓冲（3600 格 × 每格数字节，比逐次 new +
// fill 便宜——repathAll 一次会连调 10+ 次）；open 表用二叉堆替代
// "线性找最小 + splice" 的 O(n²) 写法，并加 closed 标记避免重复扩展。
// ---------------------------------------------------------------------------
const N = blocked.length;
const cost = new Float32Array(N);      // 复用：起始格到该格的最小代价
const prev = new Int32Array(N);        // 复用：回溯用前驱格
const visitId = new Int32Array(N);     // 复用：本次调用标记（免整体 fill）
const inClosed = new Uint8Array(N);    // 复用：已出堆扩展（closed）标记
let runId = 0;                         // 每次 findPath 自增，隔离上次调用的旧数据

// 二叉堆（存格子下标，按 cost 升序）。堆内可能短暂存在同格多条目，
// 出堆时用 inClosed 跳过过期条目即可，无需实现 decrease-key。
const heap: number[] = [];
function heapPush(i: number) {
  heap.push(i);
  let c = heap.length - 1;
  while (c > 0) {
    const p = (c - 1) >> 1;
    if (cost[heap[p]] <= cost[heap[c]]) break;
    [heap[p], heap[c]] = [heap[c], heap[p]];
    c = p;
  }
}
function heapPop(): number {
  const top = heap[0];
  const last = heap.pop()!;
  if (heap.length) {
    heap[0] = last;
    let p = 0;
    for (;;) {
      const l = p * 2 + 1, r = l + 1;
      let m = p;
      if (l < heap.length && cost[heap[l]] < cost[heap[m]]) m = l;
      if (r < heap.length && cost[heap[r]] < cost[heap[m]]) m = r;
      if (m === p) break;
      [heap[p], heap[m]] = [heap[m], heap[p]];
      p = m;
    }
  }
  return top;
}

export function findPath(x0: number, z0: number, x1: number, z1: number): THREE.Vector3[] | null {
  const s = pidx(x0, z0), g = pidx(x1, z1);
  if (s < 0 || g < 0) return null;
  if (s === g) return [new THREE.Vector3(x1, 0, z1)];
  if (blocked[g]) return null;
  // 复用缓冲就位：visitId !== runId 的格视为"本次未探索"（cost 无效）
  runId++;
  cost[s] = 0; prev[s] = -1; visitId[s] = runId; inClosed[s] = 0;
  heap.length = 0; heapPush(s);
  let found = false;
  while (heap.length) {
    const cur = heapPop();
    if (inClosed[cur]) continue;            // 过期堆条目：已用更小代价扩展过
    inClosed[cur] = 1;
    if (cur === g) { found = true; break; }
    const cx = cur % PCOLS, cz = Math.floor(cur / PCOLS);
    for (let di = 0; di < DR.length; di++) {
      const dx = DR[di][0], dz = DR[di][1];
      const nx = cx + dx, nz = cz + dz;
      if (nx < 0 || nx >= PCOLS || nz < 0 || nz >= PCOLS) continue;
      const ni = nz * PCOLS + nx;
      if (blocked[ni]) continue;
      const nc = cost[cur] + (dx && dz ? 1.414 : 1);
      // 首次到达，或以更小代价再次到达 →（重）入堆并刷新前驱
      if (visitId[ni] !== runId || !inClosed[ni] && nc < cost[ni] - 1e-6) {
        cost[ni] = nc; prev[ni] = cur; visitId[ni] = runId; inClosed[ni] = 0;
        heapPush(ni);
      }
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
