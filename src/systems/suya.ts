// systems/suya.ts —— 苏雅怯场支线（GDD §3 第三幕前置 / 阶段3）
// 剧情：学霸苏雅钢琴弹得极好，却害怕上台。三段式支线：
//   1. 发现（act3 前任意时刻与苏雅聊天触发铺垫，好感 ≥ 20 解锁观察）
//   2. 陪伴练习（放学后去音乐教室听她弹琴，选择鼓励方式 → 好感/旗标）
//   3. 微型演出（鼓励成功 → suya_stage 勇气旗标，为第四幕舞台剧钢琴伴奏解锁）
// 旗标链：suya_noticed（发现）→ suya_practiced（陪练完成）→ suya_courage（克服怯场）
// 全部进 story.flags 存档。演出成功后苏雅在终局（阶段5）担任钢琴伴奏。

export interface SuyaContext {
  fire(flag: string): boolean;
  has(flag: string): boolean;
  getFri(): number;                 // 苏雅好感度
  addFri(v: number): void;          // 加好感（含 clamp）
  speak(text: string): void;
  isTouch(): boolean;
  awardSticker(n: number): void;    // 资源经济：赞赏贴纸（支线完成奖励）
}

// 支线阶段：0 未发现 / 1 已发现未陪练 / 2 已陪练待演出 / 3 已克服
type Stage = 0 | 1 | 2 | 3;

export const SUYA_STAGE_LABEL = ['还没发现', '发现怯场', '陪练完成', '克服怯场'];

