// 零依赖 CDP 客户端：用 Node 24 内置 WebSocket 直连 Edge/Chrome DevTools 协议
let msgId = 0;
const pending = new Map();
let ws = null;
let eventHandlers = [];

export async function connect(port = 9222) {
  // 取第一个 page target 的 ws 地址
  const list = await fetch(`http://127.0.0.1:${port}/json/list`).then(r => r.json());
  const page = list.find(t => t.type === 'page');
  if (!page) throw new Error('no page target');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? rej(new Error(m.error.message)) : res(m.result);
    } else {
      for (const h of eventHandlers) if (h(m) === false) break;
    }
  };
  return api(port);
}

function api(port) {
  const send = (method, params = {}) => new Promise((res, rej) => {
    const id = ++msgId;
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params }));
  });
  return {
    send,
    onEvent: h => { eventHandlers.push(h); },
    // Runtime.evaluate —— 表达式在页面里执行，awaitPromise 支持 async
    async eval(expr) {
      const r = await send('Runtime.evaluate', {
        expression: expr, returnByValue: true, awaitPromise: true,
      });
      if (r.exceptionDetails) throw new Error('page error: ' + JSON.stringify(r.exceptionDetails.exception?.description || r.exceptionDetails.text));
      return r.result.value;
    },
    // 原生触摸事件：points = [{x, y}]，type: touchStart|touchMove|touchEnd|touchCancel
    touch(type, points, id = 1) {
      const t = (type === 'touchEnd' || type === 'touchCancel') ? undefined
        : { x: Math.round(points[0].x), y: Math.round(points[0].y), id };
      // touchEnd 时 touchPoints 为空数组
      const tp = (type === 'touchEnd' || type === 'touchCancel') ? [] : [t];
      return send('Input.dispatchTouchEvent', { type, touchPoints: tp });
    },
    // 模拟触摸设备：改 UA + maxTouchPoints + 手机视口
    async emulateTouchDevice(width, height, ua) {
      await send('Emulation.setUserAgentOverride', {
        userAgent: ua,
        userAgentMetadata: undefined,
      },);
      await send('Emulation.setDeviceMetricsOverride', {
        width, height, deviceScaleFactor: 2, mobile: true,
      });
    },
    screenshot() {
      return send('Page.captureScreenshot', { format: 'png' }).then(r => Buffer.from(r.data, 'base64'));
    },
    close: () => ws.close(),
  };
}
