// ui/input.ts —— 输入控制（键盘 / Pointer Lock 鼠标 / 触屏摇杆+拖拽视角+点地行走）
// 从 main.ts 抽取。camYaw/camPitch 等可变全局通过 getter/setter 注入；
// tryInteract / tapMove 等动作回调由 main 提供。

import * as THREE from 'three';
import { findPath, pidx, pcx, pcz, isOpen, nearestOpenCell } from '../systems/pathfinding';

export interface InputContext {
  domElement: HTMLCanvasElement;
  camera: THREE.PerspectiveCamera;
  ground: THREE.Object3D;
  girl: THREE.Object3D;
  getCamYaw(): number;
  setCamYaw(v: number): void;
  getCamPitch(): number;
  setCamPitch(v: number): void;
  isStateLock(): boolean;
  isAnyPanelOpen(): boolean;              // quiz/chat/reading/面板等会打断移动的 UI 状态
  atHome(): boolean;                      // commute.atHome
  // 动作回调
  onInteract(): void;
  onJumpOrShoot(): void;                  // 空格 / 跳跃按钮：篮球投篮或起跳
  onToggleFF(): void;
  onToggleTimetable(): void;
  onReset(): void;
  onEscapes(): void;                      // 各面板的 Esc 关闭（由 main 判定次序）
  onTypingKey(e: KeyboardEvent): void;    // 打写面板字母转发
}

