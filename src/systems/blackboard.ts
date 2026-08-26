// systems/blackboard.ts —— 黑板报解谜（GDD §4 第二幕：班级小主人）
// 玩家在教室后墙黑板前按 E 打开"黑板报编排"面板：
// 给 5 个栏目按"出版流程"排出正确顺序（主题→稿子→排版→插图→检查），
// 排对 → 小红花 ×1 + 心情加成 + story flag（act2_blackboard）。
// 面板门禁遵循 canteen.menuActive 同款模式：E 关闭 / Esc 关闭 /
// main 的移动、状态计时、准星提示均以 active() 为准暂停或隐藏。
// ┌─────────────── 家长修改指南 ───────────────┐
// │ 1. 换题目：改 STEPS 数组即可（label=栏目名，  │
//    desc=给孩子的提示语），顺序即正确答案。      │
// │ 2. 加难度：把 PANEL_HINT 改成 false，      │
//    不再显示序号提示。                          │
// └─────────────────────────────────────────────┘

export interface BlackboardContext {
  fire(flag: string): boolean;       // story.fire，首次返回 true
  has(flag: string): boolean;        // story.has
  getFlowers(): number;              // res.flowers（读，奖励由回调发）
  onReward(kind: 'flower' | 'partial'): void;  // main 发小红花/加心情
  speak(text: string): void;
  isTouch(): boolean;
  /** 是否当选"黑板美容师"（job_blackboard）：重复出刊奖励从 partial 升级为 flower */
  isBoardArtist?(): boolean;
}

// 出版流程的正确顺序（index 0 → 4 依次点击）
const STEPS = [
  { label: '定主题 🎯', desc: '先商量这一期黑板报的主题' },
  { label: '写稿子 ✏️', desc: '围绕主题写好文字稿' },
  { label: '排排版 📐', desc: '把稿子安排到黑板的各个版块' },
  { label: '画插图 🎨', desc: '在留白处画上好看的插画' },
  { label: '查一查 🔍', desc: '最后检查错别字和整体效果' },
];
const PANEL_HINT = true;   // 显示 1~5 序号，降低低年级门槛

