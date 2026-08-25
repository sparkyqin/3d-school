// systems/commute.ts —— 家校通勤线：父母接送 + 乘车回家 + 家场景
// 抽取自 main.ts。atHome / rideActive / pickupActive / pickupWalkHome 等可变状态挂在返回对象上，
// main 读写 commute.atHome（对象属性，双向可变）；dayTime/课表/NPC/老师等仍属 main，
// 通过 onArriveHome / onNextDay 回调在正确时机由 main 执行。

import * as THREE from 'three';
import { makeStudent } from '../world/character';
import { makeCar, makeBus, makeSubwayCar } from '../world/vehicles';
import { WEST_GATE } from '../world/config';

// 家场景坐标（远离校园，在雾外，校园内看不到）
export const HOME = { cx: 240, cz: 230, w: 22, d: 18 };
// 家门：东墙中央，门洞半宽（可通行宽度 = half*2）
export const HOME_DOOR = { half: 1.1, z: HOME.cz };
export const homeEatPt   = new THREE.Vector3(HOME.cx - 4, 0, HOME.cz + 1);
export const homeWorkPt  = new THREE.Vector3(HOME.cx + 4, 0, HOME.cz - 1);
export const homePlayPt  = new THREE.Vector3(HOME.cx + 5, 0, HOME.cz + 5);
export const homeSleepPt = new THREE.Vector3(HOME.cx - 4, 0, HOME.cz - 4);

export interface CommuteContext {
  scene: THREE.Scene;
  girl: THREE.Object3D;
  promptEl: HTMLElement;
  stats: { grades: number; energy: number; mood: number; knowledge: number };
  isQuizActive(): boolean;
  /** 玩家当前在家的活动状态（homeEat/homeWork/homePlay/homeSleep/null），妈妈台词按情境切换 */
  currentHomeState(): string | null;
  startFade(action: () => void): void;
  /** 到家：main 关闭点菜/答题/书本面板并重置活动状态、把时间推进到晚上、重路由 NPC */
  onArriveHome(): void;
  /** 睡觉进入次日：main 重置到清晨 7:00（天数+1、立即存档、NPC/老师复位、回校门起点） */
  onNextDay(): void;
  /** 选完交通方式 → 结束当前活动（如篮球、秋千） */
  onExitState(): void;
  /** 乘车开始：main 固定视角/朝向并清空楼顶/楼层状态 */
  onRideStart(): void;
}

