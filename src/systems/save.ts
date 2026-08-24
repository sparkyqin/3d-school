// systems/save.ts —— localStorage 存档（纯函数 + 版本迁移）

const KEY = 'school3d.save';
const VERSION = 2;

export interface SaveStory {
  flags: string[];
  actsDone: string[];
}

export interface SaveData {
  version: number;
  dayCount: number;
  dayTime: number;
  stats: { grades: number; energy: number; mood: number; knowledge: number };
  friendships: Record<string, number>;
  bballScore: number;
  /** v2：剧情进度（四幕 + 事件旗标） */
  story?: SaveStory;
  /** v2：资源经济（小红花 / 赞赏贴纸 / 成长卡牌） */
  res?: { flowers: number; stickers: number; cards: number };
  savedAt: number;
}

/** 旧版本存档迁移：按 version 逐级升级到当前版本 */
function migrate(raw: any): SaveData | null {
  if (!raw || typeof raw !== 'object' || typeof raw.dayCount !== 'number') return null;
  // v1 → v2：补默认剧情进度与资源（旧存档视为第一幕刚开始）
  if (typeof raw.version !== 'number' || raw.version < 2) {
    raw.version = 2;
    if (!raw.story) raw.story = { flags: [], actsDone: [] };
    if (!raw.res) raw.res = { flowers: 0, stickers: 0, cards: 0 };
  }
  return raw as SaveData;
}

export function saveGame(data: Omit<SaveData, 'version' | 'savedAt'>): boolean {
  try {
    const payload: SaveData = { ...data, version: VERSION, savedAt: Date.now() };
    localStorage.setItem(KEY, JSON.stringify(payload));
    return true;
  } catch { return false; }   // 隐私模式/存储满：静默失败不干扰游戏
}

export function loadGame(): SaveData | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return migrate(JSON.parse(raw));
  } catch { return null; }
}

export function clearSave(): void {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}
