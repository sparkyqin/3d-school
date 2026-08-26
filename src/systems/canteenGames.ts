// systems/canteenGames.ts —— 食堂日常小游戏（第二批补完）
// 1) 剥蛋 QTE：开学日之后，每次入座用餐有概率（或每日首次）触发"水煮蛋挑战"，
//    模式与 firstDay 的剥虾 QTE 相同：按序点步骤 → 误点计 miss → 评级发奖。
//    旗标 egg_done 只记"玩过一次"；日常奖励走 stats（不进旗标，可重复玩）。
// 2) 少数民族错峰分餐：食堂分餐台交互点。午餐前段（12:00-12:40 主流高峰）取餐
//    需"排队等一等"（小等待反馈）；后段（12:40-13:48）为错峰通道时段，直接取餐。
//    玩家路过分餐台可了解规则（张老师语音讲解），教学性质：错峰 = 体谅与秩序。
// 面板模式与 blackboard/firstDay 相同：E/Esc 关闭，active() 门禁移动。
// ┌─────────────── 家长修改指南 ───────────────┐
// │ 1. 换剥蛋步骤/奖励：改 EGG_STEPS 与下方评级表；│
// │ 2. 调触发概率：改 EGG_CHANCE（0~1）；         │
// │ 3. 错峰时段：改 STAGGER_SPLIT（小时，24 制）。 │
// └──────────────────────────────────────────┘

export interface CanteenGamesContext {
  fire(flag: string): boolean;        // story.fire，首次返回 true
  has(flag: string): boolean;         // story.has
  /** 当前小时（7~22，daycycle.hourNow） */
  getHour(): number;
  /** 是否处于"用餐中"状态且已入座（寻路结束、坐姿） */
  isSeatedEating(): boolean;
  /** 当前天数（第1天=开学日，剥虾 QTE 专属，不触发剥蛋） */
  getDay(): number;
  /** 当前是否第一幕（开学日限定剥虾；剥蛋是日常版） */
  isAct1Day1(): boolean;
  addStats(s: { energy?: number; mood?: number; knowledge?: number }): void;  // main 里 clamp+UI
  speak(text: string): void;
  isTouch(): boolean;
  /** 播放一次音效提示（可选，main 里接 playBell 之外的轻提示） */
  onQueueTick?(): void;
}

// ---- 剥蛋 QTE 步骤（GDD 系统 D：剥蛋是剥虾的姊妹挑战） ----------------------
const EGG_STEPS = [
  { label: '在桌上轻轻磕一圈', hint: '把鸡蛋在桌角<b>轻轻磕一圈</b>，裂出细纹' },
  { label: '剥开蛋壳', hint: '从大头开始<b>剥开蛋壳</b>（大头有气室，更好剥）' },
  { label: '撕掉蛋膜', hint: '<b>撕掉</b>里面那层薄薄的蛋膜' },
  { label: '冲一冲', hint: '在水龙头下<b>冲一冲</b>，蛋壳碎屑拜拜' },
];

// 触发概率：开学日之后，每次入座用餐时
const EGG_CHANCE = 0.5;

// 错峰分界：12:40 前是高峰（取餐要排队等），之后是错峰时段（顺畅取餐）
const STAGGER_SPLIT = 12.667;   // ≈ 12:40