export function createBlackboard(ctx: BlackboardContext) {
  let active = false;
  let nextIdx = 0;
  let wrong = 0;

  // 面板 DOM 动态创建（与 firstDay 同款样式基调）
  let panel: HTMLDivElement | null = null;
  let msgEl: HTMLDivElement | null = null;
  let doneEl: HTMLDivElement | null = null;
  let stepsEl: HTMLDivElement | null = null;
  let hintEl: HTMLButtonElement | null = null;

  function build() {
    if (panel) return;
    panel = document.createElement('div');
    panel.id = 'blackboard-panel';
    panel.style.cssText = [
      'position:fixed', 'left:50%', 'top:50%', 'transform:translate(-50%,-50%)',
      'z-index:43', 'background:rgba(22,40,34,0.97)', 'color:#eaf5ee',
      'padding:24px 28px', 'border-radius:18px', 'width:440px', 'max-width:92vw',
      'box-shadow:0 12px 48px rgba(0,0,0,0.6)', 'border:3px solid rgba(129,199,132,0.5)',
      'text-align:center', 'font-size:14px',
    ].join(';');

    const title = document.createElement('div');
    title.style.cssText = 'font-size:20px;font-weight:bold;color:#a5d6a7;margin-bottom:4px';
    title.textContent = '黑板报 · 编排小任务 🖍';
    const sub = document.createElement('div');
    sub.style.cssText = 'font-size:13px;color:#bfe3c6;margin-bottom:14px';
    sub.textContent = '按出版流程的先后顺序，依次点击下面的栏目';
    panel.append(title, sub);

    msgEl = document.createElement('div');
    msgEl.style.cssText = 'font-size:16px;font-weight:bold;min-height:24px;margin-bottom:10px';
    panel.appendChild(msgEl);

    stepsEl = document.createElement('div');
    stepsEl.style.cssText = 'display:flex;flex-direction:column;gap:8px';
    panel.appendChild(stepsEl);

    doneEl = document.createElement('div');
    doneEl.style.cssText = 'display:none;font-size:15px;color:#ffd966;margin:12px 0 4px';
    panel.appendChild(doneEl);

    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'margin-top:12px;display:flex;gap:10px;justify-content:center';
    hintEl = document.createElement('button');
    hintEl.textContent = '看提示 💡';
    hintEl.style.cssText = [
      'background:rgba(255,255,255,0.12)', 'color:#eaf5ee',
      'border:1px solid rgba(255,255,255,0.25)', 'border-radius:10px',
      'padding:8px 20px', 'font-size:14px', 'cursor:pointer',
    ].join(';');
    hintEl.onclick = () => {
      const s = STEPS[nextIdx];
      if (s) { msgEl!.textContent = s.desc; msgEl!.style.color = '#a5d6ff'; }
    };
    const closeBtn = document.createElement('button');
    closeBtn.textContent = '先去玩 🚪';
    closeBtn.style.cssText = [
      'background:rgba(255,255,255,0.12)', 'color:#eaf5ee',
      'border:1px solid rgba(255,255,255,0.25)', 'border-radius:10px',
      'padding:8px 20px', 'font-size:14px', 'cursor:pointer',
    ].join(';');
    closeBtn.onclick = () => close();
    btnRow.append(hintEl, closeBtn);
    panel.appendChild(btnRow);

    document.body.appendChild(panel);
  }

  function renderSteps() {
    if (!stepsEl) return;
    stepsEl.innerHTML = '';
    STEPS.forEach((s, i) => {
      const b = document.createElement('button');
      const done = i < nextIdx;
      b.textContent = (PANEL_HINT ? (i + 1) + '. ' : '') + s.label;
      b.style.cssText = [
        'width:100%', 'padding:12px 14px', 'border-radius:12px',
        'font-size:16px', 'cursor:pointer', 'border:none',
        done ? 'background:rgba(129,199,132,0.25);color:#c8e6c9;cursor:default;opacity:0.6'
             : 'background:rgba(255,255,255,0.1);color:#fff',
      ].join(';');
      b.disabled = done;
      b.onclick = () => pick(i);
      stepsEl.appendChild(b);
    });
  }

  function pick(i: number) {
    if (!active || nextIdx >= STEPS.length) return;
    if (i === nextIdx) {
      msgEl!.style.color = '#81c784';
      msgEl!.textContent = ['对啦！', '没错，就该这样～', '顺序正确！', '越来越好啦！', '最后一步！'][nextIdx] || '对啦！';
      if (ctx.isTouch()) ctx.speak(msgEl!.textContent);
      nextIdx++;
      if (nextIdx === STEPS.length) finish();
      else renderSteps();
    } else {
      wrong++;
      msgEl!.style.color = '#ff8a80';
      msgEl!.textContent = '好像还不到这一步哦，再想想 💭';
      if (ctx.isTouch()) ctx.speak('还不到这一步哦');
    }
  }

  function finish() {
    renderSteps();
    hintEl!.style.display = 'none';
    const perfect = wrong === 0;
    doneEl!.style.display = 'block';
    doneEl!.textContent = perfect
      ? '黑板报完成得又快又好，老师奖励一朵小红花！🌸'
      : '黑板报完成啦！大家都很喜欢 🌈';
    msgEl!.textContent = '';
    // 首次完成：发奖 + 记旗标；重复游玩只给心情小幅加成。
    // 黑板美容师（job_blackboard）：重复出刊也按"本职工作"给小红花（岗位联动）
    const isArtist = ctx.isBoardArtist ? ctx.isBoardArtist() : false;
    if (ctx.fire('act2_blackboard')) {
      ctx.onReward('flower');
    } else if (isArtist) {
      ctx.onReward('flower');
      doneEl!.textContent = perfect
        ? '身为黑板美容师，这期黑板报又快又好！本职工作，再得一朵小红花 🌸'
        : '身为黑板美容师，出刊就是本职！再得一朵小红花 🌸';
    } else {
      ctx.onReward('partial');
    }
    ctx.speak(perfect ? '黑板报大功告成，获得小红花' : '黑板报大功告成');
  }

  function openPanel() {
    build();
    active = true;
    nextIdx = 0;
    wrong = 0;
    doneEl!.style.display = 'none';
    hintEl!.style.display = '';
    msgEl!.textContent = '';
    renderSteps();
    panel!.style.display = 'block';
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function close() {
    if (!active) return;
    active = false;
    if (panel) panel.style.display = 'none';
  }

  return {
    open: openPanel,
    close,
    get active() { return active; },
    /** 是否可挑战：进入第二幕后未完成时给引导提示 */
    get available() { return !ctx.has('act2_blackboard'); },
  };
}
