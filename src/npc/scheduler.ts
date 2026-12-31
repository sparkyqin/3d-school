// npc/scheduler.ts —— NPC/老师/门卫的调度与逐帧行为
// 从 main.ts 抽取：routeStudent（时段路由）/ updateNPCs（行走+动画+课间操+
// 待机小动作）/ updateFriendFollow（好友跟随）/ updateTeacher（老师作息状态机）/
// updateGatekeeper（周大爷待机）。
// 依赖注入：npcs / girl / chat / commute 等运行时状态通过 ctx getter 提供。

import * as THREE from 'three';
import { MAIN, ADMIN, FIELD } from '../world/config';
import { SIT_Y } from '../world/sitConst';

export interface SchedulerContext {
  npcs: any[];
  girl: THREE.Object3D;
  findPath(x0: number, z0: number, x1: number, z1: number): THREE.Vector3[] | null;
  exerciseSpots: THREE.Vector3[];
  getPeriodType(): string;
  atSchoolLesson?(): boolean;
  freeTime(): boolean;
  isChatActive(): boolean;
  getChatNpc(): any;
  getTeacherChat(): any;
  getGatekeeperChat(): any;
  teacherNPC: THREE.Object3D | null;
  gatekeeperNPC: THREE.Object3D | null;
  subjectBoard: THREE.Object3D | null;
  drawSubjectBoard(label: string): void;
  getPeriodSubject?(): string | undefined;
  getSubjectLabel(s?: string): string | undefined;
  atHomeOrRiding(): boolean;               // commute.atHome || rideActive || pickupWalkHome
  onRooftopOrFloor(): boolean;             // currentRooftop || currentFloorBuilding
  isStateLock(): boolean;
  onReroute?(): void;                      // 时段切换钩子（main 注入 alive.onReroute）
}

const TEACHER_SPEED = 4.6;
// 老师办公位：行政楼前台桌后，面朝南（玩家进门即可看到）
const teacherDeskPos = new THREE.Vector3(ADMIN.cx, 0, ADMIN.cz - 2.26);
// 讲台位：教室北墙前，面朝学生（+z）
const teacherPodiumPos = new THREE.Vector3(0, 0, -40.15);

