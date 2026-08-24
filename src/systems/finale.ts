// systems/finale.ts —— 第四幕「闪光的夏天」舞台剧终局（GDD §4）
// 在校园西北侧的露天小舞台（礼堂前的草坪广场）触发，分 3 个子阶段：
//   子阶段 1 静态场景 —— 黑板报转化为舞台背景投影；打写练习积累的文字
//     转化为演出双语字幕（typing.practicedWords() 联动）；
//     苏雅钢琴伴奏由 suya_courage 旗标触发（未克服 → 幕后电子琴伴奏）；
//     社牛林小天领衔台前表演，主角担任舞台指挥。
//   子阶段 2 合唱 QTE —— 跟着节拍点亮歌词（firstDay 剥虾 QTE 同款）。
//   子阶段 3 全家福 —— 自动生成全班合影；永久解锁「成长回忆绘本」可翻阅。
// 旗标：finale_done。完成后舞台可反复演出 / 翻阅绘本。
// ┌─────────────── 家长修改指南 ───────────────┐
// │ 1. 换歌词/节拍：改 CHORUS_STEPS 数组；        │
// │ 2. 换绘本条目：改 MEMORIES 数组（flag 对应     │
//    story.ts 里各幕旗标，自动点亮收集页）。       │
// └─────────────────────────────────────────────┘

export interface FinaleContext {
  fire(flag: string): boolean;        // story.fire，首次返回 true
  has(flag: string): boolean;         // story.has
  getAct(): string;                   // 'act1' | ... | 'act4'
  /** 已累计打写的词数（typing.practicedWords()）→ 双语字幕素材量 */
  practicedWords(): number;
  /** 苏雅好感（>0 时台词更亲昵） */
  getSuyaFri(): number;
  /** 完成时发放的奖励（main 发小红花等） */
  onDone(): void;
  speak(text: string): void;
  isTouch(): boolean;
}

// 合唱 QTE 步骤（主题曲《闪光的夏天》副歌节拍）
const CHORUS_STEPS = [
  { label: '「闪光的夏天」', hint: '点 <b>唱</b>：「闪——光——的——夏天！」' },
  { label: '「我们长大了」', hint: '点 <b>唱</b>：「我——们——长——大——了！」' },
  { label: '「掌声响起来」', hint: '点 <b>挥手</b>，向台下挥手致意 👋' },
  { label: '「谢幕鞠躬」',   hint: '点 <b>鞠躬</b>，一起弯腰谢幕 🎬' },
];

// 成长回忆绘本条目（flag 达成即点亮；绘本永久可翻阅）
const MEMORIES: { flag: string; icon: string; title: string; text: string }[] = [
  { flag: 'act1_signature', icon: '📝', title: '开学报到', text: '你在签名卡上写下名字，成为一名小学生' },
  { flag: 'act1_shrimp',    icon: '🍤', title: '第一次剥虾', text: '食堂里自己动手剥的虾，最香！' },
  { flag: 'act1_locker',    icon: '🗄', title: '我的储物柜', text: '书包、水壶、外套，都有了自己的家' },
  { flag: 'act2_blackboard', icon: '🖍', title: '黑板报小主编', text: '定主题、写稿子、排版面——教室后墙的风景线' },
  { flag: 'suya_courage',   icon: '🎹', title: '苏雅的勇气', text: '你陪她练琴，她终于敢上台弹给所有人听' },
  { flag: 'trip_done',      icon: '🌾', title: '农场研学', text: '影长测塔、古诗断句、成果展板——田野也是课堂' },
  { flag: 'typing_words_5', icon: '💻', title: '打写小能手', text: '在电脑房敲会了一个又一个拼音词' },
  { flag: 'finale_done',    icon: '🌟', title: '闪光的夏天', text: '舞台亮起，全班合唱，这是属于你们的夏天' },
];