export function createCommute(ctx: CommuteContext) {
  /* ---------- 父母接送 ---------- */
  let parentNPC: any = null;
  let parentState = 'none';    // none / approaching / waiting / leaving
  let parentSex = 'dad';       // dad / mom
  let pickupCooldown = 0;      // 关闭接送面板后的短暂冷却，避免立刻重开
  let pickupWalkHome = false;  // 选完交通工具后，和爸爸/妈妈一起走向校门
  let pickupWalkMode = 'walk'; // 选择的回家方式
  let pickupActive = false;    // 接送选择面板是否打开
  const PARENT_MEET = new THREE.Vector3(-84, 0, 78); // 西门内广场：家长固定在这里等（行人门接送）
  const pickupEl = document.getElementById('pickup');
  const pickupHeadEl = document.getElementById('pickupHead');

  function parentLabel() { return parentSex === 'mom' ? '妈妈' : '爸爸'; }

  function spawnParent() {
    if (parentNPC) return;
    // 随机爸爸或妈妈
    parentSex = Math.random() < 0.5 ? 'mom' : 'dad';
    if (parentSex === 'mom') {
      parentNPC = makeStudent({
        skin: 0xf8d0b0, hair: 0x3e2723, top: 0xc2185b, bottom: 0x4a148c, shoe: 0x1a1a1a,
        ponytails: true,
      });
    } else {
      parentNPC = makeStudent({
        skin: 0xf5cba0, hair: 0x212121, top: 0x424242, bottom: 0x263238, shoe: 0x1a1a1a,
        ponytails: false,
      });
    }
    parentNPC.scale.setScalar(1.15);
    parentNPC.position.set(-97, 0, 78);   // 从西门外（西环路）走进来
    parentNPC.userData.walkPhase = 0;
    ctx.scene.add(parentNPC);
    parentState = 'approaching';
    ctx.promptEl.innerHTML = '👨‍👧 ' + parentLabel() + '来接你啦，正在西门口等你…';
    ctx.promptEl.style.display = 'block';
  }

  // 彻底清理接送家长 + 回家选择状态（新的一天 / 重置位置 / 到家兜底）
  function removeParent() {
    if (parentNPC) { ctx.scene.remove(parentNPC); parentNPC = null; }
    parentState = 'none';
    pickupWalkHome = false;
    pickupActive = false;
    pickupEl.style.display = 'none';
  }

  function animateParentWalk(s) {
    if (!parentNPC) return;
    const ud = parentNPC.userData;
    ud.legL.rotation.x = s * 0.5;
    ud.legR.rotation.x = -s * 0.5;
    ud.armL.rotation.x = -s * 0.4;
    ud.armR.rotation.x = s * 0.4;
  }
  function animateParentIdle() {
    if (!parentNPC) return;
    const ud = parentNPC.userData;
    ud.legL.rotation.x *= 0.8;
    ud.legR.rotation.x *= 0.8;
    ud.armL.rotation.x *= 0.8;
    ud.armR.rotation.x *= 0.8;
  }

  function updateParent(dt) {
    // 到家后不应再有接送的家长；若残留则清掉
    if (ui.atHome) {
      if (parentNPC) removeParent();
      return;
    }
    if (!parentNPC) return;

    if (parentState === 'approaching') {
      // 走到校门内侧固定集合点等待（不再追着玩家跑，避免永远追不上）
      const dx = PARENT_MEET.x - parentNPC.position.x;
      const dz = PARENT_MEET.z - parentNPC.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.2) {
        parentNPC.position.copy(PARENT_MEET);
        parentState = 'waiting';
      } else {
        const sp = 3.4 * dt;
        parentNPC.position.x += (dx / dist) * sp;
        parentNPC.position.z += (dz / dist) * sp;
        parentNPC.rotation.y = Math.atan2(dx, dz);
        parentNPC.userData.walkPhase += dt * 7;
        animateParentWalk(Math.sin(parentNPC.userData.walkPhase));
      }
    } else if (parentState === 'waiting') {
      const dx = ctx.girl.position.x - parentNPC.position.x;
      const dz = ctx.girl.position.z - parentNPC.position.z;
      parentNPC.rotation.y = Math.atan2(dx, dz);
      animateParentIdle();
      // 玩家靠近 → 弹出回家选择（可重复触发：ESC 关闭后靠近仍会再开）
      if (!pickupActive && !pickupWalkHome && pickupCooldown <= 0 &&
          !ctx.isQuizActive() && Math.hypot(dx, dz) < 6) {
        openPickupUI();
      }
    } else if (parentState === 'leaving') {
      const tx = -97, tz = 78;               // 走出西门（西环路）
      const dx = tx - parentNPC.position.x;
      const dz = tz - parentNPC.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1) {
        removeParent();
      } else {
        const sp = 3.4 * dt;
        parentNPC.position.x += (dx / dist) * sp;
        parentNPC.position.z += (dz / dist) * sp;
        parentNPC.rotation.y = Math.atan2(dx, dz);
        parentNPC.userData.walkPhase += dt * 7;
        animateParentWalk(Math.sin(parentNPC.userData.walkPhase));
      }
    }
  }

  function openPickupUI() {
    pickupActive = true;
    pickupHeadEl.textContent = parentLabel() + '来接你啦！';
    pickupEl.style.display = 'block';
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function closePickupUI() {
    pickupActive = false;
    pickupEl.style.display = 'none';
    pickupCooldown = 2;   // 短暂冷却，避免关掉后立刻又弹出来
  }

  function selectPickupMode(mode) {
    closePickupUI();
    pickupWalkHome = true;
    pickupWalkMode = mode;
    // 家长转身走向校门，带玩家一起回家
    if (parentNPC) parentState = 'leaving';
    // 结束当前活动（如篮球、秋千），专心跟家长走
    ctx.onExitState();
    ctx.promptEl.innerHTML = '和' + parentLabel() + '一起走到西门…';
    ctx.promptEl.style.display = 'block';
  }

  pickupEl.querySelectorAll<HTMLButtonElement>('.pickup-btn').forEach(btn => {
    btn.onclick = () => selectPickupMode(btn.dataset.mode);
  });

  // 玩家跟家长走到校门口后 → 启动真实乘车回家流程
  function finishPickupWalkHome() {
    if (!pickupWalkHome) return;
    pickupWalkHome = false;
    startRideHome();
  }

  /* ---------- 乘车回家 ---------- */
  let rideActive = false;      // 乘车中
  let rideMode = 'walk';       // walk / car / bus / subway
  let rideTimer = 0;           // 乘车已过秒数
  const RIDE_DURATION = 7;     // 乘车展示时长（秒）
  let rideVehicle: any = null; // 当前车辆 group
  let rideLights: any[] = [];  // 地铁隧道灯（每帧前移制造速度感）
  let rideParentSeat: any = null; // 家长在车里的引用

  // 启动乘车回家
  function startRideHome() {
    // 走路：和家长一路同行到校门后直接淡入到家
    if (pickupWalkMode === 'walk') {
      if (parentNPC) parentState = 'leaving';
      ctx.startFade(() => { cleanupRide(); arriveHome(); });
      return;
    }
    rideActive = true;
    rideMode = pickupWalkMode;
    rideTimer = 0;
    if (document.pointerLockElement) document.exitPointerLock();
    ctx.promptEl.style.display = 'none';

    ctx.onRideStart();   // main：固定朝向/视角、清空楼顶楼层状态

    // 家长上车：隐藏步行家长（到家后家长在餐桌旁出现）
    if (parentNPC) { ctx.scene.remove(parentNPC); parentNPC = null; parentState = 'none'; }
    ctx.girl.userData.sitting = true;

    // 把玩家放到远离校园的真实马路上（车辆沿 +x 方向行驶，相机在车后跟随）
    // 外南环路 z=170（路宽 18），东行车道取 z≈174；7 秒车程约 140m，
    // 从 x=-90 出发终点约 x=50，全程压在路面内，不再穿楼
    const startX = -90, startZ = 174;
    if (rideMode === 'car') {
      rideVehicle = makeCar(0xe53935);
      ctx.scene.add(rideVehicle);
      rideVehicle.position.set(startX, 0, startZ);
      // 玩家坐在副驾（车体略偏 +z 侧、抬高到座椅高度）
      ctx.girl.position.set(startX, 1.0, startZ + 0.45);
    } else if (rideMode === 'bus') {
      rideVehicle = makeBus(0x1e88e5);
      ctx.scene.add(rideVehicle);
      rideVehicle.position.set(startX, 0, startZ);
      ctx.girl.position.set(startX, 1.5, startZ + 0.6);
    } else if (rideMode === 'subway') {
      rideVehicle = makeSubwayCar();
      ctx.scene.add(rideVehicle);
      rideVehicle.position.set(startX, 0, startZ);
      ctx.girl.position.set(startX, 1.5, startZ + 0.6);
      // 隧道：两侧深色长墙 + 顶部，制造封闭感
      const tunnelMat = new THREE.MeshStandardMaterial({ color: 0x202830, roughness: 0.95 });
      for (const side of [-1, 1]) {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(80, 5.5, 0.4), tunnelMat);
        wall.position.set(startX, 2.75, startZ + side * 3.2);
        ctx.scene.add(wall); rideLights.push(wall);
      }
      const ceiling = new THREE.Mesh(new THREE.BoxGeometry(80, 0.4, 7), tunnelMat);
      ceiling.position.set(startX, 5.4, startZ);
      ctx.scene.add(ceiling); rideLights.push(ceiling);
      // 隧道灯：在车厢一侧前方延伸，随车前移循环
      const lm = new THREE.MeshStandardMaterial({ color: 0xffe082, emissive: 0xffe082, emissiveIntensity: 3.0 });
      for (let i = 0; i < 16; i++) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), lm);
        lamp.position.set(startX - 12 + i * 3, 3.2, startZ - 2.9);
        lamp.userData.isLamp = true;
        ctx.scene.add(lamp);
        rideLights.push(lamp);
      }
    }
    const modeText = { car: '坐车回家', bus: '坐公交回家', subway: '坐地铁回家' }[rideMode];
    ctx.promptEl.innerHTML = modeText + '…';
    ctx.promptEl.style.display = 'block';
  }

  function updateRide(dt) {
    if (!rideActive) return;
    rideTimer += dt;
    // 车辆持续向前移动（+x 方向），相机由 main 的 updateCamera 处理（跟随 girl）
    const speed = rideMode === 'subway' ? 24 : (rideMode === 'bus' ? 16 : 20);
    const dx = speed * dt;
    if (rideVehicle) rideVehicle.position.x += dx;
    ctx.girl.position.x += dx;   // 玩家随车一起移动，保持相对位置
    // 隧道：墙体随车保持包围；灯随车前移并循环（产生速度感）
    if (rideLights.length) {
      rideLights.forEach(l => {
        if (l.userData.isLamp) {
          l.position.x += dx;
          if (l.position.x > ctx.girl.position.x + 12) l.position.x -= 48;
        } else {
          // 隧道墙体跟随车辆，使相机始终处于封闭隧道中
          l.position.x += dx;
        }
      });
    }
    // 乘车结束
    if (rideTimer >= RIDE_DURATION) {
      ctx.startFade(() => { cleanupRide(); arriveHome(); });
    }
  }

  // 递归释放几何体 / 材质，避免反复乘车、往返家场景造成内存泄漏
  function disposeObj(root) {
    if (!root) return;
    root.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
      }
    });
  }

  function cleanupRide() {
    rideActive = false;
    rideTimer = 0;
    if (rideVehicle) { ctx.scene.remove(rideVehicle); disposeObj(rideVehicle); rideVehicle = null; }
    if (rideLights.length) { rideLights.forEach(l => { ctx.scene.remove(l); disposeObj(l); }); rideLights = []; }
    ctx.girl.userData.sitting = false;
  }

  /* ---------- 家场景 ---------- */
  let atHome = false;
  let homeGroup: THREE.Group | null = null;

  function buildHome() {
    if (homeGroup) return;
    homeGroup = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf5e6d3, roughness: 0.9 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.8 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xbfe3ff, roughness: 0.1, metalness: 0.2,
      transparent: true, opacity: 0.28, side: THREE.DoubleSide,
    });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0xbfa07a, roughness: 0.95 });
    // 地板
    const floor = new THREE.Mesh(new THREE.BoxGeometry(HOME.w, 0.4, HOME.d), floorMat);
    floor.position.set(HOME.cx, 0.2, HOME.cz); floor.receiveShadow = true; homeGroup.add(floor);
    // 四面墙：每面留 2 扇大窗（半透明玻璃 + 木框），白天透光、夜里能看到屋内暖光
    const WH = 5; // 墙高
    // 家门（东墙门洞处）：门板 + 门框 + 门槛；门板半开向外，可通行
    function makeHomeDoor(x) {
      const doorMat = new THREE.MeshStandardMaterial({ color: 0x795548, roughness: 0.75 });
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.5, HOME_DOOR.half * 2 - 0.2), doorMat);
      door.position.set(x + 0.05, 1.25, HOME_DOOR.z);
      door.castShadow = true;
      homeGroup!.add(door);
      // 门框
      const fL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.7, 0.2), frameMat);
      fL.position.set(x, 1.35, HOME_DOOR.z - HOME_DOOR.half - 0.1); homeGroup!.add(fL);
      const fR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.7, 0.2), frameMat);
      fR.position.set(x, 1.35, HOME_DOOR.z + HOME_DOOR.half + 0.1); homeGroup!.add(fR);
      const fT = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, HOME_DOOR.half * 2 + 0.4), frameMat);
      fT.position.set(x, 2.7, HOME_DOOR.z); homeGroup!.add(fT);
      // 门把手
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0xd7ccc8, metalness: 0.6, roughness: 0.3 }));
      knob.position.set(x + 0.12, 1.2, HOME_DOOR.z + HOME_DOOR.half - 0.35); homeGroup!.add(knob);
      // 门外一小块地垫 + 门牌（提示这是出口）
      const mat2 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 1.0),
        new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.95 }));
      mat2.position.set(x + 1.2, 0.03, HOME_DOOR.z); homeGroup!.add(mat2);
    }
    function wallX(z, withWindows) {          // 沿 x 方向的墙（南/北）
      const x0 = HOME.cx - HOME.w / 2;
      function seg(cx, w) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, WH, 0.4), wallMat);
        m.position.set(cx, 2.7, z); m.castShadow = true; m.receiveShadow = true; homeGroup!.add(m);
      }
      if (!withWindows) { seg(HOME.cx, HOME.w); return; }
      // 布局：墙段 | 窗 | 中段 | 窗 | 墙段（窗宽 3.4、玻璃在 y=2.8 高 2.2）
      const winW = 3.4;
      const c1 = x0 + HOME.w * 0.22, c2 = x0 + HOME.w * 0.78;
      seg((x0 + c1 - winW / 2) / 2, c1 - winW / 2 - x0);
      seg((c1 + winW / 2 + c2 - winW / 2) / 2, c2 - c1 - winW);
      seg((c2 + winW / 2 + x0 + HOME.w) / 2, x0 + HOME.w - c2 - winW / 2);
      // 窗下矮墙（0→1.7）+ 窗上沿（3.9→5）
      for (const c of [c1, c2]) {
        const low = new THREE.Mesh(new THREE.BoxGeometry(winW, 1.7, 0.4), wallMat);
        low.position.set(c, 0.85, z); homeGroup!.add(low);
        const top = new THREE.Mesh(new THREE.BoxGeometry(winW, WH - 3.9, 0.4), wallMat);
        top.position.set(c, (3.9 + WH) / 2, z); homeGroup!.add(top);
        // 玻璃 + 木框
        const glass = new THREE.Mesh(new THREE.BoxGeometry(winW - 0.3, 2.2, 0.1), glassMat);
        glass.position.set(c, 2.8, z); homeGroup!.add(glass);
        const fT = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.2, 0.55), frameMat);
        fT.position.set(c, 3.95, z); homeGroup!.add(fT);
        const fB = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.2, 0.55), frameMat);
        fB.position.set(c, 1.65, z); homeGroup!.add(fB);
        const fM = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.2, 0.55), frameMat);
        fM.position.set(c, 2.8, z); homeGroup!.add(fM);
      }
    }
    function wallZ(x, withWindows) {          // 沿 z 方向的墙（西/东）
      const z0 = HOME.cz - HOME.d / 2;
      function seg(cz, d) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, WH, d), wallMat);
        m.position.set(x, 2.7, cz); m.castShadow = true; m.receiveShadow = true; homeGroup!.add(m);
      }
      if (!withWindows) {
        // 东墙：中央开门洞（DOOR_HALF），两侧墙段 + 门楣
        if (x > HOME.cx) {
          seg(HOME.cz - HOME.d / 2, HOME.d / 2 - HOME_DOOR.half);
          seg(HOME.cz + HOME.d / 2, HOME.d / 2 - HOME_DOOR.half);
          const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.4, WH - 2.6, HOME_DOOR.half * 2), wallMat);
          lintel.position.set(x, (2.6 + WH) / 2, HOME.cz); homeGroup!.add(lintel);
          makeHomeDoor(x);
        } else {
          seg(HOME.cz, HOME.d);
        }
        return;
      }
      const winD = 3.2;
      const c1 = z0 + HOME.d * 0.3, c2 = z0 + HOME.d * 0.7;
      seg((z0 + c1 - winD / 2) / 2, c1 - winD / 2 - z0);
      seg((c1 + winD / 2 + c2 - winD / 2) / 2, c2 - c1 - winD);
      seg((c2 + winD / 2 + z0 + HOME.d) / 2, z0 + HOME.d - c2 - winD / 2);
      for (const c of [c1, c2]) {
        const low = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.7, winD), wallMat);
        low.position.set(x, 0.85, c); homeGroup!.add(low);
        const top = new THREE.Mesh(new THREE.BoxGeometry(0.4, WH - 3.9, winD), wallMat);
        top.position.set(x, (3.9 + WH) / 2, c); homeGroup!.add(top);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.2, winD - 0.3), glassMat);
        glass.position.set(x, 2.8, c); homeGroup!.add(glass);
        const fT = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, winD), frameMat);
        fT.position.set(x, 3.95, c); homeGroup!.add(fT);
        const fB = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, winD), frameMat);
        fB.position.set(x, 1.65, c); homeGroup!.add(fB);
        const fM = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.2, 0.2), frameMat);
        fM.position.set(x, 2.8, c); homeGroup!.add(fM);
      }
    }
    wallX(HOME.cz - HOME.d / 2, true);   // 北墙（窗朝街道）
    wallX(HOME.cz + HOME.d / 2, true);   // 南墙
    wallZ(HOME.cx - HOME.w / 2, true);   // 西墙
    wallZ(HOME.cx + HOME.w / 2, false);  // 东墙：不留窗（下方开门洞）
    // 天花板 + 吸顶灯（暖光光源，解决到家一片黑）
    const ceilMat = new THREE.MeshStandardMaterial({ color: 0xfaf3e6, roughness: 0.9 });
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(HOME.w, 0.3, HOME.d), ceilMat);
    ceiling.position.set(HOME.cx, WH + 0.15, HOME.cz); homeGroup.add(ceiling);
    const lampFixMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffe0a0, emissiveIntensity: 1.2 });
    const lampFix = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.35, 16), lampFixMat);
    lampFix.position.set(HOME.cx, WH - 0.15, HOME.cz); homeGroup.add(lampFix);
    const homeLight = new THREE.PointLight(0xffd9a0, 60, 40, 1.6);
    homeLight.position.set(HOME.cx, WH - 0.8, HOME.cz); homeGroup.add(homeLight);
    // 床头暖光小灯（夜里氛围）
    const bedLight = new THREE.PointLight(0xffc890, 18, 18, 1.8);
    bedLight.position.set(HOME.cx - 6, 2.6, HOME.cz - 4); homeGroup.add(bedLight);
    // 餐桌 + 椅子
    const tableMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.8 });
    const dinnerTable = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.15, 2), tableMat);
    dinnerTable.position.set(homeEatPt.x, 1.0, homeEatPt.z); dinnerTable.castShadow = true; homeGroup.add(dinnerTable);
    for (let lx of [-1.1, 1.1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.0, 8), tableMat);
      leg.position.set(homeEatPt.x + lx, 0.5, homeEatPt.z); homeGroup.add(leg);
    }
    // 餐盘（食物）
    const foodMat = new THREE.MeshStandardMaterial({ color: 0xff7043, roughness: 0.7 });
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 16), foodMat);
    plate.position.set(homeEatPt.x, 1.12, homeEatPt.z); homeGroup.add(plate);
    // 书桌 + 台灯
    const deskMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.85 });
    const studyDesk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 1.1), deskMat);
    studyDesk.position.set(homeWorkPt.x, 1.05, homeWorkPt.z); studyDesk.castShadow = true; homeGroup.add(studyDesk);
    for (let lx of [-1.0, 1.0]) for (let lz of [-0.4, 0.4]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 6), deskMat);
      leg.position.set(homeWorkPt.x + lx, 0.5, homeWorkPt.z + lz); homeGroup.add(leg);
    }
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff59d, emissive: 0xfff59d, emissiveIntensity: 0.7 });
    const lamp = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 12), lampMat);
    lamp.position.set(homeWorkPt.x - 0.7, 1.6, homeWorkPt.z); homeGroup.add(lamp);
    // 床
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 3.4), tableMat);
    bedFrame.position.set(homeSleepPt.x, 0.5, homeSleepPt.z); bedFrame.castShadow = true; homeGroup.add(bedFrame);
    const mattressMat = new THREE.MeshStandardMaterial({ color: 0x90caf9, roughness: 0.9 });
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.3, 3.2), mattressMat);
    mattress.position.set(homeSleepPt.x, 0.9, homeSleepPt.z); homeGroup.add(mattress);
    const pillowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.2, 0.6), pillowMat);
    pillow.position.set(homeSleepPt.x, 1.15, homeSleepPt.z - 1.2); homeGroup.add(pillow);
    // 玩具区（积木 + 小球）
    const toyMatA = new THREE.MeshStandardMaterial({ color: 0xe53935, roughness: 0.6 });
    const toyMatB = new THREE.MeshStandardMaterial({ color: 0x43a047, roughness: 0.6 });
    const toyMatC = new THREE.MeshStandardMaterial({ color: 0xffeb3b, roughness: 0.6 });
    for (let i = 0; i < 5; i++) {
      const mats = [toyMatA, toyMatB, toyMatC];
      const blk = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), mats[i % 3]);
      blk.position.set(homePlayPt.x - 1 + i * 0.7, 0.3 + (i % 2) * 0.6, homePlayPt.z + (i % 2) * 0.5);
      blk.castShadow = true; homeGroup.add(blk);
    }
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xff9800, roughness: 0.5 }));
    ball.position.set(homePlayPt.x + 1.2, 0.35, homePlayPt.z - 0.5); ball.castShadow = true; homeGroup.add(ball);
    // 家里的家长（坐在餐桌旁）
    if (parentSex === 'mom') {
      rideParentSeat = makeStudent({ skin: 0xf8d0b0, hair: 0x3e2723, top: 0xc2185b, bottom: 0x4a148c, ponytails: true });
    } else {
      rideParentSeat = makeStudent({ skin: 0xf5cba0, hair: 0x212121, top: 0x424242, bottom: 0x263238 });
    }
    rideParentSeat.scale.setScalar(1.15);
    rideParentSeat.position.set(homeEatPt.x + 1.2, 0, homeEatPt.z);
    rideParentSeat.rotation.y = -Math.PI / 2;
    rideParentSeat.userData.sitting = true;
    rideParentSeat.userData.idleT = 0;
    homeGroup.add(rideParentSeat);
    // 妈妈头顶对话气泡（Canvas 纹理，同 npc/alive 的做法）
    momBubble = makeMomBubble();
    homeGroup.add(momBubble.sprite);
    momSayTimer = 4;   // 到家几秒后第一句话
    momLastLine = '';  // 新的一天重置：第一句重新从"到家问候"里挑

    ctx.scene.add(homeGroup);
  }

  // 家长在家里的台词（按情境轮换）
  const MOM_LINES_ARRIVE = ['回来啦？快洗手吃饭～', '今天在学校开心吗？', '作业多不多呀？', '饿了吧，饭马上好！'];
  const MOM_LINES_IDLE = ['妈妈给你削了苹果～', '写完作业再看电视哦', '明天想吃什么？', '慢点吃，别噎着～', '书桌收拾一下嘛'];
  const MOM_LINES_EAT = ['多吃点，正长身体呢！', '学校饭菜合口味吗？'];
  const MOM_LINES_WORK = ['写作业坐直一点～', '不会的题问妈妈呀'];
  const MOM_LINES_PLAY = ['玩会儿就洗澡睡觉哦', '玩具玩完记得收好呀'];
  const MOM_LINES_SLEEP = ['晚安，做个好梦～', '被子盖好别着凉'];
  let momBubble: { sprite: THREE.Sprite; canvas: HTMLCanvasElement; tex: THREE.CanvasTexture; text: string } | null = null;
  let momSayTimer = 0;
  let momLastLine = '';

  function makeMomBubble() {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 96;
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(4.2, 1.6, 1);
    sprite.position.set(homeEatPt.x + 1.2, 5.2, homeEatPt.z);
    sprite.visible = false;
    sprite.renderOrder = 999;
    return { sprite, canvas, tex, text: '' };
  }

  function momSay(text: string, seconds = 4) {
    if (!momBubble) return;
    if (text !== momBubble.text) {
      const x = momBubble.canvas.getContext('2d')!;
      x.clearRect(0, 0, 256, 96);
      x.fillStyle = 'rgba(255,255,255,0.95)';
      // 圆角气泡底 + 小尾巴
      x.beginPath();
      x.moveTo(20, 14); x.arcTo(250, 14, 250, 62, 12); x.arcTo(250, 62, 6, 62, 12);
      x.arcTo(6, 62, 6, 14, 12); x.arcTo(6, 14, 250, 14, 12); x.closePath(); x.fill();
      x.beginPath(); x.moveTo(120, 62); x.lineTo(136, 62); x.lineTo(128, 80); x.closePath(); x.fill();
      x.fillStyle = '#c2185b';
      x.font = 'bold 20px "Microsoft YaHei", sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(text, 128, 38);
      momBubble.tex.needsUpdate = true;
      momBubble.text = text;
    }
    momBubble.sprite.visible = true;
    momBubble.sprite.userData.left = seconds;
  }

  function pickLine(pool: string[]): string {
    const opts = pool.filter(l => l !== momLastLine);
    const line = opts[Math.floor(Math.random() * opts.length)];
    momLastLine = line;
    return line;
  }

  // 家长在家：待机小动作（吃饭/张望/呼吸起伏）+ 定时说话
  function updateHomeParent(dt: number) {
    if (!rideParentSeat) return;
    const ud = rideParentSeat.userData;
    ud.idleT = (ud.idleT || 0) + dt;
    // 坐姿小动作：手臂轻抬（像拿筷子/翻书），身体轻微起伏
    const t = ud.idleT;
    ud.armR.rotation.x = -0.6 + Math.sin(t * 2.2) * 0.18;   // 拿筷子节奏
    ud.armL.rotation.x = -0.6 + Math.sin(t * 2.2 + 0.7) * 0.12;
    ud.armR.rotation.z = 0.15 + Math.sin(t * 1.5) * 0.06;
    rideParentSeat.position.y = Math.sin(t * 1.1) * 0.02;   // 呼吸起伏
    // 偶尔转向玩家（张望）
    const dx = ctx.girl.position.x - rideParentSeat.position.x;
    const dz = ctx.girl.position.z - rideParentSeat.position.z;
    const lookAtGirl = Math.hypot(dx, dz) < 6;
    const targetRot = lookAtGirl ? Math.atan2(dx, dz) : -Math.PI / 2;
    rideParentSeat.rotation.y += (targetRot - rideParentSeat.rotation.y) * Math.min(1, dt * 3);
    // 气泡计时
    if (momBubble) {
      if (momBubble.sprite.visible) {
        momBubble.sprite.userData.left -= dt;
        if (momBubble.sprite.userData.left <= 0) momBubble.sprite.visible = false;
      } else {
        momSayTimer -= dt;
        if (momSayTimer <= 0) {
          momSayTimer = 9 + Math.random() * 6;   // 每 9~15 秒一句
          const st = ctx.currentHomeState();
          let pool = MOM_LINES_IDLE;
          if (st === 'homeEat') pool = MOM_LINES_EAT;
          else if (st === 'homeWork') pool = MOM_LINES_WORK;
          else if (st === 'homePlay') pool = MOM_LINES_PLAY;
          else if (st === 'homeSleep') pool = MOM_LINES_SLEEP;
          else if (momLastLine === '') pool = MOM_LINES_ARRIVE;
          momSay(pickLine(pool));
        }
      }
    }
  }

  function disposeHome() {
    if (rideParentSeat) { if (homeGroup) homeGroup.remove(rideParentSeat); rideParentSeat = null; }
    if (momBubble) { momBubble.tex.dispose(); (momBubble.sprite.material as THREE.SpriteMaterial).dispose(); momBubble = null; }
    if (homeGroup) { ctx.scene.remove(homeGroup); disposeObj(homeGroup); homeGroup = null; }
  }

  function arriveHome() {
    buildHome();
    atHome = true;
    ctx.girl.position.set(HOME.cx, 0, HOME.cz + 5);
    ctx.girl.position.y = 0;
    ctx.girl.rotation.y = Math.PI;
    // main：关面板、重置活动状态、时间推进到晚上、重路由 NPC、更新 UI
    ctx.onArriveHome();
    ctx.promptEl.innerHTML = '到家啦！吃饭 / 写作业 / 玩耍，累了就上床<b>睡觉</b>';
    ctx.promptEl.style.display = 'block';
    // 妈妈第一句话
    momLastLine = '';
    momSayTimer = 2;
  }

  // 睡觉后：推进到次日清晨，回到学校
  function leaveHomeToNextDay() {
    ctx.startFade(() => {
      atHome = false;
      disposeHome();
      // 交通方式带来的状态加成（到家路上已用，这里仅补全次日体力/心情）
      if (rideMode === 'walk') { ctx.stats.energy = Math.max(ctx.stats.energy, 30); }
      else if (rideMode === 'car') { ctx.stats.mood += 5; }
      else if (rideMode === 'bus') { ctx.stats.mood += 3; }
      else if (rideMode === 'subway') { ctx.stats.mood += 4; }
      rideMode = 'walk';
      // main：重置到次日清晨（天数+1、立即存档、NPC/老师复位、回校门起点）
      ctx.onNextDay();
    });
  }

  // 玩家是否正站在家门洞（东墙）——main 用于"出门回学校"判定
  function isAtHomeDoor(): boolean {
    if (!atHome) return false;
    const ex = HOME.cx + HOME.w / 2;
    return ctx.girl.position.x > ex - 0.9 &&
      Math.abs(ctx.girl.position.z - HOME_DOOR.z) < HOME_DOOR.half;
  }

  // resetGirl 时清理乘车 / 到家 / 接送状态
  function reset() {
    if (rideActive) cleanupRide();
    if (atHome) { atHome = false; disposeHome(); }
    if (parentNPC) removeParent();
    pickupWalkHome = false;
    pickupWalkMode = 'walk';
    pickupActive = false;
    pickupEl.style.display = 'none';
  }

  function tick(dt: number) {
    if (pickupCooldown > 0) pickupCooldown = Math.max(0, pickupCooldown - dt);
    updateParent(dt);
    updateRide(dt);
    updateHomeParent(dt);
  }

  const ui = {
    spawnParent, removeParent, closePickupUI, finishPickupWalkHome,
    startRideHome, cleanupRide, arriveHome, leaveHomeToNextDay, reset, tick,
    parentLabel, isAtHomeDoor,
    get parentNPC() { return parentNPC; },
    get parentState() { return parentState; },
    get atHome() { return atHome; },
    get rideActive() { return rideActive; },
    get rideMode() { return rideMode; },
    get pickupActive() { return pickupActive; },
    get pickupWalkHome() { return pickupWalkHome; },
    get pickupCooldown() { return pickupCooldown; },
  };
  return ui;
}
