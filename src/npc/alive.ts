// npc/alive.ts —— NPC 活人感系统（感知 / 性格决策 / 小圈子闲聊 / 专属小动作）
// 依赖注入：npcs / girl / friendships / findPath / currentPeriod，全部本地确定性逻辑。
// 设计约束：
//   - 不碰寻路主循环（routeStudent / updateNPCs 之外的调度不干预）；
//   - 聊天中（chat.active）一切旁支行为让位；
//   - 所有计时器挂在 st 上（NPCState 扩展字段），存档无需感知本模块。

import * as THREE from 'three';
import { FIELD, COURT, PLAY, GARDEN, FOUNTAIN, LIB, GYM } from '../world/config';

export interface AliveContext {
  npcs: any[];
  girl: THREE.Object3D;
  friendships: Record<string, number>;
  getPeriodType(): string;
  isFreeTime(): boolean;
  findPath(x0: number, z0: number, x1: number, z1: number): THREE.Vector3[] | null;
}

/* ------------------------------------------------------------
   性格参数（npcDefs 对应每人 0~1 三维权重）
   sporty  爱运动：倾向操场/球场/体育馆
   sociable 社牛：倾向扎堆/找人聊/长椅聊天
   bookish 爱学习：倾向图书馆/教室/花园看书
------------------------------------------------------------ */
export const PERSONALITIES = {
  '苏雅':   { sporty: 0.15, sociable: 0.35, bookish: 0.9 },   // 学霸钢琴手：安静看书
  '林小天': { sporty: 0.9,  sociable: 0.7,  bookish: 0.15 },  // 社牛体能担当：操场疯跑
  '婷婷':   { sporty: 0.3,  sociable: 0.85, bookish: 0.3 },   // 小圈子里心：找人扎堆
  '小磊':   { sporty: 0.75, sociable: 0.4,  bookish: 0.2 },
  '悦悦':   { sporty: 0.25, sociable: 0.6,  bookish: 0.7 },   // 文艺挂：花园/图书馆
  '明轩':   { sporty: 0.5,  sociable: 0.5,  bookish: 0.5 },   // 均衡：哪都去
  '思思':   { sporty: 0.2,  sociable: 0.7,  bookish: 0.6 },
  '浩然':   { sporty: 0.8,  sociable: 0.45, bookish: 0.25 },
} as const;

// 自由时段候选活动点（性格加权的去处）
const ACTIVITY_SPOTS = [
  { pos: new THREE.Vector3(FIELD.cx - 8, 0, FIELD.cz + 8),   w: (p) => p.sporty * 3,        label: '操场跑步' },
  { pos: new THREE.Vector3(COURT.cx + 2, 0, COURT.cz + 4),   w: (p) => p.sporty * 2,        label: '打篮球' },
  { pos: new THREE.Vector3(GYM.cx, 0, GYM.cz + GYM.d / 2 + 3), w: (p) => p.sporty * 1.5,    label: '体育馆' },
  { pos: new THREE.Vector3(GARDEN.x + 3, 0, GARDEN.z + 2),   w: (p) => p.bookish * 2 + 0.3, label: '花园看书' },
  { pos: new THREE.Vector3(LIB.cx, 0, LIB.cz + LIB.d / 2 + 2), w: (p) => p.bookish * 2.5,   label: '图书馆' },
  { pos: new THREE.Vector3(13, 0, 44),                        w: (p) => p.sociable * 1.5,   label: '长椅闲聊' },
  { pos: new THREE.Vector3(FOUNTAIN.x + 2, 0, FOUNTAIN.z + 5), w: (p) => p.sociable * 1.2,  label: '喷泉边' },
  { pos: new THREE.Vector3(PLAY.cx, 0, PLAY.cz + 2),          w: (p) => p.sociable * 1.8 + 0.2, label: '游乐区' },
];

