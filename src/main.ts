
// 类型声明：调试钩子（#debug 时挂到 window 供自动化验证）
declare global {
  interface Window { __game?: Record<string, any>; }
}
import * as THREE from 'three';
import { buildCampus } from './world/campus';
import { makeStudent } from './world/character';
import { makeCar, makeBus, makeSubwayCar } from './world/vehicles';
import { chatTopics } from './npc/chatTopics';
import { npcDefs, doorW, cafFront, cafPlaza, dormFront, breakSpots, lunchSpots, exerciseSpots } from './npc/npcData';
import { quizBank, QUIZ_LEVEL } from './systems/quizData';
import { DAY_LEN, hourNow, dayFrac, skyState, nightFactor, CLASS_SUBJECTS, SUBJECT_LABEL, periodAt } from './systems/daycycle';
import { playBell, speakText } from './systems/audio';
import { createBasketball } from './systems/basketball';
import { PATH, PCOLS, pidx, pcx, pcz, blockRect, carveRect, findPath, isOpen, nearestOpenCell } from './systems/pathfinding';
import { colliders, collidePlayer } from './world/collision';
import { GATE_Z, MAIN, LIB, GYM, LAB, CAF, DORM, ADMIN, FIELD, COURT, PLAY, FOUNTAIN, GARDEN } from './world/config';
import { DISHES, makeDishMesh } from './world/canteen';
import { saveGame, loadGame, clearSave } from './systems/save';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/* ============================================================
   渲染器 / 场景 / 相机
============================================================ */
const canvas = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// ACES 电影级色调映射：高光不过曝、色彩过渡更柔和（业界 3A/开放世界标配）
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fd6ff);
scene.fog = new THREE.Fog(0x9fd6ff, 220, 560);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1600);

/* ------------------------------------------------------------
   后处理链：RenderPass → UnrealBloomPass → OutputPass
   - Bloom 让夜景路灯/霓虹/喷泉水花有真实泛光（白天阈值高不干扰画面）
   - OutputPass 统一做色调映射(ACES)与 sRGB 输出
   - 抗锯齿交给 renderer 的 MSAA（antialias:true 时 composer 会走 WebGLRenderTarget 的 samples）
------------------------------------------------------------ */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.35,  // strength：轻微泛光，避免画面整体发糊
  0.6,   // radius：光晕扩散半径
  0.85   // threshold：只让高亮度区域（灯、高光）起泛光
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

/* ============================================================
   光照（昼夜会动态调整）
============================================================ */
const hemi = new THREE.HemisphereLight(0xcfeaff, 0x6b8f3a, 0.85);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d6, 1.15);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 560;
sun.shadow.camera.left = -160;
sun.shadow.camera.right = 160;
sun.shadow.camera.top = 160;
sun.shadow.camera.bottom = -160;
sun.shadow.bias = -0.0004;
scene.add(sun);
scene.add(sun.target);

// 校园世界搭建（围墙 / 建筑 / 绿地 / 街景 / 云）
const { ground, cars, hoopPos, accessibleBuildings, swing, seesaw, flag, fountain, lampHeads, clouds,
  npcDeskPos, teacherNPC, subjectBoard, drawSubjectBoard, libraryBooks,
  ringZ1, ringZ2, ringX1, ringX2, nextMorningReading } = buildCampus(scene);

/* ============================================================
   昼夜系统
============================================================ */
let dayTime = 0;          // 当日已过时间
let dayCount = 1;

function applySky() {
  const s = skyState(dayFrac(dayTime));
  scene.background.copy(s.sky);
  scene.fog.color.copy(s.fog);
  sun.color.copy(s.sunC);
  sun.intensity = s.sunI;
  hemi.intensity = s.hemiI;
  const gx = girl.position.x, gz = girl.position.z;
  sun.position.set(gx + s.dir[0] * 260, gy + s.dir[1] * 300, gz + s.dir[2] * 260);
  sun.target.position.set(gx, 0, gz);
  sun.target.updateMatrixWorld();
  const n = nightFactor(hourNow(dayTime));
  lampHeads.forEach(h => { h.material.emissiveIntensity = 0.5 + 3.2 * n; });
  // 地铁乘车：压暗环境模拟隧道
  if (rideActive && rideMode === 'subway') {
    scene.background.copy(new THREE.Color(0x05080e));
    scene.fog.color.copy(new THREE.Color(0x05080e));
    sun.intensity = 0.05;
    hemi.intensity = 0.12;
  }
}
let gy = 0;

/* ============================================================
   作息时间表
============================================================ */

let currentPeriod = periodAt(hourNow(dayTime));
let fastForward = false;

/* ============================================================
   玩家
============================================================ */
const girl = makeStudent({ top: 0xe91e63, bottom: 0xe91e63, ponytails: true, mouth: true });
scene.add(girl);
const legL = girl.userData.legL, legR = girl.userData.legR;
const armL = girl.userData.armL, armR = girl.userData.armR;
const ponytails = girl.userData.tails;

/* ============================================================
   NPC 学生 + 作息调度
   A* 寻路走格点（避开建筑），进教室/食堂走门洞走廊
============================================================ */
// 建筑（含城市楼）标记阻挡
colliders.forEach(c => blockRect(c.x0 - 0.5, c.x1 + 0.5, c.z0 - 0.5, c.z1 + 0.5));
// 可进入建筑内部：先整体阻挡，再开凿门洞走廊
blockRect(MAIN.cx - MAIN.w / 2, MAIN.cx + MAIN.w / 2, MAIN.cz - MAIN.d / 2, MAIN.cz + MAIN.d / 2); // 主楼
carveRect(-3, 3, -33, -18);   // 教室中央过道（门洞 → 后排，注意 z0 南 z1 北）
carveRect(-2, 2, -39, -35);   // 讲台区（老师下课后能寻路走回/走出教室）
npcDeskPos.forEach(([dx, dz]) => carveRect(dx - 1.5, dx + 1.5, dz - 0.6, dz + 2.2)); // 各课桌座位
carveRect(-1.5, 1.5, -23.5, -21.8); // 玩家座位
carveRect(-61, -55, -40, -33); // 图书馆过道（门洞 → 阅读位）
blockRect(CAF.cx - CAF.w / 2, CAF.cx + CAF.w / 2, CAF.cz - CAF.d / 2, CAF.cz + CAF.d / 2); // 食堂
// 食堂过道：从北门(z=65)进 → 餐桌。z0 必须 > 46.4（南墙 collider z45~45.9 + 阻挡余量0.5，
// 且 4m 格点 cell41 覆盖 z44~48），否则会把南墙格凿开，NPC 直接穿墙进食堂
carveRect(-59, -51, 48.5, 64);
// 新开凿的室内空间（体育馆/宿舍/实验楼/行政楼）
carveRect(GYM.cx - GYM.w / 2 + 1, GYM.cx + GYM.w / 2 - 1, GYM.cz - 13, GYM.cz + GYM.d / 2 - 1);
carveRect(DORM.cx - DORM.w / 2 + 1, DORM.cx + DORM.w / 2 - 1, DORM.cz - 10, DORM.cz + DORM.d / 2 - 1);
carveRect(LAB.cx - LAB.w / 2 + 1, LAB.cx + LAB.w / 2 - 1, LAB.cz - 6, LAB.cz + LAB.d / 2 - 1);
carveRect(ADMIN.cx - ADMIN.w / 2 + 1, ADMIN.cx + ADMIN.w / 2 - 1, ADMIN.cz - 6, ADMIN.cz + ADMIN.d / 2 - 1);

// NPC 学生运行时状态（makeStudent 返回 Group + limb userData）
interface NPCState {
  def: { name: string; hair: number; top: number; bottom: number; desk: number; break: number; shoe: number };
  group: any; desk: THREE.Vector3; lunch: any; break: any;
  path: THREE.Vector3[]; state: string; arrive: string;
  walkPhase: number; speed: number; zoneKey: any; idx: number; idleT: number;
  following?: boolean; followDelay?: number; wentHome?: boolean;
  chatPause?: boolean; baseRot?: number;
}
const npcs: NPCState[] = npcDefs.map((def, i) => {
  const grp = makeStudent(def);
  grp.position.set(breakSpots[def.break].x, 0, breakSpots[def.break].z);
  scene.add(grp);
  const desk = new THREE.Vector3(npcDeskPos[def.desk][0], 0, npcDeskPos[def.desk][1] + 0.9);
  return {
    def, group: grp, desk, lunch: lunchSpots[i],
    break: breakSpots[def.break],
    path: [], state: 'idle', arrive: 'idle',
    walkPhase: Math.random() * 10, speed: 4.0 + Math.random() * 1.6,
    zoneKey: null, idx: i, idleT: Math.random() * 6,
  };
});

/* ============================================================
   同学聊天 / 交友系统
============================================================ */
const friendships: Record<string, number> = {};
npcDefs.forEach(def => { friendships[def.name] = 0; });
friendships['王老师'] = 0;   // 老师也可聊天交友

// 老师"虚拟NPC"对象：复用学生聊天UI，但不参与寻路/课间路线
// 注意：teacherMode 会同步给 teacherChat，聊天判定按老师当前所在位置计算
const teacherChat = {
  def: { name: '王老师' },
  isTeacher: true,
  chatPause: false,
  baseRot: undefined as number | undefined,
};

let chatActive = false;
let chatNPC = null;
let chatCooldown = 0;
const chatEl = document.getElementById('chat');
const chatNameEl = document.getElementById('chatName');
const chatFriEl = document.getElementById('chatFri');
const chatBodyEl = document.getElementById('chatBody');
const chatOptsEl = document.getElementById('chatOpts');
const friendsEl = document.getElementById('friends');

// 老师当前所处位置（讲台/办公室/家），用于聊天时的朝向与提示
let teacherMode = 'hidden';
// 老师作息状态机：hidden / podium / office / gone + 行走路径
let teacherScheduleMode = 'hidden';
let teacherPath: THREE.Vector3[] = [];
let teacherArriveMode = '';

function npcNearby() {
  // 老师：上课/早读在讲台、其余时段在办公室（夜晚回家后不可见不可聊）
  if (teacherNPC && teacherNPC.visible) {
    const dx = teacherNPC.position.x - girl.position.x;
    const dz = teacherNPC.position.z - girl.position.z;
    if (dx * dx + dz * dz < 16) return teacherChat;
  }
  for (const st of npcs) {
    const dx = st.group.position.x - girl.position.x;
    const dz = st.group.position.z - girl.position.z;
    if (dx * dx + dz * dz < 9) return st;
  }
  return null;
}

function openChat(st) {
  chatActive = true;
  chatNPC = st;
  if (st.isTeacher) {
    // 老师：办公室坐着时起身面朝玩家；讲台讲课时保持原位
    if (teacherNPC && teacherMode === 'office') {
      teacherChat.baseRot = teacherNPC.rotation.y;
      const dx = girl.position.x - teacherNPC.position.x;
      const dz = girl.position.z - teacherNPC.position.z;
      teacherNPC.rotation.y = Math.atan2(dx, dz);
      const ud = teacherNPC.userData;
      ud.legL.rotation.x = -1.2; ud.legR.rotation.x = -1.2;   // 坐姿保持
    }
    if (document.pointerLockElement) document.exitPointerLock();
    chatEl.style.display = 'block';
    showChatTopic(st);
    return;
  }
  // 让NPC停下并面向玩家
  st.path = [];
  st.chatPause = true;
  const dx = girl.position.x - st.group.position.x;
  const dz = girl.position.z - st.group.position.z;
  st.group.rotation.y = Math.atan2(dx, dz);
  if (document.pointerLockElement) document.exitPointerLock();
  chatEl.style.display = 'block';
  showChatTopic(st);
}

// 展示一个随机话题（首次 / “再聊一句”共用）
function showChatTopic(st) {
  const topics = chatTopics[st.def.name];
  const topic = topics[Math.floor(Math.random() * topics.length)];
  const fri = friendships[st.def.name];
  chatNameEl.textContent = st.def.name;
  chatFriEl.textContent = '好感度 ' + Math.round(fri);
  chatBodyEl.innerHTML = '<div class="npc-line">' + topic.npc + '</div>';
  chatOptsEl.innerHTML = '';
  topic.opts.forEach(opt => {
    const btn = document.createElement('button');
    btn.textContent = opt.text;
    btn.onclick = () => selectChatOption(opt, st);
    chatOptsEl.appendChild(btn);
  });
}

function selectChatOption(opt, st) {
  stats.mood = Math.max(0, Math.min(100, stats.mood + opt.mood));
  friendships[st.def.name] = Math.max(0, Math.min(100, friendships[st.def.name] + opt.fri));
  chatFriEl.textContent = '好感度 ' + Math.round(friendships[st.def.name]);
  let reaction = '';
  if (opt.fri > 4) reaction = '太好了！' + st.def.name + ' 笑得很开心';
  else if (opt.fri > 0) reaction = st.def.name + ' 点了点头';
  else reaction = st.def.name + ' 有点失望';
  // 玩家说了话 → NPC 回应（opt.reply 若存在，否则用通用反应）
  const npcReply = opt.reply || reaction;
  chatBodyEl.innerHTML = '<div class="me-line">' + opt.text + '</div><div class="npc-line">' + npcReply + '</div>';
  chatOptsEl.innerHTML = '';
  // 再聊一句（换话题继续，多轮对话）
  const againBtn = document.createElement('button');
  againBtn.textContent = '再聊一句';
  againBtn.onclick = () => showChatTopic(st);
  chatOptsEl.appendChild(againBtn);
  const closeBtn = document.createElement('button');
  closeBtn.textContent = '关闭聊天 (E)';
  closeBtn.onclick = closeChat;
  chatOptsEl.appendChild(closeBtn);
  updateStatsUI();
  updateFriendsUI();
}

function closeChat() {
  chatActive = false;
  chatNPC = null;
  chatEl.style.display = 'none';
  chatCooldown = 1.5;
  showLockHint(!isLockedNow());
  // 老师恢复办公室坐姿朝向（坐北朝南办公）
  if (teacherNPC && teacherMode === 'office' && teacherChat.baseRot !== undefined) {
    teacherNPC.rotation.y = teacherChat.baseRot;
    teacherChat.baseRot = undefined;
  }
  // 如果好感度足够高，让NPC跟随玩家
  checkFriendFollow();
}

function checkFriendFollow() {
  npcs.forEach(st => {
    const fri = friendships[st.def.name];
    if (fri >= 50 && !st.following) {
      st.following = true;
      st.followDelay = 0;
    }
  });
}

/* ============================================================
   学习答题关卡（数学 / 语文 / 英语）
   ┌─────────────── 家长修改指南 ───────────────┐
   │ 1. 升难度：把下面 QUIZ_LEVEL 从 1 改成 2 或 3。│
   │ 2. 加题目：往 quizBank 对应分类里加条目，格式：  │
   │    { q:题目, opts:三个选项, ans:正确序号,      │
   │      diff:难度, speak:朗读文案 }。             │
   │ 3. 每轮 3 题，只出 <= QUIZ_LEVEL 的题。        │
   │ 进教室=数学，进图书馆=语文，进实验楼=英语。    │
   └──────────────────────────────────────────────┘
============================================================ */

const quizEl = document.getElementById('quiz');
const quizTitleEl = document.getElementById('quizTitle');
const quizProgressEl = document.getElementById('quizProgress');
const quizQuestionEl = document.getElementById('quizQuestion');
const quizOptsEl = document.getElementById('quizOpts');
const quizMsgEl = document.getElementById('quizMsg');
const quizQuitEl = document.getElementById('quizQuit');
const quizSpeakEl = document.getElementById('quizSpeak');
const quizState = { active: false, cat: null, list: [], idx: 0, right: 0, wrong: 0, answered: false, timer: null };
function cancelQuizTimer() {
  if (quizState.timer) { clearTimeout(quizState.timer); quizState.timer = null; }
}
quizQuitEl.addEventListener('click', closeQuiz);
quizSpeakEl.addEventListener('click', () => {
  const q = quizState.list[quizState.idx];
  if (q) speakText(q.speak || q.q);
});

