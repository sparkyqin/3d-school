// 触屏操作全流程测试：摇杆移动 / 拖视角 / 轻点走 / 按钮，全程监测角色位移与报错
import { connect } from './cdp.mjs';

const PAD_UA = 'Mozilla/5.0 (iPad; CPU OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1';

const c = await connect(9222);
const errors = [];
c.onEvent(m => {
  if (m.method === 'Runtime.exceptionThrown') {
    errors.push(m.params.exceptionDetails?.exception?.description || JSON.stringify(m.params.exceptionDetails));
  }
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push('[log] ' + m.params.entry.text);
});
await c.send('Runtime.enable');
await c.send('Log.enable');
await c.send('Page.enable');
await c.emulateTouchDevice(900, 1300, PAD_UA);
await c.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

await c.send('Page.navigate', { url: 'about:blank' });
await new Promise(r => setTimeout(r, 800));
await c.send('Page.navigate', { url: 'http://127.0.0.1:5199/#debug' });
await new Promise(r => setTimeout(r, 4000));

const shot = async name => {
  const buf = await c.screenshot();
  const fs = await import('fs');
  fs.writeFileSync(`shots/${name}.png`, buf);
};

// 摇杆几何
const geo = await c.eval(`(() => {
  const r = document.getElementById('joyBase').getBoundingClientRect();
  return { cx: r.x + r.width/2, cy: r.y + r.height/2, w: r.width, h: r.height };
})()`);
console.log('joystick center:', geo);

const pos = () => c.eval(`(window.window.__game && [window.__game.girl.position.x.toFixed(2), window.__game.girl.position.y.toFixed(2), window.__game.girl.position.z.toFixed(2), 'yaw:'+window.__game.camYaw.toFixed(3)]) || 'NO_DEBUG'`);

console.log('--- T1: 虚拟摇杆推满前进 1.5s ---');
const p0 = await pos();
await c.touch('touchStart', [{ x: geo.cx, y: geo.cy }]);
for (let i = 0; i < 30; i++) {
  await c.touch('touchMove', [{ x: geo.cx, y: geo.cy - 45 }]);
  await new Promise(r => setTimeout(r, 50));
}
await c.touch('touchEnd', [{ x: geo.cx, y: geo.cy - 45 }]);
await new Promise(r => setTimeout(r, 300));
const p1 = await pos();
console.log('before:', p0, '→ after:', p1);

console.log('--- T2: 摇杆斜向走 1s ---');
const p1b = await pos();
await c.touch('touchStart', [{ x: geo.cx, y: geo.cy }]);
for (let i = 0; i < 20; i++) {
  await c.touch('touchMove', [{ x: geo.cx + 40, y: geo.cy + 40 }]);
  await new Promise(r => setTimeout(r, 50));
}
await c.touch('touchEnd', [{ x: geo.cx + 40, y: geo.cy + 40 }]);
await new Promise(r => setTimeout(r, 300));
const p2 = await pos();
console.log('→ after:', p2);

console.log('--- T3: 右侧拖拽转视角 ---');
const yawBefore = await c.eval(`window.__game.camYaw.toFixed(3)`);
await c.touch('touchStart', [{ x: 600, y: 650 }]);
for (let i = 0; i < 20; i++) {
  await c.touch('touchMove', [{ x: 600 + i * 10, y: 650 }]);
  await new Promise(r => setTimeout(r, 40));
}
await c.touch('touchEnd', [{ x: 800, y: 650 }]);
await new Promise(r => setTimeout(r, 200));
const yawAfter = await c.eval(`window.__game.camYaw.toFixed(3)`);
console.log('camYaw:', yawBefore, '→', yawAfter);

console.log('--- T4: 轻点地面寻路 ---');
const p4a = await pos();
await c.touch('touchStart', [{ x: 620, y: 600 }]);
await new Promise(r => setTimeout(r, 80));
await c.touch('touchEnd', [{ x: 620, y: 600 }]);
await new Promise(r => setTimeout(r, 2500));
const p4b = await pos();
console.log('tap-move:', p4a, '→', p4b);

console.log('--- T5: 跳跃按钮 ---');
const yBefore = await c.eval(`window.__game.girl.position.y.toFixed(2)`);
await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 830, y: 1080, id: 1 }] });
await new Promise(r => setTimeout(r, 60));
await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await new Promise(r => setTimeout(r, 250));
const yMid = await c.eval(`window.__game.girl.position.y.toFixed(2)`);
console.log('jump y:', yBefore, '→', yMid, '(>0 说明起跳)');

console.log('--- T6: 交互按钮 + prompt 文案 ---');
const touchActive = await c.eval(`(document.body.classList.contains('touch') && document.getElementById('touchUI').classList.contains('active')) ? 'TOUCH-OK' : 'TOUCH-MISS'`);
console.log('touch mode:', touchActive);
const promptTxt = await c.eval(`document.getElementById('prompt').textContent`);
console.log('prompt:', promptTxt);

await shot('after-tests');
console.log('ERRORS:', errors.length ? errors : '(none)');
await c.close();