// 加权随机选点
function pickActivity(p) {
  const items = ACTIVITY_SPOTS.map(s => ({ s, w: Math.max(0.05, s.w(p)) }));
  const total = items.reduce((a, b) => a + b.w, 0);
  let r = Math.random() * total;
  for (const it of items) { r -= it.w; if (r <= 0) return it.s; }
  return items[items.length - 1].s;
}

/* ------------------------------------------------------------
   语音气泡：Canvas 纹理 Sprite，头顶冒短句（自动消失）
   每个NPC一个sprite实例，文本变了才重画canvas（省性能）
------------------------------------------------------------ */
interface Bubble {
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  tex: THREE.CanvasTexture;
  text: string;
  left: number;          // 剩余显示时间
}
const bubblePool = new Map<any, Bubble>();

function makeBubble(st: any): Bubble {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 96;
  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(3.2, 1.2, 1);
  sprite.position.set(0, 3.6, 0);
  sprite.visible = false;
  sprite.renderOrder = 999;
  st.group.add(sprite);
  return { sprite, canvas, tex, text: '', left: 0 };
}

function drawBubble(b: Bubble, text: string, color: string) {
  const x = b.canvas.getContext('2d')!;
  x.clearRect(0, 0, 256, 96);
  // 圆角气泡底
  x.fillStyle = 'rgba(255,255,255,0.95)';
  roundRect(x, 6, 8, 244, 56, 14);
  x.fill();
  // 小尾巴
  x.beginPath();
  x.moveTo(120, 64); x.lineTo(136, 64); x.lineTo(128, 82); x.closePath();
  x.fill();
  // 文本（自动缩字号塞两行）
  x.fillStyle = color;
  x.font = 'bold 22px "Microsoft YaHei", sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  if (x.measureText(text).width <= 228) {
    x.fillText(text, 128, 36);
  } else {
    // 折两行：找中间空格断行
    const mid = Math.floor(text.length / 2);
    let cut = text.lastIndexOf(' ', mid);
    if (cut < 0) cut = mid;
    x.font = 'bold 19px "Microsoft YaHei", sans-serif';
    x.fillText(text.slice(0, cut), 128, 26);
    x.fillText(text.slice(cut).trim(), 128, 48);
  }
  b.tex.needsUpdate = true;
}
function roundRect(x: CanvasRenderingContext2D, px: number, py: number, w: number, h: number, r: number) {
  x.beginPath();
  x.moveTo(px + r, py);
  x.arcTo(px + w, py, px + w, py + h, r);
  x.arcTo(px + w, py + h, px, py + h, r);
  x.arcTo(px, py + h, px, py, r);
  x.arcTo(px, py, px + w, py, r);
  x.closePath();
}

// 冒气泡（外部入口）：text 空 → 隐藏
function say(st: any, text: string, seconds = 3) {
  let b = bubblePool.get(st);
  if (!b) { b = makeBubble(st); bubblePool.set(st, b); }
  if (text !== b.text) { drawBubble(b, text, '#333'); b.text = text; }
  b.left = seconds;
  b.sprite.visible = true;
}

/* ------------------------------------------------------------
   台词库（本地手写，符合小学题材）
------------------------------------------------------------ */
const GREETINGS = [
  '嗨！', '早上好呀～', '去哪玩？', '一起吗？', '嘿嘿', '今天天气真好！',
  '作业写完了吗？', '待会儿操场见！', '你跑得好快！',
];
const FRIEND_GREETINGS = [   // 好感 ≥ 30 的熟人问候
  '又是你呀！', '一起去玩吧！', '就等你来啦～', '跟你在一起真开心', '走走走，操场！',
];
const BASKET_CHEERS = [      // 玩家投篮进球时的欢呼
  '好球！', '太厉害啦！', '哇——！', '再来一个！', '漂亮！',
];
const CHATTER_LINES = {      // 小圈子闲聊轮换台词（按性格倾向挑）
  sporty: ['昨天那场球太刺激了', '下午体育课自由活动！', '我最近跑得更快了', '约球吗约球吗'],
  sociable: ['你听说了吗？', '哈哈哈哈真的假的', '放学一起走呀', '周末去哪玩？'],
  bookish: ['这本书超好看', '那道题我解出来了', '图书角又上新书了', '我昨天看了一本恐龙百科'],
};

