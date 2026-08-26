// systems/detective.ts —— 好人好事发现员日常（job_detective 岗位联动）
// 当选"好人好事发现员"后，课间/放学在校园里走动时低频触发"发现"事件：
// 一个小场景描述 + 三个选择（记录表扬 / 大声喊出来 / 没看见）。
// 正确姿势（悄悄记下来→交给老师广播）→ 心情+3，选"大声喊"反而扣（保护同学小心思）。
// 旗标：detective_first（首次成功记录）。
// 频率：每次课间最多一次，概率 25%，冷却 90 秒（游戏内秒）。
// ┌─────────────── 家长修改指南 ───────────────┐
// │ 换发现场景：改 CASES 数组（who/scene/record/  │
// │ shout/ignore 三个分支的文案）。              │
// └──────────────────────────────────────────┘

export interface DetectiveContext {
  fire(flag: string): boolean;
  has(flag: string): boolean;
  /** 是否当选"好人好事发现员" */
  isDetective(): boolean;
  /** 当前时段类型（break/activity/after/night 才触发） */
  getPeriodType(): string;
  addMood(n: number): void;
  speak(text: string): void;
  isTouch(): boolean;
}

const CASES = [
  {
    who: '小磊',
    scene: '你路过走廊拐角，看见小磊默默把摔倒的一年级小朋友扶了起来，还帮他拍掉膝盖上的土。',
    record: '你把这件事记在了小本子上。午间广播时，张老师念出了表扬——小磊的脸红红的，但笑得很开心。',
    shout: '你大喊"小磊扶人啦！"，走廊里的人都看过来了。小磊涨红了脸，小声说"这有什么好喊的嘛…"。',
    ignore: '你假装没看见，走开了。也许下次能记得掏出小本子。',
  },
  {
    who: '婷婷',
    scene: '你发现婷婷把食堂餐盘里没吃完的馒头包了起来，说是要喂操场角落的流浪猫。',
    record: '你悄悄记下这件事。广播里表扬"爱护小动物"时，婷婷冲你眨了眨眼——她知道是你发现的。',
    shout: '你大声说"婷婷偷拿馒头！"——话一出口你就后悔了，她明明是好心喂猫呀。',
    ignore: '你眨眨眼走开了。喂猫虽然是好事，不过没被记录下来也有点可惜。',
  },
  {
    who: '明轩',
    scene: '大课间的时候，你看见明轩主动留下来摆齐了被风吹倒的跳绳，一根一根理得整整齐齐。',
    record: '你把"整理跳绳的明轩"记进了小本子。班会后他得到了一张"热心公益"贴纸。',
    shout: '你指给大家看："快看明轩在收跳绳！"同学们围过来看，明轩不好意思地挠挠头。',
    ignore: '你路过没停下。下次课间再多留意一眼吧。',
  },
  {
    who: '思思',
    scene: '放学路上，你看见思思把地上的香蕉皮捡起来，走了好远扔进垃圾桶。',
    record: '你记下了这一幕。第二天黑板的"好人好事栏"里多了思思的名字。',
    shout: '你嚷嚷"思思捡香蕉皮啦！"——她缩了缩肩膀，好像有点不好意思被这么多人盯着。',
    ignore: '你没多想就路过了。其实悄悄记下来才是发现员的工作呀。',
  },
];

const TRIGGER_CHANCE = 0.25;   // 每个课间 25% 触发
const COOLDOWN = 90;           // 游戏秒

