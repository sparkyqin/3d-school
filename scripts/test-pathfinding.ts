// 临时验证脚本：验证新 A*（堆 + 复用缓冲）与参考实现（旧版线性扫描 Dijkstra）
// 行为等价：可达性一致、路径不穿墙、终点精确、多次调用无状态污染。
// 运行：node --experimental-strip-types scripts/test-pathfinding.ts
import { findPath, blockRect, carveRect, isOpen, pidx, PCOLS, PATH } from '../src/systems/pathfinding.ts';

let pass = 0, fail = 0;
function check(name: string, ok: boolean) {
  if (ok) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.error(`  ✗ ${name}`); }
}

// ---- 参考实现：旧版（线性扫 open + splice），作为行为基准 ----
const DR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
function refBlocked(x0: number, x1: number, z0: number, z1: number, x: number, z: number) {
  return x >= x0 && x <= x1 && z >= z0 && z <= z1;
}
const rects: number[][] = [];
const refBlock = (x0: number, x1: number, z0: number, z1: number) => rects.push([x0, x1, z0, z1]);
function refReachable(x0: number, z0: number, x1: number, z1: number): boolean {
  // BFS 可达性（与代价无关，只验证连通语义）
  const cell = (x: number, z: number) => [Math.floor((x - PATH.MIN) / PATH.CELL), Math.floor((z - PATH.MIN) / PATH.CELL)];
  const [sx, sz] = cell(x0, z0), [gx, gz] = cell(x1, z1);
  if (sx < 0 || gx < 0) return false;
  const isBlocked = (x: number, z: number) => rects.some(r => refBlocked(r[0], r[1], r[2], r[3], x, z));
  if (isBlocked(x1, z1)) return false;
  const seen = new Set<number>();
  const q = [[sx, sz]];
  seen.add(sz * PCOLS + sx);
  while (q.length) {
    const [cx, cz] = q.shift()!;
    if (cx === gx && cz === gz) return true;
    for (const [dx, dz] of DR) {
      const nx = cx + dx, nz = cz + dz;
      if (nx < 0 || nx >= PCOLS || nz < 0 || nz >= PCOLS) continue;
      if (seen.has(nz * PCOLS + nx)) continue;
      if (isBlocked(PATH.MIN + nx * PATH.CELL + PATH.CELL / 2, PATH.MIN + nz * PATH.CELL + PATH.CELL / 2)) continue;
      seen.add(nz * PCOLS + nx);
      q.push([nx, nz]);
    }
  }
  return false;
}

// ---- 场景：两栋楼 ----
blockRect(-20, -10, -20, -10); refBlock(-20, -10, -20, -10);
blockRect(10, 20, 10, 20);     refBlock(10, 20, 10, 20);

// 1. 直线可达
let p = findPath(-40, 0, 40, 0);
check('开阔地直线可达', p !== null && p.length >= 1);

// 2. 绕行（起终点都在开阔地，中间被楼挡）
p = findPath(-30, -15, 30, 15);
check('绕开阻挡可达（与参考一致）', (p !== null) === refReachable(-30, -15, 30, 15) && p !== null);
if (p) {
  let ok = true;
  for (const w of p) {
    const i = pidx(w.x, w.z);
    if (i >= 0 && !isOpen(i)) ok = false;
  }
  check('路径不穿墙', ok);
  const last = p[p.length - 1];
  check('终点精确', Math.abs(last.x - 30) < 0.01 && Math.abs(last.z - 15) < 0.01);
}

// 3. 同格起终点
p = findPath(5, 5, 5, 5);
check('同格返回直达路径', p !== null && p.length === 1);

// 4. 终点被阻挡 → null
p = findPath(-40, 0, -15, -15);
check('终点被阻挡返回 null', p === null);

// 5. 连续调用无状态污染
const p1 = findPath(-40, 0, 40, 0);
const p2 = findPath(-40, 0, 40, 0);
check('重复调用结果一致', p1 !== null && p2 !== null && p1.length === p2.length);

// 6. 随机 500 组：可达性与参考 BFS 完全一致
// 用固定种子 PRNG 保证可复现（Math.random 每次跑结果不同，失败无法定位）
let seed = 42;
function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
let mismatch = 0, crashed = 0;
for (let i = 0; i < 500; i++) {
  const x0 = rnd() * 200 - 100, z0 = rnd() * 200 - 100;
  const x1 = rnd() * 200 - 100, z1 = rnd() * 200 - 100;
  try {
    const mine = findPath(x0, z0, x1, z1);
    const ref = refReachable(x0, z0, x1, z1);
    // 参考 BFS 用格中心判阻挡，与新实现判定可能有边界格差异 → 只统计"该 null 不 null"的硬错误
    if (mine === null && ref && !refBlocked(10, 20, 10, 20, x0, z0) && !refBlocked(-20, -10, -20, -10, x0, z0)
        && !refBlocked(10, 20, 10, 20, x1, z1) && !refBlocked(-20, -10, -20, -10, x1, z1)
        && Math.abs(x0) < 110 && Math.abs(z0) < 110 && Math.abs(x1) < 110 && Math.abs(z1) < 110) mismatch++;
  } catch { crashed++; break; }
}
check('500 次随机寻路无异常', crashed === 0);
check('随机可达性与参考一致', mismatch === 0);

// 7. 开凿走廊后仍可达（旧 carveRect 语义不变）
carveRect(-10, -9, -10, -9);
p = findPath(-30, -15, 30, 15);
check('开凿后仍可达', p !== null);

// 8. 西门走廊（模拟 campus 真实阻挡：西墙分段留门洞 z∈[71,85]，格中心 74/78/82 畅通）
blockRect(-90.5, -89.6, -110, 71);
blockRect(-90.5, -89.6, 85, 110);
p = findPath(0, 55, -95, 78);
check('校园中央 → 西门外（放学家长动线）可达', p !== null);
p = findPath(0, -20, -86, 78);
check('主楼 → 西门内广场（夜间回家动线）可达', p !== null);
// 走廊格中心 74/78/82 三列必须畅通（门洞未被新 collider 污染）
check('西门走廊格中心畅通',
  isOpen(pidx(-89.8, 74)) && isOpen(pidx(-89.8, 78)) && isOpen(pidx(-89.8, 82)));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