export function createFinale(ctx: FinaleContext) {
  let active = false;
  let stepIdx = 0;
  let misses = 0;

  let panel: HTMLDivElement | null = null;
  let bodyEl: HTMLDivElement | null = null;

  function build() {
    if (panel) return;
    panel = document.createElement('div');
    panel.id = 'finale-panel';
    panel.style.cssText = [
      'position:fixed', 'left:50%', 'top:50%', 'transform:translate(-50%,-50%)',
      'z-index:46', 'background:rgba(30,22,40,0.97)', 'color:#f6efff',
      'padding:24px 28px', 'border-radius:18px', 'width:560px', 'max-width:94vw',
      'max-height:86vh', 'overflow-y:auto',
      'box-shadow:0 12px 48px rgba(0,0,0,0.65)', 'border:3px solid rgba(206,147,216,0.5)',
      'text-align:center', 'font-size:14px',
    ].join(';');
    const title = document.createElement('div');
    title.style.cssText = 'font-size:20px;font-weight:bold;color:#e1bee7;margin-bottom:2px';
    title.textContent = '🌟 舞台剧 ·《闪光的夏天》';
    const sub = document.createElement('div');
    sub.style.cssText = 'font-size:12px;color:#b39ddb;margin-bottom:12px';
    sub.textContent = '期末汇演 · 全班总动员';
    bodyEl = document.createElement('div');
    panel.append(title, sub, bodyEl);
    document.body.appendChild(panel);
  }

  function open() {
    build();
    active = true;
    stepIdx = 0; misses = 0;
    panel!.style.display = 'block';
    if (document.pointerLockElement) document.exitPointerLock();
    if (ctx.has('finale_done')) renderBook();     // 已完成 → 直接翻绘本（永久可看）
    else renderScene();
  }

  function close() {
    if (!active) return;
    active = false;
    if (panel) panel.style.display = 'none';
  }

  function btnRow(defs: { label: string; onclick: () => void; primary?: boolean }[]) {
    const row = document.createElement('div');
    row.style.cssText = 'margin-top:14px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap';
    defs.forEach(d => {
      const b = document.createElement('button');
      b.textContent = d.label;
      b.style.cssText = [
        'padding:9px 24px', 'border-radius:10px', 'border:none', 'cursor:pointer', 'font-size:14px',
        d.primary ? 'background:#ab47bc;color:#fff;font-weight:bold'
                  : 'background:rgba(255,255,255,0.14);color:#f6efff',
      ].join(';');
      b.onclick = d.onclick;
      row.appendChild(b);
    });
    return row;
  }

  // ---- 子阶段 1：静态场景（开幕准备） ---------------------------------------
  // 联动素材：黑板报（背景投影）· 打写词（双语字幕）· 苏雅（钢琴伴奏）
  function renderScene() {
    const b = bodyEl!;
    b.innerHTML = '';

    const p = document.createElement('div');
    p.style.cssText = 'font-size:14px;line-height:2;text-align:left;padding:0 12px';

    // ① 黑板报 → 背景投影
    const bb = ctx.has('act2_blackboard');
    // ② 打写词 → 双语字幕素材
    const words = ctx.practicedWords();
    // ③ 苏雅伴奏（怯场支线结局）
    const piano = ctx.has('suya_courage');

    p.innerHTML =
      '<div style="text-align:center;font-size:15px;color:#e1bee7;margin-bottom:8px">幕布缓缓拉开 ——</div>'
      + '<div>🎬 <b>舞台背景投影</b>：'
      + (bb ? '你编排的那期<b>黑板报</b>被放大投在幕布上，成了全场的舞台背景 ✨'
            : '幕布上投射出夏天的向日葵田野（黑板报缺席，用了备用背景）')
      + '</div>'
      + '<div>💬 <b>双语字幕</b>：电脑房打写练习积累的 <b>' + words + '</b> 个词，'
      + (words >= 5
          ? '被做成演出字幕——「夏天 summer · 友谊 friendship · 成长 growth」在大屏上逐句亮起'
          : '还攒得不多，字幕只亮了几句（多去电脑房练习，字幕会更漂亮哦）')
      + '</div>'
      + '<div>🎹 <b>钢琴伴奏</b>：'
      + (piano
          ? '<b>苏雅</b>坐在三角钢琴前，深吸一口气，指尖落下第一个音——她做到了！'
            + (ctx.getSuyaFri() > 0 ? ' 她朝台下的你眨了眨眼。' : '')
          : '苏雅没能上场，幕后放起了电子琴伴奏录音——也许有一天她会坐上那架琴')
      + '</div>'
      + '<div>🎤 <b>台前</b>：社牛<b>林小天</b>领衔主演，你担任<b>舞台指挥</b>，全班同学各就各位</div>'
      + '<div style="text-align:center;color:#b39ddb;margin-top:8px">「闪——光——的——夏——天——」大合唱，开始了！</div>';
    b.appendChild(p);

    b.appendChild(btnRow([
      { label: '开始大合唱 🎶', primary: true, onclick: renderChorus },
      { label: '先去后台待会儿 🚪', onclick: () => close() },
    ]));
    ctx.speak(bb && piano ? '舞台剧开幕，黑板报投影和苏雅的钢琴都就位了' : '舞台剧开幕');
  }

  // ---- 子阶段 2：合唱 QTE（firstDay 剥虾同款） -------------------------------
  function renderChorus() {
    const b = bodyEl!;
    b.innerHTML = '';
    const step = CHORUS_STEPS[stepIdx];
    const h = document.createElement('div');
    h.style.cssText = 'font-size:16px;font-weight:bold;color:#ce93d8;margin-bottom:6px';
    h.textContent = '🎵 全班大合唱（' + (stepIdx + 1) + ' / ' + CHORUS_STEPS.length + '）';
    const hint = document.createElement('div');
    hint.style.cssText = 'font-size:16px;margin:12px 0';
    hint.innerHTML = step.hint;
    b.append(h, hint);

    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:12px;justify-content:center';
    const mk = (label: string, r: 'ok' | 'bad') => {
      const btn = document.createElement('button');
      btn.textContent = label;
      btn.dataset.r = r;
      btn.style.cssText = 'font-size:15px;padding:10px 30px;border-radius:999px;border:none;cursor:pointer;'
        + (r === 'ok' ? 'background:#7e57c2;color:#fff;font-weight:bold' : 'background:#8d8d99;color:#fff');
      btn.onclick = () => {
        if (r === 'bad') misses++;
        stepIdx++;
        if (stepIdx < CHORUS_STEPS.length) { renderChorus(); return; }
        renderPhoto();
      };
      return btn;
    };
    const okLabel = stepIdx === CHORUS_STEPS.length - 1 ? '鞠躬' : (stepIdx === 2 ? '挥手' : '唱');
    row.append(mk(okLabel, 'ok'), mk('慢半拍', 'bad'));
    b.appendChild(row);
  }

  // ---- 子阶段 3：全家福 + 回忆绘本 ------------------------------------------
  function renderPhoto() {
    const b = bodyEl!;
    b.innerHTML = '';
    const grade = misses === 0 ? 'perfect' : misses <= 1 ? 'good' : 'ok';
    const label = grade === 'perfect' ? '合唱整齐又响亮，掌声雷动！🎉'
      : grade === 'good' ? '唱得很好，有几个小音差点跑调 😄' : '唱完啦，气氛最重要！';

    const h = document.createElement('div');
    h.style.cssText = 'font-size:17px;font-weight:bold;color:#ffd966;margin-bottom:8px';
    h.textContent = '📸 咔嚓 —— 全班「全家福」';
    const photo = document.createElement('div');
    photo.style.cssText = [
      'margin:10px auto', 'width:88%', 'padding:18px 10px', 'border-radius:14px',
      'background:linear-gradient(160deg,#7e57c2,#5c6bc0 60%,#26c6da)',
      'color:#fff', 'font-size:20px', 'letter-spacing:3px',
      'box-shadow:0 6px 24px rgba(126,87,194,0.5)',
    ].join(';');
    // 合影（emoji 站位排布：老师 + 同学两排 + 主角居中）
    photo.innerHTML =
      '<div style="font-size:26px;line-height:1.6">👩‍🏫 张老师　👨‍🌾 周大爷</div>'
      + '<div style="font-size:30px;line-height:1.6">👧👦👧👦👧👦</div>'
      + '<div style="font-size:34px;line-height:1.6">🎹 苏雅　🎤 林小天　🌟 你</div>'
      + '<div style="font-size:13px;letter-spacing:1px;margin-top:8px;color:#f3e5f5">《闪光的夏天》· 一年级期末汇演 · 全体合影</div>';
    const cap = document.createElement('div');
    cap.style.cssText = 'font-size:14px;line-height:1.9';
    cap.innerHTML = label + '<br><span style="color:#e1bee7">这张合影被贴进教室后墙，成为永久的纪念。</span>';
    b.append(h, photo, cap);

    const first = ctx.fire('finale_done');
    if (first) {
      ctx.onDone();
      ctx.speak('演出圆满成功，全家福已收进成长回忆绘本');
    }
    b.appendChild(btnRow([
      { label: '翻开成长回忆绘本 📖', primary: true, onclick: renderBook },
    ]));
  }

  // ---- 成长回忆绘本（永久可翻阅） -------------------------------------------
  function renderBook() {
    const b = bodyEl!;
    b.innerHTML = '';
    const h = document.createElement('div');
    h.style.cssText = 'font-size:17px;font-weight:bold;color:#e1bee7;margin-bottom:4px';
    h.textContent = '📖 成长回忆绘本（永久收藏）';
    const sub = document.createElement('div');
    sub.style.cssText = 'font-size:12px;color:#b39ddb;margin-bottom:10px';
    const got = MEMORIES.filter(m => ctx.has(m.flag)).length;
    sub.textContent = '已点亮 ' + got + ' / ' + MEMORIES.length + ' 页';
    b.append(h, sub);

    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px';
    MEMORIES.forEach(m => {
      const on = ctx.has(m.flag);
      const cell = document.createElement('div');
      cell.style.cssText = [
        'padding:10px', 'border-radius:12px', 'text-align:left',
        'font-size:12px', 'line-height:1.6',
        on ? 'background:rgba(206,147,216,0.2);border:1px solid rgba(206,147,216,0.45)'
           : 'background:rgba(255,255,255,0.06);border:1px dashed rgba(255,255,255,0.2);opacity:0.55',
      ].join(';');
      cell.innerHTML = '<div style="font-size:14px">' + (on ? m.icon : '❔')
        + ' <b>' + (on ? m.title : '？？？') + '</b></div>'
        + '<div>' + (on ? m.text : '还未点亮——继续冒险吧') + '</div>';
      grid.appendChild(cell);
    });
    b.appendChild(grid);
    b.appendChild(btnRow([
      { label: '合上绘本 📕', primary: true, onclick: () => close() },
    ]));
  }

  return {
    open, close,
    get active() { return active; },
    /** 是否已看过绘本（完成终局） */
    get done() { return ctx.has('finale_done'); },
    /** act4 未完成时给引导提示 */
    get available() { return ctx.getAct() === 'act4' && !ctx.has('finale_done'); },
  };
}
