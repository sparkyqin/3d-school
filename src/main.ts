
// 类型声明：调试钩子（#debug 时挂到 window 供自动化验证）
declare global {
  interface Window { __game?: Record<string, any>; }
}
import * as THREE from 'three';
import { buildCampus } from './world/campus';
import { makeStudent } from './world/character';
import { npcDefs, doorW, cafFront, cafPlaza, dormFront, breakSpots, lunchSpots, exerciseSpots } from './npc/npcData';
import { DAY_LEN, hourNow, dayFrac, skyState, nightFactor, CLASS_SUBJECTS, SUBJECT_LABEL, periodAt, nodeAt, BIG_BREAK_SECONDS, BIG_BREAK_END } from './systems/daycycle';
import { playBell, speakText } from './systems/audio';
import { createBasketball } from './systems/basketball';
import { PATH, PCOLS, pidx, pcx, pcz, blockRect, carveRect, findPath, isOpen, nearestOpenCell } from './systems/pathfinding';
import { colliders, collidePlayer } from './world/collision';
import { GATE_Z, MAIN, LIB, GYM, LAB, CAF, DORM, ADMIN, FIELD, COURT, PLAY, FOUNTAIN, GARDEN } from './world/config';
import { saveGame, loadGame, clearSave } from './systems/save';
import { createStory, actOf, weekOf } from './systems/story';
import { createQuiz } from './ui/quiz';
import { createChat } from './ui/chat';
import { createElevator } from './systems/elevator';
import { createCanteen } from './systems/canteenMenu';
import { createCommute, HOME, homeEatPt, homeWorkPt, homePlayPt, homeSleepPt } from './systems/commute';
import { createFirstDay } from './systems/firstDay';
import { createTimetable } from './systems/timetable';
import { createBlackboard } from './systems/blackboard';
import { createSuya } from './systems/suya';
import { createJobs } from './systems/jobs';
import { createTyping } from './systems/typing';
import { createReading } from './systems/reading';
import { createTrip } from './systems/trip';
import { createAliveSystem } from './npc/alive';
import { createFinale } from './systems/finale';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/* ============================================================
   渲染器 / 场景 / 相机
============================================================ */
const canvas = document.getElementById('app');
/* 性能分档（localStorage 记忆，?perf=high|mid|low 可强制指定）：
   high = 原画质；mid = 分辨率 0.75x + 1024 阴影 + 关泛光；low = 0.6x + 关阴影 + 关泛光
   首次进入自动按设备 GPU/移动端猜测，之后以用户选择为准 */
type PerfLevel = 'high' | 'mid' | 'low';
function guessPerfLevel(): PerfLevel {
  const force = new URLSearchParams(location.search).get('perf') as PerfLevel | null;
  if (force === 'high' || force === 'mid' || force === 'low') {
    localStorage.setItem('perf', force);
    return force;
  }
  const saved = localStorage.getItem('perf') as PerfLevel | null;
  if (saved === 'high' || saved === 'mid' || saved === 'low') return saved;
  // 移动端 / 无独立 WebGL 信息 → low；集显常见型号字符串 → mid
  if (/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) return 'low';
  const gl = document.createElement('canvas').getContext('webgl2') as WebGL2RenderingContext | null;
  const rendererName = gl ? (gl.getParameter(gl.RENDERER) || '').toLowerCase() : '';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  if (/intel|uhd|iris|mali|adreno|apple gpu/.test(rendererName)) return 'mid';
  return 'high';
}
// let 而非 const：F9 手动切换 / FPS 自动降档会重新赋值
let PERF: PerfLevel = guessPerfLevel();
const PERF_CFG = {
  high: { resScale: 1, shadow: 2048, bloom: true },
  mid:  { resScale: 0.75, shadow: 1024, bloom: false },
  low:  { resScale: 0.6, shadow: 0, bloom: false },
}[PERF];
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * PERF_CFG.resScale);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = PERF_CFG.shadow > 0;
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
   - 抗锯齿：走 composer 后 renderer 的 antialias 不再生效（场景被渲染进
     samples=0 的 WebGLRenderTarget），必须给 composer 的渲染目标显式开 MSAA
------------------------------------------------------------ */
const rtSamples = PERF === 'high' ? 4 : PERF === 'mid' ? 2 : 0;
const composer = new EffectComposer(renderer,
  new THREE.WebGLRenderTarget(1, 1, { samples: rtSamples, type: THREE.HalfFloatType }));
composer.setSize(window.innerWidth, window.innerHeight);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.35,  // strength：轻微泛光，避免画面整体发糊
  0.6,   // radius：光晕扩散半径
  0.85   // threshold：只让高亮度区域（灯、高光）起泛光
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());
// 低/中档：跳过泛光（UnrealBloom 是全屏 5 次降采样+模糊，低端 GPU 的大头）
if (!PERF_CFG.bloom) bloomPass.enabled = false;

/* ============================================================
   光照（昼夜会动态调整）
============================================================ */
const hemi = new THREE.HemisphereLight(0xcfeaff, 0x6b8f3a, 0.85);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d6, 1.15);
sun.castShadow = PERF_CFG.shadow > 0;
sun.shadow.mapSize.set(PERF_CFG.shadow || 512, PERF_CFG.shadow || 512);
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 420;
sun.shadow.camera.left = -90;
sun.shadow.camera.right = 90;
sun.shadow.camera.top = 90;
sun.shadow.camera.bottom = -90;
sun.shadow.bias = -0.0004;
scene.add(sun);
scene.add(sun.target);

// 校园世界搭建（围墙 / 建筑 / 绿地 / 街景 / 云）
const { ground, cars, hoopPos, accessibleBuildings, swing, seesaw, flag, fountain, lampHeads, clouds,
  npcDeskPos, teacherNPC, gatekeeperNPC, subjectBoard, drawSubjectBoard, libraryBooks,
  ringZ1, ringZ2, ringX1, ringX2, nextMorningReading } = buildCampus(scene);

/* ============================================================
   昼夜系统
============================================================ */
let dayTime = 0;          // 当日已过时间
let dayCount = 1;
// 大课间（局域限时节点）：时钟冻结，真实倒计时 BIG_BREAK_SECONDS
let bigBreakActive = false;
let bigBreakLeft = 0;

