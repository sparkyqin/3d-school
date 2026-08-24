// systems/jobs.ts —— 小岗位竞选（GDD §4 第二幕：班级小主人 / 阶段4）
// 张老师发起班级小岗位竞选，玩家从三个岗位中选择一个"竞选"：
//   黑板美容师（自由涂鸦）/ 好人好事发现员（侦探视角）/ 午餐管理员（餐盘调配）
// 每个岗位是一次"小竞选"：回答一道竞选问题（贴合岗位理念即可当选），
// 当选 → story flag（job_blackboard / job_detective / job_lunch）+ 小红花 + 心情。
// 岗位是身份绑定（第二幕"习惯养成与身份绑定"）：仅可选一个，进存档；
// 后续玩法联动——黑板美容师额外加强黑板报奖励、发现员解锁校园观察、
// 管理员解锁食堂餐盘调配（本阶段先落旗标与奖励，联动逻辑在消费侧）。
// ┌─────────────── 家长修改指南 ───────────────┐
// │ 换岗位/改题：改 JOBS 数组（id/name/emoji/   │
//    slogan/question/opts），good:true 是当选项。│
// └────────────────────────────────────────────┘

export interface JobsContext {
  fire(flag: string): boolean;
  has(flag: string): boolean;
  getAct(): string;                 // 当前幕 id（act2+ 开放竞选）
  onReward(): void;                 // main 发小红花 + 心情
  speak(text: string): void;
  isTouch(): boolean;
}

interface JobOpt { text: string; good: boolean; fb: string; }
interface Job {
  id: 'blackboard' | 'detective' | 'lunch';
  flag: string;
  name: string;
  emoji: string;
  slogan: string;
  desc: string;
  question: string;
  opts: JobOpt[];
}

const JOBS: Job[] = [
  {
    id: 'blackboard', flag: 'job_blackboard', name: '黑板美容师', emoji: '🖍',
    slogan: '让教室后墙变成会说话的画布',
    desc: '负责黑板报的涂鸦和美化',
    question: '竞选黑板美容师：这期黑板报的主题是"夏天的声音"，你会先画什么？',
    opts: [
      { text: '先和同学商量版面，再动笔画大图案', good: true, fb: '张老师点头："懂得先规划版面，正是黑板美容师需要的细心。"' },
      { text: '拿到粉笔就开画，画满为止！', good: false, fb: '张老师笑了："热情很好，不过黑板报是要给大家看的，先商量会更棒。"' },
    ],
  },
  {
    id: 'detective', flag: 'job_detective', name: '好人好事发现员', emoji: '🔍',
    slogan: '用侦探的眼光发现身边的温暖',
    desc: '记录同学们做好事的瞬间',
    question: '竞选好人好事发现员：课间你看到有同学默默把倒了的扫帚扶起来，你会？',
    opts: [
      { text: '悄悄记在小本子上，广播时表扬他', good: true, fb: '张老师眼睛一亮："会观察又懂得保护别人的小心思，发现员非你莫属。"' },
      { text: '大声喊出来让全班都看着他', good: false, fb: '张老师想了想："表扬是好事，不过悄悄做好事的同学可能会害羞哦。"' },
    ],
  },
  {
    id: 'lunch', flag: 'job_lunch', name: '午餐管理员', emoji: '🍱',
    slogan: '让每一份午餐都吃得刚刚好',
    desc: '帮同学搭配午餐、整理餐盘',
    question: '竞选午餐管理员：有同学总是剩很多饭菜，你会怎么提醒他？',
    opts: [
      { text: '告诉他"吃多少打多少"，帮他先少打一点', good: true, fb: '张老师满意地点头："不浪费也不勉强，管理员要的就是这份分寸。"' },
      { text: '盯着他必须全部吃完才能走', good: false, fb: '张老师摆摆手："管得太严会让同学不敢来打饭啦，再想想？"' },
    ],
  },
];

