// systems/reading.ts —— 阅读卡牌收集（GDD 资源经济"成长卡牌" / 阶段4）
// 图书馆翻阅书籍 → 读后小问题 → 答对获得该书专属"阅读卡牌"（收集图鉴）。
// 苏雅是"分级阅读领跑者"：和她聊过天（好感>0）后解锁她推荐的进阶书单。
// 收集进度进 story 旗标（readcard_<书名key>），卡面在卡牌图鉴面板展示；
// 阶段5 回忆绘本会引用收集到的卡牌。
// ┌─────────────── 家长修改指南 ───────────────┐
// │ 换书/换题：改 BOOKS 数组（key 必须唯一，       │
//    q=问题，opts 里 good:true 是答对项）。        │
// └────────────────────────────────────────────┘

export interface ReadingContext {
  fire(flag: string): boolean;
  has(flag: string): boolean;
  getSuyaFri(): number;              // 苏雅好感（>0 解锁进阶书单）
  addCards(n: number): void;         // 成长卡牌计数
  addKnowledge(n: number): void;
  speak(text: string): void;
  isTouch(): boolean;
}

interface BookCard {
  key: string;           // 旗标 readcard_<key>
  title: string;         // 书名
  emoji: string;         // 卡面图标
  color: string;         // 卡面主色
  line: string;          // 卡面寄语（图鉴里显示）
  q: string;             // 读后问题
  opts: Array<{ text: string; good: boolean }>;
  advanced?: boolean;    // 进阶书单（苏雅推荐，需好感>0）
}

const BOOKS: BookCard[] = [
  {
    key: 'light', title: '《点亮心灯》', emoji: '🏮', color: '#ffb74d',
    line: '一盏小小的灯，也能照亮回家的路。',
    q: '读完这本书，"心灯"指的是什么？',
    opts: [
      { text: '心里那盏不肯熄灭的希望', good: true },
      { text: '教室屋顶那盏日光灯', good: false },
    ],
  },
  {
    key: 'summer', title: '《闪光的夏天》', emoji: '☀️', color: '#4fc3f7',
    line: '夏天会结束，但闪光的日子会留下来。',
    q: '夏天最容易让人记住的是什么？',
    opts: [
      { text: '和小伙伴一起度过的时光', good: true },
      { text: '天气有多热', good: false },
    ],
  },
  {
    key: 'seed', title: '《一粒种子的旅行》', emoji: '🌱', color: '#81c784',
    line: '每一粒种子，都记得自己要开的花。',
    q: '种子旅行靠的是什么？',
    opts: [
      { text: '风、水和小动物的帮忙', good: true },
      { text: '自己长出腿走路', good: false },
    ],
  },
  {
    key: 'goose', title: '《咏鹅绘本》', emoji: '🦢', color: '#b39ddb',
    line: '"白毛浮绿水，红掌拨清波。"',
    q: '"红掌拨清波"里的小鹅在做什么？',
    opts: [
      { text: '红色的脚掌划动清水', good: true },
      { text: '在岸上拍翅膀', good: false },
    ],
  },
  {
    key: 'star', title: '《星星住的地方》', emoji: '⭐', color: '#fff176',
    line: '抬头看星星的孩子，眼里也有光。',
    q: '晚上看到的星星其实是什么？',
    opts: [
      { text: '很远很远的大火球', good: true },
      { text: '天上挂着的小灯泡', good: false },
    ],
  },
  {
    key: 'bridge', title: '《大风桥的故事》', emoji: '🌉', color: '#4db6ac',
    line: '桥把两岸连起来，就像朋友把手牵起来。',
    q: '桥最重要的本领是什么？',
    opts: [
      { text: '让人们跨过河流', good: true },
      { text: '在河上挂广告牌', good: false },
    ],
  },
  // ---- 进阶书单（苏雅推荐：分级阅读领跑者）----
  {
    key: 'piano', title: '《琴键上的小星星》', emoji: '🎹', color: '#ce93d8',
    line: '琴声不响的时候，音乐还在心里。',
    q: '弹钢琴之前，最重要的是什么？',
    opts: [
      { text: '先在心里听见那首曲子', good: true },
      { text: '把琴键擦得亮亮的', good: false },
    ],
    advanced: true,
  },
  {
    key: 'dictionary', title: '《汉字小侦探》', emoji: '🔍', color: '#90a4ae',
    line: '每个汉字里，都藏着一个古老的故事。',
    q: '"休"字为什么是"人"靠着"木"？',
    opts: [
      { text: '一个人走累了在树边休息', good: true },
      { text: '人在树上睡觉打呼噜', good: false },
    ],
    advanced: true,
  },
  {
    key: 'orchestra', title: '《森林音乐会》', emoji: '🎻', color: '#a5d6a7',
    line: '一个人的声音很轻，大家的歌声很响。',
    q: '音乐会上"指挥"的作用是什么？',
    opts: [
      { text: '让大家的节奏合成一个', good: true },
      { text: '站在台上挥手让大家看他', good: false },
    ],
    advanced: true,
  },
];