function startQuiz(cat) {
  if (quizState.active) return;
  // 'current' = 按当前课节科目决定（语文/数学/英语轮流）
  if (cat === 'current') cat = (currentPeriod && currentPeriod.subject) || 'math';
  const pool = (quizBank[cat] || []).filter(q => q.diff <= QUIZ_LEVEL);
  // 无题可出：只跳过答题，不终止活动状态（角色仍坐下，状态计时器到点自然退出）
  if (!pool.length) return;
  quizState.list = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
  quizState.active = true; quizState.cat = cat;
  quizState.idx = 0; quizState.right = 0; quizState.wrong = 0; quizState.answered = false;
  const names = { math: '数学课 ➕', chinese: '语文课 📖', english: '英语课 🔤' };
  quizTitleEl.textContent = names[cat] || '学习';
  quizEl.style.display = 'block';
  document.body.classList.add('quiz-open');
  renderQuizQ();
}

function renderQuizQ() {
  const q = quizState.list[quizState.idx];
  quizProgressEl.textContent = '第 ' + (quizState.idx + 1) + ' / ' + quizState.list.length + ' 题';
  quizQuestionEl.textContent = q.q;
  quizMsgEl.textContent = ''; quizMsgEl.style.color = '#fff';
  quizOptsEl.innerHTML = '';
  const cls = ['optA', 'optB', 'optC'];
  q.opts.forEach((t, i) => {
    const b = document.createElement('button');
    b.textContent = t; b.className = cls[i];
    b.onclick = () => answerQuiz(i);
    quizOptsEl.appendChild(b);
  });
  quizState.answered = false;
  if (IS_TOUCH) speakText(q.speak || q.q);
}

function answerQuiz(i) {
  if (quizState.answered) return;
  quizState.answered = true;
  const q = quizState.list[quizState.idx];
  const btns = quizOptsEl.querySelectorAll('button');
  const good = i === q.ans;
  const praise = ['太棒了！🎉', '真厉害！🌟', '答对啦！👍', '好聪明！🏆'][Math.floor(Math.random() * 4)];
  if (good) {
    quizState.right++;
    quizMsgEl.style.color = '#81c784';
    quizMsgEl.textContent = praise;
    stats.knowledge += 4; stats.grades += 3; stats.mood += 2;
    clampStats(); updateStatsUI();
    btns[q.ans].style.outline = '4px solid #fff';
    if (IS_TOUCH) speakText(praise);
  } else {
    quizState.wrong++;
    quizMsgEl.style.color = '#ff8a80';
    quizMsgEl.textContent = '答案是「' + q.opts[q.ans] + '」，记住就好啦 💪';
    btns[i].style.opacity = '0.4';
    btns[q.ans].style.outline = '4px solid #fff';
    if (IS_TOUCH) speakText('没关系，答案是 ' + q.opts[q.ans]);
  }
  [...btns].forEach(b => b.disabled = true);
  cancelQuizTimer();
  quizState.timer = setTimeout(() => {
    quizState.timer = null;
    if (!quizState.active) return;   // 定时器触发前已退出答题，直接忽略
    quizState.idx++;
    if (quizState.idx < quizState.list.length) renderQuizQ();
    else finishQuiz();
  }, good ? 900 : 1800);
}

function finishQuiz() {
  const right = quizState.right, total = quizState.list.length;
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
  again.onclick = () => { quizState.idx = 0; quizState.right = 0; quizState.wrong = 0; renderQuizQ(); };
  quizOptsEl.appendChild(again);
  const done = document.createElement('button');
  done.textContent = '完成 🎉'; done.className = 'optB';
  done.onclick = endQuiz;
  quizOptsEl.appendChild(done);
  if (IS_TOUCH) speakText('答对了 ' + right + ' 道题');
}

function quizHandleInteract() {
  if (quizState.idx >= quizState.list.length) endQuiz();
  else closeQuiz();
}

function endQuiz() {
  if (!quizState.active) return;
  cancelQuizTimer();
  const bonus = quizState.right * 2;
  quizState.active = false;
  quizEl.style.display = 'none';
  document.body.classList.remove('quiz-open');
  stats.knowledge += bonus; clampStats(); updateStatsUI();
  // 答完题只关答题面板：活动（上课/阅读/实验）继续，坐姿保持，
  // 由 stateTimer > def.time 自动退出，或玩家按 E 手动退出
  showLockHint(!isLockedNow());
}

function closeQuiz() {
  if (!quizState.active) return;
  cancelQuizTimer();
  quizState.active = false;
  quizEl.style.display = 'none';
  document.body.classList.remove('quiz-open');
  updateStatsUI();
  showLockHint(!isLockedNow());
}

// 自由活动时段：课间 / 活动课 / 放学 / 夜晚（上课、午休、课间操时不贴身跟随）
function freeTime() {
  const t = currentPeriod.type;
  return t === 'break' || t === 'activity' || t === 'after' || t === 'night';
}
function updateFriendFollow(dt) {
  // 玩家不在校园自由活动时，好友不贴身跟随（以免穿墙 / 追到校外 / 追进家里 / 追进室内活动）
  if (atHome || rideActive || stateLock || currentRooftop || currentFloorBuilding) return;
  npcs.forEach(st => {
    if (!st.following || st.wentHome) return;
    // 有明确作息时好友回到自己的位置；正被调度赶路（有路径）时不跟随
    if (!freeTime() || st.path.length) return;
    const dx = girl.position.x - st.group.position.x;
    const dz = girl.position.z - st.group.position.z;
    const dist = Math.hypot(dx, dz);
    // 跟随距离保持在3-5米
    if (dist > 5) {
      const speed = st.speed * 0.8;
      st.group.position.x += (dx / dist) * speed * dt;
      st.group.position.z += (dz / dist) * speed * dt;
      st.group.position.y = 0;
      st.group.rotation.y = Math.atan2(dx, dz);
      st.walkPhase += dt * 7;
      st.state = 'walk';
      // 走路动画
      const ud = st.group.userData;
      const s = Math.sin(st.walkPhase);
      ud.legL.rotation.x = s * 0.5;
      ud.legR.rotation.x = -s * 0.5;
      ud.armL.rotation.x = -s * 0.4;
      ud.armR.rotation.x = s * 0.4;
    } else if (dist < 3) {
      // 太近了，停下
      st.state = 'idle';
      st.group.rotation.y = Math.atan2(dx, dz);
      st.group.position.y = 0;
      const ud = st.group.userData;
      ud.legL.rotation.x *= 0.8;
      ud.legR.rotation.x *= 0.8;
      ud.armL.rotation.x *= 0.8;
      ud.armR.rotation.x *= 0.8;
    } else {
      // 在合适距离，面向玩家但不动
      st.group.rotation.y = Math.atan2(dx, dz);
      st.state = 'idle';
      const ud = st.group.userData;
      ud.legL.rotation.x *= 0.8;
      ud.legR.rotation.x *= 0.8;
      ud.armL.rotation.x *= 0.8;
      ud.armR.rotation.x *= 0.8;
    }
  });
}

function updateFriendsUI() {
  const total = Object.values(friendships).reduce((a, b) => a + b, 0);
  if (total <= 0) { friendsEl.style.display = 'none'; return; }
  friendsEl.style.display = 'block';
  let html = '<b>好友</b><br>';
  for (const def of npcDefs) {
    const v = Math.round(friendships[def.name]);
    html += def.name + '<span class="fbar"><div style="width:' + v + '%"></div></span>' + v + '<br>';
  }
  {
    const v = Math.round(friendships['王老师']);
    if (v > 0) html += '王老师<span class="fbar"><div style="width:' + v + '%"></div></span>' + v + '<br>';
  }
  friendsEl.innerHTML = html;
}
// 加载时先让所有人去教室（早读）
function repathAll() {
  npcs.forEach(st => {
    st.zoneKey = currentPeriod.type;
    routeStudent(st, currentPeriod.type);
  });
}
function routeStudent(st, type) {
  // 如果NPC之前回家了，现在要让他们回来
  if (st.wentHome && type !== 'night') {
    st.wentHome = false;
    st.group.visible = true;
  }

  let target, arrive;
  if (type === 'class' || type === 'read') { target = st.desk; arrive = 'sit'; }
  else if (type === 'lunch') { target = st.lunch; arrive = 'sit'; }
  else if (type === 'exercise') { target = exerciseSpots[st.idx % exerciseSpots.length]; arrive = 'idle'; }
  else if (type === 'after') { target = st.break; arrive = 'idle'; }
  else if (type === 'night') {
    // 晚上回家：走到校门然后消失
    target = new THREE.Vector3(0, 0, GATE_Z - 5);
    arrive = 'goHome';
  }
  else { target = st.break; arrive = 'idle'; }
  const path = findPath(st.group.position.x, st.group.position.z, target.x, target.z);
  // 找不到路径时不要摆出走路姿势原地踏步，直接进入到达状态
  if (path && path.length) { st.path = path; st.state = 'walk'; }
  else {
    st.path = [];
    st.state = arrive;
    // 夜间回家找不到路 → 直接视作已回家（避免滞留校园还追着玩家）
    if (arrive === 'goHome') { st.wentHome = true; st.group.visible = false; }
  }
  st.arrive = arrive;
}

/* ============================================================
   交互点 + 状态机 + 属性
============================================================ */
const stats = { grades: 60, energy: 100, mood: 90, knowledge: 40 };

// 目标点（玩家走到后执行动作）
const classSeat = new THREE.Vector3(0, 0, -22);
const libDoorPt = new THREE.Vector3(LIB.cx, 0, LIB.cz + LIB.d / 2 + 2);
const librarySeat = new THREE.Vector3(LIB.cx, 0, LIB.cz - 4);
const canteenSeat = new THREE.Vector3(CAF.cx, 0, CAF.cz - 2);
const toiletSeatF = new THREE.Vector3(-6.5, 0, -49);
const toiletSeatM = new THREE.Vector3(-15.5, 0, -49);
const benchSeat = new THREE.Vector3(13, 0, 44);
const fountainSpot = new THREE.Vector3(FOUNTAIN.x, 0, FOUNTAIN.z + 5);
const gardenSpot = new THREE.Vector3(GARDEN.x, 0, GARDEN.z + 2);
const fieldSpot = new THREE.Vector3(FIELD.cx, 0, FIELD.cz);
const slideSpot = new THREE.Vector3(PLAY.cx - 2, 0, PLAY.cz);
const swingSpot = new THREE.Vector3(PLAY.cx + 3, 0, PLAY.cz + 6);
const seesawSpot = new THREE.Vector3(PLAY.cx + 1, 0, PLAY.cz + 3);
const basketSpot = new THREE.Vector3(COURT.cx, 0, COURT.cz + 2);
// 可进入的体育馆/宿舍/实验楼/行政楼（门点 + 室内座位）
const gymDoorPt   = new THREE.Vector3(GYM.cx, 0, GYM.cz + GYM.d / 2 + 2);
const gymSeat     = new THREE.Vector3(GYM.cx, 0, GYM.cz - 6);
const dormDoorPt  = new THREE.Vector3(DORM.cx, 0, DORM.cz + DORM.d / 2 + 2);
const dormSeat    = new THREE.Vector3(DORM.cx, 0, DORM.cz - 3);
const labDoorPt   = new THREE.Vector3(LAB.cx, 0, LAB.cz + LAB.d / 2 + 2);
const labSeat     = new THREE.Vector3(LAB.cx, 0, LAB.cz - 3);
const adminDoorPt = new THREE.Vector3(ADMIN.cx, 0, ADMIN.cz + ADMIN.d / 2 + 2);
const adminSeat   = new THREE.Vector3(ADMIN.cx, 0, ADMIN.cz - 3);

// 家场景坐标（远离校园，在雾外，校园内看不到）
const HOME_CX = 240, HOME_CZ = 230;
const HOME = { cx: HOME_CX, cz: HOME_CZ, w: 22, d: 18 };
const homeEatPt   = new THREE.Vector3(HOME.cx - 4, 0, HOME.cz + 1);
const homeWorkPt  = new THREE.Vector3(HOME.cx + 4, 0, HOME.cz - 1);
const homePlayPt  = new THREE.Vector3(HOME.cx + 5, 0, HOME.cz + 5);
const homeSleepPt = new THREE.Vector3(HOME.cx - 4, 0, HOME.cz - 4);

const stateDefs = {
  class:      { name: '上课中',   sit: true,  time: 45, rot: Math.PI, path: [doorW, classSeat],   quiz: 'current', fx: () => { stats.grades += 8; stats.knowledge += 6; stats.energy -= 5; } },
  morningRead:{ name: '早读中',   sit: true,  time: 40, rot: Math.PI, path: [doorW, classSeat],   fx: () => { stats.knowledge += 8; stats.mood += 2; stats.energy -= 3; } },
  toilet:  { name: '上卫生间', sit: true,  time: 14, rot: Math.PI, path: [toiletSeatF],         fx: () => { stats.mood += 4; } },
  library: { name: '阅读中',   sit: true,  time: 30, rot: Math.PI, path: [libDoorPt, librarySeat], quiz: 'chinese', fx: () => { stats.knowledge += 12; stats.mood += 2; } },
  canteen: { name: '用餐中',   sit: true,  time: 30,  rot: 0,       path: [cafFront, canteenSeat], fx: () => {
    const d = currentDish || null;
    if (d) { stats.energy += d.energy; stats.mood += d.mood; }
    else { stats.energy += 25; stats.mood += 3; }
  } },
  rest:    { name: '休息中',   sit: true,  time: 22,  rot: -0.5,    path: [benchSeat],           fx: () => { stats.energy += 15; stats.mood += 3; } },
  fountain:{ name: '赏喷泉',   sit: false, time: 18,  rot: Math.PI, path: [fountainSpot],        fx: () => { stats.mood += 8; } },
  garden:  { name: '逛花园',   sit: false, time: 18,  rot: Math.PI, path: [gardenSpot],          fx: () => { stats.mood += 7; } },
  sport:   { name: '操场锻炼', sit: false, time: 22,  rot: 0,       path: [fieldSpot],           fx: () => { stats.energy -= 8; stats.mood += 10; } },
  play:    { name: '玩滑梯',   sit: false, time: 22,  rot: Math.PI, path: [slideSpot],           fx: () => { stats.mood += 10; } },
  swing:   { name: '荡秋千',   sit: true,  time: 26, rot: Math.PI, path: [swingSpot],           fx: () => { stats.mood += 12; } },
  seesaw:  { name: '跷跷板',   sit: false, time: 22,  rot: 0,       path: [seesawSpot],          fx: () => { stats.mood += 8; } },
  basket:  { name: '投篮中',   sit: false, time: 0,  rot: Math.PI, path: [basketSpot],          fx: null },
  gym:     { name: '体育馆锻炼', sit: false, time: 22, rot: Math.PI, path: [gymDoorPt, gymSeat],  fx: () => { stats.energy -= 8; stats.mood += 10; } },
  dorm:    { name: '宿舍午休', sit: true,  time: 28, rot: Math.PI, path: [dormDoorPt, dormSeat], fx: () => { stats.energy += 25; stats.mood += 3; } },
  lab:     { name: '做实验',   sit: true,  time: 30, rot: Math.PI, path: [labDoorPt, labSeat],   quiz: 'english', fx: () => { stats.knowledge += 12; stats.mood += 2; } },
  admin:   { name: '交作业',   sit: true,  time: 22,  rot: Math.PI, path: [adminDoorPt, adminSeat], fx: () => { stats.grades += 5; } },
  homeEat:   { name: '吃晚饭', sit: true,  time: 24, rot: Math.PI,  path: [homeEatPt],   fx: () => { stats.energy += 20; stats.mood += 4; } },
  homeWork:  { name: '写作业', sit: true,  time: 30, rot: 0,       path: [homeWorkPt],  fx: () => { stats.grades += 6; stats.knowledge += 5; stats.energy -= 4; } },
  homePlay:  { name: '玩耍',   sit: false, time: 24, rot: 0,       path: [homePlayPt],  fx: () => { stats.mood += 14; stats.energy -= 3; } },
  homeSleep:  { name: '睡觉',  sit: true,  time: 16, rot: 0,       path: [homeSleepPt], fx: () => { stats.energy += 40; stats.mood += 6; } },
};

