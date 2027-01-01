import { lighting } from '../world/daylight';
import { route } from './route';
import { visits, spaces } from '../world/architecture';
import './explore.css';
import * as T from 'three';
export function explore(
  camera: T.PerspectiveCamera,
  girl: T.Group,
  travel: (point: (typeof visits)[string]) => void,
  blocked: () => boolean,
  quality: { level: () => string; cycle: () => void },
) {
  const guide = route();
  guide.start(false);
  const nav = document.createElement('button'),
    dialog = document.createElement('dialog');
  nav.id = 'districts';
  nav.textContent = '地点  ↗';
  dialog.id = 'places';
  dialog.innerHTML =
    '<form method="dialog"><button>关闭 ×</button></form><h2>校园与街区</h2><p>选择地点直接前往。靠近玻璃门会自动开门，走进室内切换到第一人称。</p><button id="quality" type="button"></button><button id="lighting" type="button"></button><section></section><button id="viewmode"></button>';
  document.body.append(nav, dialog);
  let first = false;
  const qualityButton = dialog.querySelector<HTMLButtonElement>('#quality')!;
  const choice = dialog.querySelector<HTMLButtonElement>('#lighting')!;
  let preview = Math.max(
    0,
    ['auto', 'morning', 'afternoon', 'sunset', 'night'].indexOf(
      new URLSearchParams(location.search).get('light') || 'auto',
    ),
  );
  choice.onclick = () => {
    preview = (preview + 1) % lighting.length;
    refresh();
  };
  function refresh() {
    choice.textContent = '光照 · ' + lighting[preview][0] + '   ↻';
    const level = quality.level();
    qualityButton.textContent =
      '画质 · ' + (level === 'high' ? '精细' : level === 'mid' ? '均衡' : '流畅') + '   ↻';
  }
  qualityButton.onclick = () => {
    quality.cycle();
    refresh();
  };
  const toggle = dialog.querySelector<HTMLButtonElement>('#viewmode')!;
  const label = () => (toggle.textContent = first ? '恢复室外跟随镜头' : '室外也用第一人称');
  label();
  toggle.onclick = () => {
    first = !first;
    label();
    dialog.close();
  };
  const move = (key: string) => {
    if (!Object.hasOwn(visits, key)) return;
    guide.start(key === 'home');
    travel(visits[key]);
    document.body.classList.toggle('exploring', key !== 'campus' || document.body.classList.contains('kids'));
  };
  const local = document.createElement("button");
  local.textContent = "西安高新一小 · 实景街区";
  local.onclick = () => location.assign("?kids=1&visit=gaoxin");
  dialog.querySelector("section")!.append(local);
  for (const [key, [name]] of Object.entries(visits)) {
    const button = document.createElement('button');
    button.textContent = name;
    if(key==='lesson')button.id='lesson-visit';
    if (key === 'club') button.id='club-visit';
    button.onclick = () => {
      move(key);
      dialog.close();
    };
    dialog.querySelector('section')!.append(button);
  }
  nav.onclick = () => {
    if (!blocked()) {
      if (document.pointerLockElement) document.exitPointerLock();
      refresh();
      dialog.showModal();
    }
  };
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.code === 'KeyM' && !e.repeat) {
        if (dialog.open) dialog.close();
        else nav.click();
        return;
      }
      if (dialog.open) e.stopImmediatePropagation();
    },
    true,
  );
  move(new URLSearchParams(location.search).get('visit') || '');
  const look = new T.Euler(0, 0, 0, 'YXZ');
  return {
    move,
    blocked,
    get lightHour() {
      return lighting[preview][1];
    },
    get open() {
      return dialog.open;
    },
    tick(yaw: number, pitch: number, ground: number, exempt: boolean, resting: boolean) {
      const p = girl.position;
      const inside = spaces.find(
        (s) => Math.abs(p.x - s.x) < s.hw && Math.abs(p.z - s.z) < s.hd && p.y < s.top - 0.1,
      );
      nav.hidden = blocked();
      guide.tick(p, yaw, nav.hidden || dialog.open);
      // When an obstacle forces the camera inside the avatar, use her eye point.
      const close = ground===0 && Math.hypot(camera.position.x-p.x,camera.position.z-p.z)<1.85;
      if (!exempt && (first || inside || close)) {
        camera.position.copy(p);
        camera.position.y = Math.min(p.y + 3.05, ground + (inside ? Math.min(inside.top - 0.36, 4.45) : 8));
        camera.quaternion.setFromEuler(look.set(pitch, yaw, 0));
        girl.visible = false;
      } else if (!exempt) girl.visible = true;
      if (resting && inside) camera.position.y = Math.max(ground + 2.1, camera.position.y);
    },
  };
}
