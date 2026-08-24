// systems/trip.ts —— 第三幕「田野的课堂」校园研学副本（GDD §4）
// 大雁塔行程改为校内「生态农场研学」（大雁塔留作后续版本）：
// 四人小队（主角 + 林小天 + 苏雅 + 张老师，周大爷在农场接待），
// 依次完成 3 个关卡：
//   关卡1 影长测量 —— 竹竿高2米影长3米，塔影90米 → 推算塔高（比例 60 米）
//   关卡2 古诗断句 —— 打乱的诗句重新排序（苏雅提供线索）
//   关卡3 成果展板 —— 把研学收获按板块摆上展板
// 旗标：trip_l1 / trip_l2 / trip_l3 / trip_done（全部完成）。
// 面板模式与 blackboard 相同：E/Esc 关闭，active() 门禁移动。
// ┌─────────────── 家长修改指南 ───────────────┐
// │ 1. 换测量题：改 L1 的题目文案与选项；         │
// │ 2. 换诗：改 L2 的 POEM 数组（顺序即正确答案）；│
// │ 3. 换展板板块：改 L3 的 BOARD 数组。          │
// └─────────────────────────────────────────────┘

export interface TripContext {
  fire(flag: string): boolean;        // story.fire，首次返回 true
  has(flag: string): boolean;         // story.has
  getAct(): string;                   // 'act1' | 'act2' | 'act3' | 'act4'
  addCards(n: number): void;          // 成长卡牌（资源经济）
  addSticker(n: number): void;        // 赞赏贴纸
  addKnowledge(n: number): void;      // 知识
  speak(text: string): void;
  isTouch(): boolean;
}

// ---- 关卡 1：影长测量（GDD：竹竿影长与塔影长比例 → 塔高） ------------------
const L1 = {
  title: '关卡 1 · 影长测塔 📏',
  intro: '周大爷立起一根 <b>2 米</b>高的竹竿，量得它的影子长 <b>3 米</b>。'
    + '同一时刻，旁边塔的影子长 <b>90 米</b>。塔有多高？',
  options: [
    { label: '30 米', ok: false },
    { label: '45 米', ok: false },
    { label: '60 米', ok: true },
    { label: '90 米', ok: false },
  ],
  hint: '苏雅悄悄说：「竹竿是影子的 2/3 倍……塔的影子 90 米，那塔就是它的 2/3 倍哦」',
  explain: '对啦！竹竿 : 影子 = 2 : 3，塔 : 塔影 = ? : 90，比例一样 → 塔高 = 90 × 2 ÷ 3 = <b>60 米</b>。',
};

// ---- 关卡 2：古诗断句（顺序即正确答案） ------------------------------------
const POEM = [
  { line: '白日依山尽', },
  { line: '黄河入海流', },
  { line: '欲穷千里目', },
  { line: '更上一层楼', },
];
const POEM_TITLE = '《登鹳雀楼》 · 王之涣';
const POEM_HINT = '苏雅：「先看太阳落山，再看黄河奔流；想看得更远，就要站得更高呀。」';

// ---- 关卡 3：成果展板（板块顺序即正确答案） --------------------------------
const BOARD = [
  { label: '量一量 📏', desc: '先摆上我们测量的数据：竹竿 2 米、影长 3 米、塔影 90 米' },
  { label: '说一说 💬', desc: '再贴上发现：同一时刻，物体高度和影子长度的比例是一样的' },
  { label: '问一问 ❓', desc: '然后写下新问题：要是傍晚再来量，影子变长了，比例还一样吗？' },
  { label: '谢一谢 🌻', desc: '最后别忘了感谢周大爷的农场和苏雅、林小天的帮忙' },
];

const TEAM = '四人小队：你 · 林小天 · 苏雅 · 张老师';