// 交互物（电梯类带 building，其余可选 seat）
interface Interactable {
  name: string; pos: THREE.Vector3; radius: number; prompt: string; state: string;
  building?: { x: number; z: number; w: number; d: number; h: number; name: string; entry: THREE.Vector3; currentFloor?: number | string };
  seat?: THREE.Vector3;
}
const interactables: Interactable[] = [
  { name: '教室',   pos: new THREE.Vector3(0, 0, -15),  radius: 7, prompt: '按 <b>E</b> 进教室<b>听课</b>', state: 'class' },
  // 早读时教室入口的提示会由 updatePrompt 动态替换为"早读"
  { name: '图书馆', pos: new THREE.Vector3(LIB.cx, 0, LIB.cz + LIB.d / 2 + 2), radius: 6, prompt: '按 <b>E</b> 进图书馆<b>阅读</b>', state: 'library' },
  { name: '图书', pos: new THREE.Vector3(-58, 0, -40), radius: 2, prompt: '按 <b>E</b> 翻阅<b>书籍</b>', state: 'readBook' },
  { name: '食堂',   pos: new THREE.Vector3(CAF.cx, 0, CAF.cz + CAF.d / 2 + 2), radius: 6, prompt: '按 <b>E</b> 进食堂<b>点菜吃饭</b>', state: 'canteen' },
  { name: '女厕所', pos: new THREE.Vector3(-6.5, 0, -42), radius: 4, prompt: '按 <b>E</b> 去<b>上厕所</b>', state: 'toilet', seat: toiletSeatF },
  { name: '男厕所', pos: new THREE.Vector3(-15.5, 0, -42), radius: 4, prompt: '按 <b>E</b> 去<b>上厕所</b>', state: 'toilet', seat: toiletSeatM },
  { name: '篮球场', pos: new THREE.Vector3(COURT.cx, 0, COURT.cz), radius: 7, prompt: '按 <b>E</b> 打<b>篮球</b>（鼠标瞄准，空格/点击投篮）', state: 'basket' },
  { name: '操场',   pos: new THREE.Vector3(FIELD.cx, 0, FIELD.cz), radius: 10, prompt: '按 <b>E</b> 去<b>操场锻炼</b>', state: 'sport' },
  { name: '滑梯',   pos: new THREE.Vector3(PLAY.cx - 2, 0, PLAY.cz), radius: 4, prompt: '按 <b>E</b> 玩<b>滑梯</b>', state: 'play' },
  { name: '秋千',   pos: new THREE.Vector3(PLAY.cx + 3, 0, PLAY.cz + 6), radius: 4, prompt: '按 <b>E</b> <b>荡秋千</b>', state: 'swing' },
  { name: '跷跷板', pos: new THREE.Vector3(PLAY.cx + 1, 0, PLAY.cz + 3), radius: 4, prompt: '按 <b>E</b> 玩<b>跷跷板</b>', state: 'seesaw' },
  { name: '体育馆', pos: gymDoorPt, radius: 7, prompt: '按 <b>E</b> 进<b>体育馆</b>锻炼', state: 'gym' },
  { name: '宿舍',   pos: dormDoorPt, radius: 6, prompt: '按 <b>E</b> 进<b>宿舍</b>午休', state: 'dorm' },
  { name: '实验楼', pos: labDoorPt, radius: 6, prompt: '按 <b>E</b> 进<b>实验楼</b>做实验', state: 'lab' },
  { name: '行政楼', pos: adminDoorPt, radius: 6, prompt: '按 <b>E</b> 去<b>行政楼</b>交作业', state: 'admin' },
  { name: '长椅',   pos: new THREE.Vector3(13, 0, 44), radius: 3, prompt: '按 <b>E</b> 在<b>长椅</b>休息', state: 'rest' },
  { name: '喷泉',   pos: new THREE.Vector3(FOUNTAIN.x, 0, FOUNTAIN.z + 2), radius: 4, prompt: '按 <b>E</b> <b>赏喷泉</b>', state: 'fountain' },
  { name: '花园',   pos: new THREE.Vector3(GARDEN.x, 0, GARDEN.z + 2), radius: 4, prompt: '按 <b>E</b> <b>逛花园</b>', state: 'garden' },
  ...accessibleBuildings.map(b => ({
    name: b.name, pos: b.entry, radius: 5,
    prompt: '按 <b>E</b> 乘<b>电梯</b>上' + b.name + '（可选楼层 / 楼顶）', state: 'rooftop', building: b,
  })),
];

let stateIdx = 0;
let stateTimer = 0;
let stateLock = false;
let currentState = null;
let slidePhase = -1;   // -1=未开始 0=走向楼梯 1=爬梯 2=移到滑道口 3=滑下 4=走回起点
let slideTimer = 0;
let floorLevel = 0;           // 0=地面, >0=楼顶高度
let currentRooftop: any = null;    // 当前所在楼顶的建筑对象
let currentFloorBuilding: any = null;  // 当前所在楼层的建筑（普通楼层，非楼顶）
let fadePhase = 0;            // 0=无 1=淡出中 2=淡入中
let fadeAction = null;        // 淡出完成后执行的回调
let fadeTimer = 0;

// 图书馆阅读 / 早读 UI
let readingBook = null;
const bookUI = document.getElementById('bookUI');
const bookTitleEl = document.getElementById('bookTitle');
const bookAuthorEl = document.getElementById('bookAuthor');
const bookContentEl = document.getElementById('bookContent');
const bookCloseBtn = document.getElementById('bookClose');

function openBookUI(book) {
  readingBook = book;
  bookTitleEl.textContent = book.title;
  bookAuthorEl.textContent = '作者：' + book.author;
  bookContentEl.textContent = book.content;
  bookUI.style.display = 'block';
  if (document.pointerLockElement) document.exitPointerLock();
}

function closeBookUI() {
  readingBook = null;
  bookUI.style.display = 'none';
  showLockHint(!isLockedNow());
}

bookCloseBtn.onclick = closeBookUI;

function enterState(name, it) {
  if (currentState && name === currentState && stateLock) { exitState(); return; }
  const def = stateDefs[name];
  if (!def) return;
  currentState = name;
  stateLock = true;
  stateTimer = 0;
  let path = def.path;
  if (name === 'toilet' && it && it.seat) path = [it.seat];
  girl.userData.path = path ? path.slice() : null;
  girl.userData.targetRot = def.rot;
  girl.userData.sitting = def.sit;
  if (name === 'basket') { camYaw = 0; bball.active = true; bball.score = 0; updateBballHUD(); }
  updateStateUI();
  // 早读：打开课文朗读
  if (name === 'morningRead') {
    const book = nextMorningReading();
    openBookUI(book);
  }
  if (def.quiz) startQuiz(def.quiz);
}
function exitState() {
  // 兜底：答题面板未关闭时强制关闭（如重置位置、异常退出），并取消挂起的下一题定时器
  cancelQuizTimer();
  if (quizState.active) {
    quizState.active = false;
    quizEl.style.display = 'none';
    document.body.classList.remove('quiz-open');
  }
  if (currentState && stateDefs[currentState] && stateDefs[currentState].fx) {
    stateDefs[currentState].fx();
    clampStats();
  }
  if (currentState === 'basket') { bball.active = false; if (bball.ball) removeBall(); updateBballHUD(); }
  if (currentState === 'play') { slidePhase = -1; slideTimer = 0; girl.position.y = 0; onGround = true; yVel = 0; }
  // 早读退出时合上书
  if (currentState === 'morningRead' && readingBook) closeBookUI();
  // 用餐结束：收走餐盘（正常吃完 → 吃完的状态由 dishEaten 满格体现）
  if (currentState === 'canteen') { removeDish(); currentDish = null; }
  // 睡觉：推进到次日清晨
  if (currentState === 'homeSleep') { leaveHomeToNextDay(); }
  currentState = null;
  stateLock = false;
  stateTimer = 0;
  girl.userData.path = null;
  girl.userData.sitting = false;
  girl.userData.targetRot = undefined;
  updateStateUI();
}
function clampStats() {
  stats.grades = Math.max(0, Math.min(100, stats.grades));
  stats.energy = Math.max(0, Math.min(100, stats.energy));
  stats.mood = Math.max(0, Math.min(100, stats.mood));
  stats.knowledge = Math.max(0, Math.min(100, stats.knowledge));
}
function tryInteract() {
  // 答题中：按 E 结束/退出
  if (quizState.active) { quizHandleInteract(); return; }
  // 聊天中：按 E 关闭
  if (chatActive) { closeChat(); return; }
  // 电梯中：按 E 关闭
  if (elevatorActive) { closeElevator(); return; }
  // 书本阅读中：按 E 关闭
  if (readingBook) { closeBookUI(); return; }
  // 送接UI中：按 E 关闭
  if (pickupActive) { closePickupUI(); return; }
  // 点菜面板中：按 E 关闭
  if (menuActive) { closeMenu(); return; }
  // 淡入淡出中：忽略
  if (fadePhase > 0) return;
  // 在家场景：优先响应家内设施
  if (atHome) {
    for (const it of homeInteractables) {
      const r = IS_TOUCH ? it.radius * 1.5 : it.radius;
      if (girl.position.distanceTo(it.pos) < r) { enterState(it.state, it); return; }
    }
    return;
  }
  // 楼顶模式：按 E 下楼
  if (currentRooftop) { startFade(() => leaveRooftop()); return; }
  // 普通楼层：按 E 重新打开电梯（可选楼层或返回地面）
  if (currentFloorBuilding) { openElevator(currentFloorBuilding); return; }
  if (stateLock) { exitState(); return; }

  // 检查是否在电梯口
  const elevatorBuilding = checkElevatorProximity();
  if (elevatorBuilding) {
    openElevator(elevatorBuilding);
    return;
  }

  for (const it of interactables) {
    const r = IS_TOUCH ? it.radius * 1.5 : it.radius;
    if (girl.position.distanceTo(it.pos) < r) {
      if (it.state === 'rooftop') { startFade(() => enterRooftop(it.building)); return; }
      if (it.state === 'readBook') {
        const book = libraryBooks[Math.floor(Math.random() * libraryBooks.length)];
        openBookUI(book);
        return;
      }
      // 教室：早读时段进入=早读（读课文），其余=上课
      if (it.state === 'class') {
        if (currentPeriod.type === 'read') { enterState('morningRead', it); return; }
        enterState('class', it); return;
      }
      // 食堂：先点菜，选完自动入座用餐
      if (it.state === 'canteen') { openMenu(); return; }
      enterState(it.state, it); return;
    }
  }
  // 附近有同学 → 聊天
  if (chatCooldown <= 0) {
    const st = npcNearby();
    if (st) { openChat(st); return; }
  }
}
function enterRooftop(b) {
  floorLevel = b.h;
  currentRooftop = b;
  currentFloorBuilding = null;
  girl.position.set(b.x, b.h, b.z);
  yaw = 0; camYaw = 0; camPitch = -0.35;
  onGround = true; yVel = 0;
}
function leaveRooftop() {
  const b = currentRooftop;
  floorLevel = 0;
  currentRooftop = null;
  currentFloorBuilding = null;
  currentFloor = 1;
  if (b) girl.position.set(b.entry.x, 0, b.entry.z);
  girl.position.y = 0; onGround = true; yVel = 0;
}
function startFade(action) {
  fadePhase = 1;
  fadeAction = action;
  fadeEl.style.opacity = '1';
}

/* ============================================================
   食堂点餐系统（选菜 → 入座 → 餐桌上能看到吃的菜）
============================================================ */
let menuActive = false;
let currentDish = null;        // 当前吃的菜（Dish 对象）
let dishMesh = null;           // 餐桌上的餐盘模型
let dishEaten = 0;             // 0..1 用餐进度（食物随之缩小）
const menuEl = document.getElementById('menu');
const menuOptsEl = document.getElementById('menuOpts');

function openMenu() {
  if (menuActive) return;
  menuActive = true;
  if (document.pointerLockElement) document.exitPointerLock();
  document.body.classList.add('menu-open');
  menuOptsEl.innerHTML = '';
  DISHES.forEach(dish => {
    const btn = document.createElement('button');
    btn.className = 'menu-btn';
    btn.innerHTML =
      '<span class="menu-icon">' + dish.icon + '</span>' +
      '<span class="menu-info"><span class="menu-name">' + dish.name + '</span>' +
      '<div class="menu-desc">' + dish.desc + '</div></span>' +
      '<span class="menu-fx">体力 +' + dish.energy + '<br>心情 +' + dish.mood + '</span>';
    btn.onclick = () => orderDish(dish);
    menuOptsEl.appendChild(btn);
  });
  menuEl.style.display = 'block';
}

function closeMenu() {
  menuActive = false;
  menuEl.style.display = 'none';
  document.body.classList.remove('menu-open');
  showLockHint(!isLockedNow());
}

function orderDish(dish) {
  closeMenu();
  currentDish = dish;
  enterState('canteen', null);
}

// 进入"用餐中"后：在面前餐桌上摆一份所选菜
function spawnDishOnTable() {
  if (!currentDish) return;
  removeDish();
  dishMesh = makeDishMesh(currentDish);
  // 摆在玩家面前的桌面上（餐桌顶面 y=0.8），朝向与角色一致
  const fx = Math.sin(girl.rotation.y), fz = Math.cos(girl.rotation.y);
  dishMesh.position.set(
    girl.position.x + fx * 0.9, 0.8, girl.position.z + fz * 0.9
  );
  dishMesh.rotation.y = girl.rotation.y;
  scene.add(dishMesh);
  dishEaten = 0;
}

function removeDish() {
  if (dishMesh) { scene.remove(dishMesh); dishMesh = null; }
  dishEaten = 0;
}

function updateDishEating(dt) {
  if (currentState !== 'canteen' || !currentDish) return;
  // 入座后（自动寻路结束）才把菜端上桌
  if (!dishMesh && !girl.userData.path && girl.userData.sitting) spawnDishOnTable();
  if (!dishMesh) return;
  const def = stateDefs.canteen;
  dishEaten = Math.min(1, dishEaten + dt / Math.max(1, def.time));
  // 食物随用餐进度逐渐"吃掉"（缩到 25% 并下沉，碗筷保留）
  const s = 1 - dishEaten * 0.75;
  const food = dishMesh.userData.food;
  if (food) {
    food.scale.set(s, s, s);
    food.position.y = (currentDish && currentDish.kind === 'noodle' ? 0.02 : 0.04) - dishEaten * 0.02;
  }
}

/* ============================================================
   电梯系统
============================================================ */
let elevatorActive = false;
let currentElevatorBuilding: any = null;
let currentFloor: number | string = 1;
const elevatorEl = document.getElementById('elevator');
const elevatorBuildingEl = document.getElementById('elevatorBuilding');
const elevatorFloorsEl = document.getElementById('elevatorFloors');
const elevatorCurrentFloorEl = document.getElementById('elevatorCurrentFloor');