export function createReading(ctx: ReadingContext) {
  let active = false;       // 读后问题面板
  let albumOpen = false;    // 卡牌图鉴面板
  let current: BookCard | null = null;

  let panel: HTMLDivElement | null = null;
  let msgEl: HTMLDivElement | null = null;
  let optsEl: HTMLDivElement | null = null;
  let album: HTMLDivElement | null = null;

  function build() {
    if (panel) return;
    panel = document.createElement('div');
    panel.id = 'reading-panel';
    panel.style.cssText = [
      'position:fixed', 'left:50%', 'top:50%', 'transform:translate(-50%,-50%)',
      'z-index:44', 'background:rgba(40,32,24,0.97)', 'color:#fbf5ec',
      'padding:24px 28px', 'border-radius:18px', 'width:460px', 'max-width:92vw',
      'box-shadow:0 12px 48px rgba(0,0,0,0.6)', 'border:3px solid rgba(255,183,77,0.5)',
      'text-align:center', 'font-size:14px',
    ].join(';');
    const title = document.createElement('div');
    title.style.cssText = 'font-size:19px;font-weight:bold;color:#ffcc80;margin-bottom:4px';
    title.textContent = '📚 读后小问题';
    panel.appendChild(title);
    msgEl = document.createElement('div');
    msgEl.style.cssText = 'font-size:15px;min-height:22px;margin-bottom:12px;line-height:1.6';
    panel.appendChild(msgEl);
    optsEl = document.createElement('div');
    optsEl.style.cssText = 'display:flex;flex-direction:column;gap:8px';
    panel.appendChild(optsEl);
    const closeBtn = document.createElement('button');
    closeBtn.textContent = '合上书 🚪';
    closeBtn.style.cssText = 'margin-top:12px;padding:9px 24px;border-radius:10px;border:none;cursor:pointer;font-size:14px;background:rgba(255,255,255,0.15);color:#fff';
    closeBtn.onclick = () => close();
    panel.appendChild(closeBtn);
    document.body.appendChild(panel);
  }

  /** 可收集的书（进阶书单需与苏雅聊过天） */
  function availableBooks(): BookCard[] {
    const suyaUnlocked = ctx.getSuyaFri() > 0;
    return BOOKS.filter(b => !b.advanced || suyaUnlocked);
  }

  /** 图书馆翻书入口：随机一本未收集的书出题 */
  function interact(): boolean {
    const pool = availableBooks().filter(b => !ctx.has('readcard_' + b.key));
    if (!pool.length) { openAlbum(); return true; }
    current = pool[Math.floor(Math.random() * pool.length)];
    ask();
    return true;
  }

  function ask() {
    build();
    active = true;
    msgEl!.innerHTML = '<div style="color:#ffcc80;margin-bottom:6px">刚读完 ' + current!.title + '</div>'
      + '<div>' + current!.q + '</div>';
    optsEl!.innerHTML = '';
    current!.opts.forEach(opt => {
      const b = document.createElement('button');
      b.textContent = opt.text;
      b.style.cssText = [
        'width:100%', 'padding:11px 14px', 'border-radius:12px', 'border:none',
        'font-size:15px', 'cursor:pointer',
        'background:rgba(255,255,255,0.1)', 'color:#fff',
      ].join(';');
      b.onclick = () => answer(opt.good);
      optsEl!.appendChild(b);
    });
    panel!.style.display = 'block';
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function answer(good: boolean) {
    if (!current) return;
    if (good && ctx.fire('readcard_' + current.key)) {
      ctx.addCards(1);
      ctx.addKnowledge(5);
      msgEl!.innerHTML = '<div style="color:#ffd966">答对啦！获得阅读卡牌 <b>' + current.emoji + ' ' + current.title + '</b> 🃏</div>'
        + '<div style="font-size:13px;color:#ffe0b2;margin-top:6px">「' + current.line + '」</div>';
      ctx.speak('答对了，获得一张阅读卡牌');
    } else if (good) {
      msgEl!.innerHTML = '<div style="color:#a5d6a7">答对啦！这张卡之前已经收好了 ✅</div>';
      ctx.speak('答对了');
    } else {
      msgEl!.innerHTML = '<div style="color:#ffab91">差一点点～再想想刚才读到的内容 💭</div>';
      ctx.speak('再想想');
    }
    optsEl!.innerHTML = '';
    const btn = document.createElement('button');
    btn.textContent = good ? '收进卡牌册 📒' : '换个答案 🤔';
    btn.style.cssText = 'margin-top:8px;padding:9px 26px;border-radius:10px;border:none;cursor:pointer;font-size:14px;background:#ffa726;color:#fff';
    btn.onclick = () => { if (good) close(); else ask(); };
    optsEl!.appendChild(btn);
  }

  // ---- 卡牌图鉴（收集册）----
  function buildAlbum() {
    if (album) return;
    album = document.createElement('div');
    album.id = 'cards-album';
    album.style.cssText = [
      'position:fixed', 'left:50%', 'top:50%', 'transform:translate(-50%,-50%)',
      'z-index:45', 'background:rgba(32,36,44,0.97)', 'color:#f0f4f8',
      'padding:22px 26px', 'border-radius:18px', 'width:560px', 'max-width:94vw',
      'max-height:82vh', 'overflow:auto',
      'box-shadow:0 12px 48px rgba(0,0,0,0.6)', 'border:3px solid rgba(255,213,79,0.5)',
      'text-align:center', 'font-size:14px',
    ].join(';');
    document.body.appendChild(album);
  }

  function openAlbum() {
    buildAlbum();
    albumOpen = true;
    const owned = availableBooks().filter(b => ctx.has('readcard_' + b.key));
    let html = '<div style="font-size:19px;font-weight:bold;color:#ffd54f;margin-bottom:4px">🃏 我的阅读卡牌册</div>'
      + '<div style="font-size:13px;color:#b0bec5;margin-bottom:14px">已收集 ' + owned.length + ' / ' + availableBooks().length + ' 张'
      + (ctx.getSuyaFri() > 0 ? '　· 🎀 苏雅推荐书单已解锁' : '　· 和苏雅聊聊，她会推荐进阶书单哦') + '</div>'
      + '<div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center">';
    for (const b of availableBooks()) {
      const has = ctx.has('readcard_' + b.key);
      html += '<div style="width:120px;padding:12px 6px;border-radius:12px;'
        + (has
          ? 'background:linear-gradient(160deg,' + b.color + '33,' + b.color + '11);border:2px solid ' + b.color
          : 'background:rgba(255,255,255,0.05);border:2px dashed rgba(255,255,255,0.2)')
        + '">'
        + '<div style="font-size:26px">' + (has ? b.emoji : '❓') + '</div>'
        + '<div style="font-size:12px;margin-top:4px;' + (has ? '' : 'color:#78909c') + '">' + (has ? b.title : '未收集') + '</div>'
        + (has ? '<div style="font-size:10px;color:#cfd8dc;margin-top:4px;line-height:1.4">' + b.line + '</div>' : '')
        + '</div>';
    }
    html += '</div><button id="album-close" style="margin-top:14px;padding:9px 26px;border-radius:10px;border:none;cursor:pointer;font-size:14px;background:#ffb300;color:#fff">合上卡牌册 📒</button>';
    album!.innerHTML = html;
    album!.style.display = 'block';
    album!.querySelector('#album-close')!.addEventListener('click', () => closeAlbum());
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function closeAlbum() {
    if (!albumOpen) return;
    albumOpen = false;
    if (album) album.style.display = 'none';
  }

  function close() {
    if (!active) return;
    active = false;
    current = null;
    if (panel) panel.style.display = 'none';
  }

  return {
    interact, openAlbum, closeAlbum, close,
    /** 是否集齐当前可收集的书（用于阶段5绘本联动判定） */
    get collected() { return availableBooks().filter(b => ctx.has('readcard_' + b.key)).length; },
    get total() { return availableBooks().length; },
    get active() { return active; },
    get albumActive() { return albumOpen; },
    get bookCount() { return BOOKS.length; },
  };
}
