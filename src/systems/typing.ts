// systems/typing.ts —— 电脑房打写小游戏（GDD §4 / 阶段4）
// 实验楼电脑房：屏幕上给出拼音（如 "xia tian"），玩家点选字母键盘
// 依次敲出对应字母（触屏点选为主，桌面端也可直接按键盘）。
// 一轮 5 个词：全对 → 成长卡牌 ×1（资源经济 cards）；错 1 次以内 → 贴纸。
// 打写过的词积累进 typing_words 旗标（数量），第四幕舞台剧双语字幕
// 会用上这些练习词（GDD：打写练习积累的文字转化为演出双语字幕）。
// ┌─────────────── 家长修改指南 ───────────────┐
// │ 换词表：改 WORDS 数组（w=拼音不含空格,       │
//    zh=汉字, en=英文）。词即第四幕字幕素材。     │
// └────────────────────────────────────────────┘

export interface TypingContext {
  fire(flag: string): boolean;
  has(flag: string): boolean;
  addCards(n: number): void;         // 成长卡牌
  addSticker(n: number): void;       // 赞赏贴纸
  addKnowledge(n: number): void;     // 知识
  speak(text: string): void;
  isTouch(): boolean;
}

interface Word { w: string; zh: string; en: string; }

// 一年级常见字词 + 夏天主题（第四幕主题曲《闪光的夏天》的歌词素材）
const WORDS: Word[] = [
  { w: 'xiatian', zh: '夏天', en: 'summer' },
  { w: 'xiaotian', zh: '小天', en: 'Xiaotian' },
  { w: 'suya', zh: '苏雅', en: 'Suya' },
  { w: 'laoshi', zh: '老师', en: 'teacher' },
  { w: 'tongxue', zh: '同学', en: 'classmate' },
  { w: 'youyi', zh: '友谊', en: 'friendship' },
  { w: 'gequ', zh: '歌曲', en: 'song' },
  { w: 'wutai', zh: '舞台', en: 'stage' },
  { w: 'zhangsheng', zh: '掌声', en: 'applause' },
  { w: 'shengyin', zh: '声音', en: 'voice' },
  { w: 'guang', zh: '光', en: 'light' },
  { w: 'chengzhang', zh: '成长', en: 'growth' },
];

// 字母键盘布局（QWERTY，点选打写）
const KEY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