function openElevator(building) {
  elevatorActive = true;
  currentElevatorBuilding = building;
  const saved = building.currentFloor;
  currentFloor = (typeof saved === 'number') ? saved : 1;

  if (document.pointerLockElement) document.exitPointerLock();

  elevatorBuildingEl.textContent = building.name;
  elevatorCurrentFloorEl.textContent = String(currentFloor);

  // 生成楼层按钮
  const totalFloors = Math.floor(building.h / 4); // 每层约4米高
  let html = '';
  for (let i = 1; i <= totalFloors; i++) {
    const isCurrent = i === currentFloor ? 'current' : '';
    // 1F 在地面：点击后走出建筑回到街道（避免被困在楼内）
    const label = i === 1 ? '离开' : (i + 'F');
    html += `<div class="floor-btn ${isCurrent}" data-floor="${i}">${label}</div>`;
  }
  // 添加楼顶按钮
  html += `<div class="floor-btn" data-floor="roof">楼顶</div>`;
  elevatorFloorsEl.innerHTML = html;

  // 绑定点击事件
  elevatorFloorsEl.querySelectorAll<HTMLDivElement>('.floor-btn').forEach(btn => {
    btn.onclick = () => selectFloor(btn.dataset.floor);
  });

  elevatorEl.style.display = 'block';
}

function closeElevator() {
  elevatorActive = false;
  currentElevatorBuilding = null;
  elevatorEl.style.display = 'none';
  showLockHint(!isLockedNow());
}

function selectFloor(floor) {
  if (!currentElevatorBuilding) return;

  const building = currentElevatorBuilding;

  if (floor === '1') {
    // 1F = 回到地面，走出建筑（避免被困在楼内）
    closeElevator();
    startFade(() => {
      floorLevel = 0;
      currentRooftop = null;
      currentFloorBuilding = null;
      currentFloor = 1;
      building.currentFloor = 1;
      girl.position.set(building.entry.x, 0, building.entry.z);
      yaw = 0; camYaw = 0; camPitch = -0.35;
      onGround = true; yVel = 0;
    });
  } else if (floor === 'roof') {
    // 去楼顶
    closeElevator();
    startFade(() => {
      floorLevel = building.h;
      currentRooftop = building;
      currentFloorBuilding = null;
      currentFloor = 1;                 // 楼顶不参与楼层显示
      building.currentFloor = 'roof';
      girl.position.set(building.x, building.h, building.z);
      yaw = 0; camYaw = 0; camPitch = -0.35;
      onGround = true; yVel = 0;
    });
  } else {
    // 去指定楼层
    const floorNum = parseInt(floor);
    const floorHeight = (floorNum - 1) * 4; // 每层4米

    closeElevator();
    startFade(() => {
      floorLevel = floorHeight;
      currentRooftop = null;
      currentFloorBuilding = building;
      currentFloor = floorNum;
      building.currentFloor = floorNum;
      girl.position.set(building.x, floorHeight, building.z);
      yaw = 0; camYaw = 0; camPitch = 0;
      onGround = true; yVel = 0;
    });
  }
}

// 检查是否在电梯口
function checkElevatorProximity() {
  if (elevatorActive || currentRooftop || stateLock || chatActive) return false;

  for (const building of accessibleBuildings) {
    const entryDist = girl.position.distanceTo(building.entry);
    if (entryDist < 5) {
      return building;
    }
  }
  return false;
}

// HUD
const periodEl = document.getElementById('period');
const clockEl = document.getElementById('clock');
const dayEl = document.getElementById('day');
const gradesBar = document.getElementById('st-grades');
const energyBar = document.getElementById('st-energy');
const moodBar = document.getElementById('st-mood');
const knowBar = document.getElementById('st-know');
const vGrades = document.getElementById('v-grades') as HTMLElement;
const vEnergy = document.getElementById('v-energy') as HTMLElement;
const vMood = document.getElementById('v-mood') as HTMLElement;
const vKnow = document.getElementById('v-know') as HTMLElement;
const bballEl = document.getElementById('bball');
const bballScoreEl = document.getElementById('bball-score') as HTMLElement;
const fadeEl = document.getElementById('fade');
const ffIndEl = document.getElementById('ff-ind');
function updateFFUI() {
  if (ffIndEl) ffIndEl.style.display = fastForward ? 'block' : 'none';
}

function updateStateUI() {
  periodEl.textContent = currentPeriod.name;
  const h = hourNow(dayTime);
  const hh = String(Math.floor(h)).padStart(2, '0');
  const mm = String(Math.floor((h % 1) * 60)).padStart(2, '0');
  clockEl.textContent = hh + ':' + mm;
  dayEl.textContent = '第' + dayCount + '天';
  updateFFUI();
}
function updateStatsUI() {
  gradesBar.style.width = stats.grades + '%';
  energyBar.style.width = stats.energy + '%';
  moodBar.style.width = stats.mood + '%';
  knowBar.style.width = stats.knowledge + '%';
  vGrades.textContent = String(Math.round(stats.grades));
  vEnergy.textContent = String(Math.round(stats.energy));
  vMood.textContent = String(Math.round(stats.mood));
  vKnow.textContent = String(Math.round(stats.knowledge));
}
function updateBballHUD() {
  bballEl.style.display = bball.active ? 'block' : 'none';
  bballScoreEl.textContent = String(bball.score);
}

/* ============================================================
   存档（localStorage）：自动保存 + 启动读档
============================================================ */
function doSave() {
  saveGame({
    dayCount, dayTime,
    stats: { ...stats },
    friendships: { ...friendships },
    bballScore: bball.score,
  });
}
// 节流自动保存：每 5s 一次；关键节点（睡觉进入次日）立即保存
let autoSaveTimer = 0;
function saveNow() { doSave(); autoSaveTimer = 0; }

/* ============================================================
   篮球小游戏
============================================================ */
const { bball, ballMat, shootBall, removeBall, updateBall } = createBasketball({
  scene,
  getPlayer: () => girl,
  getCam: () => ({ yaw: camYaw, pitch: camPitch }),
  hoopPos,
  onScore: updateBballHUD,
});

// 启动读档：恢复天数/时刻/属性/好感度，位置与 NPC 布局按当前时段重新路由
// （放在 bball 声明之后，读档里要恢复篮球得分）
(function restoreSave() {
  const s = loadGame();
  if (!s) return;
  dayCount = s.dayCount;
  dayTime = s.dayTime;
  Object.assign(stats, s.stats);
  Object.keys(s.friendships || {}).forEach(k => {
    if (k in friendships) friendships[k] = s.friendships[k];
  });
  if (typeof s.bballScore === 'number') bball.score = s.bballScore;
  currentPeriod = periodAt(hourNow(dayTime));
  clampStats(); updateStatsUI(); updateStateUI(); updateFriendsUI();
})();

/* ============================================================
   输入控制
============================================================ */
const keys = {};
window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'KeyE') tryInteract();
  if (e.code === 'KeyQ') { fastForward = !fastForward; updateFFUI(); }
  if (e.code === 'KeyR') resetGirl();
  if (e.code === 'Escape' && chatActive) closeChat();
  if (e.code === 'Escape' && readingBook) closeBookUI();
  if (e.code === 'Escape' && elevatorActive) closeElevator();
  if (e.code === 'Escape' && pickupActive) closePickupUI();
  if (e.code === 'Escape' && menuActive) closeMenu();
  if (e.code === 'Escape' && quizState.active) quizHandleInteract();
  if (e.code === 'Space' && bball.active) shootBall();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
// 触屏设备检测（提前声明，供 Pointer Lock 分支判断）
// 主指针判定：平板/手机是 coarse（粗指针），带触摸屏的 PC 笔鼠标是 fine——
// 后者应走 Pointer Lock 鼠标模式，而不是触屏摇杆 UI。
// 兜底：设备被误判为鼠标模式后若真的收到触摸事件，运行时切换成触屏 UI。
let IS_TOUCH = (
  (navigator.maxTouchPoints > 0) &&
  window.matchMedia && window.matchMedia('(pointer: coarse)').matches
);
renderer.domElement.addEventListener('mousedown', () => {
  if (!IS_TOUCH && bball.active && isLockedNow()) shootBall();
});

// 兜底：误判为鼠标模式的真平板上，用户第一次触摸时切换到触屏 UI
if (!IS_TOUCH && navigator.maxTouchPoints > 0) {
  window.addEventListener('touchstart', function switchToTouch() {
    IS_TOUCH = true;
    window.removeEventListener('touchstart', switchToTouch);
    if (document.pointerLockElement) document.exitPointerLock();
    document.body.classList.add('touch');
    touchUI.classList.add('active');
    showLockHint(false);
    promptEl.innerHTML = fitPrompt(promptEl.innerHTML);
  }, { passive: true });
}

// Pointer Lock + 鼠标视角（手动实现，避免第三方控件混用导致相机失控旋转）
const lockhint = document.getElementById('lockhint');
const crosshairEl = document.getElementById('crosshair');
function showLockHint(show) { lockhint.style.display = show ? 'block' : 'none'; crosshairEl.style.display = show ? 'block' : 'none'; }
showLockHint(!IS_TOUCH);

const isLockedNow = () => IS_TOUCH || document.pointerLockElement === renderer.domElement;

// 坐姿高度：角色模型臀位约在局部 y≈1.2（inner 抬高 0.53 后），凳面高 0.45 → 身体下沉 ≈0.75
const SIT_Y = 0.75;
renderer.domElement.addEventListener('click', () => {
  if (IS_TOUCH || isLockedNow()) return;
  const p = renderer.domElement.requestPointerLock();
  if (p && typeof p.catch === 'function') p.catch(() => {});
});
document.addEventListener('pointerlockchange', () => {
  showLockHint(!isLockedNow() && !chatActive);
});

const MOUSE_SENS = 0.0022;
document.addEventListener('mousemove', e => {
  if (!isLockedNow()) return;
  camYaw -= e.movementX * MOUSE_SENS;
  camPitch -= e.movementY * MOUSE_SENS;
  camPitch = Math.max(-1.25, Math.min(1.25, camPitch));
});

/* ============================================================
   触屏控制（Pad / 手机）
   左侧虚拟摇杆移动，右侧拖拽转视角，屏幕按钮执行操作
============================================================ */
const touchUI = document.getElementById('touchUI');
if (IS_TOUCH) {
  document.body.classList.add('touch');
  touchUI.classList.add('active');
}
// 触屏提示文案：把“按 E”替换成“点 交互”
const ACT_HINT = IS_TOUCH ? '点 <b>交互</b>' : '按 <b>E</b>';
// split/join 代替 replaceAll：旧版 Safari（<13.1，老 iPad / 部分内置浏览器常见）没有 replaceAll
function fitPrompt(s) { return IS_TOUCH ? s.split('按 <b>E</b>').join(ACT_HINT) : s; }

// 虚拟摇杆：把摇杆位移映射成 (fwd, strafe)，范围 [-1,1]
const joyBaseEl = document.getElementById('joyBase');
const joyKnobEl = document.getElementById('joyKnob');
const joyState = { active: false, id: null, cx: 0, cy: 0, dx: 0, dy: 0 };
const JOY_R = 52; // 摇杆最大半径
const touchMove = { fwd: 0, strafe: 0 };   // 输出到移动逻辑
let touchRun = false;                       // 摇杆推满 → 跑步

function joyReset() {
  joyState.active = false; joyState.id = null;
  joyKnobEl.style.transform = 'translate(-50%, -50%)';
  touchMove.fwd = 0; touchMove.strafe = 0; touchRun = false;
}
joyBaseEl.addEventListener('touchstart', e => {
  e.preventDefault(); e.stopPropagation();
  if (joyState.active) return;
  const t = e.changedTouches[0];
  const r = joyBaseEl.getBoundingClientRect();
  joyState.active = true; joyState.id = t.identifier;
  joyState.cx = r.left + r.width / 2; joyState.cy = r.top + r.height / 2;
}, { passive: false });
document.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) {
    if (!joyState.active || t.identifier !== joyState.id) continue;
    let dx = t.clientX - joyState.cx;
    let dy = t.clientY - joyState.cy;
    const len = Math.hypot(dx, dy);
    if (len > JOY_R) { dx = dx / len * JOY_R; dy = dy / len * JOY_R; }
    joyState.dx = dx; joyState.dy = dy;
    // 摇杆向上（负 dy）→ 前进
    touchMove.fwd = -dy / JOY_R;
    touchMove.strafe = dx / JOY_R;
    touchRun = len > JOY_R * 0.92;
    joyKnobEl.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
    break;
  }
}, { passive: false });
joyBaseEl.addEventListener('touchend', e => {
  for (const t of e.changedTouches) if (t.identifier === joyState.id) joyReset();
});
joyBaseEl.addEventListener('touchcancel', joyReset);

// 右侧拖拽转视角（替代鼠标 Pointer Lock）；轻点地面 = 走到那里
const lookZoneEl = document.getElementById('lookZone');
const lookState = { active: false, id: null, lx: 0, ly: 0, sx: 0, sy: 0, moved: false };
const LOOK_SENS = 0.0042;
const TAP_SLOP = 14; // 位移超过该值视为拖拽而非轻点
lookZoneEl.addEventListener('touchstart', e => {
  e.preventDefault(); e.stopPropagation();
  if (lookState.active) return;
  const t = e.changedTouches[0];
  lookState.active = true; lookState.id = t.identifier;
  lookState.lx = t.clientX; lookState.ly = t.clientY;
  lookState.sx = t.clientX; lookState.sy = t.clientY;
  lookState.moved = false;
}, { passive: false });
document.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) {
    if (!lookState.active || t.identifier !== lookState.id) continue;
    const dx = t.clientX - lookState.lx;
    const dy = t.clientY - lookState.ly;
    if (Math.abs(t.clientX - lookState.sx) + Math.abs(t.clientY - lookState.sy) > TAP_SLOP) lookState.moved = true;
    if (lookState.moved) {
      lookState.lx = t.clientX; lookState.ly = t.clientY;
      camYaw -= dx * LOOK_SENS;
      camPitch -= dy * LOOK_SENS;
      camPitch = Math.max(-1.25, Math.min(1.25, camPitch));
    }
    break;
  }
}, { passive: false });
lookZoneEl.addEventListener('touchend', e => {
  for (const t of e.changedTouches) {
    if (t.identifier === lookState.id) {
      if (!lookState.moved) tapMove(t.clientX, t.clientY);
      lookState.active = false;
    }
  }
});
lookZoneEl.addEventListener('touchcancel', () => { lookState.active = false; });

// 点地行走：把屏幕轻点换算到地面坐标，用寻路走过去
const tapRay = new THREE.Raycaster();
const tapNdc = new THREE.Vector2();
function tapMove(cx, cy) {
  if (stateLock || quizState.active || chatActive || pickupActive || readingBook || fadePhase > 0) return;
  if (girl.userData.path) return;
  const rect = renderer.domElement.getBoundingClientRect();
  tapNdc.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
  tapRay.setFromCamera(tapNdc, camera);
  const hits = tapRay.intersectObject(ground, false);
  if (!hits.length) return;
  const p = hits[0].point;
  // 在家：家在寻路网格(-120..120)之外，A* 不可用，直接走到点击点（HOME 边界夹住不会穿墙）
  if (atHome) {
    girl.userData.path = [new THREE.Vector3(p.x, 0, p.z)];
    girl.userData.tapArrive = true;
    return;
  }
  let goal = pidx(p.x, p.z);
  if (!isOpen(goal)) {
    goal = nearestOpenCell(p.x, p.z);
    if (goal < 0) return;
  }
  const path = findPath(girl.position.x, girl.position.z, pcx(goal), pcz(goal));
  if (!path) return;
  girl.userData.path = path;
  girl.userData.tapArrive = true;
}

// 屏幕操作按钮
const tBtnInteract = document.getElementById('tBtnInteract');
const tBtnJump = document.getElementById('tBtnJump');
const tBtnFF = document.getElementById('tBtnFF');
const tBtnReset = document.getElementById('tBtnReset');
tBtnInteract.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); tryInteract(); }, { passive: false });
tBtnInteract.addEventListener('click', e => { e.preventDefault(); tryInteract(); });
tBtnJump.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); if (bball.active) shootBall(); else if (onGround) { yVel = 9; onGround = false; } }, { passive: false });
tBtnJump.addEventListener('click', e => { e.preventDefault(); if (bball.active) shootBall(); else if (onGround) { yVel = 9; onGround = false; } });
tBtnFF.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); fastForward = !fastForward; updateFFUI(); }, { passive: false });
tBtnFF.addEventListener('click', e => { e.preventDefault(); fastForward = !fastForward; updateFFUI(); });
tBtnReset.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); resetGirl(); }, { passive: false });
tBtnReset.addEventListener('click', e => { e.preventDefault(); resetGirl(); });

