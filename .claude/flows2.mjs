import { connect } from './cdp.mjs';
const c = await connect(9222);
const errors = [];
c.onEvent(m => { if (m.method === 'Runtime.exceptionThrown') errors.push('EXC: ' + (m.params.exceptionDetails?.exception?.description || '').slice(0, 300)); });
await c.send('Runtime.enable'); await c.send('Page.enable');
await c.send('Page.navigate', { url: 'about:blank' });
await new Promise(r => setTimeout(r, 500));
await c.emulateTouchDevice(900, 1300, 'Mozilla/5.0 (iPad; CPU OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1');
await c.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await c.send('Page.navigate', { url: 'http://127.0.0.1:5199/#debug' });
await new Promise(r => setTimeout(r, 5000));

const tap = async (x, y) => {
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.round(x), y: Math.round(y), id: 1 }] });
  await new Promise(r => setTimeout(r, 80));
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await new Promise(r => setTimeout(r, 400));
};
const center = async sel => c.eval(`(() => { const b = document.querySelector('${sel}'); if (!b) return null; const r = b.getBoundingClientRect(); return {x: r.x + r.width/2, y: r.y + r.height/2, vis: r.width > 0}; })()`);
const btn = await center('#tBtnInteract');
const quit = await center('#quizQuit');
if (quit) { await tap(quit.x, quit.y); console.log('quiz quit tapped'); } // 清掉上一轮残留

console.log('=== F2: 聊天 ===');
const npc = await c.eval(`__game.npcPositions[0]`);
await c.eval(`__game.girl.position.set(${npc[0]} + 1.2, 0, ${npc[1]})`);
await new Promise(r => setTimeout(r, 600));
console.log('near NPC prompt:', await c.eval(`document.getElementById('prompt').textContent`));
await tap(btn.x, btn.y);
console.log('chat open:', await c.eval(`JSON.stringify({
  display: getComputedStyle(document.getElementById('chat')).display,
  name: document.getElementById('chatName').textContent,
  opts: document.querySelectorAll('#chatOpts button').length,
})`));
const chatOpt = await center('#chatOpts button');
if (chatOpt) { await tap(chatOpt.x, chatOpt.y); console.log('picked:', await c.eval(`document.getElementById('chatBody').textContent.slice(0, 24)`)); }
await tap(btn.x, btn.y);
console.log('chat closed:', await c.eval(`getComputedStyle(document.getElementById('chat')).display`));

console.log('=== F3: 篮球 (COURT 62,44) ===');
await c.eval(`__game.girl.position.set(62, 0, 44)`);
await new Promise(r => setTimeout(r, 600));
console.log('prompt:', await c.eval(`document.getElementById('prompt').textContent`));
await tap(btn.x, btn.y);
await new Promise(r => setTimeout(r, 1000));
console.log('basket state:', await c.eval(`JSON.stringify({
  hud: document.getElementById('bball').style.display,
  active: __game.bball.active,
  prompt: document.getElementById('prompt').textContent.slice(0, 40),
})`));
// 投篮：点屏幕（tap canvas 触发 shoot）
await tap(450, 500);
await new Promise(r => setTimeout(r, 500));
console.log('after tap shot:', await c.eval(`JSON.stringify({ ball: !!__game.bball.ball, active: __game.bball.active })`));
await tap(btn.x, btn.y); // 退出篮球
await new Promise(r => setTimeout(r, 300));
console.log('after exit:', await c.eval(`JSON.stringify({ hud: document.getElementById('bball').style.display, active: __game.bball.active })`));

console.log('=== F4: 电梯（南街公寓 entry 0,0,132） ===');
await c.eval(`__game.girl.position.set(0, 0, 132)`);
await new Promise(r => setTimeout(r, 600));
console.log('prompt at door:', await c.eval(`document.getElementById('prompt').textContent`));
await tap(btn.x, btn.y);
console.log('elevator:', await c.eval(`JSON.stringify({
  display: document.getElementById('elevator').style.display,
  floors: document.querySelectorAll('#elevator button').length,
})`));
const fl = await center('#elevator button:nth-child(2)');
if (fl) { await tap(fl.x, fl.y); await new Promise(r => setTimeout(r, 600)); }
console.log('after floor pick:', await c.eval(`JSON.stringify({
  display: document.getElementById('elevator').style.display,
  floorY: __game.floorY,
})`));

console.log('ERRORS:', errors.length ? errors : '(none)');
await c.close();
