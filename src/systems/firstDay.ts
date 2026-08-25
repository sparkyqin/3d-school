// systems/firstDay.ts —— 第一幕「小小的脚步」开学日垂直切片
// 事件链（GDD §4 第一幕）：签名卡入校 → 家长告别 → 剥虾 QTE → 整理储物柜
// 仅在第一幕第一天且对应事件未完成时激活；完成后永久关闭（旗标持久化在 SaveData v2.story）。
// 引导文案通过 guideText() 交给 main 的 updatePrompt 统一显示。

import * as THREE from 'three';

export interface FirstDayContext {
  scene: THREE.Scene;
  girl: THREE.Object3D;
  stats: { grades: number; energy: number; mood: number; knowledge: number };
  /** story.has(flag) —— 事件旗标查询 */
  has(flag: string): boolean;
  /** story.fire(flag) —— 触发事件，返回是否首次 */
  fire(flag: string): boolean;
  /** 当前游戏天数（第1天=开学日） */
  getDay(): number;
  /** 当前是否第一幕（第1周） */
  isAct1(): boolean;
  /** 是否已入座用餐（canteen 状态且寻路结束） */
  isSeatedEating(): boolean;
  /** 读 TTS */
  speak(text: string): void;
  /** 事件链全部完成时的回调（发一朵小红花等） */
  onAllDone(): void;
}

// 剥虾 QTE 配置：按顺序点亮的"剥虾步骤"（GDD 系统 D：屏幕真实节奏）
const SHRIMP_STEPS = [
  { label: '拧下虾头', hint: '点击 <b>拧下</b> 虾头' },
  { label: '剥开虾壳', hint: '点击 <b>剥开</b> 虾壳（从腹部下手）' },
  { label: '挑出虾线', hint: '点击 <b>挑出</b> 虾线' },
  { label: '蘸一蘸酱料', hint: '点击 <b>蘸一蘸</b> 酱料' },
];

