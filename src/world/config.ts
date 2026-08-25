/* ============================================================
   常量：校园 / 建筑布局
============================================================ */
export const CAMPUS_HALF_X = 90, CAMPUS_HALF_Z = 110;
export const GATE_HALF = 12, GATE_Z = 105;          // 南门（机动车门）
export const WEST_GATE = { x: -90, z: 78, half: 7 }; // 西门（行人/电动车门）：门洞 z∈[71,85]，对齐寻路格中心 74/78/82
export const WORLD_MIN = -295, WORLD_MAX = 295;

// 主教学楼（地面层含室内教室）
export const MAIN = { cx: 0, cz: -30, w: 38, d: 24, floorH: 7, floors: 6 };
export const LIB  = { cx: -58, cz: -40, w: 20, d: 16 };
export const GYM  = { cx: 60,  cz: -45, w: 26, d: 34 };
export const LAB  = { cx: -58, cz: 0,   w: 18, d: 14 };
export const CAF  = { cx: -55, cz: 55,  w: 24, d: 20 };
export const DORM = { cx: 40,  cz: 55,  w: 26, d: 14 };
export const ADMIN= { cx: -10, cz: 70,  w: 18, d: 14 };
export const FIELD= { cx: 63,  cz: 8,   r: 22 };
export const COURT= { cx: 62,  cz: 44,  w: 14, d: 24 };
export const PLAY = { cx: -30, cz: 42 };
export const FOUNTAIN = { x: 10, z: 40 };
export const GARDEN = { x: -12, z: 42 };
export const FLAG = { x: 0, z: -6 };