/* ============================================================
   移动 + 相机跟随（第三人称）
   相机由独立 camYaw/camPitch 状态驱动，不从相机读回角度，
   避免“位置→朝向→位置”正反馈导致绕角色旋转。
============================================================ */
const moveVel = new THREE.Vector3();
let yaw = 0;
let camYaw = 0;
let camPitch = -0.35;
const CAM_DIST = 8;
const CAM_HEIGHT = 5.5;
const SPEED = 8;
const RUN = 16;
const GRAVITY = 30;
let yVel = 0, onGround = true;
let running = false, moving = false;   // 供相机 FOV 反馈读取
let jumpBuffer = 0;                    // 落地前按跳的缓冲窗口（秒）
const START_POS = new THREE.Vector3(0, 0, 55);

function resetGirl() {
  // 清理乘车 / 到家状态
  if (rideActive) cleanupRide();
  if (atHome) {
    atHome = false;
    if (rideParentSeat) { if (homeGroup) homeGroup.remove(rideParentSeat); rideParentSeat = null; }
    if (homeGroup) { scene.remove(homeGroup); disposeObj(homeGroup); homeGroup = null; }
  }
  // 清理接送家长与回家状态（避免残留阻塞次日接送）
  if (parentNPC) removeParent();
  pickupWalkHome = false;
  pickupWalkMode = 'walk';
  pickupActive = false;
  pickupEl.style.display = 'none';
  girl.position.copy(START_POS);
  girl.position.y = 0; onGround = true; yVel = 0;
  yaw = 0; camYaw = 0; camPitch = -0.35; moveVel.set(0, 0, 0);
  floorLevel = 0; currentRooftop = null; currentFloorBuilding = null; currentFloor = 1;
  fadePhase = 0; fadeTimer = 0; fadeEl.style.opacity = '0';
  exitState();
}

// 各室内状态对应的建筑（用于把相机限制在室内空间内）
const indoorBounds = {
  class: MAIN, library: LIB, canteen: CAF,
  gym: GYM, dorm: DORM, lab: LAB, admin: ADMIN,
};
function updateCamera() {
  const back = new THREE.Vector3(Math.sin(camYaw), 0, Math.cos(camYaw));
  const camPos = girl.position.clone().addScaledVector(back, CAM_DIST);
  camPos.y += CAM_HEIGHT;

  // 在家场景：相机限制在房间内（不穿墙）
  if (atHome && HOME) {
    const m = 1.5;
    camPos.x = Math.max(HOME.cx - HOME.w / 2 + m, Math.min(HOME.cx + HOME.w / 2 - m, camPos.x));
    camPos.z = Math.max(HOME.cz - HOME.d / 2 + m, Math.min(HOME.cz + HOME.d / 2 - m, camPos.z));
    camPos.y = Math.min(camPos.y, 4.6);
  }
  // 建筑内部：把相机限制在室内空间（不穿墙、不穿楼板），视野跟随进入建筑内部
  const bnd = currentFloorBuilding || (stateLock && indoorBounds[currentState]);
  if (bnd) {
    const bx = bnd.cx !== undefined ? bnd.cx : bnd.x;
    const bz = bnd.cz !== undefined ? bnd.cz : bnd.z;
    const m = 1.2;
    camPos.x = Math.max(bx - bnd.w / 2 + m, Math.min(bx + bnd.w / 2 - m, camPos.x));
    camPos.z = Math.max(bz - bnd.d / 2 + m, Math.min(bz + bnd.d / 2 - m, camPos.z));
    // 电梯楼层：相机不高于本层天花板（层高4米）
    if (currentFloorBuilding) camPos.y = Math.min(camPos.y, floorLevel + 3.6);
    // 校园建筑室内：不高于首层层高
    else camPos.y = Math.min(camPos.y, 5.4);
  }

  camera.position.lerp(camPos, 0.25);
  camera.quaternion.setFromEuler(new THREE.Euler(camPitch, camYaw, 0, 'YXZ'));
  // 跑步 FOV 反馈：冲刺时视野微张（60→66），停下平滑收回，强化速度感
  const targetFov = (running && moving && !rideActive) ? 66 : 60;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * 0.08;
    camera.updateProjectionMatrix();
  }
  // 起跳缓冲：落地前 0.15s 内按下跳跃，落地瞬间自动起跳（手感优化）
  if (jumpBuffer > 0) {
    jumpBuffer -= 1 / 60;
    if (onGround && !stateLock) { yVel = 9; onGround = false; jumpBuffer = 0; }
  }
}

const promptEl = document.getElementById('prompt');
function updatePrompt() {
  if (quizState.active) { promptEl.style.display = 'none'; return; }
  if (chatActive) { promptEl.style.display = 'none'; return; }
  if (pickupActive) { promptEl.style.display = 'none'; return; }
  if (readingBook) { promptEl.style.display = 'none'; return; }
  if (pickupWalkHome) {
    promptEl.innerHTML = '和' + parentLabel() + '一起走到校门…';
    promptEl.style.display = 'block';
    return;
  }
  if (rideActive) { promptEl.style.display = 'block'; return; }
  if (atHome && !stateLock) {
    const touchR = IS_TOUCH ? 1.5 : 1;
    let found = null;
    for (const it of homeInteractables) {
      if (girl.position.distanceTo(it.pos) < it.radius * touchR) { found = it; break; }
    }
    if (found) { promptEl.innerHTML = fitPrompt(found.prompt); promptEl.style.display = 'block'; }
    else { promptEl.innerHTML = '在家：吃饭 / 写作业 / 玩耍 / 睡觉'; promptEl.style.display = 'block'; }
    return;
  }
  // 家长等待时给出引导（玩家在建筑楼顶/楼层时优先显示“按 E 下楼”，故此处排除）
  if (!stateLock && !currentRooftop && !currentFloorBuilding &&
      parentNPC && (parentState === 'approaching' || parentState === 'waiting')) {
    const d = girl.position.distanceTo(parentNPC.position);
    promptEl.innerHTML = d < 6
      ? fitPrompt('和<b>' + parentLabel() + '</b>回家？按 <b>E</b> 选择交通方式')
      : '👨‍👧 <b>' + parentLabel() + '</b>在校门口等你，快去找他一起回家';
    promptEl.style.display = 'block';
    return;
  }
  if (currentRooftop) {
    promptEl.innerHTML = fitPrompt('在<b>' + currentRooftop.name + '</b>楼顶　按 <b>E</b> 下楼');
    promptEl.style.display = 'block';
    return;
  }
  if (currentFloorBuilding) {
    promptEl.innerHTML = fitPrompt('在<b>' + currentFloorBuilding.name + '</b> ' + currentFloor + 'F　按 <b>E</b> 乘电梯');
    promptEl.style.display = 'block';
    return;
  }
  if (stateLock) {
    let txt = '';
    if (currentState === 'class') txt = fitPrompt('正在<b>上' + (currentPeriod.subject ? SUBJECT_LABEL[currentPeriod.subject] : '') + '课</b>　按 <b>E</b> 下课');
    else if (currentState === 'morningRead') txt = fitPrompt('正在<b>早读</b>　合上书本朗读　按 <b>E</b> 结束');
    else if (currentState === 'toilet') txt = fitPrompt('正在<b>上卫生间</b>　按 <b>E</b> 完成');
    else if (currentState === 'library') txt = fitPrompt('正在<b>阅读</b>　按 <b>E</b> 离开');
    else if (currentState === 'canteen') txt = fitPrompt(currentDish
      ? '正在吃<b>' + currentDish.icon + ' ' + currentDish.name + '</b>　按 <b>E</b> 离开'
      : '正在<b>用餐</b>　按 <b>E</b> 离开');
    else if (currentState === 'swing') txt = fitPrompt('正在<b>荡秋千</b>　按 <b>E</b> 下来');
    else if (currentState === 'play') txt = fitPrompt('正在<b>玩滑梯</b>　按 <b>E</b> 结束');
    else if (currentState === 'basket') txt = IS_TOUCH ? '瞄准篮筐，点<b>投篮</b>按钮投篮　点<b>交互</b>结束' : '瞄准篮筐，按 <b>空格</b>/<b>点击</b>投篮　按 <b>E</b> 结束';
    else if (currentState === 'gym') txt = fitPrompt('正在<b>体育馆锻炼</b>　按 <b>E</b> 结束');
    else if (currentState === 'dorm') txt = fitPrompt('正在<b>宿舍午休</b>　按 <b>E</b> 起床');
    else if (currentState === 'lab') txt = fitPrompt('正在<b>做实验</b>　按 <b>E</b> 结束');
    else if (currentState === 'admin') txt = fitPrompt('正在<b>交作业</b>　按 <b>E</b> 离开');
    else if (currentState === 'homeEat') txt = fitPrompt('正在<b>吃晚饭</b>　按 <b>E</b> 离开餐桌');
    else if (currentState === 'homeWork') txt = fitPrompt('正在<b>写作业</b>　按 <b>E</b> 合上课本');
    else if (currentState === 'homePlay') txt = fitPrompt('正在<b>玩耍</b>　按 <b>E</b> 收拾玩具');
    else if (currentState === 'homeSleep') txt = fitPrompt('正在<b>睡觉</b>　按 <b>E</b> 起床');
    else txt = ACT_HINT + ' 结束';
    promptEl.innerHTML = txt; promptEl.style.display = 'block';
    return;
  }
  let found = null;
  const touchR = IS_TOUCH ? 1.5 : 1;
  for (const it of interactables) {
    if (girl.position.distanceTo(it.pos) < it.radius * touchR) { found = it; break; }
  }
  if (found) {
    let t = found.prompt;
    if (IS_TOUCH && found.state === 'basket') t = '点 <b>交互</b> 打<b>篮球</b>（拖拽转视角，点<b>投篮</b>按钮投篮）';
    // 教室入口：早读时段提示改为"早读"
    if (found.state === 'class' && currentPeriod.type === 'read') t = '按 <b>E</b> 进教室<b>早读</b>📖';
    promptEl.innerHTML = fitPrompt(t); promptEl.style.display = 'block';
  }
  else if (chatCooldown <= 0) {
    const st = npcNearby();
    if (st) {
      promptEl.innerHTML = fitPrompt('按 <b>E</b> 与<b>' + st.def.name + '</b>聊天');
      promptEl.style.display = 'block';
    } else promptEl.style.display = 'none';
  } else promptEl.style.display = 'none';
  maybeSpeakPrompt();
}

// 触屏：附近出现提示时自动朗读（节流）
let lastPromptHtml = '';
let lastSpeakT = 0;
function maybeSpeakPrompt() {
  if (!IS_TOUCH) return;
  const html = promptEl.innerHTML;
  const now = performance.now();
  if (html && html !== lastPromptHtml && now - lastSpeakT > 1800) {
    lastPromptHtml = html;
    lastSpeakT = now;
    speakText(html.replace(/<[^>]*>/g, '').replace(/　/g, '，'));
  }
}

/* ============================================================
   动画主循环
============================================================ */
const loopClock = new THREE.Clock();
let walkPhase = 0;
let statTicker = 0;