export function createCanteenGames(ctx: CanteenGamesContext) {
  let eggActive = false;
  let queueActive = false;
  let stepIdx = 0;
  let misses = 0;
  /** 今天是否已经玩过一次剥蛋（内存态，重进午餐不重复触发） */
  let eggPlayedDay = -1;

  let panel: HTMLDivElement | null = null;
  let bodyEl: HTMLDivElement | null = null;

  function build() {
    if (panel) return;
    panel = document.createElement('div');
    panel.id = 'canteen-games-panel';
    panel.style.cssText = [
      'position:fixed', 'left:50%', 'top:50%', 'transform:translate(-50%,-50%)',
      'z-index:42', 'background:rgba(255,250,238,0.97)', 'color:#4a3a1a',
      'padding:24px 30px', 'border-radius:16px', 'width:400px', 'max-width:92vw',
      'box-shadow:0 10px 40px rgba(0,0,0,0.35)', 'border:3px solid #f0d9a8',
      'text-align:center', 'font-size:14px', 'line-height:1.8',
    ].join(';');
    bodyEl = document.createElement('div');
    panel.appendChild(bodyEl);
    document.body.appendChild(panel);
  }

  function show() {
    build();
    panel!.style.display = 'block';
    if (document.pointerLockElement) document.exitPointerLock();
  }
  function hide() {
    if (panel) panel.style.display = 'none';
    eggActive = false;
    queueActive = false;
  }

  /* ============================================================
     剥蛋 QTE（日常版剥虾）
  ============================================================ */
  function tryStartEgg() {
    if (eggActive || queueActive) return;
    // 开学日是剥虾专场；之后每次入座按概率触发一次/天
    if (ctx.isAct1Day1()) return;
    if (eggPlayedDay === ctx.getDay()) return;
    if (Math.random() > EGG_CHANCE) return;
    eggPlayedDay = ctx.getDay();
    eggActive = true;
    stepIdx = 0;
    misses = 0;
    show();
    renderEgg();
  }

  function renderEgg() {
    const step = EGG_STEPS[stepIdx];
    bodyEl!.innerHTML =
      '<div style="font-size:18px;font-weight:bold;margin-bottom:6px">🥚 食堂小挑战 · 自己剥蛋</div>' +
      '<div style="margin-bottom:12px;color:#9a7b3f">「水煮蛋最有营养，可要自己剥哦」（步骤 ' + (stepIdx + 1) + '/' + EGG_STEPS.length + '）</div>' +
      '<div style="font-size:16px;margin-bottom:16px">' + step.hint + '</div>' +
      '<div style="display:flex;gap:12px;justify-content:center">' +
      '<button data-r="ok" style="font-size:15px;padding:10px 28px;border-radius:999px;border:none;' +
      'background:#67c23a;color:#fff;font-weight:bold;cursor:pointer">' + step.label + '</button>' +
      '<button data-r="bad" style="font-size:15px;padding:10px 28px;border-radius:999px;border:none;' +
      'background:#c0c4cc;color:#fff;font-weight:bold;cursor:pointer">直接咬一口</button>' +
      '</div>';
    bodyEl!.querySelectorAll<HTMLButtonElement>('button').forEach(btn => {
      btn.onclick = () => {
        if (btn.dataset.r === 'bad') misses++;
        stepIdx++;
        if (stepIdx < EGG_STEPS.length) { renderEgg(); return; }
        finishEgg();
      };
    });
  }

  function finishEgg() {
    const grade = misses === 0 ? 'perfect' : misses <= 1 ? 'good' : 'ok';
    const label = grade === 'perfect' ? '太棒了！一颗完整光滑的水煮蛋 🎉'
      : grade === 'good' ? '很不错，蛋壳几乎没带走蛋白 👍' : '剥好啦！明天再练更熟练 💪';
    const fx = grade === 'perfect'
      ? { energy: 12, mood: 6 }
      : grade === 'good' ? { energy: 9, mood: 4 } : { energy: 6, mood: 2 };
    bodyEl!.innerHTML =
      '<div style="font-size:18px;font-weight:bold;margin-bottom:8px">🥚 剥蛋完成</div>' +
      '<div style="margin-bottom:6px">' + label + '</div>' +
      '<div style="color:#67c23a">体力 +' + fx.energy + ' · 心情 +' + fx.mood + '</div>' +
      '<div style="margin-top:14px"><button id="cg-egg-ok" style="font-size:14px;padding:8px 28px;border-radius:999px;' +
      'border:none;background:#ffb84d;color:#5d2f00;font-weight:bold;cursor:pointer">开 吃</button></div>';
    (bodyEl!.querySelector('#cg-egg-ok') as HTMLButtonElement).onclick = () => {
      hide();
      ctx.addStats(fx as any);
      // 首次完成：记旗标（图鉴/回忆素材用），奖励已在上面给过
      if (ctx.fire('egg_first')) {
        ctx.speak('第一次自己剥蛋成功，又学会一件小事');
      } else if (grade === 'perfect') {
        ctx.speak('完美剥蛋');
      }
    };
  }

  /* ============================================================
     少数民族错峰分餐（分餐台交互）
  ============================================================ */
  /** 当前是否错峰时段（12:40 之后） */
  function isStaggeredNow(): boolean {
    return ctx.getHour() >= STAGGER_SPLIT;
  }

  function openQueueLesson() {
    if (eggActive) return;
    queueActive = true;
    show();
    const staggered = isStaggeredNow();
    if (staggered) {
      // 错峰时段：顺畅取餐 + 温馨提示（张老师讲解规则）
      bodyEl!.innerHTML =
        '<div style="font-size:18px;font-weight:bold;margin-bottom:8px">🍽 专用分餐通道</div>' +
        '<div style="margin-bottom:10px">现在过了用餐高峰，错峰通道安安静静。<br>食堂阿姨微笑着接过你的餐盘：「错峰来的孩子最有秩序啦。」</div>' +
        '<div style="background:#f5efe0;border-radius:10px;padding:10px 14px;margin-bottom:12px;text-align:left;font-size:13px;color:#7a6640">' +
        '张老师说过：<b>错峰取餐</b>是给赶不上午餐高峰的同学留的时段——<br>' +
        '有的同学要先做礼拜、有的家里吃饭时间不一样，<br>' +
        '错开一点点时间，每个人都能吃上热乎的饭 🌈' +
        '</div>' +
        '<div style="color:#67c23a;margin-bottom:12px">心情 +3 · 知识 +2</div>' +
        '<button id="cg-q-ok" style="font-size:14px;padding:8px 28px;border-radius:999px;border:none;' +
        'background:#ffb84d;color:#5d2f00;font-weight:bold;cursor:pointer">取餐喽</button>';
      (bodyEl!.querySelector('#cg-q-ok') as HTMLButtonElement).onclick = () => {
        hide();
        ctx.addStats({ mood: 3, knowledge: 2 });
        if (ctx.fire('stagger_learned')) {
          ctx.speak('学会了错峰取餐的道理，体谅别人的不同');
        } else {
          ctx.speak('错峰通道取餐顺利');
        }
      };
    } else {
      // 高峰时段：先在普通通道排队，等待几秒（体验"等一等"）
      let left = 3;
      const renderWait = () => {
        bodyEl!.innerHTML =
          '<div style="font-size:18px;font-weight:bold;margin-bottom:8px">🍽 分餐通道 · 高峰时段</div>' +
          '<div style="margin-bottom:10px">现在是午餐高峰，通道前排起了小队。<br>你跟着队伍慢慢往前挪……</div>' +
          '<div style="font-size:32px;margin:6px 0">' + '⏳'.repeat(Math.max(1, left)) + '</div>' +
          '<div style="color:#9a7b3f">还要等 ' + left + ' 秒</div>' +
          '<div style="margin-top:10px;font-size:12px;color:#bbb">（小知识：高峰过后有"错峰通道"，12:40 之后来就不用排这么久啦）</div>';
      };
      renderWait();
      const timer = setInterval(() => {
        left--;
        if (left <= 0) {
          clearInterval(timer);
          bodyEl!.innerHTML =
            '<div style="font-size:18px;font-weight:bold;margin-bottom:8px">🍽 轮到你啦</div>' +
            '<div style="margin-bottom:10px">食堂阿姨麻利地打好了饭：「趁热吃！」</div>' +
            '<div style="color:#67c23a;margin-bottom:12px">心情 +1</div>' +
            '<button id="cg-q-ok" style="font-size:14px;padding:8px 28px;border-radius:999px;border:none;' +
            'background:#ffb84d;color:#5d2f00;font-weight:bold;cursor:pointer">接过餐盘</button>';
          (bodyEl!.querySelector('#cg-q-ok') as HTMLButtonElement).onclick = () => {
            hide();
            ctx.addStats({ mood: 1 });
            ctx.speak('排到队啦，开饭');
          };
          if (ctx.onQueueTick) ctx.onQueueTick();
        } else {
          renderWait();
          if (ctx.onQueueTick) ctx.onQueueTick();
        }
      }, 1000);
    }
  }

  /* ============================================================
     主循环：入座时尝试触发剥蛋
  ============================================================ */
  function tick() {
    if (eggActive || queueActive) return;
    if (ctx.isSeatedEating()) tryStartEgg();
  }

  return {
    tick,
    openQueueLesson,
    close: hide,
    get eggActive() { return eggActive; },
    get queueActive() { return queueActive; },
    get active() { return eggActive || queueActive; },
    /** 分餐台交互点提示用：是否错峰时段 */
    isStaggeredNow,
  };
}
