// ui/hud.ts —— HUD 更新（时段/时钟/属性条/资源/篮球计分/快进指示/大课间倒计时）
// 从 main.ts 抽取的纯 DOM 更新函数；数据全部通过 getter 注入（闭包惰性求值）。

export interface HudContext {
  stats: { grades: number; energy: number; mood: number; knowledge: number };
  res: { flowers: number; stickers: number; cards: number };
  getPeriod(): { name: string };
  getDayTime(): number;
  getDayCount(): number;
  getHour(): number;                       // daycycle.hourNow(dayTime)
  getFastForward(): boolean;
  getBigBreak(): { active: boolean; left: number };
  getBball(): { active: boolean; score: number };
  getActTitle(): string;                   // actOf(dayCount).title
  getWeek(): number;                       // weekOf(dayCount)
}

export function createHud(ctx: HudContext) {
  const periodEl = document.getElementById('period')!;
  const clockEl = document.getElementById('clock')!;
  const dayEl = document.getElementById('day')!;
  const gradesBar = document.getElementById('st-grades')!;
  const energyBar = document.getElementById('st-energy')!;
  const moodBar = document.getElementById('st-mood')!;
  const knowBar = document.getElementById('st-know')!;
  const vGrades = document.getElementById('v-grades') as HTMLElement;
  const vEnergy = document.getElementById('v-energy') as HTMLElement;
  const vMood = document.getElementById('v-mood') as HTMLElement;
  const vKnow = document.getElementById('v-know') as HTMLElement;
  const bballEl = document.getElementById('bball')!;
  const bballScoreEl = document.getElementById('bball-score') as HTMLElement;
  const resFlowersEl = document.getElementById('res-flowers') as HTMLElement | null;
  const resStickersEl = document.getElementById('res-stickers') as HTMLElement | null;
  const resCardsEl = document.getElementById('res-cards') as HTMLElement | null;
  const ffIndEl = document.getElementById('ff-ind');
  const nodeTimerEl = document.getElementById('node-timer') as HTMLElement | null;

  function updateFFUI() {
    if (ffIndEl) ffIndEl.style.display = ctx.getFastForward() ? 'block' : 'none';
  }
  // 大课间倒计时（mm:ss），最后 60 秒变红提醒
  function updateNodeTimerUI() {
    const br = ctx.getBigBreak();
    if (!nodeTimerEl || !br.active) return;
    const s = Math.max(0, Math.ceil(br.left));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    nodeTimerEl.querySelector('b').textContent = mm + ':' + ss;
    nodeTimerEl.style.background = s <= 60 ? 'rgba(239,68,68,0.95)' : 'rgba(64,158,255,0.92)';
  }

  function updateStateUI() {
    periodEl.textContent = ctx.getPeriod().name;
    const h = ctx.getHour();
    const hh = String(Math.floor(h)).padStart(2, '0');
    const mm = String(Math.floor((h % 1) * 60)).padStart(2, '0');
    clockEl.textContent = hh + ':' + mm;
    // 剧情幕（GDD 四幕：周数推进）
    dayEl.textContent = '第' + ctx.getDayCount() + '天 · 第' + ctx.getWeek() + '周「' + ctx.getActTitle() + '」';
    updateFFUI();
  }
  function updateStatsUI() {
    const s = ctx.stats;
    gradesBar.style.width = s.grades + '%';
    energyBar.style.width = s.energy + '%';
    moodBar.style.width = s.mood + '%';
    knowBar.style.width = s.knowledge + '%';
    vGrades.textContent = String(Math.round(s.grades));
    vEnergy.textContent = String(Math.round(s.energy));
    vMood.textContent = String(Math.round(s.mood));
    vKnow.textContent = String(Math.round(s.knowledge));
    // 资源经济 HUD（GDD：小红花/赞赏贴纸/成长卡牌）
    if (resFlowersEl) {
      resFlowersEl.textContent = String(ctx.res.flowers);
      resStickersEl.textContent = String(ctx.res.stickers);
      resCardsEl.textContent = String(ctx.res.cards);
    }
  }
  function updateBballHUD() {
    const b = ctx.getBball();
    bballEl.style.display = b.active ? 'block' : 'none';
    bballScoreEl.textContent = String(b.score);
  }

  return { updateStateUI, updateStatsUI, updateBballHUD, updateFFUI, updateNodeTimerUI };
}