function update(dt) {
  // 时间推进（到家后冻结时间，必须睡觉才能进入次日）
  if (!atHome) dayTime += dt * (fastForward ? 4 : 1);
  if (dayTime >= DAY_LEN) { dayTime -= DAY_LEN; dayCount++; fastForward = false; updateFFUI(); }
  const prevPeriodType = currentPeriod.type;
  currentPeriod = periodAt(hourNow(dayTime));
  if (currentPeriod.type !== prevPeriodType) {
    updateStateUI();
    playBell(currentPeriod.type === 'class' || currentPeriod.type === 'read');
    routeStudentAll();
    // 新的一天（早读）清理昨日残留的接送家长，避免阻塞当天放学
    if (currentPeriod.type === 'read') {
      removeParent();
      // 老师新一天回讲台（上一天夜晚已"回家"消失）
      if (teacherNPC && !teacherNPC.visible) {
        teacherNPC.position.copy(teacherPodiumPos);
        teacherNPC.position.y = 0;
        teacherNPC.visible = true;
      }
      teacherMode = 'podium'; teacherScheduleMode = 'podium'; teacherPath = [];
    }
    // 放学时爸妈来接
    if (currentPeriod.type === 'after' && !parentNPC) {
      spawnParent();
    }
  }

  // 状态计时（答题中不自动退出，由答题流程结束状态；点菜面板打开时暂停计时）
  if (!menuActive) stateTimer += dt;
  const def = currentState ? stateDefs[currentState] : null;
  if (stateLock && def && def.time > 0 && stateTimer > def.time && !quizState.active) {
    exitState();
  }

  // 楼顶淡入淡出
  if (fadePhase === 1) {
    fadeTimer += dt;
    if (fadeTimer >= 0.32) {
      if (fadeAction) { fadeAction(); fadeAction = null; }
      fadePhase = 2; fadeTimer = 0;
      fadeEl.style.opacity = '0';
    }
  } else if (fadePhase === 2) {
    fadeTimer += dt;
    if (fadeTimer >= 0.32) { fadePhase = 0; fadeTimer = 0; }
  }
  // 聊天冷却
  if (chatCooldown > 0) chatCooldown = Math.max(0, chatCooldown - dt);
  // 食堂用餐：食物逐渐被吃掉
  updateDishEating(dt);
  // 接送面板冷却
  if (pickupCooldown > 0) pickupCooldown = Math.max(0, pickupCooldown - dt);

  // 体力缓慢消耗（跑动更费体力）
  stats.energy -= (keys['ShiftLeft'] || keys['ShiftRight'] ? 0.3 : 0.1) * dt;
  clampStats();
  statTicker += dt;
  if (statTicker > 0.25) { statTicker = 0; updateStatsUI(); updateStateUI(); }
  // 自动存档节流（5s）
  autoSaveTimer += dt;
  if (autoSaveTimer >= 5) { autoSaveTimer = 0; doSave(); }

  // 玩家路径移动（执行状态时自动走到目标点）
  // 手动摇杆/键盘可打断轻点寻路
  const manualMoveActive = (keys['KeyW'] || keys['KeyS'] || keys['KeyA'] || keys['KeyD'] ||
                            touchMove.fwd !== 0 || touchMove.strafe !== 0);
  if (!stateLock && manualMoveActive && girl.userData.path) {
    girl.userData.path = null;
    girl.userData.tapArrive = false;
  }
  const path = girl.userData.path;
  moving = false; running = false;
  if (fadePhase > 0 || chatActive || pickupActive || readingBook || rideActive || menuActive) {
    // 淡入淡出 / 聊天 / 阅读 / 接送 / 乘车期间禁止自由移动
    // （到家后允许走动去吃饭/写作业/玩耍/睡觉，位置由下方 HOME 边界夹住）
  } else if (pickupWalkHome) {
    // 和爸爸一起走向校门（自动跟随，不响应操作）
    const tx = 0, tz = GATE_Z + 8;
    const dir = new THREE.Vector3(tx - girl.position.x, 0, tz - girl.position.z);
    const dist = dir.length();
    if (dist > 1) {
      dir.normalize().multiplyScalar(SPEED * 0.55 * dt);
      girl.position.x += dir.x;
      girl.position.z += dir.z;
      walkPhase += dt * 8;
      moving = true;
    } else {
      finishPickupWalkHome();
    }
  } else if (path && path.length) {
    const tp = path[0];
    const dir = new THREE.Vector3(tp.x - girl.position.x, 0, tp.z - girl.position.z);
    const dist = dir.length();
    if (dist > 0.3) {
      dir.normalize().multiplyScalar(SPEED * 0.6 * dt);
      girl.position.x += dir.x;
      girl.position.z += dir.z;
      walkPhase += dt * 8;
      moving = true;
    } else {
      path.shift();
    }
    if (!path.length) {
      girl.userData.path = null;
      // 轻点到达：自动交互附近的设施（点教室 → 走到 → 自动上课）
      if (girl.userData.tapArrive) {
        girl.userData.tapArrive = false;
        if (chatCooldown <= 0) {
          const list = atHome ? homeInteractables : interactables;
          for (const it of list) {
            if (girl.position.distanceTo(it.pos) < it.radius * (IS_TOUCH ? 1.5 : 1)) { tryInteract(); break; }
          }
        }
      }
    }
  } else if (!stateLock) {
    const forward = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));
    const move = new THREE.Vector3();
    if (keys['KeyW']) move.add(forward);
    if (keys['KeyS']) move.sub(forward);
    if (keys['KeyD']) move.add(right);
    if (keys['KeyA']) move.sub(right);
    // 触屏：叠加虚拟摇杆
    if (touchMove.fwd !== 0 || touchMove.strafe !== 0) {
      move.addScaledVector(forward, touchMove.fwd);
      move.addScaledVector(right, touchMove.strafe);
    }
    running = (keys['ShiftLeft'] || keys['ShiftRight']) || touchRun;
    const sp = running ? RUN : SPEED;
    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(sp * dt);
      girl.position.x += move.x;
      girl.position.z += move.z;
      yaw = Math.atan2(move.x, move.z);
      walkPhase += dt * (running ? 16 : 10);
      moving = true;
    }
    // 空格：在地面立即起跳；在空中记入缓冲，落地瞬间自动起跳
    if (keys['Space']) {
      if (onGround) { yVel = 9; onGround = false; }
      else jumpBuffer = 0.15;
    }
  }

  // 重力（滑梯动画期间由动画控制 Y；乘车期间由车辆控制 Y，不下落）
  if (slidePhase < 0 && !rideActive) {
    if (!onGround) {
      yVel -= GRAVITY * dt;
      girl.position.y += yVel * dt;
      if (girl.position.y <= floorLevel) { girl.position.y = floorLevel; yVel = 0; onGround = true; }
    } else {
      girl.position.y = floorLevel;
    }
  }
  gy = girl.position.y;

  // 地面层（1F）：若走出建筑门洞范围，恢复正常地面碰撞
  if (currentFloorBuilding && floorLevel === 0) {
    const b = currentFloorBuilding;
    if (girl.position.x < b.x - b.w / 2 || girl.position.x > b.x + b.w / 2 ||
        girl.position.z < b.z - b.d / 2 || girl.position.z > b.z + b.d / 2) {
      currentFloorBuilding = null;
    }
  }

  // 楼顶/楼层边界限制（替代地面碰撞，楼层上同样限制在建筑占地内避免空中走路）
  const boundaryBuilding = currentRooftop || currentFloorBuilding;
  if (rideActive) {
    // 乘车期间：不碰撞、不夹墙，位置完全由 updateRide 控制
  } else if (boundaryBuilding) {
    const b = boundaryBuilding;
    const m = 0.8;
    girl.position.x = Math.max(b.x - b.w / 2 + m, Math.min(b.x + b.w / 2 - m, girl.position.x));
    girl.position.z = Math.max(b.z - b.d / 2 + m, Math.min(b.z + b.d / 2 - m, girl.position.z));
  } else if (atHome) {
    // 在家：家的墙体未注册为碰撞体，直接把玩家夹在房间内（留 0.8m 墙厚余量）
    const m = 0.8;
    girl.position.x = Math.max(HOME.cx - HOME.w / 2 + m, Math.min(HOME.cx + HOME.w / 2 - m, girl.position.x));
    girl.position.z = Math.max(HOME.cz - HOME.d / 2 + m, Math.min(HOME.cz + HOME.d / 2 - m, girl.position.z));
  } else if (slidePhase < 0) {
    collidePlayer(girl.position);
  }

  // 朝向（滑梯动画期间由动画控制朝向；乘车期间由 startRideHome 固定）
  if (slidePhase < 0 && !rideActive) {
    if (path && path.length) {
      const tp = path[0];
      girl.rotation.y = Math.atan2(tp.x - girl.position.x, tp.z - girl.position.z);
    } else if (girl.userData.targetRot !== undefined) {
      girl.rotation.y = girl.userData.targetRot;
    } else if (!stateLock) {
      girl.rotation.y = yaw;
    }
  }

  // 走路 / 坐下动画
  if (moving && onGround) {
    const s = Math.sin(walkPhase);
    legL.rotation.x = s * 0.6;
    legR.rotation.x = -s * 0.6;
    armL.rotation.x = -s * 0.5;
    armR.rotation.x = s * 0.5;
    // 走路微起伏：抬腿瞬间身体微升，消除"踩泥"感（仅地面行走；滑梯/乘车由各自逻辑覆盖 y）
    if (slidePhase < 0 && !rideActive) girl.position.y = floorLevel + Math.abs(s) * 0.06;
  } else if (girl.userData.sitting && !girl.userData.path) {
    legL.rotation.x = -1.2; legR.rotation.x = -1.2;
    armL.rotation.x = -0.6; armR.rotation.x = -0.6;
    // 坐下时臀部落在凳面高度（重力分支每帧先归位 floorLevel，此处再加偏移不会累积）
    girl.position.y = floorLevel + SIT_Y;
  } else {
    legL.rotation.x *= 0.8; legR.rotation.x *= 0.8;
    armL.rotation.x *= 0.8; armR.rotation.x *= 0.8;
  }

  // 马尾飘动
  const t = performance.now() * 0.005;
  if (ponytails.length) {
    ponytails[0].tail.rotation.z = Math.sin(t) * 0.15 - 0.1;
    ponytails[1].tail.rotation.z = -Math.sin(t) * 0.15 + 0.1;
  }

  // 秋千 / 跷跷板动画
  if (currentState === 'swing' && !girl.userData.path && swing.userData.swingSeat) {
    const sw = Math.sin(performance.now() * 0.002) * 0.5;
    swing.userData.swingSeat.rotation.x = sw;
    girl.position.y = Math.abs(Math.sin(performance.now() * 0.002)) * 0.5;
    gy = girl.position.y;
  } else if (swing.userData.swingSeat) {
    swing.userData.swingSeat.rotation.x *= 0.9;
  }
  if (seesaw.userData.board) {
    seesaw.userData.board.rotation.z = Math.sin(performance.now() * 0.0015) * 0.12;
  }
  // 国旗飘动：细分平面顶点 z 位移波浪，靠旗杆端(x=-1.6)振幅0、自由端(x=+1.6)振幅大
  {
    const time = performance.now() * 0.003;
    const pos = flag.geometry.attributes.position;
    if (!flag.userData.orig) {
      flag.userData.orig = pos.array.slice();
      flag.geometry.computeVertexNormals();
    }
    const orig = flag.userData.orig as Float32Array;
    for (let i = 0; i < pos.count; i++) {
      const lx = orig[i * 3];          // 本地 x：-1.6(靠杆) ~ +1.6(自由端)
      const ly = orig[i * 3 + 1];
      const f = (lx + 1.6) / 3.2;      // 固定端 0 → 自由端 1
      const wave = Math.sin(time * 2 - f * 5) * 0.28 * f;
      pos.setXYZ(i, lx, ly, wave);
    }
    pos.needsUpdate = true;
    flag.geometry.computeVertexNormals();
  }

  // 滑梯动画（到达 slideSpot 后自动循环：爬梯→滑下→走回）
  if (currentState === 'play' && !girl.userData.path && slidePhase < 0) {
    slidePhase = 0; slideTimer = 0;
  }
  if (slidePhase >= 0) {
    slideTimer += dt;
    const cx = PLAY.cx, cz = PLAY.cz;
    const dur = [1.0, 1.6, 0.4, 1.8, 1.2];
    const p = Math.min(1, slideTimer / dur[slidePhase]);
    if (slidePhase === 0) {           // 走向楼梯底
      girl.position.x = THREE.MathUtils.lerp(cx - 2, cx, p);
      girl.position.z = THREE.MathUtils.lerp(cz, cz - 1, p);
      girl.position.y = 0;
      girl.rotation.y = Math.atan2(2, -1);
      walkPhase += dt * 8;
      const s = Math.sin(walkPhase);
      legL.rotation.x = s * 0.6; legR.rotation.x = -s * 0.6;
      armL.rotation.x = -s * 0.5; armR.rotation.x = s * 0.5;
    } else if (slidePhase === 1) {    // 爬梯到平台
      girl.position.x = cx;
      girl.position.z = cz - 1 + p;
      girl.position.y = THREE.MathUtils.lerp(0, 3.6, p);
      girl.rotation.y = Math.PI;
      walkPhase += dt * 6;
      const s = Math.sin(walkPhase);
      legL.rotation.x = s * 0.5; legR.rotation.x = -s * 0.5;
      armL.rotation.x = -s * 0.6; armR.rotation.x = s * 0.6;
    } else if (slidePhase === 2) {    // 移到滑道口
      girl.position.x = cx;
      girl.position.z = cz + p * 0.5;
      girl.position.y = 3.5;
      girl.rotation.y = 0;
      legL.rotation.x = -0.8; legR.rotation.x = -0.8;
      armL.rotation.x = -0.3; armR.rotation.x = -0.3;
    } else if (slidePhase === 3) {    // 滑下
      const st = p;
      girl.position.x = cx;
      girl.position.z = cz + 0.5 + st * 4.5;
      girl.position.y = 3.5 - st * st * 3.3;
      girl.rotation.y = 0;
      // 坐姿前倾
      legL.rotation.x = -1.3; legR.rotation.x = -1.3;
      armL.rotation.x = -0.4; armR.rotation.x = -0.4;
    } else if (slidePhase === 4) {    // 走回起点
      girl.position.x = THREE.MathUtils.lerp(cx, cx - 2, p);
      girl.position.z = THREE.MathUtils.lerp(cz + 5, cz, p);
      girl.position.y = 0;
      girl.rotation.y = Math.atan2(-2, -5);
      walkPhase += dt * 8;
      const s = Math.sin(walkPhase);
      legL.rotation.x = s * 0.6; legR.rotation.x = -s * 0.6;
      armL.rotation.x = -s * 0.5; armR.rotation.x = s * 0.5;
    }
    gy = girl.position.y;
    if (p >= 1) { slidePhase = (slidePhase + 1) % 5; slideTimer = 0; }
  }

  // 喷泉水花
  updateFountain(dt);

  // NPC 更新
  updateNPCs(dt);
  updateFriendFollow(dt);
  updateParent(dt);
  updateTeacher(dt);
  updateRide(dt);

  // 篮球
  if (bball.active && !girl.userData.path) {
    updateBall(dt);
    // 时间到了自动结束
    if (stateTimer > 60) exitState();
  }

  // 车辆移动（全在校园外）
  cars.forEach(c => {
    const r = c.userData;
    r.t += r.speed * r.dir;
    if (r.road === 'S') { c.position.set(r.t, 0, ringZ1); c.rotation.y = r.dir > 0 ? 0 : Math.PI; }
    else if (r.road === 'N') { c.position.set(r.t, 0, ringZ2); c.rotation.y = r.dir > 0 ? 0 : Math.PI; }
    else if (r.road === 'E') { c.position.set(ringX1, 0, r.t); c.rotation.y = r.dir > 0 ? -Math.PI / 2 : Math.PI / 2; }
    else if (r.road === 'W') { c.position.set(ringX2, 0, r.t); c.rotation.y = r.dir > 0 ? -Math.PI / 2 : Math.PI / 2; }
    else if (r.road === 'Oz170') { c.position.set(r.t, 0, 170); c.rotation.y = r.dir > 0 ? 0 : Math.PI; }
    else if (r.road === 'Oz-170') { c.position.set(r.t, 0, -170); c.rotation.y = r.dir > 0 ? 0 : Math.PI; }
    else if (r.road === 'Ox165') { c.position.set(165, 0, r.t); c.rotation.y = r.dir > 0 ? -Math.PI / 2 : Math.PI / 2; }
    else if (r.road === 'Ox-165') { c.position.set(-165, 0, r.t); c.rotation.y = r.dir > 0 ? -Math.PI / 2 : Math.PI / 2; }
    if (r.t > 185) r.t = -185;
    if (r.t < -185) r.t = 185;
  });

  // 云
  clouds.forEach(cl => {
    cl.position.x += 0.02;
    if (cl.position.x > 190) cl.position.x = -190;
  });

  applySky();
  updateCamera();
  updatePrompt();
}

function routeStudentAll() {
  npcs.forEach(st => { st.zoneKey = currentPeriod.type; routeStudent(st, currentPeriod.type); });
}

// 喷泉水花粒子 + 水柱脉动 + 水面涟漪
const fountainTime0 = performance.now();
function updateFountain(dt: number) {
  const time = (performance.now() - fountainTime0) * 0.001;
  // 水柱脉动
  fountain.jet.scale.y = 1 + Math.sin(time * 3.5) * 0.1;
  fountain.jet.material.opacity = 0.4 + Math.abs(Math.sin(time * 3.5)) * 0.2;
  // 水面涟漪：透明度轻微脉动
  (fountain.water.material as THREE.MeshStandardMaterial).opacity = 0.75 + Math.sin(time * 2) * 0.1;
  // 粒子物理
  const pos = fountain.drops.geometry.attributes.position as THREE.BufferAttribute;
  const parts = fountain.drops.userData.parts as { vx: number; vy: number; vz: number; life: number }[];
  const count = fountain.drops.userData.count as number;
  const g = 14;                        // 喷泉下落重力（小于角色 GRAVITY，显飘逸）
  const cx = FOUNTAIN.x, cz = FOUNTAIN.z;
  const surfaceY = 1.3;
  for (let i = 0; i < count; i++) {
    const p = parts[i];
    p.life -= dt;
    p.vy -= g * dt;
    const ix = i * 3;
    const arr = pos.array as Float32Array;
    arr[ix] += p.vx * dt;
    arr[ix + 1] += p.vy * dt;
    arr[ix + 2] += p.vz * dt;
    // 落回水面或寿命到 → 重新从喷口喷出
    if (arr[ix + 1] < surfaceY || p.life <= 0) {
      // 中央喷口略带随机偏移，向上 + 水平散布
      const spread = Math.random() * 0.4;
      const ang = Math.random() * Math.PI * 2;
      arr[ix] = cx + Math.cos(ang) * spread;
      arr[ix + 1] = surfaceY + Math.random() * 0.3;
      arr[ix + 2] = cz + Math.sin(ang) * spread;
      p.vy = 7 + Math.random() * 3;          // 上升初速
      p.vx = Math.cos(ang) * (1 + Math.random() * 1.5);
      p.vz = Math.sin(ang) * (1 + Math.random() * 1.5);
      p.life = 2 + Math.random();
    }
  }
  pos.needsUpdate = true;
}

/* ============================================================
   老师作息：讲台讲课 ⇄ 行政楼办公室办公 ⇄ 夜晚回家
   - 上课/早读：讲台前讲课（科目牌显示）
   - 课间/课间操/午休/放学等：走去行政楼办公室，坐办公桌后批改作业
   - 夜晚：与学生一样走到校门外"回家"消失，次日早读再出现
============================================================ */
const TEACHER_SPEED = 4.6;
// 老师办公位：行政楼前台桌后，面朝南（玩家进门即可看到）
const teacherDeskPos = new THREE.Vector3(ADMIN.cx, 0, ADMIN.cz - 1.2);
// 讲台位：教室北墙前，面朝学生（+z）
const teacherPodiumPos = new THREE.Vector3(0, 0, -38);

// 目标作息 → 老师应处的模式
function teacherTargetMode() {
  const t = currentPeriod.type;
  if (atHome || rideActive || pickupWalkHome) return 'hidden';
  if (t === 'class' || t === 'read') return 'podium';
  if (t === 'night') return 'hidden';       // 与学生同时回家
  return 'office';                           // 课间/课间操/午休/活动课/放学：办公室办公
}