// 剧情进度（四幕骨架）与资源经济（小红花/赞赏贴纸/成长卡牌）
const story = createStory();
const res = { flowers: 0, stickers: 0, cards: 0 };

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
  if (commute.rideActive && commute.rideMode === 'subway') {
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
  chatPause?: boolean; baseRot?: number; wanderT?: number;
  lookT?: number; greetCool?: number; activity?: any; activityT?: number; chatterGroup?: any;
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
friendships['张老师'] = 0;   // 老师也可聊天交友（阶段3：王老师→张老师）
friendships['周大爷'] = 0;  // 门卫周大爷（常驻西门传达室前）

// 老师当前所处位置（讲台/办公室/家），用于聊天时的朝向与提示
// （聊天 UI 已抽取到 ui/chat.ts，teacherChat 通过 chat.teacherChat 访问）
let teacherMode = 'hidden';
// 老师作息状态机：hidden / podium / office / gone + 行走路径
let teacherScheduleMode = 'hidden';
let teacherPath: THREE.Vector3[] = [];
let teacherArriveMode = '';

// 学习答题关卡已抽取到 ui/quiz.ts（quiz 实例在下方统一创建）
// 家长修改指南（升难度/加题目）见 src/quiz/quizBank.ts 顶部注释

// 自由活动时段：课间 / 活动课 / 放学 / 夜晚（上课、午休、课间操时不贴身跟随）
function freeTime() {
  const t = currentPeriod.type;
  return t === 'break' || t === 'activity' || t === 'after' || t === 'night';
}
function updateFriendFollow(dt) {
  // 玩家不在校园自由活动时，好友不贴身跟随（以免穿墙 / 追到校外 / 追进家里 / 追进室内活动）
  if (commute.atHome || commute.rideActive || stateLock || currentRooftop || currentFloorBuilding) return;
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

// 好友 UI 已抽取到 ui/chat.ts（chat.updateFriendsUI）
/* ============================================================
   NPC 活人感系统（感知/性格决策/小圈子闲聊）：npc/alive.ts
   每帧 updateNPCs 之后调用 alive.update(dt)；时段切换重路由时调 alive.onReroute()
============================================================ */
const alive = createAliveSystem({
  npcs,
  girl,
  friendships,
  getPeriodType: () => currentPeriod.type,
  isFreeTime: () => freeTime(),
  findPath,
});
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

// 家场景坐标（HOME / homeEatPt 等）已移入 systems/commute.ts，此处从该模块导入

const stateDefs = {
  class:      { name: '上课中',   sit: true,  time: 45, rot: Math.PI, path: [doorW, classSeat],   quiz: 'current', fx: () => { stats.grades += 8; stats.knowledge += 6; stats.energy -= 5; } },
  morningRead:{ name: '早读中',   sit: true,  time: 40, rot: Math.PI, path: [doorW, classSeat],   fx: () => { stats.knowledge += 8; stats.mood += 2; stats.energy -= 3; } },
  toilet:  { name: '上卫生间', sit: true,  time: 14, rot: Math.PI, path: [toiletSeatF],         fx: () => { stats.mood += 4; } },
  library: { name: '阅读中',   sit: true,  time: 30, rot: Math.PI, path: [libDoorPt, librarySeat], quiz: 'chinese', fx: () => { stats.knowledge += 12; stats.mood += 2; } },
  canteen: { name: '用餐中',   sit: true,  time: 30,  rot: 0,       path: [cafFront, canteenSeat], fx: () => {
    const d = canteen.currentDish;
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
  // 黑板报：教室后墙黑板前（state 特判，不走 enterState 状态机）
  { name: '黑板报', pos: new THREE.Vector3(MAIN.cx, 0, MAIN.cz - MAIN.d / 2 - 1.5), radius: 3.5, prompt: '按 <b>E</b> 编排<b>黑板报</b> 🖍', state: 'blackboard' },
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
  { name: '电脑房', pos: new THREE.Vector3(LAB.cx + 5, 0, LAB.cz + LAB.d / 2 + 3), radius: 4.5, prompt: '按 <b>E</b> 去<b>电脑房</b>拼音打写💻', state: 'computer' },
  { name: '行政楼', pos: adminDoorPt, radius: 6, prompt: '按 <b>E</b> 去<b>行政楼</b>交作业', state: 'admin' },
  { name: '长椅',   pos: new THREE.Vector3(13, 0, 44), radius: 3, prompt: '按 <b>E</b> 在<b>长椅</b>休息', state: 'rest' },
  { name: '喷泉',   pos: new THREE.Vector3(FOUNTAIN.x, 0, FOUNTAIN.z + 2), radius: 4, prompt: '按 <b>E</b> <b>赏喷泉</b>', state: 'fountain' },
  { name: '花园',   pos: new THREE.Vector3(GARDEN.x, 0, GARDEN.z + 2), radius: 4, prompt: '按 <b>E</b> <b>逛花园</b>', state: 'garden' },
  // 音乐教室（苏雅怯场支线，阶段3）：放学后可在此陪苏雅练琴/看她的微型演出
  { name: '音乐教室', pos: new THREE.Vector3(GYM.cx + 6, 0, GYM.cz + GYM.d / 2 + 3), radius: 5, prompt: '按 <b>E</b> 进<b>音乐教室</b>🎹', state: 'music' },
  // 生态农场（第三幕研学副本，阶段5）：西南空地，北面入口 x∈[-78,-74]
  { name: '生态农场', pos: new THREE.Vector3(-76, 0, 22), radius: 7, prompt: '按 <b>E</b> 进<b>生态农场</b>研学 🌾', state: 'farm' },
  // 汇演舞台（第四幕舞台剧终局，阶段5）：西北草坪露天舞台
  { name: '汇演舞台', pos: new THREE.Vector3(-28, 0, 86), radius: 8, prompt: '按 <b>E</b> 登上<b>汇演舞台</b>🎭', state: 'stage' },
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
  if (def.quiz) quiz.start(def.quiz);
}
function exitState() {
  // 兜底：答题面板未关闭时强制关闭（如重置位置、异常退出），并取消挂起的下一题定时器
  quiz.forceClose();
  if (currentState && stateDefs[currentState] && stateDefs[currentState].fx) {
    stateDefs[currentState].fx();
    clampStats();
  }
  if (currentState === 'basket') { bball.active = false; if (bball.ball) removeBall(); updateBballHUD(); }
  if (currentState === 'play') { slidePhase = -1; slideTimer = 0; girl.position.y = 0; onGround = true; yVel = 0; }
  // 早读退出时合上书
  if (currentState === 'morningRead' && readingBook) closeBookUI();
  // 用餐结束：收走餐盘（正常吃完 → 吃完的状态由 dishEaten 满格体现）
  if (currentState === 'canteen') canteen.clearDish();
  // 睡觉：推进到次日清晨
  if (currentState === 'homeSleep') commute.leaveHomeToNextDay();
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
  // 开学日事件面板打开：按 E 关闭面板
  if (firstDay.uiActive) { firstDay.closePanel(); return; }
  // 答题中：按 E 结束/退出
  if (quiz.state.active) { quiz.handleInteract(); return; }
  // 聊天中：按 E 关闭
  if (chat.active) { chat.closeChat(); return; }
  // 电梯中：按 E 关闭
  if (elev.active) { elev.close(); return; }
  // 书本阅读中：按 E 关闭
  if (readingBook) { closeBookUI(); return; }
  // 送接UI中：按 E 关闭
  if (commute.pickupActive) { commute.closePickupUI(); return; }
  // 点菜面板中：按 E 关闭
  if (canteen.menuActive) { canteen.closeMenu(); return; }
  // 黑板报编排中：按 E 关闭
  if (blackboard.active) { blackboard.close(); return; }
  // 苏雅支线面板中：按 E 关闭
  if (suya.active) { suya.close(); return; }
  // 小岗位/打写/读后问题/卡牌图鉴面板中：按 E 关闭
  if (jobs.active) { jobs.close(); return; }
  if (typing.active) { typing.close(); return; }
  if (reading.active) { reading.close(); return; }
  if (reading.albumActive) { reading.closeAlbum(); return; }
  // 淡入淡出中：忽略
  if (fadePhase > 0) return;
  // 在家场景：优先响应家内设施
  if (commute.atHome) {
    for (const it of homeInteractables) {
      const r = IS_TOUCH ? it.radius * 1.5 : it.radius;
      if (girl.position.distanceTo(it.pos) < r) { enterState(it.state, it); return; }
    }
    return;
  }
  // 楼顶模式：按 E 下楼
  if (currentRooftop) { startFade(() => leaveRooftop()); return; }
  // 普通楼层：按 E 重新打开电梯（可选楼层或返回地面）
  if (currentFloorBuilding) { elev.open(currentFloorBuilding); return; }
  if (stateLock) { exitState(); return; }

  // 检查是否在电梯口
  const elevatorBuilding = elev.checkProximity();
  if (elevatorBuilding) {
    elev.open(elevatorBuilding);
    return;
  }

  for (const it of interactables) {
    const r = IS_TOUCH ? it.radius * 1.5 : it.radius;
    if (girl.position.distanceTo(it.pos) < r) {
      // 黑板（教室后墙）：进入第二幕后可编排黑板报（GDD 第二幕核心活动）
      if (it.state === 'blackboard') {
        blackboard.open();
        return;
      }
      // 音乐教室（苏雅怯场支线）：未发现/已克服 → 普通提示；阶段1/2 → 支线互动
      if (it.state === 'music') {
        if (suya.available && (currentPeriod.type === 'after' || currentPeriod.type === 'night')) {
          suya.interact();
        } else if (suya.available) {
          speakText('放学后再来吧，苏雅白天要上课呢');
        } else if (suya.stage() >= 3) {
          speakText('苏雅已经能大方地弹琴了，琴声真好听');
        } else {
          speakText('音乐教室里安安静静，还没人弹琴');
        }
        return;
      }
      if (it.state === 'rooftop') { startFade(() => enterRooftop(it.building)); return; }
      // 电脑房：拼音打写小游戏（阶段4）
      if (it.state === 'computer') { typing.open(); return; }
      // 生态农场：研学副本（阶段5，第三幕）——act3 前后都可进入（act3 是主线关卡）
      if (it.state === 'farm') {
        if (actOf(dayCount).id === 'act3' && !story.has('trip_done')) trip.open();
        else if (story.has('trip_done')) trip.open();     // 完成后可回顾成果
        else speakText('农场门口写着：研学活动下周开始，敬请期待～');
        return;
      }
      // 汇演舞台：舞台剧终局（阶段5，第四幕）
      if (it.state === 'stage') {
        if (actOf(dayCount).id === 'act4' || story.has('finale_done')) finale.open();
        else speakText('舞台正在搭建中，期末汇演见！');
        return;
      }
      if (it.state === 'readBook') {
        // 图书馆翻书（阶段4）：阅读卡牌收集（读后小问题 → 卡牌；集齐后开图鉴）
        reading.interact();
        return;
      }
      // 教室：早读时段进入=早读（读课文），其余=上课
      if (it.state === 'class') {
        if (currentPeriod.type === 'read') { enterState('morningRead', it); return; }
        enterState('class', it); return;
      }
      // 食堂：先点菜，选完自动入座用餐
      if (it.state === 'canteen') { canteen.openMenu(); return; }
      enterState(it.state, it); return;
    }
  }
  // 附近有同学 → 聊天
  if (chat.cooldown <= 0) {
    const st = chat.npcNearby();
    if (st) { chat.openChat(st); return; }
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
  elev.floor = 1;
  if (b) girl.position.set(b.entry.x, 0, b.entry.z);
  girl.position.y = 0; onGround = true; yVel = 0;
}
function startFade(action) {
  fadePhase = 1;
  fadeAction = action;
  fadeEl.style.opacity = '1';
}

// 食堂点餐系统已抽取到 systems/canteenMenu.ts（canteen 实例在下方统一创建）
// 电梯系统已抽取到 systems/elevator.ts（elev 实例在下方统一创建）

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
const resFlowersEl = document.getElementById('res-flowers') as HTMLElement;
const resStickersEl = document.getElementById('res-stickers') as HTMLElement;
const resCardsEl = document.getElementById('res-cards') as HTMLElement;
const fadeEl = document.getElementById('fade');
const ffIndEl = document.getElementById('ff-ind');
const nodeTimerEl = document.getElementById('node-timer') as HTMLElement;
function updateFFUI() {
  if (ffIndEl) ffIndEl.style.display = fastForward ? 'block' : 'none';
}
// 大课间倒计时（mm:ss），最后 60 秒变红提醒
function updateNodeTimerUI() {
  if (!nodeTimerEl || !bigBreakActive) return;
  const s = Math.max(0, Math.ceil(bigBreakLeft));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  nodeTimerEl.querySelector('b').textContent = mm + ':' + ss;
  nodeTimerEl.style.background = s <= 60 ? 'rgba(239,68,68,0.95)' : 'rgba(64,158,255,0.92)';
}

function updateStateUI() {
  periodEl.textContent = currentPeriod.name;
  const h = hourNow(dayTime);
  const hh = String(Math.floor(h)).padStart(2, '0');
  const mm = String(Math.floor((h % 1) * 60)).padStart(2, '0');
  clockEl.textContent = hh + ':' + mm;
  // 剧情幕（GDD 四幕：周数推进）
  const act = actOf(dayCount);
  dayEl.textContent = '第' + dayCount + '天 · 第' + weekOf(dayCount) + '周「' + act.title + '」';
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
  // 资源经济 HUD（GDD：小红花/赞赏贴纸/成长卡牌）
  if (resFlowersEl) {
    resFlowersEl.textContent = String(res.flowers);
    resStickersEl.textContent = String(res.stickers);
    resCardsEl.textContent = String(res.cards);
  }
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
    story: story.save(),
    res: { ...res },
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
  onScore: () => { updateBballHUD(); alive.onBasketScored(); },
});

/* ============================================================
   子系统实例（quiz / chat / elevator / canteen / commute）
   —— 从 main 抽取的系统在此统一创建；main 的可变全局通过
   getter / 回调注入（闭包惰性求值，避免 TDZ 与只读绑定问题）
============================================================ */
const quiz = createQuiz({
  stats,
  getPeriod: () => currentPeriod,
  isTouch: () => IS_TOUCH,
  onUpdate: updateStatsUI,
  onClose: () => showLockHint(!isLockedNow()),
  // 一轮答题全对：课堂表现 → 小红花（GDD 资源经济）
  onPerfect(subject) {
    res.flowers++;
    speakText('全对！获得一朵小红花');
    if (subject && SUBJECT_LABEL[subject]) stats.mood += 3;
  },
});

// 苏雅怯场支线（阶段3，GDD §3）：发现 → 陪练 → 微型演出 → 第四幕钢琴伴奏资格
const suya = createSuya({
  fire: (f) => story.fire(f),
  has: (f) => story.has(f),
  getFri: () => friendships['苏雅'] || 0,
  addFri: (v) => { friendships['苏雅'] = Math.max(0, Math.min(100, (friendships['苏雅'] || 0) + v)); },
  speak: (t) => speakText(t),
  isTouch: () => IS_TOUCH,
  awardSticker: (n) => { res.stickers += n; updateStatsUI(); },
});

// 小岗位竞选（阶段4，GDD §4 第二幕：班级小主人）
// 张老师发起：黑板美容师 / 好人好事发现员 / 午餐管理员，三选一当选（旗标进存档）
const jobs = createJobs({
  fire: (f) => story.fire(f),
  has: (f) => story.has(f),
  getAct: () => actOf(dayCount).id,
  onReward() { res.flowers++; stats.mood += 8; clampStats(); updateStatsUI(); },
  speak: (t) => speakText(t),
  isTouch: () => IS_TOUCH,
});

// 电脑房打写小游戏（阶段4，GDD §4）：实验楼内，点选字母键盘拼音打写
// 练习词积累 → typing_words_* 旗标，第四幕舞台剧双语字幕素材
const typing = createTyping({
  fire: (f) => story.fire(f),
  has: (f) => story.has(f),
  addCards: (n) => { res.cards += n; updateStatsUI(); },
  addSticker: (n) => { res.stickers += n; updateStatsUI(); },
  addKnowledge: (n) => { stats.knowledge = Math.max(0, Math.min(100, stats.knowledge + n)); updateStatsUI(); },
  speak: (t) => speakText(t),
  isTouch: () => IS_TOUCH,
});

// 阅读卡牌收集（阶段4，GDD 资源经济"成长卡牌"）：
// 图书馆翻书 → 读后小问题 → 阅读卡牌 + 图鉴；苏雅好感>0 解锁进阶书单
const reading = createReading({
  fire: (f) => story.fire(f),
  has: (f) => story.has(f),
  getSuyaFri: () => friendships['苏雅'] || 0,
  addCards: (n) => { res.cards += n; updateStatsUI(); },
  addKnowledge: (n) => { stats.knowledge = Math.max(0, Math.min(100, stats.knowledge + n)); updateStatsUI(); },
  speak: (t) => speakText(t),
  isTouch: () => IS_TOUCH,
});

// 生态农场研学副本（阶段5，GDD §4 第三幕）：西南空地的农场，
// 三关卡：影长测量 → 古诗断句 → 成果展板
const trip = createTrip({
  fire: (f) => story.fire(f),
  has: (f) => story.has(f),
  getAct: () => actOf(dayCount).id,
  addCards: (n) => { res.cards += n; updateStatsUI(); },
  addSticker: (n) => { res.stickers += n; updateStatsUI(); },
  addKnowledge: (n) => { stats.knowledge = Math.max(0, Math.min(100, stats.knowledge + n)); updateStatsUI(); },
  speak: (t) => speakText(t),
  isTouch: () => IS_TOUCH,
});

// 舞台剧终局（阶段5，GDD §4 第四幕）：西北汇演舞台。
// 静态场景（黑板报投影 + 打写词双语字幕 + 苏雅钢琴）→ 合唱 QTE → 全家福 + 回忆绘本
const finale = createFinale({
  fire: (f) => story.fire(f),
  has: (f) => story.has(f),
  getAct: () => actOf(dayCount).id,
  practicedWords: () => typing.practicedWords(),
  getSuyaFri: () => friendships['苏雅'] || 0,
  onDone() { res.flowers++; stats.mood += 10; clampStats(); updateStatsUI(); },
  speak: (t) => speakText(t),
  isTouch: () => IS_TOUCH,
});

const chat = createChat({
  npcs, girl, friendships, stats,
  getTeacherNPC: () => teacherNPC,
  getTeacherMode: () => teacherMode,
  getGatekeeper: () => gatekeeperNPC,
  onUpdate: updateStatsUI,
  onLockHint: () => showLockHint(!isLockedNow()),
  // 聊天结束钩子：与苏雅聊完且好感 ≥ 20 → 自动"发现"她的怯场秘密（支线第 1 步）
  // 与张老师聊完（第二幕起）→ 发起班级小岗位竞选（阶段4）
  onChatEnd(st) {
    if (st.def && st.def.name === '苏雅') suya.notice();
    if (st.def && st.def.name === '张老师') {
      const act = actOf(dayCount).id;
      if (act !== 'act1' && !story.has('job_blackboard') && !story.has('job_detective') && !story.has('job_lunch')) {
        speakText('张老师：下周的班级小岗位开始竞选啦，想好了随时来找我');
        jobs.open();
      }
    }
  },
});

const elev = createElevator({
  accessibleBuildings, girl,
  getState: () => ({ stateLock, chatActive: chat.active, elevatorActive: elev.active, currentRooftop }),
  teleport(x, y, z, cp) {
    girl.position.set(x, y, z);
    yaw = 0; camYaw = 0; camPitch = cp;
    onGround = true; yVel = 0;
  },
  setGround() { floorLevel = 0; currentRooftop = null; currentFloorBuilding = null; elev.floor = 1; },
  setRooftop(b) { floorLevel = b.h; currentRooftop = b; currentFloorBuilding = null; elev.floor = 1; },
  setFloor(b, n, fh) { floorLevel = fh; currentRooftop = null; currentFloorBuilding = b; elev.floor = n; },
  onLockHint: () => showLockHint(!isLockedNow()),
  startFade,
});

const canteen = createCanteen({
  scene, girl,
  getCanteenTime: () => stateDefs.canteen.time,
  isSeatedEating: () => currentState === 'canteen',
  onOrder: () => enterState('canteen', null),
  onLockHint: () => showLockHint(!isLockedNow()),
});

const commute = createCommute({
  scene, girl, stats,
  promptEl: document.getElementById('prompt') as HTMLElement,
  isQuizActive: () => quiz.state.active,
  currentHomeState: () => (commute.atHome && currentState && currentState.startsWith('home') ? currentState : null),
  startFade,
  // 到家：落位 + 清理状态面板，回到可自由活动
  onArriveHome() {
    onGround = true; yVel = 0; yaw = Math.PI; camYaw = 0; camPitch = -0.35;
    floorLevel = 0; currentRooftop = null; currentFloorBuilding = null; elev.floor = 1;
    if (canteen.menuActive) canteen.closeMenu();
    if (canteen.currentDish) canteen.clearDish();
    if (readingBook) closeBookUI();
    if (quiz.state.active) quiz.forceClose();
    if (stateLock) { stateLock = false; stateTimer = 0; }
    currentState = null;
    girl.userData.path = null; girl.userData.targetRot = undefined; girl.userData.sitting = false;
    dayTime = DAY_LEN * 0.86; currentPeriod = periodAt(hourNow(dayTime));
    routeStudentAll(); updateStateUI();
  },
  // 睡觉进第二天：重置时间/位置/NPC，按新时段重新路由
  onNextDay() {
    if (readingBook) closeBookUI();
    if (quiz.state.active) quiz.forceClose();
    if (stateLock) { stateLock = false; stateTimer = 0; }
    currentState = null;
    girl.userData.path = null; girl.userData.targetRot = undefined; girl.userData.sitting = false;
    dayTime = 0; dayCount++; saveNow();
    girl.position.copy(START_POS); girl.position.y = 0; onGround = true; yVel = 0;
    floorLevel = 0; currentRooftop = null; currentFloorBuilding = null; elev.floor = 1;
    yaw = 0; camYaw = 0; camPitch = -0.35;
    npcs.forEach(st => { st.wentHome = false; st.group.visible = true; st.path = []; st.state = 'idle'; });
    if (teacherNPC) {
      teacherNPC.position.copy(teacherPodiumPos);
      teacherNPC.visible = true; teacherMode = 'podium'; teacherScheduleMode = 'podium'; teacherPath = [];
    }
    currentPeriod = periodAt(hourNow(dayTime));
    routeStudentAll(); clampStats(); updateStatsUI(); updateStateUI();
  },
  onExitState: () => { if (stateLock) exitState(); },
  // 上车瞬间：摆乘车姿势（朝向/相机/重力归位由 main 的可变全局完成）
  onRideStart() {
    girl.rotation.y = Math.PI / 2; yaw = Math.PI / 2; camYaw = -Math.PI / 2; camPitch = -0.12;
    girl.position.y = 0; onGround = true; yVel = 0;
    floorLevel = 0; currentRooftop = null; currentFloorBuilding = null;
  },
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
  if (s.story) story.load(s.story);
  if (s.res) Object.assign(res, s.res);
  currentPeriod = periodAt(hourNow(dayTime));
  clampStats(); updateStatsUI(); updateStateUI(); chat.updateFriendsUI();
  // 读档落在课间节点中间：不补倒计时，直接跳到下一节点（避免启动即冻结时钟）
  if ((currentPeriod as any).key === 'bigBreak') {
    dayTime = (BIG_BREAK_END - 7) / 15 * DAY_LEN;
    currentPeriod = periodAt(hourNow(dayTime));
  }
})();

/* ============================================================
   第一幕开学日事件链（签名卡 → 家长告别 → 剥虾QTE → 储物柜）
============================================================ */
const firstDay = createFirstDay({
  scene, girl, stats,
  has: (f) => story.has(f),
  fire: (f) => story.fire(f),
  getDay: () => dayCount,
  isAct1: () => actOf(dayCount).id === 'act1',
  isSeatedEating: () => currentState === 'canteen' && !!girl.userData.sitting && !girl.userData.path,
  speak: (t) => speakText(t),
  // 四个事件全部完成：开学日结课，发一朵小红花（GDD 资源经济：课堂表现 → 小红花）
  onAllDone() {
    res.flowers++;
    speakText('开学第一天任务全部完成，获得一朵小红花');
  },
});

/* ============================================================
   节点课表面板（Tab / 触屏按钮开关）与黑板报解谜（第二幕）
============================================================ */
const timetable = createTimetable({
  getHour: () => hourNow(dayTime),
});

const blackboard = createBlackboard({
  fire: (f) => story.fire(f),
  has: (f) => story.has(f),
  getFlowers: () => res.flowers,
  onReward(kind) {
    if (kind === 'flower') { res.flowers++; stats.mood += 8; }
    else stats.mood += 3;
    clampStats(); updateStatsUI();
  },
  speak: (t) => speakText(t),
  isTouch: () => IS_TOUCH,
});

/* ============================================================
   输入控制
============================================================ */
const keys = {};
window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'KeyE') tryInteract();
  if (e.code === 'KeyQ') { fastForward = !fastForward; updateFFUI(); }
  if (e.code === 'KeyR') resetGirl();
  // Tab 开关节点课表（阻止焦点跳到地址栏/按钮）
  if (e.code === 'Tab') { e.preventDefault(); timetable.toggle(); }
  if (e.code === 'Escape' && chat.active) chat.closeChat();
  if (e.code === 'Escape' && readingBook) closeBookUI();
  if (e.code === 'Escape' && elev.active) elev.close();
  if (e.code === 'Escape' && commute.pickupActive) commute.closePickupUI();
  if (e.code === 'Escape' && canteen.menuActive) canteen.closeMenu();
  if (e.code === 'Escape' && firstDay.uiActive) firstDay.closePanel();
  if (e.code === 'Escape' && blackboard.active) blackboard.close();
  if (e.code === 'Escape' && suya.active) suya.close();
  if (e.code === 'Escape' && jobs.active) jobs.close();
  if (e.code === 'Escape' && typing.active) typing.close();
  if (e.code === 'Escape' && trip.active) trip.close();
  if (e.code === 'Escape' && finale.active) finale.close();
  if (e.code === 'Escape' && reading.active) reading.close();
  if (e.code === 'Escape' && reading.albumActive) reading.closeAlbum();
  // 打写面板打开时，字母键直接转发给小游戏（拦截移动键副作用）
  if (typing.active) typing.typeKey(e);
  if (e.code === 'Escape' && quiz.state.active) quiz.handleInteract();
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
    startPortraitHint();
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
  showLockHint(!isLockedNow() && !chat.active);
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
// 竖屏提示：触屏 + 竖屏 + 窄屏时显示“建议横屏”遮罩，可关闭后本次会话不再弹
// （宽幅平板竖屏 / PC 竖屏窗口不受影响；阈值与 560px 媒体查询保持一致）
const rotateHintEl = document.getElementById('rotateHint');
const rotateDismissEl = document.getElementById('rotateDismiss');
let rotateHintDismissed = false;
let rotateHintStarted = false;
function updatePortraitHint() {
  const narrowPortrait = window.innerHeight > window.innerWidth && Math.min(window.innerWidth, window.innerHeight) <= 560;
  const show = IS_TOUCH && narrowPortrait && !rotateHintDismissed;
  document.body.classList.toggle('portrait-narrow', show);
  rotateHintEl.style.display = show ? 'flex' : 'none';
}
function startPortraitHint() {
  if (rotateHintStarted) return;
  rotateHintStarted = true;
  updatePortraitHint();
  window.addEventListener('resize', updatePortraitHint);
  window.addEventListener('orientationchange', updatePortraitHint);
  rotateDismissEl.addEventListener('click', () => {
    rotateHintDismissed = true;
    updatePortraitHint();
  });
}
if (IS_TOUCH) startPortraitHint();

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
  if (stateLock || quiz.state.active || chat.active || commute.pickupActive || readingBook || fadePhase > 0 || firstDay.uiActive || blackboard.active || suya.active || jobs.active || typing.active || reading.active || reading.albumActive || trip.active || finale.active) return;
  if (girl.userData.path) return;
  const rect = renderer.domElement.getBoundingClientRect();
  tapNdc.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
  tapRay.setFromCamera(tapNdc, camera);
  const hits = tapRay.intersectObject(ground, false);
  if (!hits.length) return;
  const p = hits[0].point;
  // 在家：家在寻路网格(-120..120)之外，A* 不可用，直接走到点击点（HOME 边界夹住不会穿墙）
  if (commute.atHome) {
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
const tBtnTT = document.getElementById('tBtnTT');
tBtnTT.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); timetable.toggle(); }, { passive: false });
tBtnTT.addEventListener('click', e => { e.preventDefault(); timetable.toggle(); });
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
  // 清理乘车 / 到家 / 接送家长状态（commute.reset 自包含）
  commute.reset();
  girl.position.copy(START_POS);
  girl.position.y = 0; onGround = true; yVel = 0;
  yaw = 0; camYaw = 0; camPitch = -0.35; moveVel.set(0, 0, 0);
  floorLevel = 0; currentRooftop = null; currentFloorBuilding = null; elev.floor = 1;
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
  if (commute.atHome && HOME) {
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
  const targetFov = (running && moving && !commute.rideActive) ? 66 : 60;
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
  if (quiz.state.active) { promptEl.style.display = 'none'; return; }
  if (firstDay.uiActive) { promptEl.style.display = 'none'; return; }
  if (blackboard.active) { promptEl.style.display = 'none'; return; }
  if (chat.active) { promptEl.style.display = 'none'; return; }
  if (commute.pickupActive) { promptEl.style.display = 'none'; return; }
  if (readingBook) { promptEl.style.display = 'none'; return; }
  if (commute.pickupWalkHome) {
    promptEl.innerHTML = '和' + commute.parentLabel() + '一起走到校门…';
    promptEl.style.display = 'block';
    return;
  }
  if (commute.rideActive) { promptEl.style.display = 'block'; return; }
  if (commute.atHome && !stateLock) {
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
      commute.parentNPC && (commute.parentState === 'approaching' || commute.parentState === 'waiting')) {
    const d = girl.position.distanceTo(commute.parentNPC.position);
    promptEl.innerHTML = d < 6
      ? fitPrompt('和<b>' + commute.parentLabel() + '</b>回家？按 <b>E</b> 选择交通方式')
      : '👨‍👧 <b>' + commute.parentLabel() + '</b>在校门口等你，快去找他一起回家';
    promptEl.style.display = 'block';
    return;
  }
  if (currentRooftop) {
    promptEl.innerHTML = fitPrompt('在<b>' + currentRooftop.name + '</b>楼顶　按 <b>E</b> 下楼');
    promptEl.style.display = 'block';
    return;
  }
  if (currentFloorBuilding) {
    promptEl.innerHTML = fitPrompt('在<b>' + currentFloorBuilding.name + '</b> ' + elev.floor + 'F　按 <b>E</b> 乘电梯');
    promptEl.style.display = 'block';
    return;
  }
  if (stateLock) {
    let txt = '';
    if (currentState === 'class') txt = fitPrompt('正在<b>上' + (currentPeriod.subject ? SUBJECT_LABEL[currentPeriod.subject] : '') + '课</b>　按 <b>E</b> 下课');
    else if (currentState === 'morningRead') txt = fitPrompt('正在<b>早读</b>　合上书本朗读　按 <b>E</b> 结束');
    else if (currentState === 'toilet') txt = fitPrompt('正在<b>上卫生间</b>　按 <b>E</b> 完成');
    else if (currentState === 'library') txt = fitPrompt('正在<b>阅读</b>　按 <b>E</b> 离开');
    else if (currentState === 'canteen') txt = fitPrompt(canteen.currentDish
      ? '正在吃<b>' + canteen.currentDish.icon + ' ' + canteen.currentDish.name + '</b>　按 <b>E</b> 离开'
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
    // 音乐教室：按支线阶段动态换提示（苏雅怯场支线）
    if (found.state === 'music') {
      const s = suya.stage();
      if (s === 1 && (currentPeriod.type === 'after' || currentPeriod.type === 'night')) t = '按 <b>E</b> 陪<b>苏雅</b>练琴🎹（放学后）';
      else if (s === 2 && (currentPeriod.type === 'after' || currentPeriod.type === 'night')) t = '按 <b>E</b> 看<b>苏雅的小小汇报演出</b>🎹';
      else if (s >= 3) t = '琴声悠扬，苏雅已经不怕上台了';
    }
    // 图书馆桌上的书：阅读卡牌收集（阶段4）
    if (found.state === 'readBook') {
      t = reading.collected >= reading.total
        ? '按 <b>E</b> 打开<b>阅读卡牌册</b>🃏（已集齐！）'
        : '按 <b>E</b> 翻阅<b>书籍</b>，答对问题收<b>阅读卡牌</b>🃏';
    }
    // 生态农场：按进度动态换提示（阶段5 研学副本）
    if (found.state === 'farm') {
      t = story.has('trip_done')
        ? '按 <b>E</b> 翻阅<b>研学成果记录</b>🌾'
        : actOf(dayCount).id === 'act3'
          ? '按 <b>E</b> 开始<b>研学关卡</b>🌾（' + (story.has('trip_l2') ? '关卡 3 · 成果展板'
            : story.has('trip_l1') ? '关卡 2 · 古诗断句' : '关卡 1 · 影长测量') + '）'
          : '研学农场还没开门，下周再来吧';
    }
    // 汇演舞台：按进度动态换提示（阶段5 舞台剧终局）
    if (found.state === 'stage') {
      t = story.has('finale_done')
        ? '按 <b>E</b> 翻阅<b>成长回忆绘本</b>📖'
        : actOf(dayCount).id === 'act4'
          ? '按 <b>E</b> 指挥期末汇演<b>《闪光的夏天》</b>🎭'
          : '舞台正在搭建中，期末汇演见';
    }
    promptEl.innerHTML = fitPrompt(t); promptEl.style.display = 'block';
  }
  else if (firstDay.guideText()) {
    // 第一幕开学日事件链引导（无其他可交互目标时显示）
    promptEl.innerHTML = fitPrompt(firstDay.guideText()!);
    promptEl.style.display = 'block';
  }
  else if (actOf(dayCount).id === 'act2' && blackboard.available) {
    // 第二幕引导：黑板报编排（去教室后墙找黑板）
    promptEl.innerHTML = fitPrompt('这周的<b>黑板报</b>还没出刊，去教室后墙的<b>黑板</b>编排一下吧 🖨');
    promptEl.style.display = 'block';
  }
  else if (actOf(dayCount).id !== 'act1' && jobs.available) {
    // 阶段4引导：班级小岗位竞选（找张老师）
    promptEl.innerHTML = fitPrompt('张老师发起了<b>班级小岗位竞选</b>，去和他聊聊选一个岗位吧 📣');
    promptEl.style.display = 'block';
  }
  else if (trip.available) {
    // 阶段5引导：第三幕生态农场研学（西南空地）
    promptEl.innerHTML = fitPrompt('这周的<b>研学活动</b>开始啦！四人小队去西南角的<b>生态农场 🌾</b>集合');
    promptEl.style.display = 'block';
  }
  else if (finale.available) {
    // 阶段5引导：第四幕舞台剧终局（西北汇演舞台）
    promptEl.innerHTML = fitPrompt('期末汇演的日子到了！去西北草坪的<b>汇演舞台 🎭</b>，指挥《闪光的夏天》');
    promptEl.style.display = 'block';
  }
  else if (chat.cooldown <= 0) {
    const st = chat.npcNearby();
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
  // 大课间（局域限时节点）：时钟冻结，只走真实倒计时
  if (bigBreakActive) {
    bigBreakLeft -= dt;
    updateNodeTimerUI();
    if (bigBreakLeft <= 0) {
      bigBreakActive = false;
      // 倒计时结束：直接跳到下一节点开始（第2节·数学 09:30）
      dayTime = (BIG_BREAK_END - 7) / 15 * DAY_LEN;
      nodeTimerEl.style.display = 'none';
      fastForward = false; updateFFUI();
    }
  } else {
    // 时间推进（到家后冻结时间，必须睡觉才能进入次日）
    if (!commute.atHome) dayTime += dt * (fastForward ? 4 : 1);
    if (dayTime >= DAY_LEN) { dayTime -= DAY_LEN; dayCount++; fastForward = false; updateFFUI(); }
  }
  const prevPeriodType = currentPeriod.type;
  const prevKey = (currentPeriod as any).key;
  currentPeriod = periodAt(hourNow(dayTime));
  const nodeKey = (currentPeriod as any).key;
  if (currentPeriod.type !== prevPeriodType || nodeKey !== prevKey) {
    updateStateUI();
    playBell(currentPeriod.type === 'class' || currentPeriod.type === 'read');
    routeStudentAll();
    // 进入大课间：开启真实倒计时（局域限时节点）
    if (nodeKey === 'bigBreak' && !bigBreakActive) {
      bigBreakActive = true;
      bigBreakLeft = BIG_BREAK_SECONDS;
      updateNodeTimerUI();
      nodeTimerEl.style.display = 'block';
    }
    // 新的一天（早读）清理昨日残留的接送家长，避免阻塞当天放学
    if (currentPeriod.type === 'read') {
      commute.removeParent();
      // 老师新一天回讲台（上一天夜晚已"回家"消失）
      if (teacherNPC && !teacherNPC.visible) {
        teacherNPC.position.copy(teacherPodiumPos);
        teacherNPC.position.y = 0;
        teacherNPC.visible = true;
      }
      teacherMode = 'podium'; teacherScheduleMode = 'podium'; teacherPath = [];
    }
    // 放学时爸妈来接
    if (currentPeriod.type === 'after' && !commute.parentNPC) {
      commute.spawnParent();
    }
  }

  // 状态计时（答题中不自动退出，由答题流程结束状态；点菜面板打开时暂停计时）
  if (!canteen.menuActive && !firstDay.uiActive && !blackboard.active) stateTimer += dt;
  const def = currentState ? stateDefs[currentState] : null;
  if (stateLock && def && def.time > 0 && stateTimer > def.time && !quiz.state.active) {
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
  // 聊天冷却 / 食堂用餐 / 接送家长 / 乘车（模块自维护）
  chat.tickCooldown(dt);
  canteen.updateDishEating(dt);
  commute.tick(dt);
  firstDay.tick(dt);
  timetable.tick();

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
  if (fadePhase > 0 || chat.active || commute.pickupActive || readingBook || commute.rideActive || canteen.menuActive || firstDay.uiActive || blackboard.active || suya.active || jobs.active || typing.active || reading.active || reading.albumActive || trip.active || finale.active) {
    // 淡入淡出 / 聊天 / 阅读 / 接送 / 乘车 / 开学日事件面板 / 黑板报编排 / 支线与小游戏面板期间禁止自由移动
    // （到家后允许走动去吃饭/写作业/玩耍/睡觉，位置由下方 HOME 边界夹住）
  } else if (commute.pickupWalkHome) {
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
      commute.finishPickupWalkHome();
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
        if (chat.cooldown <= 0) {
          const list = commute.atHome ? homeInteractables : interactables;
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
  if (slidePhase < 0 && !commute.rideActive) {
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
  if (commute.rideActive) {
    // 乘车期间：不碰撞、不夹墙，位置完全由 updateRide 控制
  } else if (boundaryBuilding) {
    const b = boundaryBuilding;
    const m = 0.8;
    girl.position.x = Math.max(b.x - b.w / 2 + m, Math.min(b.x + b.w / 2 - m, girl.position.x));
    girl.position.z = Math.max(b.z - b.d / 2 + m, Math.min(b.z + b.d / 2 - m, girl.position.z));
  } else if (commute.atHome) {
    // 在家：家的墙体未注册为碰撞体，直接把玩家夹在房间内（留 0.8m 墙厚余量）
    const m = 0.8;
    girl.position.x = Math.max(HOME.cx - HOME.w / 2 + m, Math.min(HOME.cx + HOME.w / 2 - m, girl.position.x));
    girl.position.z = Math.max(HOME.cz - HOME.d / 2 + m, Math.min(HOME.cz + HOME.d / 2 - m, girl.position.z));
  } else if (slidePhase < 0) {
    collidePlayer(girl.position);
  }

  // 朝向（滑梯动画期间由动画控制朝向；乘车期间由 startRideHome 固定）
  if (slidePhase < 0 && !commute.rideActive) {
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
    if (slidePhase < 0 && !commute.rideActive) girl.position.y = floorLevel + Math.abs(s) * 0.06;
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

  // NPC 更新（接送家长 / 乘车由 commute.tick 自维护，已在上方调用）
  updateNPCs(dt);
  updateFriendFollow(dt);
  alive.update(dt);
  updateTeacher(dt);
  updateGatekeeper(dt);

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
  alive.onReroute();   // 时段切换：清掉自主活动/闲聊圈，避免与重路由打架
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
  if (commute.atHome || commute.rideActive || commute.pickupWalkHome) return 'hidden';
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
  if (want !== teacherScheduleMode && !chat.active) {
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
  if (chat.active && chat.npc === chat.teacherChat && teacherPath.length) {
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
    if (chat.active && chat.npc === chat.teacherChat) return;   // 聊天中保持面向玩家
    // 办公室坐姿：面朝南（0），批改作业的手臂动作
    ud.idleT += dt;
    const t = ud.idleT;
    teacherNPC.position.y = SIT_Y;
    if (chat.teacherChat.baseRot === undefined) teacherNPC.rotation.y = 0;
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

// 周大爷：常驻西门传达室前，缓慢的老人家呼吸/张望动作（不参与作息调度）
function updateGatekeeper(dt) {
  if (!gatekeeperNPC) return;
  const ud = gatekeeperNPC.userData;
  ud.idleT += dt;
  const t = ud.idleT;
  // 聊天中：面向玩家（朝向由 chat.openChat 设置，这里只做轻微呼吸）
  if (chat.active && chat.npc === chat.gatekeeperChat) {
    ud.armL.rotation.x *= 0.85; ud.armR.rotation.x *= 0.85;
    ud.legL.rotation.x *= 0.85; ud.legR.rotation.x *= 0.85;
    return;
  }
  // 平时：面朝校内，缓慢左右张望（扫视进出校门的孩子）
  gatekeeperNPC.rotation.y = Math.PI + Math.sin(t * 0.35) * 0.3;
  // 老人家轻微呼吸起伏 + 双手背后的小幅摆动
  gatekeeperNPC.position.y = Math.abs(Math.sin(t * 1.1)) * 0.02;
  ud.armL.rotation.x = 0.25 + Math.sin(t * 1.3) * 0.06;
  ud.armR.rotation.x = 0.25 - Math.sin(t * 1.3) * 0.06;
  ud.legL.rotation.x *= 0.9; ud.legR.rotation.x *= 0.9;
}

/* ------------------------------------------------------------
   专属待机小动作：按 NPC 名字分派，每个动作一段独立小循环。
   动作设计基于人物性格（GDD §3 群像），只动四肢/位置，
   与走路/坐姿分支互斥（只在 idle 待机时被调用）。
------------------------------------------------------------ */
function playIdleAct(st, ud, t) {
  // 每 5 秒换一个动作（idx 由 idleT 推导，无需存档）
  const slot = Math.floor(t / 5);
  const phase = (t % 5) / 5;         // 0~1 动作内进度
  const sw = Math.sin(phase * Math.PI * 4);   // 动作内摆动
  switch (st.def.name) {
    case '苏雅':   // 安静型：翻书（低头看手）→ 双手背后
      if (slot % 2 === 0) {
        ud.armL.rotation.x = -1.1 + sw * 0.12;
        ud.armR.rotation.x = -1.1 - sw * 0.12;
      } else {
        ud.armL.rotation.x = 0.3; ud.armR.rotation.x = 0.3;
      }
      break;
    case '林小天': // 好动型：原地小跳热身 → 拳击摆臂
      if (slot % 2 === 0) {
        st.group.position.y = Math.abs(Math.sin(phase * Math.PI * 6)) * 0.12;
        ud.armL.rotation.x = -0.4; ud.armR.rotation.x = -0.4;
      } else {
        ud.armL.rotation.x = -1.5 + sw * 0.5;
        ud.armR.rotation.x = -1.5 - sw * 0.5;
      }
      break;
    case '婷婷':   // 小圈子中心：聊天手势（单手比划）→ 拍手
      if (slot % 2 === 0) {
        ud.armR.rotation.x = -1.0 + sw * 0.4;
        ud.armL.rotation.x = -0.2;
      } else {
        ud.armL.rotation.x = -0.9 + sw * 0.3;
        ud.armR.rotation.x = -0.9 - sw * 0.3;
      }
      break;
    case '小磊':   // 运动型：踢腿拉伸 → 压腿
      if (slot % 2 === 0) {
        ud.legL.rotation.x = -0.5 + sw * 0.2;
        ud.armL.rotation.x = -0.3;
      } else {
        ud.legR.rotation.x = 0.4 + sw * 0.15;
        ud.armR.rotation.x = -1.2;
      }
      break;
    case '悦悦':   // 文艺型：转圈裙摆（原地慢转）→ 双手交叠
      if (slot % 2 === 0) {
        st.group.rotation.y += 0.015;
        ud.armL.rotation.x = -0.8; ud.armR.rotation.x = -0.8;
      } else {
        ud.armL.rotation.x = -0.5 + sw * 0.1;
        ud.armR.rotation.x = -0.5 - sw * 0.1;
      }
      break;
    case '明轩':   // 均衡型：伸懒腰（双臂上举）→ 叉腰
      if (slot % 2 === 0) {
        ud.armL.rotation.x = -Math.PI * 0.85 + sw * 0.08;
        ud.armR.rotation.x = -Math.PI * 0.85 - sw * 0.08;
      } else {
        ud.armL.rotation.x = -0.5; ud.armR.rotation.x = -0.5;
      }
      break;
    case '思思':   // 好奇型：踮脚张望（小幅上蹿）→ 歪头
      if (slot % 2 === 0) {
        st.group.position.y = Math.abs(Math.sin(phase * Math.PI * 5)) * 0.05;
        ud.armL.rotation.x = -0.3; ud.armR.rotation.x = -0.3;
      } else {
        ud.armR.rotation.x = -0.6 + sw * 0.2;
        ud.armL.rotation.x = 0.1;
      }
      break;
    case '浩然':   // 活力型：俯卧撑预备拉伸 → 双手抱头
      if (slot % 2 === 0) {
        ud.armL.rotation.x = -1.3 + sw * 0.2;
        ud.armR.rotation.x = -1.3 - sw * 0.2;
        ud.legL.rotation.x = -0.2; ud.legR.rotation.x = -0.2;
      } else {
        ud.armL.rotation.x = -2.6; ud.armR.rotation.x = -2.6;
      }
      break;
    default:
      ud.armL.rotation.x = -0.3 + sw * 0.15;
      ud.armR.rotation.x = -0.3 - sw * 0.15;
  }
}

function updateNPCs(dt) {
  npcs.forEach(st => {
    // 已经回家的NPC不更新
    if (st.wentHome) return;

    // 聊天中的NPC停止移动
    if (chat.active && chat.npc === st) {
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
      // 大课间（课间操）：面向领操台方向做广播操——伸展/扩胸/体转轮流
      if (currentPeriod.type === 'exercise' && !st.path.length && !chat.active) {
        st.idleT = (st.idleT || 0) + dt;
        const t = st.idleT;
        // 以操场中心为领操方向
        const fx = FIELD.cx - st.group.position.x, fz = FIELD.cz - st.group.position.z;
        st.group.rotation.y = Math.atan2(fx, fz);
        st.group.position.y = 0;
        ud.legL.rotation.x *= 0.8; ud.legR.rotation.x *= 0.8;
        // 四拍一套：上举伸展 → 扩胸 → 体转 → 踏步整队（约 8 秒一循环）
        const phase = Math.floor(t / 2) % 4;
        if (phase === 0) {
          ud.armL.rotation.x = -Math.PI * 0.9 + Math.sin(t * 3) * 0.25;
          ud.armR.rotation.x = -Math.PI * 0.9 - Math.sin(t * 3) * 0.25;
        } else if (phase === 1) {
          ud.armL.rotation.x = -1.4 + Math.sin(t * 3) * 0.3;
          ud.armR.rotation.x = -1.4 - Math.sin(t * 3) * 0.3;
        } else if (phase === 2) {
          ud.armL.rotation.x = -1.0 + Math.sin(t * 2.5) * 0.35;
          ud.armR.rotation.x = -1.0 - Math.sin(t * 2.5) * 0.35;
          st.group.rotation.y += Math.sin(t * 1.2) * 0.01;
        } else {
          ud.armL.rotation.x = Math.sin(t * 6) * 0.4;
          ud.armR.rotation.x = -Math.sin(t * 6) * 0.4;
          ud.legL.rotation.x = Math.sin(t * 6) * 0.35;
          ud.legR.rotation.x = -Math.sin(t * 6) * 0.35;
        }
      } else {
        ud.legL.rotation.x *= 0.8; ud.legR.rotation.x *= 0.8;
        ud.armL.rotation.x *= 0.8; ud.armR.rotation.x *= 0.8;
        // 待机：轻微左右转身 + 呼吸起伏 + 每人专属小动作（翻书/看表/伸懒腰/比划聊天）
        if (!st.path.length && !chat.active) {
          st.idleT = (st.idleT || 0) + dt;
          if (st.baseRot === undefined) st.baseRot = st.group.rotation.y;
          // 被注视/围观/闲聊圈说话时 alive 系统接管朝向，这里不叠加摆头
          const gazed = (st.lookT || 0) > 0 || st.chatterGroup;
          if (!gazed) st.group.rotation.y = st.baseRot + Math.sin(st.idleT * 0.9) * 0.08;
          st.group.position.y = Math.abs(Math.sin(st.idleT * 1.6)) * 0.03;
          // 专属小动作：每个 NPC 循环轮换自己的 2~3 个动作（约 5 秒一个）
          if (!gazed) playIdleAct(st, ud, st.idleT);
        }
      }
    }
  });
}

/* ------------------------------------------------------------
   父母接送 / 乘车回家 / 家场景 —— 已抽取到 systems/commute.ts
   （commute 实例在文件上方统一创建，通过回调与 main 交互）
------------------------------------------------------------ */

const homeInteractables = [
  { name: '餐桌', pos: homeEatPt,   radius: 3.5, prompt: '按 <b>E</b> 吃<b>晚饭</b>🍚', state: 'homeEat' },
  { name: '书桌', pos: homeWorkPt,  radius: 3.0, prompt: '按 <b>E</b> 写<b>作业</b>✏️', state: 'homeWork' },
  { name: '玩具', pos: homePlayPt,  radius: 3.0, prompt: '按 <b>E</b> 玩<b>玩具</b>🧸', state: 'homePlay' },
  { name: '床',   pos: homeSleepPt, radius: 3.2, prompt: '按 <b>E</b> 上<b>床睡觉</b>💤', state: 'homeSleep' },
];


function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(loopClock.getDelta(), 0.05);
  update(dt);
  composer.render();
  trackPerf(dt);
}

/* ------------------------------------------------------------
   运行时性能监控：连续 5 秒平均帧率 < 30 则自动降一档（仅降不升，
   避免抖动；用户按 F9 循环手动切换并记忆到 localStorage）
------------------------------------------------------------ */
let perfFrames = 0, perfTime = 0, perfDropped = false;
function perfApply(level: PerfLevel) {
  const cfg = { high: 1, mid: 0.75, low: 0.6 }[level];
  PERF_CFG.resScale = cfg;
  PERF_CFG.shadow = level === 'high' ? 2048 : level === 'mid' ? 1024 : 0;
  PERF_CFG.bloom = level === 'high';
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * cfg);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = PERF_CFG.shadow > 0;
  if (sun) {
    sun.castShadow = PERF_CFG.shadow > 0;
    if (sun.shadow.map) { sun.shadow.map.dispose(); (sun.shadow as any).map = null; }  // 强制按新尺寸重建
    sun.shadow.mapSize.set(PERF_CFG.shadow || 512, PERF_CFG.shadow || 512);
  }
  if (bloomPass) bloomPass.enabled = PERF_CFG.bloom;
  localStorage.setItem('perf', level);
}
function trackPerf(dt: number) {
  if (perfDropped) return;
  perfFrames++; perfTime += dt;
  if (perfTime >= 5) {
    const fps = perfFrames / perfTime;
    perfFrames = 0; perfTime = 0;
    if (fps < 30 && PERF !== 'low') {
      perfDropped = true;   // 一次会话只自动降一次，反复降会让画面突变
      const next: PerfLevel = PERF === 'high' ? 'mid' : 'low';
      PERF = next;
      perfApply(next);
      showPerfToast(`检测到帧率偏低（${fps.toFixed(0)} fps），已自动切换到${next === 'mid' ? '中' : '低'}画质（F9 可切换）`);
    }
  }
}
let perfToastTimer = 0;
const perfToastEl = document.createElement('div');
perfToastEl.style.cssText = 'position:fixed;top:12%;left:50%;transform:translateX(-50%);background:rgba(0,0,0,0.75);color:#fff;padding:8px 18px;border-radius:18px;font-size:14px;z-index:999;display:none;pointer-events:none;transition:opacity 0.4s';
document.body.appendChild(perfToastEl);
function showPerfToast(txt: string) {
  perfToastEl.textContent = txt;
  perfToastEl.style.display = 'block';
  perfToastEl.style.opacity = '1';
  clearTimeout(perfToastTimer);
  perfToastTimer = window.setTimeout(() => { perfToastEl.style.opacity = '0'; }, 2600);
}
addEventListener('keydown', e => {
  if (e.code === 'F9') {
    e.preventDefault();
    PERF = PERF === 'high' ? 'mid' : PERF === 'mid' ? 'low' : 'high';
    perfApply(PERF);
    showPerfToast(`画质：${PERF === 'high' ? '高' : PERF === 'mid' ? '中' : '低（流畅优先）'}（已记住）`);
  }
});

// 启动：状态 UI + 属性 UI + NPC 初始路由
updateStateUI();
updateStatsUI();
chat.updateFriendsUI();
repathAll();
// 启动：老师按当前节点就位（晨读/上课在讲台，其余在办公室）
if (teacherNPC) {
  const t = teacherTargetMode();
  teacherScheduleMode = teacherMode = t;
  teacherPath = [];
  if (t === 'podium') teacherNPC.position.copy(teacherPodiumPos);
  else if (t === 'office') teacherNPC.position.copy(teacherDeskPos);
  teacherNPC.visible = t !== 'hidden';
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
    get dayCount() { return dayCount; },
    set dayCount(v) { dayCount = Math.max(1, Math.floor(v)); },
    get period() { return currentPeriod.name; },
    trip, finale,
    // 验证辅助：手动触发旗标（正/反向文案分支测试用）
    fireFlag(f) { return story.fire(f); },
    get teacherState() { return { mode: teacherMode, schedule: teacherScheduleMode, visible: teacherNPC ? teacherNPC.visible : false, pos: teacherNPC ? [Math.round(teacherNPC.position.x * 100) / 100, Math.round(teacherNPC.position.z * 100) / 100] : null }; },
    get skyColor() { return scene.background.getHex(); },
    get carPositions() { return cars.map(c => [Math.round(c.position.x * 100) / 100, Math.round(c.position.z * 100) / 100]); },
    get npcPositions() { return npcs.map(n => [Math.round(n.group.position.x * 100) / 100, Math.round(n.group.position.z * 100) / 100]); },
    // 活人感系统验证辅助：NPC 自主活动/注视/闲聊圈状态 + 手动触发投篮欢呼
    get aliveStates() { return npcs.map(n => ({ name: n.def.name, activity: n.activity?.label || null, lookT: +(n.lookT || 0).toFixed(2), chatter: !!n.chatterGroup })); },
    alive: { cheer: () => alive.onBasketScored() },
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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * PERF_CFG.resScale);
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// 关闭/刷新页面前抢救一次存档
window.addEventListener('beforeunload', () => { doSave(); });

// 调试钩子扩展：手动存/读/清档，供自动化验证。
// 注意：getter 必须用 Object.defineProperty 挂载——Object.assign 会立刻调用
// getter，把求值结果快照成普通属性，之后读到的一直是启动时的旧值。
if (location.hash === '#debug' && window.__game) {
  Object.assign(window.__game, { saveNow, clearSave, timetable, blackboard, suya, jobs, typing, reading });
  Object.defineProperty(window.__game, 'friendshipsRaw', { get: () => friendships, enumerable: true });
  Object.defineProperty(window.__game, 'res', { get: () => ({ ...res }), enumerable: true });
  Object.defineProperty(window.__game, 'storyFlags', { get: () => story.save().flags, enumerable: true });
  Object.defineProperty(window.__game, 'gatekeeperPos', { get: () => gatekeeperNPC ? { x: gatekeeperNPC.position.x, z: gatekeeperNPC.position.z } : null, enumerable: true });
}
