// ui/camera.ts —— 第三人称相机跟随（含室内/在家边界夹取、跑步 FOV 反馈、跳跃缓冲）
// 从 main.ts 抽取。相机由独立 camYaw/camPitch 状态驱动，不从相机读回角度，
// 避免"位置→朝向→位置"正反馈导致绕角色旋转。

import { colliders,cameraStops } from '../world/collision';
import * as THREE from 'three';
import { HOME, HOME_DOOR } from '../systems/commute';
import { MAIN, LIB, CAF, GYM, DORM, LAB, ADMIN } from '../world/config';

export interface CameraContext {
  camera: THREE.PerspectiveCamera;
  girl: THREE.Object3D;
  getCamYaw(): number;
  getCamPitch(): number;
  getStateLock(): boolean;
  getCurrentState(): string | null;
  atHome(): boolean;
  rideActive(): boolean;
  getRunning(): boolean;
  getMoving(): boolean;
  // 楼顶/电梯楼层状态
  getFloorLevel(): number;
  getCurrentRooftop(): any;
  getCurrentFloorBuilding(): any;
  // 跳跃缓冲（落地前按跳自动起跳）——由 main 的玩家物理处理
  getJumpBuffer(): number;
  setJumpBuffer(v: number): void;
  getOnGround(): boolean;
  setYVel(v: number): void;
  setOnGround(v: boolean): void;
}

export const CAM_DIST = 9.4;
export const CAM_HEIGHT = 3.98;

// 各室内状态对应的建筑（用于把相机限制在室内空间内）
const indoorBounds = {
  class: MAIN,
  library: LIB,
  canteen: CAF,
  gym: GYM,
  dorm: DORM,
  lab: LAB,
  admin: ADMIN,
};

// 复用 scratch 对象，避免每帧分配
const _back = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

// Shorten the camera boom at walls, then ease it back out in open space.
const focus = new THREE.Vector3(),
  ray = new THREE.Ray(),
  hit = new THREE.Vector3(),
  box = new THREE.Box3();
export const treeBounds: THREE.Box3[] = [];
function protectView(player: THREE.Vector3, eye: THREE.Vector3) {
  focus.copy(player);
  focus.y += 2.62;
  ray.origin.copy(focus);
  ray.direction.subVectors(eye, focus);
  let len = ray.direction.length();
  if (len < 0.01) return;
  ray.direction.normalize();
  function clip(b: THREE.Box3) {
    if (!b.containsPoint(focus) && ray.intersectBox(b, hit))
      len = Math.min(len, Math.max(0.55, hit.distanceTo(focus) - 0.22));
  }
  for (const c of colliders) {
    if (player.x < c.x0 - 12 || player.x > c.x1 + 12 || player.z < c.z0 - 12 || player.z > c.z1 + 12)
      continue;
    box.min.set(c.x0 - 0.08, 0, c.z0 - 0.08);
    box.max.set(c.x1 + 0.08, c.height ?? 10, c.z1 + 0.08);
    clip(box);
  }
  for(const c of cameraStops){
    if(Math.abs(player.x-c.x0)>27||Math.abs(player.z-c.z0)>27)continue;
    box.min.set(c.x0-.12,c.bottom-.12,c.z0-.12);
    box.max.set(c.x1+.12,c.height!+.12,c.z1+.12);
    clip(box);
  }
  for (const tree of treeBounds) clip(tree);
  ray.at(len, eye);
}
export function createCameraCtl(ctx: CameraContext) {
  function updateCamera() {
    _back.set(Math.sin(ctx.getCamYaw()), 0, Math.cos(ctx.getCamYaw()));
    _camPos.copy(ctx.girl.position).addScaledVector(_back, CAM_DIST);
    _camPos.y += CAM_HEIGHT;
    // Keep the aiming line clear of the player's backpack.
    const p = ctx.girl.position;
    const shoulder = ctx.getFloorLevel() ? 0 : THREE.MathUtils.smoothstep(5 - Math.hypot(p.x-31,p.z-192),0,2.2);
    if (shoulder) {
      _camPos.addScaledVector(_back,-5.3 * shoulder);
      _camPos.y += 1.55 * shoulder;
      _camPos.x += _back.z * 3.75 * shoulder;
      _camPos.z -= _back.x * 3.75 * shoulder;
    }

    // 在家场景：相机限制在房间内（不穿墙）；东墙中央门洞处放宽（玩家出门时相机跟随）
    if (ctx.atHome() && HOME) {
      const m = 1.5;
      const inDoorGap = Math.abs(_camPos.z - HOME_DOOR.z) < HOME_DOOR.half + 0.5;
      const maxX = inDoorGap ? HOME.cx + HOME.w / 2 + 2.4 : HOME.cx + HOME.w / 2 - m;
      _camPos.x = Math.max(HOME.cx - HOME.w / 2 + m, Math.min(maxX, _camPos.x));
      _camPos.z = Math.max(HOME.cz - HOME.d / 2 + m, Math.min(HOME.cz + HOME.d / 2 - m, _camPos.z));
      _camPos.y = Math.min(_camPos.y, 4.6);
    }
    // 建筑内部：把相机限制在室内空间（不穿墙、不穿楼板），视野跟随进入建筑内部
    const bnd =
      ctx.getCurrentFloorBuilding() || (ctx.getStateLock() && indoorBounds[ctx.getCurrentState() || '']);
    if (bnd) {
      const bx = bnd.cx !== undefined ? bnd.cx : bnd.x;
      const bz = bnd.cz !== undefined ? bnd.cz : bnd.z;
      const m = 1.2;
      _camPos.x = Math.max(bx - bnd.w / 2 + m, Math.min(bx + bnd.w / 2 - m, _camPos.x));
      _camPos.z = Math.max(bz - bnd.d / 2 + m, Math.min(bz + bnd.d / 2 - m, _camPos.z));
      // 电梯楼层：相机不高于本层天花板（层高4米）
      if (ctx.getCurrentFloorBuilding()) _camPos.y = Math.min(_camPos.y, ctx.getFloorLevel() + 3.6);
      // 校园建筑室内：不高于首层层高
      else _camPos.y = Math.min(_camPos.y, 5.4);
    }

    ctx.camera.position.lerp(_camPos, 0.25 + .75 * shoulder);
    if (!ctx.atHome() && !ctx.rideActive() && !ctx.getCurrentRooftop() && !ctx.getFloorLevel())
      protectView(ctx.girl.position, ctx.camera.position);
    ctx.camera.quaternion.setFromEuler(_euler.set(ctx.getCamPitch() - .17 * shoulder, ctx.getCamYaw() + .34 * shoulder, 0));
    // 跑步 FOV 反馈：冲刺时视野微张（60→66），停下平滑收回，强化速度感
    const targetFov = ctx.getRunning() && ctx.getMoving() && !ctx.rideActive() ? 66 : 60;
    if (Math.abs(ctx.camera.fov - targetFov) > 0.05) {
      ctx.camera.fov += (targetFov - ctx.camera.fov) * 0.08;
      ctx.camera.updateProjectionMatrix();
    }
    // 起跳缓冲：落地前 0.15s 内按下跳跃，落地瞬间自动起跳（手感优化）
    if (ctx.getJumpBuffer() > 0) {
      ctx.setJumpBuffer(ctx.getJumpBuffer() - 1 / 60);
      if (ctx.getOnGround() && !ctx.getStateLock()) {
        ctx.setYVel(9);
        ctx.setOnGround(false);
        ctx.setJumpBuffer(0);
      }
    }
  }
  return { updateCamera };
}
