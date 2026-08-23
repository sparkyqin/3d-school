// 修复后回归：宽松触屏检测 / 聊天提示 / 篮球HUD / plus 完整 F1-F4
import { connect } from './cdp.mjs';
const c = await connect(9222);
const errors = [];
c.onEvent(m => { if (m.method === 'Runtime.exceptionThrown') errors.push('EXC: ' + (m.params.exceptionDetails?.exception?.description || '').slice(0, 300)); });
await c.send('Runtime.enable'); await c.send('Page.enable');

// 场景A：iPad 正常触屏
await c.send('Page.navigate', { url: 'about:blank' });
await new Promise(r => setTimeout(r, 500));
await c.emulateTouchDevice(900, 1300, 'Mozilla/5.0 (iPad; CPU OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1');
await c.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await c.send('Page.navigate', { url: 'http://127.0.0.1:4173/#debug' });
await new Promise(r => setTimeout(r, 5000));
console.log('A1 touchUI:', await c.eval(`document.body.classList.contains('touch') && document.getElementById('touchUI').classList.contains('active') ? 'ACTIVE' : 'FAIL'`));

// 场景B：桌面模式 UA（maxTouchPoints>0 但无 ontouchstart —— 用户 pad 最可能的形态）
// 用 CDP 无法直接删 ontouchstart，改用 desktop UA + touch emulation：
await c.send('Page.navigate', { url: 'about:blank' });
await new Promise(r => setTimeout(r, 500));
await c.emulateTouchDevice(1280, 800, 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36');
await c.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await c.send('Page.navigate', { url: 'http://127.0.0.1:4173/#debug' });
await new Promise(r => setTimeout(r, 5000));
console.log('B1 desktop-UA touch:', await c.eval(`JSON.stringify({
  maxTouchPoints: navigator.maxTouchPoints,
  ontouchstart: ('ontouchstart' in window),
  bodyTouchClass: document.body.classList.contains('touch'),
  touchUIActive: document.getElementById('touchUI').classList.contains('active'),
  lockhint: getComputedStyle(document.getElementById('lockhint')).display,
})`));

// B2: 在该桌面形态下用触摸事件推摇杆应能走动
const geo = await c.eval(`(() => { const r = document.getElementById('joyBase').getBoundingClientRect(); return {cx: r.x + r.width/2, cy: r.y + r.height/2}; })()`);
const p0 = await c.eval(`[__game.girl.position.x.toFixed(1), __game.girl.position.z.toFixed(1)]`);
await c.touch('touchStart', [{ x: geo.cx, y: geo.cy }]);
for (let i = 0; i < 20; i++) { await c.touch('touchMove', [{ x: geo.cx, y: geo.cy - 45 }]); await new Promise(r => setTimeout(r, 50)); }
await c.touch('touchEnd', [{ x: geo.cx, y: geo.cy - 45 }]);
await new Promise(r => setTimeout(r, 300));
const p1 = await c.eval(`[__game.girl.position.x.toFixed(1), __game.girl.position.z.toFixed(1)]`);
console.log('B2 摇杆移动:', p0, '→', p1, Math.abs(p0[1]-p1[1]) > 1 || Math.abs(p0[0]-p1[0]) > 1 ? 'OK' : 'FAIL');

// B3: 聊天提示文案（修复点）
const npc = await c.eval(`__game.npcPositions[0]`);
await c.eval(`__game.girl.position.set(${npc[0]} + 1.2, 0, ${npc[1]})`);
await new Promise(r => setTimeout(r, 800));
console.log('B3 聊天提示:', await c.eval(`document.getElementById('prompt').textContent`));

// B4: 篮球进出场 HUD（修复点）
await c.eval(`__game.girl.position.set(62, 0, 44)`);
await new Promise(r => setTimeout(r, 600));
const btn = await c.eval(`(() => { const r = document.getElementById('tBtnInteract').getBoundingClientRect(); return {x: r.x + r.width/2, y: r.y + r.height/2}; })()`);
const tap = async (x, y) => {
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.round(x), y: Math.round(y), id: 1 }] });
  await new Promise(r => setTimeout(r, 80));
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await new Promise(r => setTimeout(r, 500));
};
await tap(btn.x, btn.y);
console.log('B4 进场 HUD:', await c.eval(`document.getElementById('bball').style.display`));
await tap(btn.x, btn.y);
await new Promise(r => setTimeout(r, 300));
console.log('B4 退场 HUD:', await c.eval(`document.getElementById('bball').style.display`, ), '(应为 none)');

// B5: 电梯楼层选择
await c.eval(`__game.girl.position.set(0, 0, 132)`);
await new Promise(r => setTimeout(r, 600));
await tap(btn.x, btn.y);
console.log('B5 电梯:', await c.eval(`JSON.stringify({ display: document.getElementById('elevator').style.display, floors: document.querySelectorAll('.floor-btn').length })`));
const fl = await c.eval(`(() => { const b = document.querySelectorAll('.floor-btn')[2]; const r = b.getBoundingClientRect(); return {x: r.x + r.width/2, y: r.y + r.height/2}; })()`);
await tap(fl.x, fl.y);
await new Promise(r => setTimeout(r, 800));
console.log('B5 选层后:', await c.eval(`JSON.stringify({ display: document.getElementById('elevator').style.display, floor: __game.floorY })`));

console.log('ERRORS:', errors.length ? errors : '(none)');
await c.close();