export function createDetective(ctx: DetectiveContext) {
  let active = false;
  let cooldown = 0;
  /** 本时段是否已触发过（切时段重置） */
  let firedThisPeriod = false;
  let lastPeriodType = '';

  let panel: HTMLDivElement | null = null;
  let bodyEl: HTMLDivElement | null = null;

  function build() {
    if (panel) return;
    panel = document.createElement('div');
    panel.id = 'detective-panel';
    panel.style.cssText = [
      'position:fixed', 'left:50%', 'top:50%', 'transform:translate(-50%,-50%)',
      'z-index:41', 'background:rgba(240,248,255,0.97)', 'color:#33424e',
      'padding:24px 30px', 'border-radius:16px', 'width:420px', 'max-width:92vw',
      'box-shadow:0 10px 40px rgba(0,0,0,0.35)', 'border:3px solid #b3d4e8',
      'text-align:center', 'font-size:14px', 'line-height:1.8',
    ].join(';');
    bodyEl = document.createElement('div');
    panel.appendChild(bodyEl);
    document.body.appendChild(panel);
  }

  function open(c: typeof CASES[0]) {
    build();
    active = true;
    bodyEl!.innerHTML =
      '<div style="font-size:18px;font-weight:bold;margin-bottom:6px">🔍 好人好事发现员</div>' +
      '<div style="background:#eaf3fa;border-radius:10px;padding:10px 14px;margin-bottom:12px;text-align:left">' + c.scene + '</div>' +
      '<div style="font-size:15px;margin-bottom:14px">你掏出小本子——要怎么做？</div>' +
      '<div style="display:flex;flex-direction:column;gap:8px">' +
      '<button data-a="record" style="font-size:14px;padding:10px 18px;border-radius:10px;border:none;cursor:pointer;background:#81c784;color:#fff">悄悄记在小本子上 📝</button>' +
      '<button data-a="shout" style="font-size:14px;padding:10px 18px;border-radius:10px;border:none;cursor:pointer;background:#ffb74d;color:#5d2f00">大声喊出来让大家都知道 📣</button>' +
      '<button data-a="ignore" style="font-size:14px;padding:10px 18px;border-radius:10px;border:none;cursor:pointer;background:#cfd8dc;color:#455a64">算了，走开吧 🚶</button>' +
      '</div>';
    bodyEl!.querySelectorAll<HTMLButtonElement>('button').forEach(btn => {
      btn.onclick = () => {
        const a = btn.dataset.a;
        let fb = '', mood = 0;
        if (a === 'record') {
          fb = c.record + '<div style="color:#67c23a;margin-top:8px">心情 +3</div>';
          mood = 3;
        } else if (a === 'shout') {
          fb = c.shout + '<div style="color:#e67e22;margin-top:8px">做好事的同学有点害羞了……心情 -1</div>';
          mood = -1;
        } else {
          fb = c.ignore + '<div style="color:#90a4ae;margin-top:8px">（下一次要记得呀）</div>';
          mood = 0;
        }
        bodyEl!.innerHTML =
          '<div style="font-size:18px;font-weight:bold;margin-bottom:10px">🔍 发现记录</div>' +
          '<div style="margin-bottom:12px">' + fb + '</div>' +
          '<button id="dt-ok" style="font-size:14px;padding:8px 28px;border-radius:999px;border:none;' +
          'background:#4fc3f7;color:#fff;font-weight:bold;cursor:pointer">合上小本子</button>';
        (bodyEl!.querySelector('#dt-ok') as HTMLButtonElement).onclick = () => {
          close();
          ctx.addMood(mood);
          if (a === 'record' && ctx.fire('detective_first')) {
            ctx.speak('第一次成功记录好人好事');
          }
        };
      };
    });
    panel!.style.display = 'block';
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function close() {
    if (!active) return;
    active = false;
    if (panel) panel.style.display = 'none';
  }

  /** 主循环：自由时段 + 冷却结束 + 概率掷中 → 触发 */
  function tick(dt: number) {
    if (active) return;
    const t = ctx.getPeriodType();
    if (t !== lastPeriodType) {
      lastPeriodType = t;
      firedThisPeriod = false;
    }
    if (cooldown > 0) { cooldown -= dt; return; }
    if (firedThisPeriod) return;
    if (!ctx.isDetective()) return;
    if (t !== 'break' && t !== 'activity' && t !== 'after') return;
    if (Math.random() > TRIGGER_CHANCE) { cooldown = 8; return; }   // 未触发：短冷却再掷
    firedThisPeriod = true;
    cooldown = COOLDOWN;
    const c = CASES[Math.floor(Math.random() * CASES.length)];
    open(c);
  }

  return {
    tick,
    close,
    get active() { return active; },
  };
}
