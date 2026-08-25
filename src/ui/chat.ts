// ui/chat.ts —— 同学聊天 / 交友系统（聊天面板 + 好感度 UI）
// 抽取自 main.ts：teacherChat 虚拟 NPC 随本模块导出（老师寻路仍在 main，通过 getter 交互）。
// friendships / stats 以对象引用共享；chatActive / chatNPC / chatCooldown 是本模块的可变状态，
// main 的输入与主循环通过返回的对象读写。

import * as THREE from 'three';
import { chatTopics } from '../npc/chatTopics';
import { npcDefs } from '../npc/npcData';

export interface ChatContext {
  npcs: any[];                    // NPC 学生状态数组（引用共享）
  girl: THREE.Object3D;
  friendships: Record<string, number>;
  stats: { grades: number; energy: number; mood: number; knowledge: number };
  getTeacherNPC(): any | null;
  getTeacherMode(): string;
  getGatekeeper(): any | null;    // 周大爷（门卫）：常驻西门，不走作息调度
  onUpdate(): void;               // 属性变化后刷新 HUD
  onLockHint(): void;             // 关闭面板后恢复准星提示（main 里 = showLockHint(!isLockedNow())）
  onChatEnd?(st: any): void;      // 关闭聊天后的钩子（苏雅怯场支线等在此触发）
}