export function createTyping(ctx: TypingContext) {
  let active = false;
  let round: Word[] = [];         // 本轮 5 词
  let wIdx = 0;                   // 当前词
  let cIdx = 0;                   // 当前词已敲对的前缀长度
  let wrong = 0;                  // 本轮总错按次数
  let finished = false;

  let panel: HTMLDivElement | null = null;
  let targetEl: HTMLDivElement | null = null;   // 拼音/汉字显示
  let typedEl: HTMLDivElement | null = null;    // 已敲字母回显
  let msgEl: HTMLDivElement | null = null;
  let keysEl: HTMLDivElement | null = null;

  function build() {
    if (panel) return;
    panel = document.createElement('div');
    panel.id = 'typing-panel';
    panel.style.cssText = [
      'position:fixed', 'left:50%', 'top:50%', 'transform:translate(-50%,-50%)',
      'z-index:44', 'background:rgba(20,26,38,0.97)', 'color:#eef3f8',
      'padding:22px 26px', 'border-radius:18px', 'width:520px', 'max-width:94vw',
      'box-shadow:0 12px 48px rgba(0,0,0,0.6)', 'border:3px solid rgba(79,195,247,0.5)',
      'text-align:center', 'font-size:14px',
    ].join(';');
    const title = document.createElement('div');
    title.style.cssText = 'font-size:19px;font-weight:bold;color:#81d4fa;margin-bottom:4px';
    title.textContent = '💻 电脑房 · 拼音打写练习';
    const sub = document.createElement('div');
    sub.style.cssText = 'font-size:12px;color:#90a4ae;margin-bottom:12px';
    sub.textContent = '看拼音，依次点字母键敲出来（桌面也可直接按键盘）';
    panel.append(title, sub);

    targetEl = document.createElement('div');
    targetEl.style.cssText = 'font-size:26px;font-weight:bold;letter-spacing:4px;color:#4fc3f7;margin-bottom:4px';
    panel.appendChild(targetEl);
    typedEl = document.createElement('div');
    typedEl.style.cssText = 'font-size:15px;color:#b0bec5;min-height:22px;margin-bottom:6px';
    panel.appendChild(typedEl);
    msgEl = document.createElement('div');
    msgEl.style.cssText = 'font-size:14px;min-height:20px;margin-bottom:10px';
    panel.appendChild(msgEl);

    keysEl = document.createElement('div');
    keysEl.style.cssText = 'display:flex;flex-direction:column;gap:6px;align-items:center';
    KEY_ROWS.forEach(row => {
      const r = document.createElement('div');
      r.style.cssText = 'display:flex;gap:6px;justify-content:center';
      for (const ch of row) {
        const k = document.createElement('button');
        k.textContent = ch;
        k.dataset.k = ch;
        k.style.cssText = [
          'width:40px', 'height:40px', 'border-radius:9px', 'border:none', 'cursor:pointer',
          'font-size:17px', 'font-weight:bold', 'text-transform:uppercase',
          'background:rgba(255,255,255,0.12)', 'color:#fff',
          'touch-action:manipulation',
        ].join(';');
        k.onclick = () => press(ch);
        r.appendChild(k);
      }
      keysEl!.appendChild(r);
    });
    panel.appendChild(keysEl);

    const closeBtn = document.createElement('button');
    closeBtn.textContent = '先下课 🚪';
    closeBtn.style.cssText = 'margin-top:12px;padding:8px 22px;border-radius:10px;border:none;cursor:pointer;font-size:13px;background:rgba(255,255,255,0.15);color:#fff';
    closeBtn.onclick = () => close();
    panel.appendChild(closeBtn);
    document.body.appendChild(panel);
  }

  function pickRound() {
    // 从词表随机抽 5 个（不重复）
    const pool = WORDS.slice();
    round = [];
    while (round.length < 5 && pool.length) {
      round.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    }
    wIdx = 0; cIdx = 0; wrong = 0; finished = false;
  }

  function renderWord() {
    if (wIdx >= round.length) { finishRound(); return; }
    const wd = round[wIdx];
    // 全拼展示：已敲对的部分亮色，剩余部分暗色（玩家照着敲）
    targetEl!.innerHTML = '<span style="color:#4fc3f7">' + wd.w.slice(0, cIdx) + '</span>'
      + '<span style="color:#78909c">' + wd.w.slice(cIdx) + '</span>'
      + ' <span style="font-size:18px;color:#b0bec5">' + wd.zh + '</span>';
    typedEl!.textContent = cIdx > 0 ? '已敲：' + wd.w.slice(0, cIdx) : '';
    msgEl!.textContent = '第 ' + (wIdx + 1) + ' / ' + round.length + ' 个词';
    msgEl!.style.color = '#90a4ae';
    highlightNext();
  }

  function highlightNext() {
    if (!keysEl) return;
    const wd = round[wIdx];
    keysEl.querySelectorAll('button').forEach(b => {
      (b as HTMLButtonElement).style.background = 'rgba(255,255,255,0.12)';
    });
    if (wd && cIdx < wd.w.length) {
      const k = keysEl.querySelector('[data-k="' + wd.w[cIdx] + '"]');
      if (k) (k as HTMLButtonElement).style.background = 'rgba(79,195,247,0.55)';
    }
  }

  function press(ch: string) {
    if (!active || finished) return;
    const wd = round[wIdx];
    if (!wd || cIdx >= wd.w.length) return;
    if (ch === wd.w[cIdx]) {
      cIdx++;
      if (cIdx === wd.w.length) {
        msgEl!.style.color = '#81d4fa';
        msgEl!.textContent = '✔ ' + wd.zh + ' ' + wd.en + ' 打对啦！';
        if (ctx.isTouch()) ctx.speak(wd.zh + ' 打对啦');
        wIdx++; cIdx = 0;
        setTimeout(renderWord, 500);
        return;
      }
      renderWord();
    } else {
      wrong++;
      msgEl!.style.color = '#ff8a80';
      msgEl!.textContent = '再看看高亮的那个键哦 💡';
      highlightNext();
    }
  }

  function finishRound() {
    finished = true;
    targetEl!.textContent = '🎉';
    typedEl!.textContent = '';
    const perfect = wrong === 0;
    // 累计打写词数旗标（供第四幕字幕联动）：在本轮之前累计数上 +5 取档
    ctx.fire('typing_words_' + Math.min(practicedWords() + round.length, 100));
    if (perfect) {
      ctx.addCards(1);
      ctx.addKnowledge(4);
      msgEl!.innerHTML = '<span style="color:#ffd966">五个词全对！获得一张成长卡牌 🃏</span>'
        + '<div style="font-size:12px;color:#90a4ae;margin-top:4px">你练习过的词，期末舞台剧的字幕会用上它们哦</div>';
      ctx.speak('全对，获得一张成长卡牌');
    } else if (wrong <= 2) {
      ctx.addSticker(1);
      ctx.addKnowledge(3);
      msgEl!.innerHTML = '<span style="color:#a5d6a7">打完了！老师奖励一张赞赏贴纸 ⭐（错了 ' + wrong + ' 次）</span>';
      ctx.speak('打写完成，获得一张贴纸');
    } else {
      ctx.addKnowledge(2);
      msgEl!.innerHTML = '<span style="color:#90a4ae">打完了，多练几次会更熟练！（错了 ' + wrong + ' 次）</span>';
      ctx.speak('打写完成，继续加油');
    }
    const againBtn = document.createElement('button');
    againBtn.textContent = '再来一轮 🔁';
    againBtn.style.cssText = 'margin-top:10px;padding:9px 26px;border-radius:10px;border:none;cursor:pointer;font-size:14px;background:#29b6f6;color:#fff';
    againBtn.onclick = () => { pickRound(); renderWord(); };
    msgEl!.appendChild(document.createElement('br'));
    msgEl!.appendChild(againBtn);
  }

  function open() {
    build();
    active = true;
    pickRound();
    renderWord();
    panel!.style.display = 'block';
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function close() {
    if (!active) return;
    active = false;
    if (panel) panel.style.display = 'none';
  }

  /** 桌面键盘输入（main 的 keydown 转发字母） */
  function typeKey(e: KeyboardEvent) {
    if (!active || finished) return;
    const k = e.key.toLowerCase();
    if (k.length === 1 && k >= 'a' && k <= 'z') { e.preventDefault(); press(k); }
  }

  /** 已累计打写的词数（读 typing_words_* 旗标档位） */
  function practicedWords(): number {
    // 档位旗标 typing_words_5 / 10 / 15... 取最大达成档
    let n = 0;
    for (let i = 5; i <= 100; i += 5) if (ctx.has('typing_words_' + i)) n = i;
    return n;
  }

  return {
    open, close, typeKey, practicedWords,
    get active() { return active; },
  };
}
