// 碰撞系统：注册式 AABB 列表
// 所有建筑外墙 / 围墙加入 colliders，玩家不可穿过；
// 可进入的建筑（主楼/图书馆/食堂）用墙体分段并留门洞。
import { WORLD_MIN, WORLD_MAX } from './config';

export interface Collider { x0: number; x1: number; z0: number; z1: number; height?: number; }
// Overhead objects and open doorways stop a third-person camera, never the walker.
export const cameraStops: (Collider & {bottom:number})[]=[];
export const colliders: Collider[] = [];
export function addCollider(x0: number, x1: number, z0: number, z1: number, height=10): void { colliders.push({ x0, x1, z0, z1, height }); }
export const girlRadius = 0.6;
export function collidePlayer(pos: { x: number; z: number }) {
  const r = girlRadius;
  for (const c of colliders) {
    if (pos.x > c.x0 - r && pos.x < c.x1 + r && pos.z > c.z0 - r && pos.z < c.z1 + r) {
      const dxL = pos.x - (c.x0 - r);
      const dxR = (c.x1 + r) - pos.x;
      const dzN = pos.z - (c.z0 - r);
      const dzS = (c.z1 + r) - pos.z;
      const m = Math.min(dxL, dxR, dzN, dzS);
      if (m === dxL) pos.x = c.x0 - r;
      else if (m === dxR) pos.x = c.x1 + r;
      else if (m === dzN) pos.z = c.z0 - r;
      else pos.z = c.z1 + r;
    }
  }
  if (pos.x > WORLD_MAX) pos.x = WORLD_MAX;
  if (pos.x < WORLD_MIN) pos.x = WORLD_MIN;
  if (pos.z > WORLD_MAX) pos.z = WORLD_MAX;
  if (pos.z < WORLD_MIN) pos.z = WORLD_MIN;
}
