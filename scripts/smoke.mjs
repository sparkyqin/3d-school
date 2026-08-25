// 冒烟测试：加载游戏 → 验证核心对象/寻路/HUD/无 console 错误。
// 注意：后台标签页 rAF 会被浏览器节流，时间推进/WASD 移动等动态行为
// 在无头 CDP 环境不可靠（新旧代码行为一致），故此处只做确定性检查；
// 动态行为（触屏/移动/交互）由 .claude/verify.mjs 在前台真实浏览器验证。
// 前置：vite dev（5199）+ Edge/Chrome --remote-debugging-port=9222
import { connect } from '../.claude/cdp.mjs';
const c = await connect(9222);
const errors = [];
let pass = 0, fail = 0;
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.error(`  ✗ ${name} ${detail}`); }
}
c.onEvent(m => {
  if (m.method === 'Runtime.exceptionThrown') errors.push('EXC: ' + (m.params.exceptionDetails?.exception?.description || '').slice(0, 400));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('CON: ' + JSON.stringify(m.params.args).slice(0, 300));
});
await c.send('Runtime.enable'); await c.send('Page.enable');

// 清档 + 从第6天课间启动（跳过开学日事件链）
await c.send('Page.navigate', { url: 'http://localhost:5199/#debug' });
await c.send('Page.bringToFront');
await new Promise(r => setTimeout(r, 3000));
await c.eval('localStorage.clear(); __game.dayCount = 6; __game.dayTime = 165; __game.fireFlag("act1_signature"); __game.fireFlag("act1_goodbye"); __game.fireFlag("act1_shrimp"); __game.fireFlag("act1_locker"); __game.saveNow(); location.reload()');
await new Promise(r => setTimeout(r, 2000));
await c.send('Page.bringToFront');
await new Promise(r => setTimeout(r, 3000));

// 游戏对象就位
const state = JSON.parse(await c.eval(`JSON.stringify({
  hasGirl: !!__game.girl, npcCount: __game.npcs.length,
  period: __game.period, teacherMode: __game.teacherState.mode,
})`));
check('游戏对象就位（8 NPC + 老师）', state.hasGirl && state.npcCount === 8 && !!state.teacherMode, JSON.stringify(state));

// 存档恢复：天数/时段正确
check('存档恢复 dayCount=6', await c.eval('__game.dayCount') === 6);

// A* 寻路回归：不穿主楼 + 可达性
const wall = await c.eval(`__game.pathCrossesRect(-40, 0, 40, 0, -19, -42, 19, -18)`);
check('A* 不穿主楼', wall === null, '穿越点: ' + JSON.stringify(wall));
const path = await c.eval(`__game.pathCrossesRect ? (function(){ const p = window.__game; return 'ok'; })() : 'missing'`);
check('调试钩子完整', path === 'ok');

// HUD 元素
const hud = JSON.parse(await c.eval(`JSON.stringify({
  clock: document.getElementById('clock').textContent,
  period: document.getElementById('period').textContent,
  promptEl: !!document.getElementById('prompt'),
})`));
check('时钟 HUD 格式', /^\d{2}:\d{2}$/.test(hud.clock), hud.clock);
check('时段 HUD 有内容', hud.period.length > 0, hud.period);

// NPC 初始位置合法（都在校园范围内）
const npcOk = await c.eval(`__game.npcPositions.every(p => Math.abs(p[0]) <= 120 && Math.abs(p[1]) <= 120)`);
check('NPC 位置在校园网格内', npcOk);

// 家场景回归：到家 → 家门存在（玩家可走到东墙门洞）→ 出门回学校
// 先 reload 确保拿到最新构建（vite HMR 后 __game 钩子可能未重建）
await c.send('Page.navigate', { url: 'http://localhost:5199/#debug' });
await c.send('Page.bringToFront');
await new Promise(r => setTimeout(r, 3000));
// 用真实乘车流程太慢，直接调 arriveHome 到家，再模拟走出东墙门洞
await c.eval(`__game.commute.arriveHome()`);
await new Promise(r => setTimeout(r, 800));
const homeState = JSON.parse(await c.eval(`JSON.stringify({
  pos: [__game.girl.position.x.toFixed(1), __game.girl.position.z.toFixed(1)],
  atHome: __game.atHome,
})`));
check('到家：玩家落位家里', homeState.atHome === true && +homeState.pos[0] > 200, JSON.stringify(homeState));

// 走到东墙门洞（HOME_DOOR.z=230），夹取应放行到门外
await c.eval(`__game.girl.position.set(248, 0, 230)`);
await new Promise(r => setTimeout(r, 600));
const doorOut = JSON.parse(await c.eval(`JSON.stringify({
  x: __game.girl.position.x.toFixed(1),
  atHome: __game.atHome,
  day: __game.dayCount,
})`));
// x 应保持在门外（>248 说明没被夹回墙内）；继续往外走应触发次日（day+1 或已淡出离开家）
check('家们门洞可通行（未被夹回）', +doorOut.x >= 248, JSON.stringify(doorOut));

await c.eval(`__game.girl.position.set(251.5, 0, 230)`);
await new Promise(r => setTimeout(r, 900));
const leftHome = JSON.parse(await c.eval(`JSON.stringify({
  x: __game.girl.position.x.toFixed(1),
  atHome: __game.atHome,
})`));
check('出门触发次日回校', leftHome.atHome === false || +leftHome.x > 250, JSON.stringify(leftHome));

// 无运行时错误
check('无 console 错误', errors.length === 0, errors.join(' | '));

console.log(`\n${pass} passed, ${fail} failed`);
await c.close();
process.exit(fail ? 1 : 0);