export function createTrip(ctx: TripContext) {
  let active = false;
  let level = 1;            // 当前进行到的关卡（1-3）
  let wrong = 0;            // 本关错次数

  let panel: HTMLDivElement | null = null;
  let bodyEl: HTMLDivElement | null = null;
  let msgEl: HTMLDivElement | null = null;

  function build() {
    if (panel) return;
    panel = document.createElement('div');
    panel.id = 'trip-panel';
    panel.style.cssText = [
      'position:fixed', 'left:50%', 'top:50%', 'transform:translate(-50%,-50%)',
      'z-index:45', 'background:rgba(24,32,22,0.97)', 'color:#f1f8e9',
      'padding:22px 26px', 'border-radius:18px', 'width:520px', 'max-width:94vw',
      'box-shadow:0 12px 48px rgba(0,0,0,0.6)', 'border:3px solid rgba(165,214,167,0.5)',
      'text-align:center', 'font-size:14px',
    ].join(';');
    const title = document.createElement('div');
    title.style.cssText = 'font-size:19px;font-weight:bold;color:#c5e1a5;margin-bottom:2px';
    title.textContent = '🌾 生态农场 · 研学小分队';
    const sub = document.createElement('div');
    sub.style.cssText = 'font-size:12px;color:#a2c47f;margin-bottom:10px';
    sub.textContent = TEAM;
    msgEl = document.createElement('div');
    msgEl.style.cssText = 'font-size:14px;min-height:20px;margin-bottom:8px';
    bodyEl = document.createElement('div');
    bodyEl.style.cssText = 'min-height:120px';
    panel.append(title, sub, msgEl, bodyEl);
    document.body.appendChild(panel);
  }

  /** 关卡进度（旗标反推）：1=未过第1关 2=过了L1 3=过了L2 4=全过 */
  function progress(): number {
    if (ctx.has('trip_done')) return 4;
    if (ctx.has('trip_l2')) return 3;
    if (ctx.has('trip_l1')) return 2;
    return 1;
  }

  function open() {
    build();
    active = true;
    level = progress();
    wrong = 0;
    msgEl!.textContent = '';
    renderLevel();
    panel!.style.display = 'block';
    if (document.pointerLockElement) document.exitPointerLock();
    if (level > 3) renderReview();
  }

  function close() {
    if (!active) return;
    active = false;
    if (panel) panel.style.display = 'none';
  }

  // ---- 通用：底部按钮行 -----------------------------------------------------
  function btnRow(defs: { label: string; onclick: () => void; primary?: boolean }[]) {
    const row = document.createElement('div');
    row.style.cssText = 'margin-top:14px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap';
    defs.forEach(d => {
      const b = document.createElement('button');
      b.textContent = d.label;
      b.style.cssText = [
        'padding:9px 22px', 'border-radius:10px', 'border:none', 'cursor:pointer', 'font-size:14px',
        d.primary ? 'background:#7cb342;color:#fff;font-weight:bold'
                  : 'background:rgba(255,255,255,0.14);color:#f1f8e9',
      ].join(';');
      b.onclick = d.onclick;
      row.appendChild(b);
    });
    return row;
  }

  // ---- 关卡渲染 -------------------------------------------------------------
  function renderLevel() {
    const b = bodyEl!;
    b.innerHTML = '';
    if (level === 1) renderL1();
    else if (level === 2) renderL2();
    else if (level === 3) renderL3();
  }

  // 关卡 1：影长测量（点选答案）
  function renderL1() {
    const b = bodyEl!;
    const h = document.createElement('div');
    h.style.cssText = 'font-size:16px;font-weight:bold;color:#dce775;margin-bottom:8px';
    h.textContent = L1.title;
    const intro = document.createElement('div');
    intro.style.cssText = 'font-size:14px;line-height:1.9;margin-bottom:6px';
    intro.innerHTML = L1.intro;
    b.append(h, intro);

    const opts = document.createElement('div');
    opts.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px';
    L1.options.forEach(o => {
      const btn = document.createElement('button');
      btn.textContent = o.label;
      btn.style.cssText = 'padding:12px;border-radius:12px;border:none;cursor:pointer;font-size:16px;background:rgba(255,255,255,0.1);color:#fff';
      btn.onclick = () => {
        if (o.ok) {
          msgEl!.style.color = '#aed581';
          msgEl!.innerHTML = L1.explain;
          if (ctx.isTouch()) ctx.speak('答对啦，塔高六十米');
          finishLevel('trip_l1', '测量成功！张老师竖起大拇指 👍');
        } else {
          wrong++;
          msgEl!.style.color = '#ff8a80';
          msgEl!.textContent = '林小天挠挠头：「好像不对呀，再算算？」';
          if (ctx.isTouch()) ctx.speak('再想一想');
        }
      };
      opts.appendChild(btn);
    });
    b.appendChild(opts);
    b.appendChild(hintBtn(L1.hint));
  }

  // 关卡 2：古诗断句（乱序点击复原）
  function renderL2() {
    const b = bodyEl!;
    const h = document.createElement('div');
    h.style.cssText = 'font-size:16px;font-weight:bold;color:#dce775;margin-bottom:4px';
    h.textContent = '关卡 2 · 古诗断句 📜';
    const intro = document.createElement('div');
    intro.style.cssText = 'font-size:13px;color:#c5e1a5;margin-bottom:8px';
    intro.textContent = POEM_TITLE + ' 的诗句被风吹乱了，按正确顺序点回来';
    b.append(h, intro);

    // 已拼好的部分
    const placedEl = document.createElement('div');
    placedEl.style.cssText = 'font-size:16px;color:#aed581;min-height:26px;margin-bottom:8px;letter-spacing:2px';
    b.appendChild(placedEl);

    // 打乱的诗句按钮（固定乱序，保证每次都不对）
    const shuffled = [POEM[2], POEM[0], POEM[3], POEM[1]];
    let next = 0;
    const opts = document.createElement('div');
    opts.style.cssText = 'display:flex;flex-direction:column;gap:8px';
    const updatePlaced = () => {
      placedEl.textContent = POEM.slice(0, next).map(p => p.line).join('　');
    };
    updatePlaced();
    shuffled.forEach(p => {
      const btn = document.createElement('button');
      btn.textContent = p.line;
      btn.style.cssText = 'padding:11px;border-radius:12px;border:none;cursor:pointer;font-size:16px;background:rgba(255,255,255,0.1);color:#fff';
      btn.onclick = () => {
        if (p === POEM[next]) {
          btn.disabled = true;
          btn.style.opacity = '0.35';
          btn.style.textDecoration = 'line-through';
          next++;
          updatePlaced();
          msgEl!.style.color = '#aed581';
          msgEl!.textContent = ['对啦！', '没错～', '接得好！'][next - 1] || '对啦！';
          if (ctx.isTouch()) ctx.speak('接得对');
          if (next === POEM.length) {
            msgEl!.innerHTML = '「' + POEM.map(p => p.line).join('，') + '。」<br>整首诗复原啦！这就是我们研学路上的风景呀 ✨';
            finishLevel('trip_l2', '古诗复原！苏雅开心地笑了 😊');
          }
        } else {
          wrong++;
          msgEl!.style.color = '#ff8a80';
          msgEl!.textContent = '苏雅摇摇头：「顺序好像反了哦」';
          if (ctx.isTouch()) ctx.speak('顺序不对哦');
        }
      };
      opts.appendChild(btn);
    });
    b.appendChild(opts);
    b.appendChild(hintBtn(POEM_HINT));
  }

  // 关卡 3：成果展板（板块顺序摆放，同黑板报玩法）
  function renderL3() {
    const b = bodyEl!;
    const h = document.createElement('div');
    h.style.cssText = 'font-size:16px;font-weight:bold;color:#dce775;margin-bottom:4px';
    h.textContent = '关卡 3 · 成果展板 🖼';
    const intro = document.createElement('div');
    intro.style.cssText = 'font-size:13px;color:#c5e1a5;margin-bottom:8px';
    intro.textContent = '把研学收获按「先数据、再发现、后问题、末感谢」摆上展板';
    b.append(h, intro);

    let next = 0;
    const opts = document.createElement('div');
    opts.style.cssText = 'display:flex;flex-direction:column;gap:8px';
    const render = () => {
      opts.innerHTML = '';
      BOARD.forEach((s, i) => {
        const btn = document.createElement('button');
        const done = i < next;
        btn.textContent = (i + 1) + '. ' + s.label;
        btn.style.cssText = 'width:100%;padding:12px;border-radius:12px;border:none;cursor:pointer;font-size:16px;'
          + (done ? 'background:rgba(129,199,132,0.25);color:#c8e6c9;opacity:0.6;cursor:default'
                  : 'background:rgba(255,255,255,0.1);color:#fff');
        btn.disabled = done;
        btn.onclick = () => {
          if (i === next) {
            msgEl!.style.color = '#aed581';
            msgEl!.textContent = s.desc;
            if (ctx.isTouch()) ctx.speak(s.label);
            next++;
            if (next === BOARD.length) {
              if (ctx.fire('trip_l3') && ctx.fire('trip_done')) {
                ctx.addCards(1);
                ctx.addKnowledge(6);
                msgEl!.innerHTML = '展板完成！研学小分队合影留念 📸<br>'
                  + '<span style="color:#ffd966">成果：成长卡牌 ×1 · 知识 +6</span>';
                ctx.speak('研学副本完成，获得一张成长卡牌');
              }
              render();
              b.appendChild(btnRow([
                { label: '收下成果 🌾', primary: true, onclick: () => close() },
              ]));
            } else render();
          } else {
            wrong++;
            msgEl!.style.color = '#ff8a80';
            msgEl!.textContent = '这个板块还不到时候摆哦，再想想 💭';
            if (ctx.isTouch()) ctx.speak('还不到这一步哦');
          }
        };
        opts.appendChild(btn);
      });
    };
    render();
    b.appendChild(opts);
  }

  // 完成一个关卡（发奖 + 进入下一关）
  function finishLevel(flag: string, praise: string) {
    if (ctx.fire(flag)) {
      if (flag === 'trip_l1') ctx.addSticker(1);
      else if (flag === 'trip_l2') ctx.addSticker(1);
      else ctx.addCards(1);
      ctx.addKnowledge(3);
    }
    const b = bodyEl!;
    // 已通关卡：禁用残留的答题按钮，防止重复作答
    b.querySelectorAll('button').forEach(btn => { btn.disabled = true; });
    b.appendChild(btnRow([
      {
        label: '进入下一关 ➡', primary: true,
        onclick: () => {
          if (level >= 3) { renderReview(); return; }
          level++;
          wrong = 0;
          msgEl!.textContent = praise;
          renderLevel();
        },
      },
    ]));
  }

  // 研学完成后的回顾页（可反复查看）
  function renderReview() {
    level = 4;
    const b = bodyEl!;
    b.innerHTML = '';
    msgEl!.textContent = '';
    const h = document.createElement('div');
    h.style.cssText = 'font-size:16px;font-weight:bold;color:#ffd966;margin-bottom:8px';
    h.textContent = '🌾 研学成果回顾';
    const list = document.createElement('div');
    list.style.cssText = 'font-size:14px;line-height:2;text-align:left;padding:0 10px';
    list.innerHTML =
      '<div>✅ <b>影长测量</b>：竹竿 2 米影长 3 米 → 塔影 90 米 → 塔高 <b>60 米</b></div>'
      + '<div>✅ <b>古诗断句</b>：' + POEM.map(p => p.line).join('，') + '。</div>'
      + '<div>✅ <b>成果展板</b>：量一量 · 说一说 · 问一问 · 谢一谢</div>'
      + '<div style="margin-top:6px;color:#c5e1a5">研学结束了，可「问一问」里的问题还没有答案——下次再来农场找周大爷吧！</div>';
    b.append(h, list);
    b.appendChild(btnRow([
      { label: '合上记录本 📖', primary: true, onclick: () => close() },
    ]));
  }

  function hintBtn(hint: string) {
    const btn = document.createElement('button');
    btn.textContent = '请教苏雅 💡';
    btn.style.cssText = 'margin-top:12px;padding:8px 20px;border-radius:10px;border:1px solid rgba(255,255,255,0.3);cursor:pointer;font-size:13px;background:rgba(255,255,255,0.12);color:#f1f8e9';
    btn.onclick = () => {
      msgEl!.style.color = '#a5d6ff';
      msgEl!.innerHTML = hint;
      if (ctx.isTouch()) ctx.speak('苏雅给了你一个提示');
    };
    return btn;
  }

  return {
    open, close,
    get active() { return active; },
    /** act3 未完成时给引导提示 */
    get available() { return ctx.getAct() === 'act3' && !ctx.has('trip_done'); },
  };
}