export function createScheduler(ctx: SchedulerContext) {
  // 老师当前所处位置（讲台/办公室/家），用于聊天时的朝向与提示
  let teacherMode = 'hidden';
  // 老师作息状态机：hidden / podium / office / gone + 行走路径
  let teacherScheduleMode = 'hidden';
  let teacherPath: THREE.Vector3[] = [];
  let teacherArriveMode = '';

  /* ------------------------------------------------------------
     时段路由：全班学生按节点去往各自位置
  ------------------------------------------------------------ */
  function routeStudent(st, type) {
    // 如果NPC之前回家了，现在要让他们回来
    if (st.wentHome && type !== 'night') {
      st.wentHome = false;
      st.group.visible = true;
    }

    let target, arrive;
    if (type === 'class' || type === 'read') { target = st.desk; arrive = 'sit'; }
    else if (type === 'lunch') { target = st.lunch; arrive = 'sit'; }
    else if (type === 'exercise') { target = ctx.exerciseSpots[st.idx % ctx.exerciseSpots.length]; arrive = 'idle'; }
    else if (type === 'after') { target = st.break; arrive = 'idle'; }
    else if (type === 'night') {
      // 晚上回家：走到西门（行人门）然后消失
      target = new THREE.Vector3(-86, 0, 78);
      arrive = 'goHome';
    }
    else { target = st.break; arrive = 'idle'; }
    // Children's days begin in class. Seat the class before the first rendered frame.
    if (target===st.desk && ctx.atSchoolLesson?.()) {
      st.group.position.copy(st.desk);
      st.state=st.arrive='sit';
      st.path=[];
      return;
    }
    const path = ctx.findPath(st.group.position.x, st.group.position.z, target.x, target.z);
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

  function routeStudentAll() {
    ctx.onReroute?.();   // 时段切换：清掉自主活动/闲聊圈，避免与重路由打架
    ctx.npcs.forEach(st => { st.zoneKey = ctx.getPeriodType(); routeStudent(st, ctx.getPeriodType()); });
  }

  // 供启动读档/次日重置：老师按当前节点就位
  function placeTeacherBySchedule() {
    const t = teacherTargetMode();
    teacherScheduleMode = teacherMode = t;
    teacherPath = [];
    const npc = ctx.teacherNPC;
    if (!npc) return;
    if (t === 'podium') npc.position.copy(teacherPodiumPos);
    else if (t === 'office') npc.position.copy(teacherDeskPos);
    npc.visible = t !== 'hidden';
  }
  // 新的一天：老师回讲台（上一天夜晚已"回家"消失）
  function teacherNewDay() {
    const npc = ctx.teacherNPC;
    if (npc && !npc.visible) {
      npc.position.copy(teacherPodiumPos);
      npc.position.y = 0;
      npc.visible = true;
    }
    teacherMode = 'podium'; teacherScheduleMode = 'podium'; teacherPath = [];
  }

  /* ------------------------------------------------------------
     好友贴身跟随（自由活动时段）
  ------------------------------------------------------------ */
  function updateFriendFollow(dt) {
    // 玩家不在校园自由活动时，好友不贴身跟随（以免穿墙 / 追到校外 / 追进家里 / 追进室内活动）
    if (ctx.atHomeOrRiding() || ctx.isStateLock() || ctx.onRooftopOrFloor()) return;
    ctx.npcs.forEach(st => {
      if (!st.following || st.wentHome) return;
      // 有明确作息时好友回到自己的位置；正被调度赶路（有路径）时不跟随
      if (!ctx.freeTime() || st.path.length) return;
      const dx = ctx.girl.position.x - st.group.position.x;
      const dz = ctx.girl.position.z - st.group.position.z;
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

  /* ------------------------------------------------------------
     NPC 逐帧更新：行走 → 姿态（坐/走/课间操/待机专属小动作）
  ------------------------------------------------------------ */
  function updateNPCs(dt) {
    ctx.npcs.forEach(st => {
      // 已经回家的NPC不更新
      if (st.wentHome) return;

      // 聊天中的NPC停止移动
      if (ctx.isChatActive() && ctx.getChatNpc() === st) {
        // 面向玩家
        const dx = ctx.girl.position.x - st.group.position.x;
        const dz = ctx.girl.position.z - st.group.position.z;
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
      const atDesk=st.state==='sit' && (st.zoneKey==='class'||st.zoneKey==='read');
      for(const leg of [ud.legL,ud.legR])if(leg.userData.knee)leg.userData.knee.rotation.x=atDesk?1.24:0;
      if (st.state === 'sit') {
        ud.legL.rotation.x = -1.2; ud.legR.rotation.x = -1.2;
        ud.armL.rotation.x = -0.6; ud.armR.rotation.x = -0.6;
        // 坐姿：同样落到凳面高度（走路分支每帧先归 y=0，此处加偏移不会累积）
        if(atDesk)st.group.position.copy(st.desk);
        st.group.position.y = atDesk ? -0.58 : SIT_Y;
        if (!st.path.length) st.group.rotation.y = Math.PI;
      } else if (st.state === 'walk') {
        const s = Math.sin(st.walkPhase);
        ud.legL.rotation.x = s * 0.5; ud.legR.rotation.x = -s * 0.5;
        ud.armL.rotation.x = -s * 0.4; ud.armR.rotation.x = s * 0.4;
      } else {
        // 大课间（课间操）：面向领操台方向做广播操——伸展/扩胸/体转轮流
        if (ctx.getPeriodType() === 'exercise' && !st.path.length && !ctx.isChatActive()) {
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
          if (!st.path.length && !ctx.isChatActive()) {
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

  /* ------------------------------------------------------------
     老师作息：讲台讲课 ⇄ 行政楼办公室办公 ⇄ 夜晚回家
     - 上课/早读：讲台前讲课（科目牌显示）
     - 课间/课间操/午休/放学等：走去行政楼办公室，坐办公桌后批改作业
     - 夜晚：与学生一样走到校门外"回家"消失，次日早读再出现
  ------------------------------------------------------------ */
  // 目标作息 → 老师应处的模式
  function teacherTargetMode() {
    const t = ctx.getPeriodType();
    if (ctx.atHomeOrRiding()) return 'hidden';
    if (t === 'class' || t === 'read') return 'podium';
    if (t === 'night') return 'hidden';       // 与学生同时回家
    return 'office';                           // 课间/课间操/午休/活动课/放学：办公室办公
  }

  function routeTeacher(target: THREE.Vector3, mode: string) {
    const npc = ctx.teacherNPC!;
    const path = ctx.findPath(npc.position.x, npc.position.z, target.x, target.z);
    if (path && path.length) { teacherPath = path; }
    else { teacherPath = []; npc.position.copy(target); teacherMode = mode; }
    teacherArriveMode = mode;
  }

  function updateTeacher(dt) {
    const npc = ctx.teacherNPC;
    if (!npc) return;
    const want = teacherTargetMode();

    // 模式切换：安排路线（正在聊天时不打断，聊天判定按当前位置算）
    if (want !== teacherScheduleMode && !ctx.isChatActive()) {
      teacherScheduleMode = want;
      if (want === 'podium') {
        routeTeacher(teacherPodiumPos, 'podium');
      } else if (want === 'office') {
        routeTeacher(teacherDeskPos, 'office');
      } else if (want === 'hidden') {
        // 夜晚/离校：走出西门（西环路）消失
        routeTeacher(new THREE.Vector3(-95, 0, 78), 'gone');
      }
      // 离开讲台时立即收起科目牌（老师已不站在讲台）
      if (want !== 'podium' && ctx.subjectBoard) ctx.subjectBoard.visible = false;
    }

    // 沿路径行走（被玩家叫住聊天时暂停赶路，面朝玩家）
    if (ctx.isChatActive() && ctx.getChatNpc() === ctx.getTeacherChat() && teacherPath.length) {
      const dx = ctx.girl.position.x - npc.position.x;
      const dz = ctx.girl.position.z - npc.position.z;
      npc.rotation.y = Math.atan2(dx, dz);
      const ud = npc.userData;
      ud.legL.rotation.x *= 0.85; ud.legR.rotation.x *= 0.85;
      ud.armL.rotation.x *= 0.85; ud.armR.rotation.x *= 0.85;
      return;
    }
    if (teacherPath.length) {
      const target = teacherPath[0];
      const dx = target.x - npc.position.x;
      const dz = target.z - npc.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.7) {
        teacherPath.shift();
        if (!teacherPath.length) {
          teacherMode = teacherArriveMode;
          if (teacherArriveMode === 'gone') npc.visible = false;
          else npc.position.copy(teacherArriveMode === 'office' ? teacherDeskPos : teacherPodiumPos);
        }
      } else {
        const v = TEACHER_SPEED * dt;
        npc.position.x += (dx / d) * v;
        npc.position.z += (dz / d) * v;
        npc.position.y = 0;
        npc.rotation.y = Math.atan2(dx, dz);
        // 走路摆臂摆腿
        npc.userData.idleT += dt;
        const s = Math.sin(npc.userData.idleT * 7);
        const ud = npc.userData;
        ud.legL.rotation.x = s * 0.5; ud.legR.rotation.x = -s * 0.5;
        ud.armL.rotation.x = -s * 0.4; ud.armR.rotation.x = s * 0.4;
        return;
      }
    }

    const ud = npc.userData;
    // 到岗后的姿态
    if (teacherMode === 'podium') {
      npc.visible = true;
      // 科目牌内容
      const label = ctx.getPeriodType() === 'read' ? '早读 · 语文'
        : (ctx.getSubjectLabel(ctx.getPeriodSubject?.()) || '语文') + ' 课';
      if (ctx.subjectBoard) {
        if (!ctx.subjectBoard.visible || ctx.subjectBoard.userData.label !== label) {
          ctx.drawSubjectBoard(label);
          ctx.subjectBoard.userData.label = label;
        }
        ctx.subjectBoard.visible = true;
      }
      // 老师面朝学生（+z），讲台前轻微踱步/手势
      ud.idleT += dt;
      const t = ud.idleT;
      npc.rotation.y = Math.sin(t * 0.6) * 0.25;
      // 手臂小幅摆动（像在讲课/指点）
      ud.armL.rotation.x = -0.3 + Math.sin(t * 2.2) * 0.18;
      ud.armR.rotation.x = -0.2 + Math.cos(t * 2.2) * 0.22;
      // 身体微幅起伏
      npc.position.y = Math.abs(Math.sin(t * 1.8)) * 0.04;
      ud.legL.rotation.x *= 0.85; ud.legR.rotation.x *= 0.85;
    } else if (teacherMode === 'office') {
      npc.visible = true;
      if (ctx.subjectBoard) ctx.subjectBoard.visible = false;
      if (ctx.isChatActive() && ctx.getChatNpc() === ctx.getTeacherChat()) return;   // 聊天中保持面向玩家
      // 服务台后站立：面朝南（0），批改作业的手臂动作
      ud.idleT += dt;
      const t = ud.idleT;
      npc.position.y = 0;
      if (ctx.getTeacherChat().baseRot === undefined) npc.rotation.y = 0;
      ud.legL.rotation.x = ud.legR.rotation.x = 0;
      // 批改作业：手臂前伸小幅挥动（红笔批注）
      ud.armL.rotation.x = -0.7 + Math.sin(t * 3.2) * 0.1;
      ud.armR.rotation.x = -0.6 + Math.cos(t * 3.2) * 0.12;
    } else {
      // hidden / gone / 路上前往 gone
      if (ctx.subjectBoard) ctx.subjectBoard.visible = false;
      if (teacherMode !== 'gone') npc.visible = false;
    }
  }

  // 周大爷：常驻西门传达室前，缓慢的老人家呼吸/张望动作（不参与作息调度）
  function updateGatekeeper(dt) {
    const npc = ctx.gatekeeperNPC;
    if (!npc) return;
    const ud = npc.userData;
    ud.idleT += dt;
    const t = ud.idleT;
    // 聊天中：面向玩家（朝向由 chat.openChat 设置，这里只做轻微呼吸）
    if (ctx.isChatActive() && ctx.getChatNpc() === ctx.getGatekeeperChat()) {
      ud.armL.rotation.x *= 0.85; ud.armR.rotation.x *= 0.85;
      ud.legL.rotation.x *= 0.85; ud.legR.rotation.x *= 0.85;
      return;
    }
    // 平时：面朝校内（+x），缓慢左右张望（扫视进出西门的孩子）
    npc.rotation.y = Math.PI / 2 + Math.sin(t * 0.35) * 0.3;
    // 老人家轻微呼吸起伏 + 双手背后的小幅摆动
    npc.position.y = Math.abs(Math.sin(t * 1.1)) * 0.02;
    ud.armL.rotation.x = 0.25 + Math.sin(t * 1.3) * 0.06;
    ud.armR.rotation.x = 0.25 - Math.sin(t * 1.3) * 0.06;
    ud.legL.rotation.x *= 0.9; ud.legR.rotation.x *= 0.9;
  }

  return {
    routeStudent, routeStudentAll, updateFriendFollow, updateNPCs,
    updateTeacher, updateGatekeeper, placeTeacherBySchedule, teacherNewDay,
    get teacherMode() { return teacherMode; },
    get teacherScheduleMode() { return teacherScheduleMode; },
  };
}

export { teacherDeskPos, teacherPodiumPos };