export function createInput(ctx: InputContext) {
  const keys: Record<string, boolean> = {};

  /* ------------------------------------------------------------
     触屏设备检测
     主指针判定：平板/手机是 coarse（粗指针），带触摸屏的 PC 笔鼠标是 fine——
     后者应走 Pointer Lock 鼠标模式，而不是触屏摇杆 UI。
     兜底：设备被误判为鼠标模式后若真的收到触摸事件，运行时切换成触屏 UI。
  ------------------------------------------------------------ */
  let IS_TOUCH = (
    (navigator.maxTouchPoints > 0) &&
    window.matchMedia && window.matchMedia('(pointer: coarse)').matches
  );
  const touchUI = document.getElementById('touchUI')!;
  if (IS_TOUCH) {
    document.body.classList.add('touch');
    touchUI.classList.add('active');
  }

  /* ------------------------------------------------------------
     键盘
  ------------------------------------------------------------ */
  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'KeyE') ctx.onInteract();
    if (e.code === 'KeyQ') ctx.onToggleFF();
    if (e.code === 'KeyR') ctx.onReset();
    // Tab 开关节点课表（阻止焦点跳到地址栏/按钮）
    if (e.code === 'Tab') { e.preventDefault(); ctx.onToggleTimetable(); }
    if (e.code === 'Escape') ctx.onEscapes();
    // 打写面板打开时，字母键直接转发给小游戏（拦截移动键副作用）
    if (ctx.onTypingKey && e.code !== 'Escape') ctx.onTypingKey(e);
    if (e.code === 'Space') ctx.onJumpOrShoot();
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });

  /* ------------------------------------------------------------
     Pointer Lock + 鼠标视角（手动实现，避免第三方控件混用导致相机失控旋转）
  ------------------------------------------------------------ */
  const lockhint = document.getElementById('lockhint')!;
  const crosshairEl = document.getElementById('crosshair')!;
  function showLockHint(show) { lockhint.style.display = show ? 'block' : 'none'; crosshairEl.style.display = show ? 'block' : 'none'; }
  showLockHint(!IS_TOUCH);

  const isLockedNow = () => IS_TOUCH || document.pointerLockElement === ctx.domElement;

  ctx.domElement.addEventListener('click', () => {
    if (IS_TOUCH || isLockedNow()) return;
    const p = ctx.domElement.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  });
  document.addEventListener('pointerlockchange', () => {
    showLockHint(!isLockedNow());
  });

  const MOUSE_SENS = 0.0022;
  document.addEventListener('mousemove', e => {
    if (!isLockedNow()) return;
    ctx.setCamYaw(ctx.getCamYaw() - e.movementX * MOUSE_SENS);
    ctx.setCamPitch(Math.max(-1.25, Math.min(1.25, ctx.getCamPitch() - e.movementY * MOUSE_SENS)));
  });

  /* ------------------------------------------------------------
     触屏提示文案：把"按 E"替换成"点 交互"
  ------------------------------------------------------------ */
  const ACT_HINT = IS_TOUCH ? '点 <b>交互</b>' : '按 <b>E</b>';
  // split/join 代替 replaceAll：旧版 Safari（<13.1，老 iPad / 部分内置浏览器常见）没有 replaceAll
  function fitPrompt(s) { return IS_TOUCH ? s.split('按 <b>E</b>').join(ACT_HINT) : s; }

  /* ------------------------------------------------------------
     竖屏提示：触屏 + 竖屏 + 窄屏时显示"建议横屏"遮罩，可关闭后本次会话不再弹
     （宽幅平板竖屏 / PC 竖屏窗口不受影响；阈值与 560px 媒体查询保持一致）
  ------------------------------------------------------------ */
  const rotateHintEl = document.getElementById('rotateHint')!;
  const rotateDismissEl = document.getElementById('rotateDismiss')!;
  let rotateHintDismissed = false;
  let rotateHintStarted = false;
  function updatePortraitHint() {
    const narrowPortrait = window.innerHeight > window.innerWidth && Math.min(window.innerWidth, window.innerHeight) <= 560;
    const show = IS_TOUCH && narrowPortrait && !rotateHintDismissed;
    document.body.classList.toggle('portrait-narrow', show);
    rotateHintEl.style.display = show ? 'flex' : 'none';
  }
  function startPortraitHint() {
    if (rotateHintStarted) return;
    rotateHintStarted = true;
    updatePortraitHint();
    window.addEventListener('resize', updatePortraitHint);
    window.addEventListener('orientationchange', updatePortraitHint);
    rotateDismissEl.addEventListener('click', () => {
      rotateHintDismissed = true;
      updatePortraitHint();
    });
  }
  if (IS_TOUCH) startPortraitHint();

  /* ------------------------------------------------------------
     虚拟摇杆：把摇杆位移映射成 (fwd, strafe)，范围 [-1,1]
  ------------------------------------------------------------ */
  const joyBaseEl = document.getElementById('joyBase')!;
  const joyKnobEl = document.getElementById('joyKnob')!;
  const joyState = { active: false, id: null as number | null, cx: 0, cy: 0, dx: 0, dy: 0 };
  const JOY_R = 52; // 摇杆最大半径
  const touchMove = { fwd: 0, strafe: 0 };   // 输出到移动逻辑
  let touchRun = false;                       // 摇杆推满 → 跑步

  function joyReset() {
    joyState.active = false; joyState.id = null;
    joyKnobEl.style.transform = 'translate(-50%, -50%)';
    touchMove.fwd = 0; touchMove.strafe = 0; touchRun = false;
  }
  joyBaseEl.addEventListener('touchstart', e => {
    e.preventDefault(); e.stopPropagation();
    if (joyState.active) return;
    const t = e.changedTouches[0];
    const r = joyBaseEl.getBoundingClientRect();
    joyState.active = true; joyState.id = t.identifier;
    joyState.cx = r.left + r.width / 2; joyState.cy = r.top + r.height / 2;
  }, { passive: false });
  document.addEventListener('touchmove', e => {
    for (const t of e.changedTouches) {
      if (!joyState.active || t.identifier !== joyState.id) continue;
      let dx = t.clientX - joyState.cx;
      let dy = t.clientY - joyState.cy;
      const len = Math.hypot(dx, dy);
      if (len > JOY_R) { dx = dx / len * JOY_R; dy = dy / len * JOY_R; }
      joyState.dx = dx; joyState.dy = dy;
      // 摇杆向上（负 dy）→ 前进
      touchMove.fwd = -dy / JOY_R;
      touchMove.strafe = dx / JOY_R;
      touchRun = len > JOY_R * 0.92;
      joyKnobEl.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
      break;
    }
  }, { passive: false });
  joyBaseEl.addEventListener('touchend', e => {
    for (const t of e.changedTouches) if (t.identifier === joyState.id) joyReset();
  });
  joyBaseEl.addEventListener('touchcancel', joyReset);

  /* ------------------------------------------------------------
     右侧拖拽转视角（替代鼠标 Pointer Lock）；轻点地面 = 走到那里
  ------------------------------------------------------------ */
  const lookZoneEl = document.getElementById('lookZone')!;
  const lookState = { active: false, id: null as number | null, lx: 0, ly: 0, sx: 0, sy: 0, moved: false };
  const LOOK_SENS = 0.0042;
  const TAP_SLOP = 14; // 位移超过该值视为拖拽而非轻点
  lookZoneEl.addEventListener('touchstart', e => {
    e.preventDefault(); e.stopPropagation();
    if (lookState.active) return;
    const t = e.changedTouches[0];
    lookState.active = true; lookState.id = t.identifier;
    lookState.lx = t.clientX; lookState.ly = t.clientY;
    lookState.sx = t.clientX; lookState.sy = t.clientY;
    lookState.moved = false;
  }, { passive: false });
  document.addEventListener('touchmove', e => {
    for (const t of e.changedTouches) {
      if (!lookState.active || t.identifier !== lookState.id) continue;
      const dx = t.clientX - lookState.lx;
      const dy = t.clientY - lookState.ly;
      if (Math.abs(t.clientX - lookState.sx) + Math.abs(t.clientY - lookState.sy) > TAP_SLOP) lookState.moved = true;
      if (lookState.moved) {
        lookState.lx = t.clientX; lookState.ly = t.clientY;
        ctx.setCamYaw(ctx.getCamYaw() - dx * LOOK_SENS);
        ctx.setCamPitch(Math.max(-1.25, Math.min(1.25, ctx.getCamPitch() - dy * LOOK_SENS)));
      }
      break;
    }
  }, { passive: false });
  lookZoneEl.addEventListener('touchend', e => {
    for (const t of e.changedTouches) {
      if (t.identifier === lookState.id) {
        if (!lookState.moved) tapMove(t.clientX, t.clientY);
        lookState.active = false;
      }
    }
  });
  lookZoneEl.addEventListener('touchcancel', () => { lookState.active = false; });

  /* ------------------------------------------------------------
     点地行走：把屏幕轻点换算到地面坐标，用寻路走过去
  ------------------------------------------------------------ */
  const tapRay = new THREE.Raycaster();
  const tapNdc = new THREE.Vector2();
  function tapMove(cx, cy) {
    if (ctx.isStateLock() || ctx.isAnyPanelOpen()) return;
    const kids=document.body.classList.contains('kids');
    if (!kids && ctx.girl.userData.path) return;
    const rect = ctx.domElement.getBoundingClientRect();
    tapNdc.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    tapRay.setFromCamera(tapNdc, ctx.camera);
    if(kids){
      const start=ctx.girl.position;
      const point=tapRay.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-start.y),new THREE.Vector3());
      if(!point||point.distanceTo(start)>48)return;
      const path=start.y<.1 && point.distanceTo(start)>7?findPath(start.x,start.z,point.x,point.z):null;
      ctx.girl.userData.path=path||[point];
      ctx.girl.userData.tapArrive=true;
      return;
    }
    const hits = tapRay.intersectObject(ctx.ground, false);
    if (!hits.length) return;
    const p = hits[0].point;
    // 在家：家在寻路网格(-120..120)之外，A* 不可用，直接走到点击点（HOME 边界夹住不会穿墙）
    if (ctx.atHome()) {
      ctx.girl.userData.path = [new THREE.Vector3(p.x, 0, p.z)];
      ctx.girl.userData.tapArrive = true;
      return;
    }
    let goal = pidx(p.x, p.z);
    if (!isOpen(goal)) {
      goal = nearestOpenCell(p.x, p.z);
      if (goal < 0) return;
    }
    const path = findPath(ctx.girl.position.x, ctx.girl.position.z, pcx(goal), pcz(goal));
    if (!path) return;
    ctx.girl.userData.path = path;
    ctx.girl.userData.tapArrive = true;
  }

  /* ------------------------------------------------------------
     屏幕操作按钮
  ------------------------------------------------------------ */
  let screenTap: Touch | null = null;
  ctx.domElement.addEventListener('touchstart', e => {
    screenTap = e.touches.length === 1 ? e.changedTouches[0] : null;
  });
  ctx.domElement.addEventListener('touchend', e => {
    if (!document.body.classList.contains('kids') || !screenTap) return;
    const t = e.changedTouches[0];
    if (t.identifier === screenTap.identifier && Math.hypot(t.clientX-screenTap.clientX, t.clientY-screenTap.clientY) < 14)
      tapMove(t.clientX, t.clientY);
    screenTap = null;
  });
  const tBtnInteract = document.getElementById('tBtnInteract')!;
  const tBtnJump = document.getElementById('tBtnJump')!;
  const tBtnFF = document.getElementById('tBtnFF')!;
  const tBtnReset = document.getElementById('tBtnReset')!;
  tBtnInteract.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); ctx.onInteract(); }, { passive: false });
  tBtnInteract.addEventListener('click', e => { e.preventDefault(); ctx.onInteract(); });
  tBtnJump.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); ctx.onJumpOrShoot(); }, { passive: false });
  tBtnJump.addEventListener('click', e => { e.preventDefault(); ctx.onJumpOrShoot(); });
  tBtnFF.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); ctx.onToggleFF(); }, { passive: false });
  tBtnFF.addEventListener('click', e => { e.preventDefault(); ctx.onToggleFF(); });
  const tBtnTT = document.getElementById('tBtnTT');
  if (tBtnTT) {
    tBtnTT.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); ctx.onToggleTimetable(); }, { passive: false });
    tBtnTT.addEventListener('click', e => { e.preventDefault(); ctx.onToggleTimetable(); });
  }
  tBtnReset.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); ctx.onReset(); }, { passive: false });
  tBtnReset.addEventListener('click', e => { e.preventDefault(); ctx.onReset(); });

  // 兜底：误判为鼠标模式的真平板上，用户第一次触摸时切换到触屏 UI
  if (!IS_TOUCH && navigator.maxTouchPoints > 0) {
    window.addEventListener('touchstart', function switchToTouch() {
      IS_TOUCH = true;
      window.removeEventListener('touchstart', switchToTouch);
      if (document.pointerLockElement) document.exitPointerLock();
      document.body.classList.add('touch');
      touchUI.classList.add('active');
      startPortraitHint();
      showLockHint(false);
      onSwitchToTouch?.();
    }, { passive: true });
  }

  // 误判→触屏切换时的回调（main 重刷提示文案用）
  let onSwitchToTouch: (() => void) | null = null;

  return {
    keys, touchMove,
    isTouch: () => IS_TOUCH,
    isLockedNow,
    showLockHint,
    fitPrompt,
    get touchRun() { return touchRun; },
    setSwitchToTouchHook(fn: () => void) { onSwitchToTouch = fn; },
    // 供 main 的 update 中读取手动移动输入
    manualMoveActive(): boolean {
      return !!(keys['KeyW'] || keys['KeyS'] || keys['KeyA'] || keys['KeyD'] ||
                touchMove.fwd !== 0 || touchMove.strafe !== 0);
    },
    jumpPressed(): boolean { return !!keys['Space']; },
    shiftPressed(): boolean { return !!(keys['ShiftLeft'] || keys['ShiftRight']); },
  };
}
