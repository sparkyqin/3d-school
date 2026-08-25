// world/matCache.ts —— MeshStandardMaterial 按参数缓存
// campus.ts 有 160+ 处 new MeshStandardMaterial，其中大量同参数重复创建
// （0x6d4c41 出现 14 次、0x8d6e63 12 次……）。同参数共享一个材质实例：
//   - 省显存/编译：材质数↓ → shader program 与 uniform 上传次数↓
//   - 同材质的 Mesh 可被渲染器排序合批，draw call 间接下降
// 注意：共享后不能单独改某一处的材质属性（改会全体生效）——需要独立
// 变化的材质（如 lampHeads 的 emissiveIntensity 昼夜调整）不要走缓存，
// 或用 clone() 拿独立实例。

import * as THREE from 'three';

export interface StdMatParams {
  color?: number;
  roughness?: number;
  metalness?: number;
  emissive?: number;
  emissiveIntensity?: number;
  side?: THREE.Side;
  transparent?: boolean;
  opacity?: number;
}

const cache = new Map<string, THREE.MeshStandardMaterial>();

function keyOf(p: StdMatParams): string {
  return [p.color ?? 0, p.roughness ?? 1, p.metalness ?? 0, p.emissive ?? 0,
          p.emissiveIntensity ?? 1, p.side ?? 0, p.transparent ? 1 : 0, p.opacity ?? 1].join('|');
}

/** 取共享的 MeshStandardMaterial（同参数返回同一实例） */
export function stdMat(p: StdMatParams): THREE.MeshStandardMaterial {
  const key = keyOf(p);
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color: p.color,
      roughness: p.roughness,
      metalness: p.metalness,
      emissive: p.emissive,
      emissiveIntensity: p.emissiveIntensity,
      side: p.side,
      transparent: p.transparent,
      opacity: p.opacity,
    });
    cache.set(key, m);
  }
  return m;
}

/** 当前缓存的材质数（调试用） */
export function matCacheSize(): number { return cache.size; }
