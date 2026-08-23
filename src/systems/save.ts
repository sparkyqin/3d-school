// systems/save.ts —— localStorage 存档（纯函数 + 版本迁移）

const KEY = 'school3d.save';
const VERSION = 1;

export interface SaveData {
  version: number;
  dayCount: number;
  dayTime: number;
  stats: { grades: number; energy: number; mood: number; knowledge: number };
  friendships: Record<string, number>;
  bballScore: number;
  savedAt: number;
}

/** 旧版本存档迁移：按 version 逐级升级到当前版本 */
function migrate(raw: any): SaveData | null {
  if (!raw || typeof raw !== 'object' || typeof raw.dayCount !== 'number') return null;
  // v1 起结构未变；未来不兼容改动在此逐级升级 raw.version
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
