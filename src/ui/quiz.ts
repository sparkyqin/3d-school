// ui/quiz.ts —— 学习答题关卡（数学 / 语文 / 英语）
// 抽取自 main.ts：面板 DOM 与答题流程自包含；
// stats 以对象引用共享直接改属性，可变全局（currentPeriod / IS_TOUCH）由 main 以 getter 提供。
// ┌─────────────── 家长修改指南 ───────────────┐
// │ 1. 升难度：把 systems/quizData.ts 的 QUIZ_LEVEL 改成 2 或 3。│
// │ 2. 加题目：往 quizBank 对应分类里加条目，格式：      │
// │    { q:题目, opts:三个选项, ans:正确序号,      │
// │      diff:难度, speak:朗读文案 }。             │
// │ 3. 每轮 3 题，只出 <= QUIZ_LEVEL 的题。        │
// │ 进教室=数学，进图书馆=语文，进实验楼=英语。    │
// └──────────────────────────────────────────────┘

import { quizBank, QUIZ_LEVEL } from '../systems/quizData';
import { speakText } from '../systems/audio';

export interface QuizStats {
  grades: number; energy: number; mood: number; knowledge: number;
}

export interface QuizContext {
  stats: QuizStats;                          // 引用共享，直接改属性
  getPeriod(): { subject?: string } | null;  // 'current' 类别按当前课节科目出题
  isTouch(): boolean;
  onUpdate(): void;                          // 属性变化后刷新 HUD
  onClose(): void;                           // 面板关闭后恢复准星提示
  onPerfect?: (subject: string) => void;     // 一轮 3 题全对（小红花奖励钩子）
}