export function createSuya(ctx: SuyaContext) {
  // stage 每次由 flags 推导（存档安全，无需额外同步）
  function stage(): Stage {
    if (ctx.has('suya_courage')) return 3;
    if (ctx.has('suya_practiced')) return 2;
    if (ctx.has('suya_noticed')) return 1;
    return 0;
  }

  // ---- 阶段 2 演出面板（复用 firstDay/blackboard 的动态 DOM 风格）----
  let panel: HTMLDivElement | null = null;
  let msgEl: HTMLDivElement | null = null;
  let doneEl: HTMLDivElement | null = null;
  let choiceEls: HTMLButtonElement[] = [];
  let active = false;
  let result = '';   // '' 未完成 / 'ok' 成功 / 'fail' 失败

  function build() {
    if (panel) return;
    panel = document.createElement('div');
    panel.id = 'suya-panel';
    panel.style.cssText = [
      'position:fixed', 'left:50%', 'top:50%', 'transform:translate(-50%,-50%)',
      'z-index:44', 'background:rgba(30,28,52,0.97)', 'color:#f3efff',
      'padding:24px 28px', 'border-radius:18px', 'width:460px', 'max-width:92vw',
      'box-shadow:0 12px 48px rgba(0,0,0,0.6)', 'border:3px solid rgba(186,147,216,0.5)',
      'text-align:center', 'font-size:14px',
    ].join(';');
    const title = document.createElement('div');
    title.style.cssText = 'font-size:20px;font-weight:bold;color:#d1c4e9;margin-bottom:4px';
    title.textContent = '🎹 苏雅的小小汇报演出';
    const sub = document.createElement('div');
    sub.style.cssText = 'font-size:13px;color:#c5b8e6;margin-bottom:14px';
    sub.textContent = '台下只有你一个观众。她说，弹给你听，就不那么怕了。';
    panel.append(title, sub);
    msgEl = document.createElement('div');
    msgEl.style.cssText = 'font-size:15px;min-height:22px;margin-bottom:12px;line-height:1.6';
    panel.appendChild(msgEl);
    doneEl = document.createElement('div');
    doneEl.style.cssText = 'display:none;font-size:16px;color:#ffd966;margin:12px 0 4px';
    panel.appendChild(doneEl);
    document.body.appendChild(panel);
  }

  function openPanel() {
    build();
    active = true;
    result = '';
    doneEl!.style.display = 'none';
    panel!.style.display = 'block';
    if (document.pointerLockElement) document.exitPointerLock();
    renderQuestion();
  }

  // 三道"打气"选择题：选最贴合苏雅性格（她怕的是人多，不是弹琴本身）
  const QUESTIONS: Array<{ q: string; opts: Array<{ text: string; good: boolean; fb: string }> }> = [
    {
      q: '苏雅坐在琴凳上，手指在发抖："我…我真的可以吗？"',
      opts: [
        { text: '"你练了那么久，每个音都在你手指上呢"', good: true, fb: '她深吸一口气，指尖轻轻落在琴键上。' },
        { text: '"别怕别怕，闭着眼睛乱弹也行！"', good: false, fb: '"乱弹…那、那不是辜负这首歌了吗…"她更紧张了。' },
      ],
    },
    {
      q: '第一个和弦响起来了，但有一个音弹错了。她停下来看你。',
      opts: [
        { text: '"这个音好听，就当是新版本吧！继续！"', good: true, fb: '她噗嗤笑了出来，肩膀放松了下来，重新把手放回琴键。' },
        { text: '"弹错了，我们从头再来一遍吧"', good: false, fb: '"对、对不起…我从头来…"她的手又开始发抖了。' },
      ],
    },
    {
      q: '一曲终了。她转过头，眼睛亮亮的："我弹完了吗？我真的弹完了吗？"',
      opts: [
        { text: '"弹完啦！我在台下给你鼓掌！👏"', good: true, fb: '她站起来朝你鞠了一躬——像真正的钢琴家那样。' },
        { text: '"还行吧，就是开头那个错音…"', good: false, fb: '她的眼神暗了一下，小声说"果然还是不行吗"。' },
      ],
    },
  ];
  let qIdx = 0;
  let goodCount = 0;

  function renderQuestion() {
    msgEl!.innerHTML = '';
    choiceEls.forEach(b => b.remove());
    choiceEls = [];
    if (qIdx >= QUESTIONS.length) { finish(); return; }
    const Q = QUESTIONS[qIdx];
    msgEl!.innerHTML = '<div style="margin-bottom:10px">' + Q.q + '</div>';
    Q.opts.forEach(opt => {
      const b = document.createElement('button');
      b.textContent = opt.text;
      b.style.cssText = [
        'display:block', 'width:100%', 'margin:6px 0', 'padding:11px 14px',
        'border-radius:12px', 'font-size:15px', 'cursor:pointer', 'border:none',
        'background:rgba(255,255,255,0.1)', 'color:#fff',
      ].join(';');
      b.onclick = () => {
        if (opt.good) { goodCount++; msgEl!.style.color = '#b39ddb'; }
        else msgEl!.style.color = '#ff8a80';
        msgEl!.innerHTML = '<div style="margin-bottom:10px;color:#e8e0f5">' + Q.q + '</div><div>' + opt.fb + '</div>';
        choiceEls.forEach(x => { x.disabled = true; x.style.opacity = '0.5'; });
        const next = document.createElement('button');
        next.textContent = '接着…';
        next.style.cssText = 'margin-top:10px;padding:9px 26px;border-radius:10px;border:none;cursor:pointer;font-size:14px;background:#7e57c2;color:#fff';
        next.onclick = () => { qIdx++; renderQuestion(); };
        msgEl!.appendChild(next);
        if (ctx.isTouch()) ctx.speak(opt.fb);
      };
      msgEl!.appendChild(b);
      choiceEls.push(b);
    });
  }

  function finish() {
    // ≥2 次正确鼓励 → 克服怯场；否则留在阶段 2，明天可以再来
    const ok = goodCount >= 2;
    result = ok ? 'ok' : 'fail';
    if (ok) {
      if (ctx.fire('suya_courage')) {
        ctx.addFri(15);
        ctx.awardSticker(1);   // 贴纸：勇敢成长的见证
      }
      doneEl!.style.display = 'block';
      doneEl!.textContent = '苏雅克服了怯场！她答应在期末展演上为全班弹琴伴奏 🎹✨';
      msgEl!.innerHTML = '<div style="color:#d1c4e9">从此以后，那个合上琴谱的姑娘，会大大方方地坐上任何舞台。</div>';
      ctx.speak('苏雅克服了怯场，太棒了');
    } else {
      doneEl!.style.display = 'block';
      doneEl!.textContent = '今天的效果不太好…没关系，明天放学再来陪她练一次吧 💜';
      msgEl!.innerHTML = '<div style="color:#c5b8e6">她轻轻合上琴盖："谢谢你陪我…明天，我再试试。"</div>';
      ctx.speak('明天再来陪苏雅练一次吧');
    }
    const closeBtn = document.createElement('button');
    closeBtn.textContent = '先回去 🚪';
    closeBtn.style.cssText = 'margin-top:12px;padding:9px 24px;border-radius:10px;border:none;cursor:pointer;font-size:14px;background:rgba(255,255,255,0.15);color:#fff';
    closeBtn.onclick = () => close();
    msgEl!.appendChild(closeBtn);
    choiceEls.push(closeBtn);
  }

  function close() {
    if (!active) return;
    active = false;
    if (panel) panel.style.display = 'none';
    qIdx = 0; goodCount = 0;
  }

  // ---- 陪练面板（阶段 1 → 2）----
  let practiceDone = false;
  function openPractice() {
    build();
    active = true;
    result = '';
    doneEl!.style.display = 'none';
    panel!.style.display = 'block';
    if (document.pointerLockElement) document.exitPointerLock();
    qIdx = 0; goodCount = 0;
    msgEl!.innerHTML = [
      '<div style="margin-bottom:10px">放学后的音乐教室，夕阳照在琴键上。<br>苏雅坐在钢琴前："只弹给你一个人听哦…"</div>',
      '<div style="color:#b39ddb;margin-bottom:6px">她完整地弹完了一首小星星变奏曲。</div>',
    ].join('');
    const listenBtn = document.createElement('button');
    listenBtn.textContent = '鼓掌！弹得太好了 👏';
    listenBtn.style.cssText = 'margin-top:8px;padding:10px 22px;border-radius:10px;border:none;cursor:pointer;font-size:14px;background:#7e57c2;color:#fff';
    listenBtn.onclick = () => {
      if (ctx.fire('suya_practiced')) ctx.addFri(8);
      practiceDone = true;
      doneEl!.style.display = 'block';
      doneEl!.textContent = '陪练完成！苏雅说，等她准备好了，想请你看一场"只有你一个观众"的小演出 🎹';
      msgEl!.innerHTML = '<div style="color:#d1c4e9">下次放学再来音乐教室，听听她的"小小汇报演出"吧。</div>';
      ctx.speak('陪苏雅练琴完成');
      listenBtn.remove();
      const closeBtn = document.createElement('button');
      closeBtn.textContent = '先回去 🚪';
      closeBtn.style.cssText = 'margin-top:10px;padding:9px 24px;border-radius:10px;border:none;cursor:pointer;font-size:14px;background:rgba(255,255,255,0.15);color:#fff';
      closeBtn.onclick = () => close();
      msgEl!.appendChild(closeBtn);
    };
    msgEl!.appendChild(listenBtn);
  }

  return {
    /** 发现怯场：苏雅好感 ≥ 20 且未发现时，与苏雅聊天自动触发 */
    notice() {
      if (stage() !== 0 || ctx.getFri() < 20) return false;
      ctx.fire('suya_noticed');
      return true;
    },
    /** 音乐教室互动入口：阶段 1 → 陪练；阶段 2 → 演出 */
    interact() {
      const s = stage();
      if (s === 1) openPractice();
      else if (s === 2) openPanel();
      // 阶段 0（未发现）与 3（已完成）无面板
    },
    close,
    stage,
    /** 音乐教室是否可互动（阶段 1/2 且放学后） */
    get available() { const s = stage(); return s === 1 || s === 2; },
    get active() { return active; },
    get finished() { return practiceDone; },
  };
}
