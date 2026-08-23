// systems/basketball.ts —— 篮球小游戏（投篮/物理/进筐判定）
// 依赖注入：scene、玩家、篮筐位置、相机角度 getter、得分回调

import * as THREE from 'three';

export interface BballBall {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  t: number;
  settled: number;
  scored: boolean;
}

export interface BasketballOptions {
  scene: THREE.Scene;
  getPlayer(): THREE.Object3D;          // 玩家（取出手位置）
  getCam(): { yaw: number; pitch: number }; // 相机角度（实时读取）
  hoopPos: THREE.Vector3;
  onScore(): void;                      // 得分 → 更新 HUD
}

export function createBasketball(o: BasketballOptions) {
  const bball = { active: false, score: 0, ball: null as BballBall | null, t: 0 };
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xff8c1a, roughness: 0.6 });

  function shootBall() {
    if (bball.ball || !bball.active) return;
    const { yaw: camYaw, pitch: camPitch } = o.getCam();
    const cf = new THREE.Vector3(
      -Math.sin(camYaw) * Math.cos(camPitch),
      Math.sin(camPitch),
      -Math.cos(camYaw) * Math.cos(camPitch)
    );
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), ballMat);
    mesh.castShadow = true;
    const start = o.getPlayer().position.clone();
    start.x += cf.x * 2; start.z += cf.z * 2; start.y = 2.4;
    mesh.position.copy(start);
    o.scene.add(mesh);
    const vel = cf.clone().multiplyScalar(17);
    vel.y += 3.5;
    bball.ball = { mesh, vel, t: 0, settled: 0, scored: false };
  }

  function removeBall() {
    if (bball.ball) { o.scene.remove(bball.ball.mesh); bball.ball.mesh.geometry.dispose(); }
    bball.ball = null;
  }

  function updateBall(dt: number) {
    if (!bball.ball) return;
    const b = bball.ball;
    b.t += dt;
    b.vel.y -= 18 * dt;

    // 辅助瞄准：球向篮筐方向飞行且未过筐时，水平方向轻微向篮筐靠拢（降低瞄准难度）
    if (!b.scored && b.vel.z < 0 && b.mesh.position.z > o.hoopPos.z - 0.5) {
      const hdx = o.hoopPos.x - b.mesh.position.x;
      const hdz = o.hoopPos.z - b.mesh.position.z;
      const att = 1.6;
      b.vel.x += hdx * att * dt;
      b.vel.z += hdz * att * dt;
    }

    b.mesh.position.x += b.vel.x * dt;
    b.mesh.position.y += b.vel.y * dt;
    b.mesh.position.z += b.vel.z * dt;

    // 进球判定：下坠阶段、篮筐高度附近（±1.5）、水平距离 ≤1.5 → 吸附进筐得分（判定更宽松）
    if (!b.scored && b.vel.y < 0 && Math.abs(b.mesh.position.y - o.hoopPos.y) < 1.5) {
      const dx = b.mesh.position.x - o.hoopPos.x;
      const dz = b.mesh.position.z - o.hoopPos.z;
      if (dx * dx + dz * dz < 1.5 * 1.5) {
        b.scored = true;
        b.mesh.position.x = o.hoopPos.x;
        b.mesh.position.z = o.hoopPos.z;
        bball.score++;
        o.onScore();
      }
    }
    // 篮板反弹（范围放宽）
    if (!b.scored && b.vel.z < 0 && b.mesh.position.z < o.hoopPos.z &&
        Math.abs(b.mesh.position.x - o.hoopPos.x) < 2.2 &&
        b.mesh.position.y > 3.0 && b.mesh.position.y < 6.0) {
      b.vel.z = Math.abs(b.vel.z) * 0.6;
      b.mesh.position.z = o.hoopPos.z;
    }
    // 地面弹跳
    if (b.mesh.position.y < 0.35 && b.vel.y < 0) {
      b.mesh.position.y = 0.35;
      b.vel.y *= -0.5;
      b.vel.x *= 0.8;
      b.vel.z *= 0.8;
    }
    if (Math.abs(b.vel.y) < 0.4 && b.mesh.position.y <= 0.4) {
      b.settled += dt;
      if (b.settled > 1.2) removeBall();
    } else if (b.t > 10) removeBall();
  }

  return { bball, ballMat, shootBall, removeBall, updateBall };
}
