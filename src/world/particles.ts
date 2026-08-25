// world/particles.ts —— 氛围粒子：萤火虫（夜）/ 落叶（随风）/ 雨天（雨幕+地面湿润）
// 全部程序化 Points 实现，围绕玩家小范围回收循环（开放世界常用做法：粒子池跟随相机）
import * as THREE from 'three';

/* ------------------------------------------------------------
   萤火虫：夜景在草地/树间漂浮，微光呼吸 + 布朗漂移
------------------------------------------------------------ */
export function createFireflies(scene: THREE.Scene, count = 60) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const seeds: { x: number; z: number; r: number; ph: number }[] = [];
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() * 2 - 1) * 80;
    pos[i * 3 + 1] = 0.8 + Math.random() * 2.6;
    pos[i * 3 + 2] = (Math.random() * 2 - 1) * 90;
    seeds.push({ x: pos[i * 3], z: pos[i * 3 + 2], r: 1 + Math.random() * 3, ph: Math.random() * 100 });
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xd4ff6a, size: 0.22, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);

  function update(t: number, night: number, cx: number, cz: number) {
    mat.opacity = night * 0.9;
    pts.visible = night > 0.02;
    if (!pts.visible) return;
    const a = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const ox = Math.sin(t * 0.4 + s.ph) * s.r + Math.sin(t * 1.3 + s.ph * 2) * 0.6;
      const oz = Math.cos(t * 0.33 + s.ph * 1.7) * s.r;
      const oy = Math.sin(t * 0.9 + s.ph * 3) * 0.5;
      // 粒子池以玩家为中心（±80/±90 范围环绕），偏移出界则 wrap 回来
      let x = s.x + ox, z = s.z + oz;
      if (x - cx > 80) x -= 160; if (x - cx < -80) x += 160;
      if (z - cz > 90) z -= 180; if (z - cz < -90) z += 180;
      s.x = x; s.z = z;
      a.setXYZ(i, x, 1.4 + oy, z);
    }
    a.needsUpdate = true;
    // 呼吸：整群亮度轻微起伏（个体相位差异在 bloom 下自然呈现）
    mat.size = 0.18 + Math.abs(Math.sin(t * 0.7)) * 0.1;
  }
  return { update };
}

/* ------------------------------------------------------------
   落叶：低空随风漂移 + 缓慢旋转下沉，wrap 回玩家附近
------------------------------------------------------------ */
export function createFallenLeaves(scene: THREE.Scene, count = 80) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const meta: { vx: number; vy: number; vz: number; spin: number }[] = [];
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() * 2 - 1) * 45;
    pos[i * 3 + 1] = Math.random() * 9;
    pos[i * 3 + 2] = (Math.random() * 2 - 1) * 45;
    meta.push({ vx: 0.5 + Math.random(), vy: -(0.25 + Math.random() * 0.3), vz: (Math.random() - 0.5) * 0.5, spin: Math.random() * 10 });
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xc8a24a, size: 0.28, transparent: true, opacity: 0.85, depthWrite: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);

  function update(dt: number, cx: number, cz: number, wind: number) {
    const a = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      const m = meta[i];
      let x = a.getX(i) + (m.vx + wind) * dt * 1.6;
      let y = a.getY(i) + m.vy * dt;
      let z = a.getZ(i) + m.vz * dt;
      if (y < 0.1 || x - cx > 45 || x - cx < -45 || z - cz > 45 || z - cz < -45) {
        // 回收到玩家上风处重新落下
        x = cx - 40 + Math.random() * 8;
        y = 6 + Math.random() * 5;
        z = cz + (Math.random() * 2 - 1) * 40;
        m.vy = -(0.25 + Math.random() * 0.3);
      }
      a.setXYZ(i, x, y, z);
    }
    a.needsUpdate = true;
  }
  return { update };
}

/* ------------------------------------------------------------
   雨：竖直短线段粒子（用小平面几何拉长近似）+ 每帧下落 wrap
   用 LineSegments 实现雨丝最廉价
------------------------------------------------------------ */
export function createRain(scene: THREE.Scene, count = 900) {
  const pos = new Float32Array(count * 2 * 3);   // 每滴两点（上下端）
  const drops: { x: number; y: number; z: number; v: number }[] = [];
  const R = 40, H = 22;
  for (let i = 0; i < count; i++) {
    drops.push({
      x: (Math.random() * 2 - 1) * R, y: Math.random() * H,
      z: (Math.random() * 2 - 1) * R, v: 18 + Math.random() * 8,
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({
    color: 0xaecbe8, transparent: true, opacity: 0.35, depthWrite: false,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.visible = false;
  scene.add(lines);

  let intensity = 0;   // 0~1，由天气控制渐进
  function setIntensity(v: number) { intensity = v; lines.visible = v > 0.02; }

  function update(dt: number, cx: number, cz: number) {
    if (intensity <= 0.02) return;
    mat.opacity = 0.35 * intensity;
    const active = Math.floor(drops.length * intensity);
    const a = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      if (i < active) {
        d.y -= d.v * dt;
        if (d.y < 0) { d.y = H; d.x = cx + (Math.random() * 2 - 1) * R; d.z = cz + (Math.random() * 2 - 1) * R; }
        // wrap 跟随玩家
        if (d.x - cx > R) d.x -= R * 2; if (d.x - cx < -R) d.x += R * 2;
        if (d.z - cz > R) d.z -= R * 2; if (d.z - cz < -R) d.z += R * 2;
        const len = 0.8 + d.v * 0.02;
        a.setXYZ(i * 2, d.x, d.y, d.z);
        a.setXYZ(i * 2 + 1, d.x + 0.05, d.y + len, d.z);
      } else {
        // 未激活的雨滴藏到地下
        a.setXYZ(i * 2, 0, -10, 0); a.setXYZ(i * 2 + 1, 0, -10, 0);
      }
    }
    a.needsUpdate = true;
  }
  return { update, setIntensity, get intensity() { return intensity; } };
}