export function createQuiz(ctx: QuizContext) {
  const quizEl = document.getElementById('quiz');
  const quizTitleEl = document.getElementById('quizTitle');
  const quizProgressEl = document.getElementById('quizProgress');
  const quizQuestionEl = document.getElementById('quizQuestion');
  const quizOptsEl = document.getElementById('quizOpts');
  const quizMsgEl = document.getElementById('quizMsg');
  const quizQuitEl = document.getElementById('quizQuit');
  const quizSpeakEl = document.getElementById('quizSpeak');

  const state = {
    active: false, cat: null as string | null, list: [] as any[],
    idx: 0, right: 0, wrong: 0, answered: false,
    timer: null as ReturnType<typeof setTimeout> | null,
  };

  function clamp() {
    const s = ctx.stats;
    s.grades = Math.max(0, Math.min(100, s.grades));
    s.energy = Math.max(0, Math.min(100, s.energy));
    s.mood = Math.max(0, Math.min(100, s.mood));
    s.knowledge = Math.max(0, Math.min(100, s.knowledge));
  }

  function cancelTimer() {
    if (state.timer) { clearTimeout(state.timer); state.timer = null; }
  }
  quizQuitEl.addEventListener('click', close);
  quizSpeakEl.addEventListener('click', () => {
    const q = state.list[state.idx];
    if (q) speakText(q.speak || q.q);
  });

  function start(cat) {
    if (state.active) return;
    // 'current' = 按当前课节科目决定（语文/数学/英语轮流）
    if (cat === 'current') cat = (ctx.getPeriod() && ctx.getPeriod()!.subject) || 'math';
    const pool = (quizBank[cat] || []).filter(q => q.diff <= QUIZ_LEVEL);
    // 无题可出：只跳过答题，不终止活动状态（角色仍坐下，状态计时器到点自然退出）
    if (!pool.length) return;
    state.list = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    state.active = true; state.cat = cat;
    state.idx = 0; state.right = 0; state.wrong = 0; state.answered = false;
    const names = { math: '数学课 ➕', chinese: '语文课 📖', english: '英语课 🔤' };
    quizTitleEl.textContent = names[cat] || '学习';
    quizEl.style.display = 'block';
    document.body.classList.add('quiz-open');
    renderQ();
  }

  function renderQ() {
    const q = state.list[state.idx];
    quizProgressEl.textContent = '第 ' + (state.idx + 1) + ' / ' + state.list.length + ' 题';
    quizQuestionEl.textContent = q.q;
    quizMsgEl.textContent = ''; quizMsgEl.style.color = '#fff';
    quizOptsEl.innerHTML = '';
    const cls = ['optA', 'optB', 'optC'];
    q.opts.forEach((t, i) => {
      const b = document.createElement('button');
      b.textContent = t; b.className = cls[i];
      b.onclick = () => answer(i);
      quizOptsEl.appendChild(b);
    });
    state.answered = false;
    if (ctx.isTouch()) speakText(q.speak || q.q);
  }

  function answer(i) {
    if (state.answered) return;
    state.answered = true;
    const q = state.list[state.idx];
    const btns = quizOptsEl.querySelectorAll('button');
    const good = i === q.ans;
    const praise = ['太棒了！🎉', '真厉害！🌟', '答对啦！👍', '好聪明！🏆'][Math.floor(Math.random() * 4)];
    if (good) {
      state.right++;
      quizMsgEl.style.color = '#81c784';
      quizMsgEl.textContent = praise;
      ctx.stats.knowledge += 4; ctx.stats.grades += 3; ctx.stats.mood += 2;
      clamp(); ctx.onUpdate();
      btns[q.ans].style.outline = '4px solid #fff';
      if (ctx.isTouch()) speakText(praise);
    } else {
      state.wrong++;
      quizMsgEl.style.color = '#ff8a80';
      quizMsgEl.textContent = '答案是「' + q.opts[q.ans] + '」，记住就好啦 💪';
      btns[i].style.opacity = '0.4';
      btns[q.ans].style.outline = '4px solid #fff';
      if (ctx.isTouch()) speakText('没关系，答案是 ' + q.opts[q.ans]);
    }
    [...btns].forEach(b => b.disabled = true);
    cancelTimer();
    state.timer = setTimeout(() => {
      state.timer = null;
      if (!state.active) return;   // 定时器触发前已退出答题，直接忽略
      state.idx++;
      if (state.idx < state.list.length) renderQ();
      else finish();
    }, good ? 900 : 1800);
  }

  function finish() {
    const right = state.right, total = state.list.length;
    // 一轮全对：GDD 资源经济「课堂表现 → 小红花」，由 main 决定奖励与播报
    if (right === total && total > 0 && ctx.onPerfect) ctx.onPerfect(state.cat || '');
    quizTitleEl.textContent = '答对 ' + right + ' / ' + total + ' 题';
    quizProgressEl.textContent = '';
    quizQuestionEl.textContent =
      right === total ? '全部答对，你是小状元！👑'
      : right >= Math.ceil(total / 2) ? '答得不错，继续加油！🌈'
      : '多玩几次就会啦，下次一定更棒！💪';
    quizMsgEl.textContent = ''; quizMsgEl.style.color = '#fff';
    quizOptsEl.innerHTML = '';
    const again = document.createElement('button');
    again.textContent = '再来一轮 ➕';
    again.onclick = () => { state.idx = 0; state.right = 0; state.wrong = 0; renderQ(); };
    quizOptsEl.appendChild(again);
    const done = document.createElement('button');
    done.textContent = '完成 🎉'; done.className = 'optB';
    done.onclick = end;
    quizOptsEl.appendChild(done);
    if (ctx.isTouch()) speakText('答对了 ' + right + ' 道题');
  }

  function handleInteract() {
    if (state.idx >= state.list.length) end();
    else close();
  }

  function end() {
    if (!state.active) return;
    cancelTimer();
    const bonus = state.right * 2;
    state.active = false;
    quizEl.style.display = 'none';
    document.body.classList.remove('quiz-open');
    ctx.stats.knowledge += bonus; clamp(); ctx.onUpdate();
    // 答完题只关答题面板：活动（上课/阅读/实验）继续，坐姿保持，
    // 由 stateTimer > def.time 自动退出，或玩家按 E 手动退出
    ctx.onClose();
  }

  function close() {
    if (!state.active) return;
    cancelTimer();
    state.active = false;
    quizEl.style.display = 'none';
    document.body.classList.remove('quiz-open');
    ctx.onUpdate();
    ctx.onClose();
  }

  // 兜底强制关闭（异常退出活动 / 到家 / 进入次日时调用），并取消挂起的下一题定时器
  function forceClose() {
    cancelTimer();
    if (!state.active) return;
    state.active = false;
    quizEl.style.display = 'none';
    document.body.classList.remove('quiz-open');
  }

  return { state, start, handleInteract, close, end, forceClose, cancelTimer };
}