function routeTeacher(target: THREE.Vector3, mode: string) {
  const path = findPath(teacherNPC.position.x, teacherNPC.position.z, target.x, target.z);
  if (path && path.length) { teacherPath = path; }
  else { teacherPath = []; teacherNPC.position.copy(target); teacherMode = mode; }
  teacherArriveMode = mode;
}

function updateTeacher(dt) {
  if (!teacherNPC) return;
  const want = teacherTargetMode();

  // 模式切换：安排路线（正在聊天时不打断，聊天判定按当前位置算）
  if (want !== teacherScheduleMode && !chatActive) {
    teacherScheduleMode = want;
    if (want === 'podium') {
      routeTeacher(teacherPodiumPos, 'podium');
    } else if (want === 'office') {
      routeTeacher(teacherDeskPos, 'office');
    } else if (want === 'hidden') {
      // 夜晚/离校：走到校门外消失
      routeTeacher(new THREE.Vector3(0, 0, GATE_Z + 8), 'gone');
    }
    // 离开讲台时立即收起科目牌（老师已不站在讲台）
    if (want !== 'podium' && subjectBoard) subjectBoard.visible = false;
  }

  // 沿路径行走（被玩家叫住聊天时暂停赶路，面朝玩家）
  if (chatActive && chatNPC === teacherChat && teacherPath.length) {
    const dx = girl.position.x - teacherNPC.position.x;
    const dz = girl.position.z - teacherNPC.position.z;
    teacherNPC.rotation.y = Math.atan2(dx, dz);
    const ud = teacherNPC.userData;
    ud.legL.rotation.x *= 0.85; ud.legR.rotation.x *= 0.85;
    ud.armL.rotation.x *= 0.85; ud.armR.rotation.x *= 0.85;
    return;
  }
  if (teacherPath.length) {
    const target = teacherPath[0];
    const dx = target.x - teacherNPC.position.x;
    const dz = target.z - teacherNPC.position.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.7) {
      teacherPath.shift();
      if (!teacherPath.length) {
        teacherMode = teacherArriveMode;
        if (teacherArriveMode === 'gone') teacherNPC.visible = false;
        else teacherNPC.position.y = teacherArriveMode === 'office' ? SIT_Y : 0;
      }
    } else {
      const v = TEACHER_SPEED * dt;
      teacherNPC.position.x += (dx / d) * v;
      teacherNPC.position.z += (dz / d) * v;
      teacherNPC.position.y = 0;
      teacherNPC.rotation.y = Math.atan2(dx, dz);
      // 走路摆臂摆腿
      teacherNPC.userData.idleT += dt;
      const s = Math.sin(teacherNPC.userData.idleT * 7);
      const ud = teacherNPC.userData;
      ud.legL.rotation.x = s * 0.5; ud.legR.rotation.x = -s * 0.5;
      ud.armL.rotation.x = -s * 0.4; ud.armR.rotation.x = s * 0.4;
      return;
    }
  }

  const ud = teacherNPC.userData;
  // 到岗后的姿态
  if (teacherMode === 'podium') {
    teacherNPC.visible = true;
    // 科目牌内容
    const label = currentPeriod.type === 'read' ? '早读 · 语文'
      : (SUBJECT_LABEL[currentPeriod.subject] || '语文') + ' 课';
    if (subjectBoard) {
      if (!subjectBoard.visible || subjectBoard.userData.label !== label) {
        drawSubjectBoard(label);
        subjectBoard.userData.label = label;
      }
      subjectBoard.visible = true;
    }
    // 老师面朝学生（+z），讲台前轻微踱步/手势
    ud.idleT += dt;
    const t = ud.idleT;
    teacherNPC.rotation.y = Math.sin(t * 0.6) * 0.25;
    // 手臂小幅摆动（像在讲课/指点）
    ud.armL.rotation.x = -0.3 + Math.sin(t * 2.2) * 0.18;
    ud.armR.rotation.x = -0.2 + Math.cos(t * 2.2) * 0.22;
    // 身体微幅起伏
    teacherNPC.position.y = Math.abs(Math.sin(t * 1.8)) * 0.04;
    ud.legL.rotation.x *= 0.85; ud.legR.rotation.x *= 0.85;
  } else if (teacherMode === 'office') {
    teacherNPC.visible = true;
    if (subjectBoard) subjectBoard.visible = false;
    if (chatActive && chatNPC === teacherChat) return;   // 聊天中保持面向玩家
    // 办公室坐姿：面朝南（0），批改作业的手臂动作
    ud.idleT += dt;
    const t = ud.idleT;
    teacherNPC.position.y = SIT_Y;
    if (teacherChat.baseRot === undefined) teacherNPC.rotation.y = 0;
    ud.legL.rotation.x = -1.2; ud.legR.rotation.x = -1.2;
    // 批改作业：手臂前伸小幅挥动（红笔批注）
    ud.armL.rotation.x = -0.7 + Math.sin(t * 3.2) * 0.1;
    ud.armR.rotation.x = -0.6 + Math.cos(t * 3.2) * 0.12;
  } else {
    // hidden / gone / 路上前往 gone
    if (subjectBoard) subjectBoard.visible = false;
    if (teacherMode !== 'gone') teacherNPC.visible = false;
  }
}

function updateNPCs(dt) {
  npcs.forEach(st => {
    // 已经回家的NPC不更新
    if (st.wentHome) return;

    // 聊天中的NPC停止移动
    if (chatActive && chatNPC === st) {
      // 面向玩家
      const dx = girl.position.x - st.group.position.x;
      const dz = girl.position.z - st.group.position.z;
      st.group.rotation.y = Math.atan2(dx, dz);
      // 站立动画
      const ud = st.group.userData;
      ud.legL.rotation.x *= 0.8;
      ud.legR.rotation.x *= 0.8;
      ud.armL.rotation.x *= 0.8;
      ud.armR.rotation.x *= 0.8;
      return;
    }
    if (st.path.length) {
      const target = st.path[0];
      const dx = target.x - st.group.position.x;
      const dz = target.z - st.group.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.7) {
        st.path.shift();
        if (!st.path.length) {
          st.state = st.arrive;
          st.baseRot = st.group.rotation.y;   // 待机摆动以当前朝向为基准
          // 如果到达状态是回家，则让NPC消失
          if (st.arrive === 'goHome') {
            st.wentHome = true;
            st.group.visible = false;
          }
        }
      } else {
        const v = st.speed * dt;
        st.group.position.x += (dx / d) * v;
        st.group.position.z += (dz / d) * v;
        st.group.position.y = 0;
        st.group.rotation.y = Math.atan2(dx, dz);
        st.walkPhase += dt * 7;
        st.state = 'walk';
      }
    }
    const ud = st.group.userData;
    if (st.state === 'sit') {
      ud.legL.rotation.x = -1.2; ud.legR.rotation.x = -1.2;
      ud.armL.rotation.x = -0.6; ud.armR.rotation.x = -0.6;
      // 坐姿：同样落到凳面高度（走路分支每帧先归 y=0，此处加偏移不会累积）
      st.group.position.y = SIT_Y;
      if (!st.path.length) st.group.rotation.y = Math.PI;
    } else if (st.state === 'walk') {
      const s = Math.sin(st.walkPhase);
      ud.legL.rotation.x = s * 0.5; ud.legR.rotation.x = -s * 0.5;
      ud.armL.rotation.x = -s * 0.4; ud.armR.rotation.x = s * 0.4;
    } else {
      ud.legL.rotation.x *= 0.8; ud.legR.rotation.x *= 0.8;
      ud.armL.rotation.x *= 0.8; ud.armR.rotation.x *= 0.8;
      // 待机：轻微左右转身 + 呼吸起伏，显得有生气
      if (!st.path.length && !chatActive) {
        st.idleT = (st.idleT || 0) + dt;
        if (st.baseRot === undefined) st.baseRot = st.group.rotation.y;
        st.group.rotation.y = st.baseRot + Math.sin(st.idleT * 0.9) * 0.08;
        st.group.position.y = Math.abs(Math.sin(st.idleT * 1.6)) * 0.03;
      }
    }
  });
}

/* ============================================================
   父母接送系统（爸爸 / 妈妈 随机）
============================================================ */
let parentNPC = null;
let parentState = 'none';    // none / approaching / waiting / leaving
let parentSex = 'dad';       // dad / mom
let pickupActive = false;
let pickupCooldown = 0;      // 关闭接送面板后的短暂冷却，避免立刻重开
const PARENT_MEET = new THREE.Vector3(0, 0, GATE_Z - 8); // 校门内侧广场：家长固定在这里等
const pickupEl = document.getElementById('pickup');
const pickupHeadEl = document.getElementById('pickupHead');

function parentLabel() { return parentSex === 'mom' ? '妈妈' : '爸爸'; }

function spawnParent() {
  if (parentNPC) return;
  // 随机爸爸或妈妈
  parentSex = Math.random() < 0.5 ? 'mom' : 'dad';
  if (parentSex === 'mom') {
    parentNPC = makeStudent({
      skin: 0xf8d0b0, hair: 0x3e2723, top: 0xc2185b, bottom: 0x4a148c, shoe: 0x1a1a1a,
      ponytails: true,
    });
  } else {
    parentNPC = makeStudent({
      skin: 0xf5cba0, hair: 0x212121, top: 0x424242, bottom: 0x263238, shoe: 0x1a1a1a,
      ponytails: false,
    });
  }
  parentNPC.scale.setScalar(1.15);
  parentNPC.position.set(0, 0, GATE_Z + 12);   // 从校门外走进来
  parentNPC.userData.walkPhase = 0;
  scene.add(parentNPC);
  parentState = 'approaching';
  promptEl.innerHTML = '👨‍👧 ' + parentLabel() + '来接你啦，正在校门口等你…';
  promptEl.style.display = 'block';
}

// 彻底清理接送家长 + 回家选择状态（新的一天 / 重置位置 / 到家兜底）
function removeParent() {
  if (parentNPC) { scene.remove(parentNPC); parentNPC = null; }
  parentState = 'none';
  pickupWalkHome = false;
  pickupActive = false;
  pickupEl.style.display = 'none';
}

function animateParentWalk(s) {
  if (!parentNPC) return;
  const ud = parentNPC.userData;
  ud.legL.rotation.x = s * 0.5;
  ud.legR.rotation.x = -s * 0.5;
  ud.armL.rotation.x = -s * 0.4;
  ud.armR.rotation.x = s * 0.4;
}
function animateParentIdle() {
  if (!parentNPC) return;
  const ud = parentNPC.userData;
  ud.legL.rotation.x *= 0.8;
  ud.legR.rotation.x *= 0.8;
  ud.armL.rotation.x *= 0.8;
  ud.armR.rotation.x *= 0.8;
}

function updateParent(dt) {
  // 到家后不应再有接送的家长；若残留则清掉
  if (atHome) {
    if (parentNPC) removeParent();
    return;
  }
  if (!parentNPC) return;

  if (parentState === 'approaching') {
    // 走到校门内侧固定集合点等待（不再追着玩家跑，避免永远追不上）
    const dx = PARENT_MEET.x - parentNPC.position.x;
    const dz = PARENT_MEET.z - parentNPC.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 1.2) {
      parentNPC.position.copy(PARENT_MEET);
      parentState = 'waiting';
    } else {
      const sp = 3.4 * dt;
      parentNPC.position.x += (dx / dist) * sp;
      parentNPC.position.z += (dz / dist) * sp;
      parentNPC.rotation.y = Math.atan2(dx, dz);
      parentNPC.userData.walkPhase += dt * 7;
      animateParentWalk(Math.sin(parentNPC.userData.walkPhase));
    }
  } else if (parentState === 'waiting') {
    const dx = girl.position.x - parentNPC.position.x;
    const dz = girl.position.z - parentNPC.position.z;
    parentNPC.rotation.y = Math.atan2(dx, dz);
    animateParentIdle();
    // 玩家靠近 → 弹出回家选择（可重复触发：ESC 关闭后靠近仍会再开）
    if (!pickupActive && !pickupWalkHome && pickupCooldown <= 0 &&
        !quizState.active && Math.hypot(dx, dz) < 6) {
      openPickupUI();
    }
  } else if (parentState === 'leaving') {
    const tx = 0, tz = GATE_Z + 15;
    const dx = tx - parentNPC.position.x;
    const dz = tz - parentNPC.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 1) {
      removeParent();
    } else {
      const sp = 3.4 * dt;
      parentNPC.position.x += (dx / dist) * sp;
      parentNPC.position.z += (dz / dist) * sp;
      parentNPC.rotation.y = Math.atan2(dx, dz);
      parentNPC.userData.walkPhase += dt * 7;
      animateParentWalk(Math.sin(parentNPC.userData.walkPhase));
    }
  }
}

function openPickupUI() {
  pickupActive = true;
  pickupHeadEl.textContent = parentLabel() + '来接你啦！';
  pickupEl.style.display = 'block';
  if (document.pointerLockElement) document.exitPointerLock();
}

function closePickupUI() {
  pickupActive = false;
  pickupEl.style.display = 'none';
  pickupCooldown = 2;   // 短暂冷却，避免关掉后立刻又弹出来
  showLockHint(!isLockedNow());
}

let pickupWalkHome = false;   // 选完交通工具后，和爸爸/妈妈一起走向校门
let pickupWalkMode = 'walk';  // 选择的回家方式

function selectPickupMode(mode) {
  closePickupUI();
  pickupWalkHome = true;
  pickupWalkMode = mode;
  // 家长转身走向校门，带玩家一起回家
  if (parentNPC) parentState = 'leaving';
  // 结束当前活动（如篮球、秋千），专心跟家长走
  if (stateLock) exitState();
  promptEl.innerHTML = '和' + parentLabel() + '一起走到校门…';
  promptEl.style.display = 'block';
}

// 玩家跟家长走到校门口后 → 启动真实乘车回家流程
function finishPickupWalkHome() {
  if (!pickupWalkHome) return;
  pickupWalkHome = false;
  startRideHome();
}

pickupEl.querySelectorAll<HTMLButtonElement>('.pickup-btn').forEach(btn => {
  btn.onclick = () => selectPickupMode(btn.dataset.mode);
});

/* ============================================================
   乘车回家系统（真实 3D 乘车 + 到家场景）
=========================================================== */
let rideActive = false;      // 乘车中
let rideMode = 'walk';       // walk / car / bus / subway
let rideTimer = 0;           // 乘车已过秒数
const RIDE_DURATION = 7;     // 乘车展示时长（秒）
let rideVehicle = null;      // 当前车辆 group
let rideLights = [];         // 地铁隧道灯（每帧前移制造速度感）
let rideParentSeat = null;   // 家长在车里的引用
let atHome = false;          // 是否在家场景中
let homeGroup = null;