export function createChat(ctx: ChatContext) {
  // 老师"虚拟NPC"对象：复用学生聊天UI，但不参与寻路/课间路线
  // 注意：teacherMode 会同步给 teacherChat，聊天判定按老师当前所在位置计算
  // 阶段3：王老师 → 张老师（GDD 具名 NPC：班主任，看似严厉，储物柜里藏着辣条）
  const teacherChat = {
    def: { name: '张老师' },
    isTeacher: true,
    chatPause: false,
    baseRot: undefined as number | undefined,
  };
  // 周大爷"虚拟NPC"：常驻西门传达室前，永不下班（门卫值班到最后一刻）
  const gatekeeperChat = {
    def: { name: '周大爷' },
    isGatekeeper: true,
    chatPause: false,
  };

  let chatActive = false;
  let chatNPC: any = null;
  let chatCooldown = 0;
  const chatEl = document.getElementById('chat');
  const chatNameEl = document.getElementById('chatName');
  const chatFriEl = document.getElementById('chatFri');
  const chatBodyEl = document.getElementById('chatBody');
  const chatOptsEl = document.getElementById('chatOpts');
  const friendsEl = document.getElementById('friends');

  function npcNearby() {
    // 老师：上课/早读在讲台、其余时段在办公室（夜晚回家后不可见不可聊）
    const teacherNPC = ctx.getTeacherNPC();
    if (teacherNPC && teacherNPC.visible) {
      const dx = teacherNPC.position.x - ctx.girl.position.x;
      const dz = teacherNPC.position.z - ctx.girl.position.z;
      if (dx * dx + dz * dz < 16) return teacherChat;
    }
    // 周大爷：常驻西门传达室前，永远可聊（半径放宽到 12，老人耳背走两步才听见）
    const gatekeeper = ctx.getGatekeeper && ctx.getGatekeeper();
    if (gatekeeper && gatekeeper.visible) {
      const dx = gatekeeper.position.x - ctx.girl.position.x;
      const dz = gatekeeper.position.z - ctx.girl.position.z;
      if (dx * dx + dz * dz < 12) return gatekeeperChat;
    }
    for (const st of ctx.npcs) {
      const dx = st.group.position.x - ctx.girl.position.x;
      const dz = st.group.position.z - ctx.girl.position.z;
      if (dx * dx + dz * dz < 9) return st;
    }
    return null;
  }

  function openChat(st) {
    chatActive = true;
    chatNPC = st;
    if (st.isTeacher) {
      // 老师：办公室坐着时起身面朝玩家；讲台讲课时保持原位
      const teacherNPC = ctx.getTeacherNPC();
      if (teacherNPC && ctx.getTeacherMode() === 'office') {
        teacherChat.baseRot = teacherNPC.rotation.y;
        const dx = ctx.girl.position.x - teacherNPC.position.x;
        const dz = ctx.girl.position.z - teacherNPC.position.z;
        teacherNPC.rotation.y = Math.atan2(dx, dz);
        const ud = teacherNPC.userData;
        ud.legL.rotation.x = -1.2; ud.legR.rotation.x = -1.2;   // 坐姿保持
      }
      if (document.pointerLockElement) document.exitPointerLock();
      chatEl.style.display = 'block';
      showChatTopic(st);
      return;
    }
    if (st.isGatekeeper) {
      // 周大爷：站在传达室前转身面向玩家，不参与寻路
      const gatekeeper = ctx.getGatekeeper && ctx.getGatekeeper();
      if (gatekeeper) {
        const dx = ctx.girl.position.x - gatekeeper.position.x;
        const dz = ctx.girl.position.z - gatekeeper.position.z;
        gatekeeper.rotation.y = Math.atan2(dx, dz);
      }
      if (document.pointerLockElement) document.exitPointerLock();
      chatEl.style.display = 'block';
      showChatTopic(st);
      return;
    }
    // 让NPC停下并面向玩家
    st.path = [];
    st.chatPause = true;
    const dx = ctx.girl.position.x - st.group.position.x;
    const dz = ctx.girl.position.z - st.group.position.z;
    st.group.rotation.y = Math.atan2(dx, dz);
    if (document.pointerLockElement) document.exitPointerLock();
    chatEl.style.display = 'block';
    showChatTopic(st);
  }

  // 展示一个随机话题（首次 / “再聊一句”共用）
  function showChatTopic(st) {
    const topics = chatTopics[st.def.name];
    const topic = topics[Math.floor(Math.random() * topics.length)];
    const fri = ctx.friendships[st.def.name];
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
    ctx.stats.mood = Math.max(0, Math.min(100, ctx.stats.mood + opt.mood));
    ctx.friendships[st.def.name] = Math.max(0, Math.min(100, ctx.friendships[st.def.name] + opt.fri));
    chatFriEl.textContent = '好感度 ' + Math.round(ctx.friendships[st.def.name]);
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
    ctx.onUpdate();
    updateFriendsUI();
  }

  function closeChat() {
    chatActive = false;
    const st = chatNPC;             // 先留存对象：onChatEnd 钩子要在置空后仍可拿到
    chatNPC = null;
    if (st && st.chatPause !== undefined) st.chatPause = false;   // 解除行走暂停（NPC 恢复自主活动）
    chatEl.style.display = 'none';
    chatCooldown = 1.5;
    ctx.onLockHint();
    // 老师恢复办公室坐姿朝向（坐北朝南办公）
    const teacherNPC = ctx.getTeacherNPC();
    if (teacherNPC && ctx.getTeacherMode() === 'office' && teacherChat.baseRot !== undefined) {
      teacherNPC.rotation.y = teacherChat.baseRot;
      teacherChat.baseRot = undefined;
    }
    // 支线钩子（苏雅怯场支线：好感够了自动"发现"）
    if (ctx.onChatEnd && st) ctx.onChatEnd(st);
    // 如果好感度足够高，让NPC跟随玩家
    checkFriendFollow();
  }

  function checkFriendFollow() {
    ctx.npcs.forEach(st => {
      const fri = ctx.friendships[st.def.name];
      if (fri >= 50 && !st.following) {
        st.following = true;
        st.followDelay = 0;
      }
    });
  }

  function updateFriendsUI() {
    const total = Object.values(ctx.friendships).reduce((a, b) => a + b, 0);
    if (total <= 0) { friendsEl.style.display = 'none'; return; }
    friendsEl.style.display = 'block';
    let html = '<b>好友</b><br>';
    for (const def of npcDefs) {
      const v = Math.round(ctx.friendships[def.name]);
      html += def.name + '<span class="fbar"><div style="width:' + v + '%"></div></span>' + v + '<br>';
    }
    {
      const v = Math.round(ctx.friendships['张老师']);
      if (v > 0) html += '张老师<span class="fbar"><div style="width:' + v + '%"></div></span>' + v + '<br>';
    }
    {
      const v = Math.round(ctx.friendships['周大爷']);
      if (v > 0) html += '周大爷<span class="fbar"><div style="width:' + v + '%"></div></span>' + v + '<br>';
    }
    friendsEl.innerHTML = html;
  }

  function tickCooldown(dt: number) {
    if (chatCooldown > 0) chatCooldown = Math.max(0, chatCooldown - dt);
  }

  return {
    teacherChat, gatekeeperChat,
    openChat, closeChat, npcNearby, checkFriendFollow, updateFriendsUI, tickCooldown,
    get active() { return chatActive; },
    get npc() { return chatNPC; },
    get cooldown() { return chatCooldown; },
  };
}