export function createJobs(ctx: JobsContext) {
  let active = false;
  let current: Job | null = null;      // 正在竞选的岗位
  let answered = false;                // 本轮是否已作答

  let panel: HTMLDivElement | null = null;
  let listEl: HTMLDivElement | null = null;
  let msgEl: HTMLDivElement | null = null;

  function build() {
    if (panel) return;
    panel = document.createElement('div');
    panel.id = 'jobs-panel';
    panel.style.cssText = [
      'position:fixed', 'left:50%', 'top:50%', 'transform:translate(-50%,-50%)',
      'z-index:44', 'background:rgba(28,34,46,0.97)', 'color:#f0f4f8',
      'padding:24px 28px', 'border-radius:18px', 'width:480px', 'max-width:92vw',
      'box-shadow:0 12px 48px rgba(0,0,0,0.6)', 'border:3px solid rgba(129,199,132,0.5)',
      'text-align:center', 'font-size:14px',
    ].join(';');
    const title = document.createElement('div');
    title.style.cssText = 'font-size:20px;font-weight:bold;color:#a5d6a7;margin-bottom:4px';
    title.textContent = '📣 班级小岗位竞选';
    const sub = document.createElement('div');
    sub.style.cssText = 'font-size:13px;color:#b0bec5;margin-bottom:14px';
    sub.textContent = '张老师说："班级是我们共同的家，选一个你想担当的小岗位吧！"（只能选一个哦）';
    panel.append(title, sub);

    msgEl = document.createElement('div');
    msgEl.style.cssText = 'font-size:15px;min-height:22px;margin-bottom:12px;line-height:1.6';
    panel.appendChild(msgEl);

    listEl = document.createElement('div');
    listEl.style.cssText = 'display:flex;flex-direction:column;gap:8px';
    panel.appendChild(listEl);

    const closeBtn = document.createElement('button');
    closeBtn.textContent = '下次再说 🚪';
    closeBtn.style.cssText = 'margin-top:12px;padding:9px 24px;border-radius:10px;border:none;cursor:pointer;font-size:14px;background:rgba(255,255,255,0.15);color:#fff';
    closeBtn.onclick = () => close();
    panel.appendChild(closeBtn);
    document.body.appendChild(panel);
  }

  function myJob(): Job | null {
    return JOBS.find(j => ctx.has(j.flag)) || null;
  }

  function render() {
    if (!listEl) return;
    listEl.innerHTML = '';
    msgEl!.innerHTML = '';
    const mine = myJob();
    if (mine) {
      // 已当选：展示岗位身份卡
      msgEl!.innerHTML = '<div style="color:#ffd966;margin-bottom:6px">你的岗位：<b>' + mine.emoji + ' ' + mine.name + '</b></div>'
        + '<div style="color:#b0bec5">' + mine.slogan + '</div>';
      return;
    }
    JOBS.forEach(j => {
      const b = document.createElement('button');
      b.style.cssText = [
        'width:100%', 'padding:12px 14px', 'border-radius:12px', 'border:none',
        'font-size:15px', 'cursor:pointer', 'text-align:left',
        'background:rgba(255,255,255,0.1)', 'color:#fff',
      ].join(';');
      b.innerHTML = '<b>' + j.emoji + ' ' + j.name + '</b>　<span style="font-size:12px;color:#b0bec5">' + j.desc + '</span>';
      b.onclick = () => runElection(j);
      listEl!.appendChild(b);
    });
  }

  // 单岗位"竞选"：一道贴合岗位理念的问题
  function runElection(j: Job) {
    current = j;
    answered = false;
    msgEl!.innerHTML = '<div style="margin-bottom:10px">' + j.question + '</div>';
    listEl!.innerHTML = '';
    j.opts.forEach(opt => {
      const b = document.createElement('button');
      b.textContent = opt.text;
      b.style.cssText = [
        'display:block', 'width:100%', 'margin:6px 0', 'padding:11px 14px',
        'border-radius:12px', 'font-size:15px', 'cursor:pointer', 'border:none',
        'background:rgba(255,255,255,0.1)', 'color:#fff',
      ].join(';');
      b.onclick = () => {
        if (answered) return;
        answered = true;
        const win = opt.good && ctx.fire(j.flag);
        if (win) {
          ctx.onReward();
          msgEl!.innerHTML = '<div style="margin-bottom:10px;color:#e8e0f5">' + j.question + '</div>'
            + '<div>' + opt.fb + '</div>'
            + '<div style="color:#ffd966;margin-top:10px">当选成功！你成为了 <b>' + j.emoji + ' ' + j.name + '</b>！张老师发给你一朵小红花 🌸</div>';
          ctx.speak('竞选成功，你当选了' + j.name);
        } else {
          msgEl!.innerHTML = '<div style="margin-bottom:10px;color:#e8e0f5">' + j.question + '</div>'
            + '<div>' + opt.fb + '</div>'
            + '<div style="color:#ffab91;margin-top:10px">这次没有当选…没关系，想清楚了明天再来找张老师。💜</div>';
          ctx.speak('明天再来试试吧');
        }
        listEl!.innerHTML = '';
        const backBtn = document.createElement('button');
        backBtn.textContent = win ? '太好了！🎉' : '再想想 🤔';
        backBtn.style.cssText = 'margin-top:10px;padding:9px 26px;border-radius:10px;border:none;cursor:pointer;font-size:14px;background:#66bb6a;color:#fff';
        backBtn.onclick = () => { current = null; render(); };
        listEl!.appendChild(backBtn);
      };
      listEl!.appendChild(b);
    });
  }

  function open() {
    build();
    active = true;
    current = null;
    render();
    panel!.style.display = 'block';
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function close() {
    if (!active) return;
    active = false;
    if (panel) panel.style.display = 'none';
  }

  return {
    open,
    close,
    /** 岗位旗标 → 岗位名（无则 null） */
    get jobName() { const j = myJob(); return j ? j.name : null; },
    get jobFlag() { const j = myJob(); return j ? j.flag : null; },
    get available() { return ctx.getAct() !== 'act1' && !myJob(); },
    get active() { return active; },
    JOBS,
  };
}