/* ------------------------------------------------------------
   主更新入口（每帧调用；被 updateNPCs 包一层避免冲突）
   返回值无意义，状态全写回 st 上的扩展字段
------------------------------------------------------------ */
export function createAliveSystem(ctx: AliveContext) {
  const T = {                 // 调参常量集中放这
    lookDist: 9,              // 玩家进入这个半径 → NPC 注视
    lookTime: 3.5,            // 注视持续秒数
    greetDist: 6,             // 打招呼半径
    greetCooldown: 20,        // 同一人两次打招呼最小间隔（秒）
    greetFri: 30,             // 好感达到此值用熟人问候
    cheerDist: 26,            // 投篮进球欢呼可听半径
    wanderInterval: [4, 9],   // 溜达间隔随机区间
    chatterChance: 0.5,       // 每个自由时段形成闲聊圈的概率
    chatterRadius: 3.5,       // 闲聊圈半径
    chatterLineGap: [1.6, 3.2], // 闲聊每句间隔
  };

  // —— 感知层状态（挂在 st 上）——
  // st.lookT: >0 表示正在注视玩家（倒计时）
  // st.greetCool: 打招呼冷却
  // st.activity: 性格选中的当前活动点
  // st.chatterGroup: 所在小圈子 { members: st[], speakerIdx, nextLineT, center }
  // st.idleAct: 当前专属小动作 { name, t }

  function update(dt: number) {
    updateBubbles(dt);
    if (ctx.getPeriodType() === 'exercise') return;   // 课间操：全操场做操，不掺别的
    for (const st of ctx.npcs) {
      if (st.wentHome || !st.group.visible) continue;
      if (chatActive(st)) continue;                   // 聊天中让位（由 main 的 chat 判断）
      updateGaze(st, dt);
      updateGreeting(st, dt);
      updateWanderAndActivity(st, dt);
    }
    updateChatter(dt);
  }

  // main 的 chat 状态通过 ctx 之外的回调注入？—— 不，main 直接把 chat 传不进来，
  // 用 st.chatPause / 全局注入判断（main 调 update 时自行跳过 active 那个 NPC）
  function chatActive(st: any): boolean {
    return st.chatPause === true || (st as any).inChat === true;
  }

  /* ——— 感知：玩家走近 → 停下注视 ——— */
  function updateGaze(st, dt: number) {
    if (st.path.length || st.state === 'sit') { st.lookT = 0; return; }   // 赶路/坐姿不看
    const dx = ctx.girl.position.x - st.group.position.x;
    const dz = ctx.girl.position.z - st.group.position.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < T.lookDist * T.lookDist) {
      if (st.lookT === undefined || st.lookT <= 0) st.lookT = T.lookTime;
      st.lookT -= dt;
      // 转头面向玩家（不打断坐姿，只转朝向）
      st.group.rotation.y = Math.atan2(dx, dz);
    } else {
      st.lookT = 0;
    }
  }

  /* ——— 感知：擦肩打招呼气泡 ——— */
  function updateGreeting(st, dt: number) {
    if (st.greetCool === undefined) st.greetCool = Math.random() * T.greetCooldown;
    st.greetCool -= dt;
    if (st.greetCool > 0) return;
    const dx = ctx.girl.position.x - st.group.position.x;
    const dz = ctx.girl.position.z - st.group.position.z;
    if (dx * dx + dz * dz < T.greetDist * T.greetDist && st.lookT > 0) {
      const fri = ctx.friendships[st.def.name] || 0;
      const pool = fri >= T.greetFri ? FRIEND_GREETINGS : GREETINGS;
      say(st, pool[Math.floor(Math.random() * pool.length)], 2.6);
      st.greetCool = T.greetCooldown + Math.random() * 10;
    }
  }

  /* ——— 行为层：性格化选点 + 去到后待机 ——— */
  function updateWanderAndActivity(st, dt: number) {
    // 只有自由时段参与自主活动
    if (!ctx.isFreeTime() || st.following) { st.activity = null; return; }
    // 闲聊圈成员站着聊天，不选活动（否则会半路走掉拆散圈子）
    if (st.chatterGroup) return;
    // 正在按主调度走路（去 break spot 途中）→ 不干预
    if (st.path.length) return;

    // 没有活动 → 按性格选一个
    if (!st.activity) {
      const p = (PERSONALITIES as any)[st.def.name] || { sporty: 0.5, sociable: 0.5, bookish: 0.5 };
      st.activity = pickActivity(p);
      st.activityT = 8 + Math.random() * 14;        // 这项活动玩多久
      // 走过去
      const path = ctx.findPath(st.group.position.x, st.group.position.z, st.activity.pos.x, st.activity.pos.z);
      if (path && path.length) { st.path = path; st.arrive = 'idle'; st.state = 'walk'; }
    } else {
      st.activityT -= dt;
      if (st.activityT <= 0) {
        // 换个活动（有几率原地再待一会）
        st.activity = Math.random() < 0.3 ? null : pickActivity((PERSONALITIES as any)[st.def.name] || { sporty: 0.5, sociable: 0.5, bookish: 0.5 });
        if (st.activity) {
          st.activityT = 8 + Math.random() * 14;
          const path = ctx.findPath(st.group.position.x, st.group.position.z, st.activity.pos.x, st.activity.pos.z);
          if (path && path.length) { st.path = path; st.arrive = 'idle'; st.state = 'walk'; }
        }
      }
    }
  }

  /* ——— 行为层：小圈子闲聊（课间 2~3 人聚堆轮流说话） ——— */
  let chatterTimer = 6;   // 下次尝试组圈倒计时
  const chatterGroups: any[] = [];
  function updateChatter(dt: number) {
    // 组圈：自由时段 & 圈内还没人 & 冷却到
    chatterTimer -= dt;
    if (chatterTimer <= 0) {
      chatterTimer = 14 + Math.random() * 10;
      if (ctx.isFreeTime() && Math.random() < T.chatterChance) tryFormGroup();
    }
    // 每个圈轮流说话
    for (const g of chatterGroups) {
      if (g.disbanded) continue;
      g.nextLineT -= dt;
      if (g.nextLineT > 0) continue;
      const speaker = g.members[g.speakerIdx];
      // 说话人有事离开（被调度/聊天）→ 解散圈
      if (!speaker || speaker.path.length || chatActive(speaker) || speaker.wentHome) {
        disband(g); continue;
      }
      const p = (PERSONALITIES as any)[speaker.def.name] || { sociable: 0.5 };
      const pool = p.sporty >= p.sociable && p.sporty >= (p.bookish || 0)
        ? CHATTER_LINES.sporty : (p.bookish || 0) > p.sociable ? CHATTER_LINES.bookish : CHATTER_LINES.sociable;
      say(speaker, pool[Math.floor(Math.random() * pool.length)], 2.8);
      // 说话时转向圈友（面向下一个说话人）
      const next = g.members[(g.speakerIdx + 1) % g.members.length];
      speaker.group.rotation.y = Math.atan2(
        next.group.position.x - speaker.group.position.x,
        next.group.position.z - speaker.group.position.z);
      g.speakerIdx = (g.speakerIdx + 1) % g.members.length;
      g.nextLineT = T.chatterLineGap[0] + Math.random() * (T.chatterLineGap[1] - T.chatterLineGap[0]);
    }
    // 清理已解散的圈
    for (let i = chatterGroups.length - 1; i >= 0; i--) {
      if (chatterGroups[i].disbanded) {
        chatterGroups.splice(i, 1);
      }
    }
  }

  function tryFormGroup() {
    // 找出自由时段、无路径、非跟随、没在圈里的 NPC，挑一对距离近的
    const free = ctx.npcs.filter(st =>
      !st.wentHome && st.group.visible && !st.path.length &&
      !st.following && !st.chatterGroup
    );
    if (free.length < 2) return;
    // 随机挑发起人，找最近的同伴
    const a = free[Math.floor(Math.random() * free.length)];
    const pA = (PERSONALITIES as any)[a.def.name];
    if (!pA || pA.sociable < 0.4) return;   // 只有社牛发起闲聊
    let best = null, bestD = Infinity;
    for (const b of free) {
      if (b === a) continue;
      const d = a.group.position.distanceTo(b.group.position);
      if (d < 30 && d < bestD) { best = b; bestD = d; }
    }
    if (!best) return;
    // 第三个：附近再捞一个社牛或近的
    let third: any = null;
    for (const c of free) {
      if (c === a || c === best) continue;
      const d = a.group.position.distanceTo(c.group.position);
      if (d < 25 && ((PERSONALITIES as any)[c.def.name]?.sociable > 0.5 || Math.random() < 0.3)) { third = c; break; }
    }
    const members = [a, best].concat(third ? [third] : []);
    // 中心 = a 当前位置附近；其余人走过去围成小半圆
    const center = a.group.position.clone();
    const g = { members, speakerIdx: 0, nextLineT: 1.2, center, disbanded: false };
    members.forEach((m, i) => {
      m.chatterGroup = g;
      if (i > 0) {
        // 围绕中心排开：1号在中心旁，2号再旁边（半圆朝向中心点的对面）
        const ang = Math.PI * (0.25 + i * 0.5);
        const tx = center.x + Math.cos(ang) * T.chatterRadius;
        const tz = center.z + Math.sin(ang) * T.chatterRadius;
        const path = ctx.findPath(m.group.position.x, m.group.position.z, tx, tz);
        if (path && path.length) { m.path = path; m.arrive = 'idle'; m.state = 'walk'; }
        else { m.chatterGroup = null; }   // 走不过去就退出圈
      }
    });
    // 有人掉队（路径失败）→ 圈缩成有效的
    g.members = g.members.filter(m => m.chatterGroup === g);
    if (g.members.length >= 2) chatterGroups.push(g);
    else members.forEach(m => { m.chatterGroup = null; });
  }

  function disband(g) {
    g.disbanded = true;
    g.members.forEach(m => { m.chatterGroup = null; });
  }

  /* ——— 气泡生命周期 ——— */
  function updateBubbles(dt: number) {
    for (const b of bubblePool.values()) {
      if (!b.sprite.visible) continue;
      b.left -= dt;
      if (b.left <= 0) { b.sprite.visible = false; b.text = ''; }
      else if (b.left < 0.5) {
        // 淡出
        (b.sprite.material as THREE.SpriteMaterial).opacity = b.left / 0.5;
      } else {
        (b.sprite.material as THREE.SpriteMaterial).opacity = 1;
      }
    }
  }

  // 时段切换钩子：主调度重新路由时，清掉自主活动/闲聊圈，避免和路由打架
  function onReroute() {
    chatterGroups.slice().forEach(disband);
    ctx.npcs.forEach(st => { st.activity = null; st.lookT = 0; });
  }

  /* ——— 感知层：外部事件（投篮进球 → 附近 NPC 欢呼） ——— */
  function onBasketScored() {
    for (const st of ctx.npcs) {
      if (st.wentHome || !st.group.visible) continue;
      const d = st.group.position.distanceTo(ctx.girl.position);
      if (d < T.cheerDist && Math.random() < 0.7) {
        say(st, BASKET_CHEERS[Math.floor(Math.random() * BASKET_CHEERS.length)], 2.2);
        // 面向篮筐方向（欢呼张望）
        st.lookT = T.lookTime;
      }
    }
  }

  return { update, onReroute, onBasketScored, say, T };
}