// 启动乘车回家
function startRideHome() {
  // 走路：和家长一路同行到校门后直接淡入到家
  if (pickupWalkMode === 'walk') {
    if (parentNPC) parentState = 'leaving';
    startFade(() => { cleanupRide(); arriveHome(); });
    return;
  }
  rideActive = true;
  rideMode = pickupWalkMode;
  rideTimer = 0;
  if (document.pointerLockElement) document.exitPointerLock();
  promptEl.style.display = 'none';

  // 把玩家放到远离校园的路面上（车辆沿 +x 方向行驶，相机在车后跟随）
  const startX = 0, startZ = GATE_Z + 40;
  // 乘车朝向：车头朝 +x，玩家坐姿朝 +x，相机在车后方看前方
  girl.rotation.y = Math.PI / 2;   // 朝 +x（车行方向）
  yaw = Math.PI / 2;
  camYaw = -Math.PI / 2;           // 相机在 -x 方向（车后），看向 +x
  camPitch = -0.12;
  girl.position.y = 0; onGround = true; yVel = 0;
  floorLevel = 0; currentRooftop = null; currentFloorBuilding = null;

  // 家长上车：隐藏步行家长（到家后家长在餐桌旁出现）
  if (parentNPC) { scene.remove(parentNPC); parentNPC = null; parentState = 'none'; }
  girl.userData.sitting = true;

  if (rideMode === 'car') {
    rideVehicle = makeCar(0xe53935);
    scene.add(rideVehicle);
    rideVehicle.position.set(startX, 0, startZ);
    // 玩家坐在副驾（车体略偏 +z 侧、抬高到座椅高度）
    girl.position.set(startX, 1.0, startZ + 0.45);
  } else if (rideMode === 'bus') {
    rideVehicle = makeBus(0x1e88e5);
    scene.add(rideVehicle);
    rideVehicle.position.set(startX, 0, startZ);
    girl.position.set(startX, 1.5, startZ + 0.6);
  } else if (rideMode === 'subway') {
    rideVehicle = makeSubwayCar();
    scene.add(rideVehicle);
    rideVehicle.position.set(startX, 0, startZ);
    girl.position.set(startX, 1.5, startZ + 0.6);
    // 隧道：两侧深色长墙 + 顶部，制造封闭感
    const tunnelMat = new THREE.MeshStandardMaterial({ color: 0x202830, roughness: 0.95 });
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(80, 5.5, 0.4), tunnelMat);
      wall.position.set(startX, 2.75, startZ + side * 3.2);
      scene.add(wall); rideLights.push(wall);
    }
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(80, 0.4, 7), tunnelMat);
    ceiling.position.set(startX, 5.4, startZ);
    scene.add(ceiling); rideLights.push(ceiling);
    // 隧道灯：在车厢一侧前方延伸，随车前移循环
    const lm = new THREE.MeshStandardMaterial({ color: 0xffe082, emissive: 0xffe082, emissiveIntensity: 1.0 });
    for (let i = 0; i < 16; i++) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), lm);
      lamp.position.set(startX - 12 + i * 3, 3.2, startZ - 2.9);
      lamp.userData.isLamp = true;
      scene.add(lamp);
      rideLights.push(lamp);
    }
  }
  const modeText = { car: '坐车回家', bus: '坐公交回家', subway: '坐地铁回家' }[rideMode];
  promptEl.innerHTML = modeText + '…';
  promptEl.style.display = 'block';
}

function updateRide(dt) {
  if (!rideActive) return;
  rideTimer += dt;
  // 车辆持续向前移动（+x 方向），相机由 updateCamera 处理（跟随 girl）
  const speed = rideMode === 'subway' ? 24 : (rideMode === 'bus' ? 16 : 20);
  const dx = speed * dt;
  if (rideVehicle) rideVehicle.position.x += dx;
  girl.position.x += dx;   // 玩家随车一起移动，保持相对位置
  // 隧道：墙体随车保持包围；灯随车前移并循环（产生速度感）
  if (rideLights.length) {
    rideLights.forEach(l => {
      if (l.userData.isLamp) {
        l.position.x += dx;
        if (l.position.x > girl.position.x + 12) l.position.x -= 48;
      } else {
        // 隧道墙体跟随车辆，使相机始终处于封闭隧道中
        l.position.x += dx;
      }
    });
  }
  // 乘车结束
  if (rideTimer >= RIDE_DURATION) {
    startFade(() => { cleanupRide(); arriveHome(); });
  }
}

// 递归释放几何体 / 材质，避免反复乘车、往返家场景造成内存泄漏
function disposeObj(root) {
  if (!root) return;
  root.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
    }
  });
}

function cleanupRide() {
  rideActive = false;
  rideTimer = 0;
  if (rideVehicle) { scene.remove(rideVehicle); disposeObj(rideVehicle); rideVehicle = null; }
  if (rideLights.length) { rideLights.forEach(l => { scene.remove(l); disposeObj(l); }); rideLights = []; }
  girl.userData.sitting = false;
}

/* ---------- 家场景 ---------- */
function buildHome() {
  if (homeGroup) return;
  homeGroup = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf5e6d3, roughness: 0.9 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0xbfa07a, roughness: 0.95 });
  // 地板
  const floor = new THREE.Mesh(new THREE.BoxGeometry(HOME.w, 0.4, HOME.d), floorMat);
  floor.position.set(HOME.cx, 0.2, HOME.cz); floor.receiveShadow = true; homeGroup.add(floor);
  // 四面墙
  function wall(w, d, x, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 5, d), wallMat);
    m.position.set(x, 2.7, z); m.castShadow = true; m.receiveShadow = true; homeGroup.add(m);
  }
  wall(HOME.w, 0.4, HOME.cx, HOME.cz - HOME.d / 2);
  wall(HOME.w, 0.4, HOME.cx, HOME.cz + HOME.d / 2);
  wall(0.4, HOME.d, HOME.cx - HOME.w / 2, HOME.cz);
  wall(0.4, HOME.d, HOME.cx + HOME.w / 2, HOME.cz);
  // 餐桌 + 椅子
  const tableMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.8 });
  const dinnerTable = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.15, 2), tableMat);
  dinnerTable.position.set(homeEatPt.x, 1.0, homeEatPt.z); dinnerTable.castShadow = true; homeGroup.add(dinnerTable);
  for (let lx of [-1.1, 1.1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.0, 8), tableMat);
    leg.position.set(homeEatPt.x + lx, 0.5, homeEatPt.z); homeGroup.add(leg);
  }
  // 餐盘（食物）
  const foodMat = new THREE.MeshStandardMaterial({ color: 0xff7043, roughness: 0.7 });
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 16), foodMat);
  plate.position.set(homeEatPt.x, 1.12, homeEatPt.z); homeGroup.add(plate);
  // 书桌 + 台灯
  const deskMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.85 });
  const studyDesk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 1.1), deskMat);
  studyDesk.position.set(homeWorkPt.x, 1.05, homeWorkPt.z); studyDesk.castShadow = true; homeGroup.add(studyDesk);
  for (let lx of [-1.0, 1.0]) for (let lz of [-0.4, 0.4]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 6), deskMat);
    leg.position.set(homeWorkPt.x + lx, 0.5, homeWorkPt.z + lz); homeGroup.add(leg);
  }
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff59d, emissive: 0xfff59d, emissiveIntensity: 0.7 });
  const lamp = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 12), lampMat);
  lamp.position.set(homeWorkPt.x - 0.7, 1.6, homeWorkPt.z); homeGroup.add(lamp);
  // 床
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 3.4), tableMat);
  bedFrame.position.set(homeSleepPt.x, 0.5, homeSleepPt.z); bedFrame.castShadow = true; homeGroup.add(bedFrame);
  const mattressMat = new THREE.MeshStandardMaterial({ color: 0x90caf9, roughness: 0.9 });
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.3, 3.2), mattressMat);
  mattress.position.set(homeSleepPt.x, 0.9, homeSleepPt.z); homeGroup.add(mattress);
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.2, 0.6), pillowMat);
  pillow.position.set(homeSleepPt.x, 1.15, homeSleepPt.z - 1.2); homeGroup.add(pillow);
  // 玩具区（积木 + 小球）
  const toyMatA = new THREE.MeshStandardMaterial({ color: 0xe53935, roughness: 0.6 });
  const toyMatB = new THREE.MeshStandardMaterial({ color: 0x43a047, roughness: 0.6 });
  const toyMatC = new THREE.MeshStandardMaterial({ color: 0xffeb3b, roughness: 0.6 });
  for (let i = 0; i < 5; i++) {
    const mats = [toyMatA, toyMatB, toyMatC];
    const blk = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), mats[i % 3]);
    blk.position.set(homePlayPt.x - 1 + i * 0.7, 0.3 + (i % 2) * 0.6, homePlayPt.z + (i % 2) * 0.5);
    blk.castShadow = true; homeGroup.add(blk);
  }
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xff9800, roughness: 0.5 }));
  ball.position.set(homePlayPt.x + 1.2, 0.35, homePlayPt.z - 0.5); ball.castShadow = true; homeGroup.add(ball);
  // 家里的家长（坐在餐桌旁）
  if (parentSex === 'mom') {
    rideParentSeat = makeStudent({ skin: 0xf8d0b0, hair: 0x3e2723, top: 0xc2185b, bottom: 0x4a148c, ponytails: true });
  } else {
    rideParentSeat = makeStudent({ skin: 0xf5cba0, hair: 0x212121, top: 0x424242, bottom: 0x263238 });
  }
  rideParentSeat.scale.setScalar(1.15);
  rideParentSeat.position.set(homeEatPt.x + 1.2, 0, homeEatPt.z);
  rideParentSeat.rotation.y = -Math.PI / 2;
  rideParentSeat.userData.sitting = true;
  homeGroup.add(rideParentSeat);

  scene.add(homeGroup);
}

const homeInteractables = [
  { name: '餐桌', pos: homeEatPt,   radius: 3.5, prompt: '按 <b>E</b> 吃<b>晚饭</b>🍚', state: 'homeEat' },
  { name: '书桌', pos: homeWorkPt,  radius: 3.0, prompt: '按 <b>E</b> 写<b>作业</b>✏️', state: 'homeWork' },
  { name: '玩具', pos: homePlayPt,  radius: 3.0, prompt: '按 <b>E</b> 玩<b>玩具</b>🧸', state: 'homePlay' },
  { name: '床',   pos: homeSleepPt, radius: 3.2, prompt: '按 <b>E</b> 上<b>床睡觉</b>💤', state: 'homeSleep' },
];

function arriveHome() {
  buildHome();
  atHome = true;
  girl.position.set(HOME.cx, 0, HOME.cz + 5);
  girl.position.y = 0; onGround = true; yVel = 0;
  girl.rotation.y = Math.PI; yaw = Math.PI; camYaw = 0; camPitch = -0.35;
  floorLevel = 0; currentRooftop = null; currentFloorBuilding = null; currentFloor = 1;
  // 清理可能残留的活动状态（不触发 fx，避免错误加分）
  if (menuActive) closeMenu();
  if (currentDish) { removeDish(); currentDish = null; }
  if (readingBook) closeBookUI();
  if (quizState.active) { quizState.active = false; quizEl.style.display = 'none'; document.body.classList.remove('quiz-open'); }
  if (stateLock) { stateLock = false; stateTimer = 0; }
  currentState = null;
  girl.userData.path = null; girl.userData.targetRot = undefined; girl.userData.sitting = false;
  // 时间推进到晚上
  dayTime = DAY_LEN * 0.86;   // ≈ 19:54
  currentPeriod = periodAt(hourNow(dayTime));
  routeStudentAll();
  promptEl.innerHTML = '到家啦！吃饭 / 写作业 / 玩耍，累了就上床<b>睡觉</b>';
  promptEl.style.display = 'block';
  updateStateUI();
}

// 睡觉后：推进到次日清晨，回到学校
function leaveHomeToNextDay() {
  startFade(() => {
    atHome = false;
    if (rideParentSeat) { if (homeGroup) homeGroup.remove(rideParentSeat); rideParentSeat = null; }
    if (homeGroup) { scene.remove(homeGroup); disposeObj(homeGroup); homeGroup = null; }
    // 交通方式带来的状态加成（到家路上已用，这里仅补全次日体力/心情）
    if (rideMode === 'walk') { stats.energy = Math.max(stats.energy, 30); }
    else if (rideMode === 'car') { stats.mood += 5; }
    else if (rideMode === 'bus') { stats.mood += 3; }
    else if (rideMode === 'subway') { stats.mood += 4; }
    rideMode = 'walk';
    // 清理状态
    if (readingBook) closeBookUI();
    if (quizState.active) { quizState.active = false; quizEl.style.display = 'none'; document.body.classList.remove('quiz-open'); }
    if (stateLock) { stateLock = false; stateTimer = 0; }
    currentState = null;
    girl.userData.path = null; girl.userData.targetRot = undefined; girl.userData.sitting = false;
    // 推进到次日 7:00
    dayTime = 0; dayCount++;
    saveNow();   // 关键节点：新的一天立即存档
    girl.position.copy(START_POS);
    girl.position.y = 0; onGround = true; yVel = 0;
    floorLevel = 0; currentRooftop = null; currentFloorBuilding = null; currentFloor = 1;
    yaw = 0; camYaw = 0; camPitch = -0.35;
    npcs.forEach(st => { st.wentHome = false; st.group.visible = true; st.path = []; st.state = 'idle'; });
    // 老师新的一天回讲台
    if (teacherNPC) {
      teacherNPC.position.copy(teacherPodiumPos);
      teacherNPC.visible = true;
      teacherMode = 'podium'; teacherScheduleMode = 'podium'; teacherPath = [];
    }
    currentPeriod = periodAt(hourNow(dayTime));
    routeStudentAll();
    clampStats(); updateStatsUI(); updateStateUI();
  });
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(loopClock.getDelta(), 0.05);
  update(dt);
  composer.render();
}

// 启动：状态 UI + 属性 UI + NPC 初始路由
updateStateUI();
updateStatsUI();
updateFriendsUI();
repathAll();
// 启动即早读：老师直接在讲台就位
if (teacherNPC) {
  teacherNPC.position.copy(teacherPodiumPos);
  teacherNPC.visible = true;
  teacherMode = 'podium'; teacherScheduleMode = 'podium';
}
animate();

// 调试钩子：仅当 URL 带 #debug 时暴露内部状态供自动化验证，不影响正常游戏
if (location.hash === '#debug') {
  window.__game = {
    scene, camera, renderer, girl, colliders, cars, npcs, bball, stats, sun, hemi,
    hoopPos, hourNow, collidePlayer, enterState, exitState, tryInteract, removeBall,
    findPath, updateNPCs, friendships, accessibleBuildings,
    get floorY() { return floorLevel; },
    get onRooftop() { return currentRooftop ? currentRooftop.name : null; },
    get camYaw() { return camYaw; },
    get camPitch() { return camPitch; },
    get dayTime() { return dayTime; },
    set dayTime(v) { dayTime = v; },
    get period() { return currentPeriod.name; },
    get teacherState() { return { mode: teacherMode, schedule: teacherScheduleMode, visible: teacherNPC ? teacherNPC.visible : false, pos: teacherNPC ? [Math.round(teacherNPC.position.x * 100) / 100, Math.round(teacherNPC.position.z * 100) / 100] : null }; },
    get skyColor() { return scene.background.getHex(); },
    get carPositions() { return cars.map(c => [Math.round(c.position.x * 100) / 100, Math.round(c.position.z * 100) / 100]); },
    get npcPositions() { return npcs.map(n => [Math.round(n.group.position.x * 100) / 100, Math.round(n.group.position.z * 100) / 100]); },
    // 验证：起点→终点的 A* 路径是否穿越某矩形（世界坐标），供穿墙回归测试
    pathCrossesRect(x0, z0, x1, z1, rx0, rz0, rx1, rz1) {
      const p = findPath(x0, z0, x1, z1);
      if (!p) return null;
      for (let i = 1; i < p.length; i++) {
        const steps = Math.ceil(p[i].distanceTo(p[i - 1]) / 0.5);
        for (let s = 0; s <= steps; s++) {
          const x = THREE.MathUtils.lerp(p[i - 1].x, p[i].x, s / steps);
          const z = THREE.MathUtils.lerp(p[i - 1].z, p[i].z, s / steps);
          if (x > rx0 && x < rx1 && z > rz0 && z < rz1) return { x, z };
        }
      }
      return null;
    },
    testScore() {
      if (bball.ball) removeBall();
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), ballMat);
      mesh.position.set(hoopPos.x, hoopPos.y + 1, hoopPos.z);
      scene.add(mesh);
      bball.ball = { mesh, vel: new THREE.Vector3(0, -6, 0), t: 0, settled: 0, scored: false };
    },
  };
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// 关闭/刷新页面前抢救一次存档
window.addEventListener('beforeunload', () => { doSave(); });

// 调试钩子扩展：手动存/读/清档，供自动化验证
if (location.hash === '#debug' && window.__game) {
  Object.assign(window.__game, {
    saveNow, clearSave,
    get friendshipsRaw() { return friendships; },
  });
}
