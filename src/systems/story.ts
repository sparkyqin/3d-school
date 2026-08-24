// systems/story.ts —— 四幕式主线骨架（GDD §4）
// 剧情按"周"推进：每个幕有起止周（week = ceil(dayCount / 5)，一周 5 个游戏日）。
// 本模块只做进度判定与章节解锁，具体剧情演出（签名卡/剥虾QTE/黑板报/研学/舞台剧）
// 由后续阶段的玩法系统触发后调用 advance() / setFlag() 记录进度。

export type ActId = 'act1' | 'act2' | 'act3' | 'act4';

export interface ActDef {
  id: ActId;
  title: string;         // 幕名
  goal: string;          // 目标（GDD 原文）
  startWeek: number;     // 开始周（1-based）
  endWeek: number;       // 结束周（含）
}

// 四幕排期：第1周 / 2-8周 / 9-14周 / 15-16周（一学期 16 周 × 5 游戏日 = 80 天）
export const ACTS: ActDef[] = [
  { id: 'act1', title: '小小的脚步',   goal: '适应校园规则，克服陌生恐惧', startWeek: 1,  endWeek: 1  },
  { id: 'act2', title: '班级小主人',   goal: '习惯养成与身份绑定',           startWeek: 2,  endWeek: 8  },
  { id: 'act3', title: '大世界探险',   goal: '真实情境项目式解谜',           startWeek: 9,  endWeek: 14 },
  { id: 'act4', title: '闪光的时刻',   goal: '阶段成果汇总与终局高潮',       startWeek: 15, endWeek: 16 },
];

/** dayCount（1-based）→ 当前周数（1-based） */
export function weekOf(dayCount: number): number {
  return Math.max(1, Math.ceil(dayCount / 5));
}

/** 当前天所在的幕 */
export function actOf(dayCount: number): ActDef {
  const w = weekOf(dayCount);
  for (const a of ACTS) if (w >= a.startWeek && w <= a.endWeek) return a;
  return ACTS[ACTS.length - 1];
}

// ---------------------------------------------------------------------------
// 剧情进度（持久化在 SaveData v2.story）
// story.flags: 已达成事件（如 'act1_signature' 签名卡、'act1_shrimp' 剥虾QTE）
// story.actsDone: 已完结的幕
// ---------------------------------------------------------------------------
export interface StoryProgress {
  flags: string[];            // 已触发事件（去重追加）
  actsDone: ActId[];          // 已完结的幕
}

export function createStory() {
  const progress: StoryProgress = { flags: [], actsDone: [] };

  /** 触发事件（幂等）。返回 true 表示本次是首次触发。 */
  function fire(flag: string): boolean {
    if (progress.flags.includes(flag)) return false;
    progress.flags.push(flag);
    return true;
  }

  /** 查询事件是否已触发 */
  function has(flag: string): boolean {
    return progress.flags.includes(flag);
  }

  /** 标记某幕已完结（幂等）。返回 true 表示本次是首次标记。 */
  function finishAct(id: ActId): boolean {
    if (progress.actsDone.includes(id)) return false;
    progress.actsDone.push(id);
    return true;
  }

  /** 从存档恢复进度 */
  function load(s: { flags?: string[]; actsDone?: string[] } | undefined) {
    if (!s) return;
    progress.flags = Array.isArray(s.flags) ? s.flags.slice() : [];
    progress.actsDone = (Array.isArray(s.actsDone) ? s.actsDone.slice() : []) as ActId[];
  }

  /** 导出进度（存档用，浅拷贝） */
  function save(): StoryProgress {
    return { flags: progress.flags.slice(), actsDone: progress.actsDone.slice() };
  }

  return { progress, fire, has, finishAct, load, save, actOf, weekOf };
}

// 第一幕（开学第1周）关键事件链：签名卡 → 家长告别 → 剥虾QTE → 储物柜
// 阶段1 实现垂直切片时按此顺序解锁。
export const ACT1_EVENTS = [
  'act1_signature',   // 西门领签名卡入校
  'act1_goodbye',     // 家长告别（路线分流引导）
  'act1_shrimp',      // 食堂剥虾 QTE
  'act1_locker',      // 整理个人储物柜
] as const;