export function createFirstDay(ctx: FirstDayContext) {
  let uiActive = false;        // 面板是否打开（QTE/签名/储物柜）
  let stepIdx = 0;
  let misses = 0;              // 点错的次数（影响评价）
  let goodbyeTimer = -1;       // 签名完成后到家长告白的延时（秒）

  const active = () => ctx.isAct1() && ctx.getDay() === 1;

  // ---- 3D 道具 ----------------------------------------------------------
  // 签名卡桌（西门内广场遮阳伞下）：走近触发"签名卡入校"
  const signDeskPos = new THREE.Vector3(-82, 0, 85);
  {
    const desk = new THREE.Group();
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.12, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.6 })
    );
    top.position.y = 0.95; top.castShadow = true; desk.add(top);
    for (const [lx, lz] of [[-1, -0.4], [1, -0.4], [-1, 0.4], [1, 0.4]] as [number, number][]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.95, 8),
        new THREE.MeshStandardMaterial({ color: 0x5d3d1a, roughness: 0.8 })
      );
      leg.position.set(lx, 0.475, lz); desk.add(leg);
    }
    // 桌上的一张签名卡（白纸）+ 一支笔
    const card = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.02, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xfdfdf5, roughness: 0.9 })
    );
    card.position.y = 1.02; card.rotation.y = 0.3; desk.add(card);
    const pen = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.35, 8),
      new THREE.MeshStandardMaterial({ color: 0x1a237e, roughness: 0.4 })
    );
    pen.rotation.z = Math.PI / 2 - 0.15; pen.position.set(0.25, 1.05, 0.1); desk.add(pen);
    desk.position.copy(signDeskPos);
    ctx.scene.add(desk);
  }

  // 储物柜（教室后墙东侧）：走近触发"整理储物柜"
  const lockerPos = new THREE.Vector3(10, 0, -41.2);
  {
    const locker = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 2.0, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x4a7fb5, roughness: 0.5 })
    );
    body.position.y = 1.0; body.castShadow = true; locker.add(body);
    // 柜门缝 + 把手（朝南面向教室）
    const seam = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 1.8, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x2c537a })
    );
    seam.position.set(0, 1.0, 0.26); locker.add(seam);
    for (const hx of [-0.12, 0.12]) {
      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.2, 0.05),
        new THREE.MeshStandardMaterial({ color: 0xd8d8d8, metalness: 0.6, roughness: 0.3 })
      );
      handle.position.set(hx, 1.0, 0.28); locker.add(handle);
    }
    locker.position.copy(lockerPos);
    ctx.scene.add(locker);
  }

  // ---- UI 面板 ----------------------------------------------------------
  const panel = document.createElement('div');
  panel.id = 'firstday-panel';
  panel.style.cssText = [
    'position:fixed; left:50%; top:50%; transform:translate(-50%,-50%); z-index:30',
    'background:rgba(255,252,240,0.97); color:#4a3a1a; padding:24px 32px; border-radius:16px',
    'box-shadow:0 8px 32px rgba(0,0,0,0.35); text-align:center; min-width:320px; display:none',
    'font-size:14px; line-height:1.8',
  ].join(';');
  document.body.appendChild(panel);

  function openPanel() {
    uiActive = true;
    if (document.pointerLockElement) document.exitPointerLock();
    panel.style.display = 'block';
  }
  function closePanel() {
    uiActive = false;
    panel.style.display = 'none';
  }

  // ---- 事件 1：签名卡 ---------------------------------------------------
  function openSignature() {
    openPanel();
    panel.innerHTML =
      '<div style="font-size:18px;font-weight:bold;margin-bottom:10px">📝 开学报到 · 签名卡</div>' +
      '<div style="margin-bottom:14px">值日生递来一张签名卡：<br>「写下你的名字，从今天起就是小学生啦！」</div>' +
      '<input id="fd-name" placeholder="写下你的名字" maxlength="8" ' +
      'style="font-size:16px;padding:8px 12px;border-radius:8px;border:2px solid #e0b45c;width:200px;text-align:center">' +
      '<div style="margin-top:16px"><button id="fd-sign-ok" style="font-size:14px;padding:8px 28px;border-radius:999px;' +
      'border:none;background:#ffb84d;color:#5d2f00;font-weight:bold;cursor:pointer">签 名</button></div>';
    const input = panel.querySelector('#fd-name') as HTMLInputElement;
    input.focus();
    const ok = panel.querySelector('#fd-sign-ok') as HTMLButtonElement;
    ok.onclick = () => {
      const name = input.value.trim() || '小朋友';
      if (ctx.fire('act1_signature')) {
        ctx.stats.mood = Math.min(100, ctx.stats.mood + 5);
        ctx.speak('签名成功，欢迎来到新学校');
        goodbyeTimer = 5;   // 5 秒后家长告别
      }
      closePanel();
    };
  }

  // ---- 事件 2：家长告别 --------------------------------------------------
  // 签名完成数秒后演出一次（旗标保证只触发一次）
  function tryGoodbye() {
    if (goodbyeTimer < 0 || ctx.has('act1_goodbye')) return;
    goodbyeTimer = -1;
    ctx.fire('act1_goodbye');
    ctx.stats.mood = Math.max(0, ctx.stats.mood - 2);   // 离别的小情绪
    ctx.speak('爸爸妈妈放学在西门口等你');
  }

  // ---- 事件 3：剥虾 QTE（GDD 系统 D） ------------------------------------
  // 第一天午餐入座后触发；点错扣评价，全误 0 次 = 全优（体力+40 心情+8）
  function openShrimpQTE() {
    stepIdx = 0;
    misses = 0;
    openPanel();
    renderQTE();
  }

  function renderQTE() {
    const step = SHRIMP_STEPS[stepIdx];
    panel.innerHTML =
      '<div style="font-size:18px;font-weight:bold;margin-bottom:6px">🍤 食堂挑战 · 自己剥虾</div>' +
      '<div style="margin-bottom:12px;color:#9a7b3f">「自己动手剥的虾，最香！」（步骤 ' + (stepIdx + 1) + '/' + SHRIMP_STEPS.length + '）</div>' +
      '<div style="font-size:16px;margin-bottom:16px">' + step.hint + '</div>' +
      '<div style="display:flex;gap:12px;justify-content:center">' +
      '<button data-r="ok" style="font-size:15px;padding:10px 30px;border-radius:999px;border:none;' +
      'background:#67c23a;color:#fff;font-weight:bold;cursor:pointer">' + step.label + '</button>' +
      '<button data-r="bad" style="font-size:15px;padding:10px 30px;border-radius:999px;border:none;' +
      'background:#c0c4cc;color:#fff;font-weight:bold;cursor:pointer">直接咬一口</button>' +
      '</div>';
    panel.querySelectorAll<HTMLButtonElement>('button').forEach(btn => {
      btn.onclick = () => {
        if (btn.dataset.r === 'bad') misses++;
        stepIdx++;
        if (stepIdx < SHRIMP_STEPS.length) { renderQTE(); return; }
        // 评价：无误点 = 全优
        const grade = misses === 0 ? 'perfect' : misses <= 1 ? 'good' : 'ok';
        const label = grade === 'perfect' ? '太棒了！完美剥虾 🎉' : grade === 'good' ? '很不错，基本自己搞定 👍' : '完成了！下次更熟练 💪';
        const fx = grade === 'perfect' ? '体力 +40 · 心情 +8'
          : grade === 'good' ? '体力 +30 · 心情 +5' : '体力 +20 · 心情 +3';
        panel.innerHTML =
          '<div style="font-size:18px;font-weight:bold;margin-bottom:8px">🍤 剥虾完成</div>' +
          '<div style="margin-bottom:6px">' + label + '</div>' +
          '<div style="color:#67c23a">' + fx + '</div>' +
          '<div style="margin-top:14px"><button id="fd-qte-ok" style="font-size:14px;padding:8px 28px;border-radius:999px;' +
          'border:none;background:#ffb84d;color:#5d2f00;font-weight:bold;cursor:pointer">开 吃</button></div>';
        (panel.querySelector('#fd-qte-ok') as HTMLButtonElement).onclick = () => {
          closePanel();
          if (ctx.fire('act1_shrimp')) {
            if (grade === 'perfect') { ctx.stats.energy += 40; ctx.stats.mood += 8; }
            else if (grade === 'good') { ctx.stats.energy += 30; ctx.stats.mood += 5; }
            else { ctx.stats.energy += 20; ctx.stats.mood += 3; }
          }
        };
      };
    });
  }

  // ---- 事件 4：整理储物柜 -------------------------------------------------
  function openLocker() {
    openPanel();
    panel.innerHTML =
      '<div style="font-size:18px;font-weight:bold;margin-bottom:10px">🗄 整理个人储物柜</div>' +
      '<div style="margin-bottom:14px">把书包、水壶、备用外套放进柜子里：<br>点按物品把它放进储物柜</div>' +
      '<div id="fd-locker-items" style="display:flex;gap:10px;justify-content:center;margin-bottom:18px"></div>' +
      '<div style="color:#bbb;font-size:12px">全部放好即完成</div>';
    const itemsBox = panel.querySelector('#fd-locker-items') as HTMLElement;
    const items = ['书包 🎒', '水壶 🥤', '外套 🧥'];
    const buttons = items.map(txt => {
      const b = document.createElement('button');
      b.textContent = txt;
      b.style.cssText = 'font-size:15px;padding:10px 18px;border-radius:10px;border:2px dashed #e0b45c;' +
        'background:#fffbe8;cursor:pointer';
      itemsBox.appendChild(b);
      return b;
    });
    buttons.forEach(b => {
      b.onclick = () => {
        b.disabled = true;
        b.style.borderColor = '#67c23a';
        b.style.background = '#f0f9eb';
        b.style.opacity = '0.5';
        b.style.textDecoration = 'line-through';
        if (buttons.every(x => x.disabled)) {
          if (ctx.fire('act1_locker')) {
            ctx.stats.mood = Math.min(100, ctx.stats.mood + 4);
            ctx.onAllDone();   // 事件链完成 → 小红花
          }
          closePanel();
          ctx.speak('储物柜整理完毕，开学第一天的任务全部完成');
        }
      };
    });
  }

  // ---- 引导文案（交给 main 的 updatePrompt 显示） -------------------------
  function guideText(): string | null {
    if (!active()) return null;
    if (!ctx.has('act1_signature')) return '开学第一天！去<b>西门 🚪</b>遮阳伞下的<b>签名桌 📝</b>报到';
    if (!ctx.has('act1_goodbye')) return null;   // 告别演出由 tryGoodbye 提示
    if (!ctx.has('act1_shrimp')) return '中午去<b>食堂 🍽</b>吃午饭（今天有剥虾挑战）';
    if (!ctx.has('act1_locker')) return '去<b>教室后墙</b>整理个人<b>储物柜 🗄</b>';
    return null;
  }

  // ---- 主循环 -------------------------------------------------------------
  function tick(dt: number) {
    if (!active()) return;
    if (goodbyeTimer >= 0) { goodbyeTimer -= dt; if (goodbyeTimer <= 0) tryGoodbye(); }
    if (uiActive) return;
    // 签名卡：走近签名桌
    if (!ctx.has('act1_signature') && ctx.girl.position.distanceTo(signDeskPos) < 4) {
      openSignature();
      return;
    }
    // 剥虾 QTE：第一天午餐入座后
    if (!ctx.has('act1_shrimp') && ctx.has('act1_goodbye') && ctx.isSeatedEating()) {
      openShrimpQTE();
      return;
    }
    // 储物柜：走近柜子（剥虾事件后解锁）
    if (ctx.has('act1_shrimp') && !ctx.has('act1_locker') && ctx.girl.position.distanceTo(lockerPos) < 3) {
      openLocker();
      return;
    }
  }

  return {
    tick,
    closePanel,
    guideText,
    get uiActive() { return uiActive; },
    get signDeskPos() { return signDeskPos; },
    get lockerPos() { return lockerPos; },
  };
}
