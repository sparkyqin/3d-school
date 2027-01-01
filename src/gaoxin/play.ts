import * as T from 'three';
import { makeStudent } from '../world/character';
import { companion } from '../world/fox';
import { collidePlayer, colliders } from '../world/collision';
import { city } from './city';
import './street.css';

document.title = '西安高新第一小学 · 科技三路';
document.body.className = 'gx';
document.body.innerHTML = `
<canvas id="street"></canvas>
<header><button id="map">俯瞰街区</button><strong id="spot"></strong><a href="?kids=1&visit=campus">回故事校园</a></header>
<div id="pad"><i></i></div>
<button id="run">跑起来</button>
<div id="hint"></div><a id="door" hidden></a>
<section id="points" hidden></section>
<footer hidden>按公开地图近似重建 · 路线仅供游戏使用　<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap 贡献者</a></footer>`;
const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
const canvas = $('#street') as HTMLCanvasElement;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(62, 1, 0.08, 750);
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
function resize() {
  renderer.setPixelRatio(Math.min(1.55, devicePixelRatio, Math.sqrt(1850000 / (innerWidth * innerHeight))));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
resize();
window.addEventListener('resize', resize);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const sun = new T.DirectionalLight(0xffecd3, 2.05);
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
Object.assign(sun.shadow.camera, { left: -44, right: 44, bottom: -44, top: 44, near: 0.5, far: 250 });
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias = 0.038;
sun.shadow.bias = -0.00028;
scene.add(sun, sun.target, new T.HemisphereLight(0xe2f1ff, 0xf4d7c0, 1.74));
scene.background = new T.Color(0xafd9f0);
const fog = new T.Fog(0xdce7e8, 56, 247);
scene.fog = fog;
const traffic = city(scene);
const base = new T.Mesh(new T.PlaneGeometry(1600, 1600), new T.MeshBasicMaterial({ color: 0x90a889 }));
base.rotation.x = -Math.PI / 2;
base.position.y = -0.16;
scene.add(base);
const girl = makeStudent({ ponytails: true, backpack: true, ribbon: true, top: 0xcd373a, bottom: 0x223650 });
girl.scale.setScalar(0.48);
scene.add(girl);
const buddy = companion(scene, girl);
const p = girl.position,
  trail: T.Vector3[] = [];
const stops: [string, number, number, number][] = [
  ['科技三路 · 校门', -0.5, 10.7, Math.PI - 0.28],
  ['过街天桥', 34, 0, Math.PI / 2],
  ['教学楼庭院', -38, 85, 0.3],
  ['田径场', 35, 161, 0],
  ['篮球场', 62, 113, -0.55],
  ['路北球场', -6, -51, 0],
  ['高新一路', 141, 13, 1.65],
  ['高新二路', -90, -15, -1.65],
  ['万科金域国际', 98, 12.2, -2.43],
  ['枫叶新新家园', -130, -22, 0.45],
];
let yaw = 0,
  pitch = 0.15,
  overview = false,
  bridge = false,
  running = false;
let mx = 0,
  mz = 0;
const keys = new Set<string>();
function visit(i: number) {
  const [, x, z, a] = stops[i];
  bridge = i === 1;
  p.set(x, bridge ? 6 : 0, z);
  yaw = a;
  pitch = i === 1 ? 0.32 : i === 0 ? -0.045 : i === 8 ? -0.26 : 0.11;
  girl.rotation.y = a + Math.PI;
  trail.length = 0;
  for (let j = 0; j < 12; j++)
    trail.push(new T.Vector3(x + Math.cos(a) * j * 0.108, p.y, z - Math.sin(a) * j * 0.108));
  buddy.fox.position.copy(trail[11]);
}
visit(0);
function setMap(on: boolean) {
  overview = on;
  document.body.classList.toggle('survey', on);
  $('#points').hidden = $('footer').hidden = !on;
  $('#map').textContent = on ? '继续走走' : '俯瞰街区';
  scene.fog = on ? new T.Fog(0xb9d4d6, 310, 480) : fog;
  camera.far = on ? 1200 : 750;
  camera.updateProjectionMatrix();
  sun.castShadow = !on;
  info();
  if (on) {
    mx = mz = 0;
    keys.clear();
  }
}
$('#map').onclick = () => setMap(!overview);
const pins = stops.map(([name], i) => {
  const btn = document.createElement('button');
  btn.textContent = name;
  btn.onclick = () => {
    visit(i);
    setMap(false);
  };
  $('#points').append(btn);
  return btn;
});
const keysDown = (e: KeyboardEvent) => {
  if (e.code === 'KeyM' && !e.repeat) setMap(!overview);
  else keys.add(e.code);
};
window.addEventListener('keydown', keysDown);
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => {
  keys.clear();
  mx = mz = 0;
});
const pad = $('#pad');
function drag(el: HTMLElement, onMove: (x: number, y: number, e: PointerEvent) => void, finish: () => void) {
  let id = -1,
    x = 0,
    y = 0;
  el.onpointerdown = (e) => {
    if (id !== -1) return;
    id = e.pointerId;
    el.setPointerCapture(id);
    x = e.clientX;
    y = e.clientY;
    onMove(0, 0, e);
  };
  el.onpointermove = (e) => {
    if (e.pointerId !== id) return;
    onMove(e.clientX - x, e.clientY - y, e);
    x = e.clientX;
    y = e.clientY;
  };
  el.onlostpointercapture = () => {
    id = -1;
    finish();
  };
}
drag(
  pad,
  (_, __, e) => {
    const r = pad.getBoundingClientRect(),
      x = e.clientX - r.left - r.width / 2,
      z = e.clientY - r.top - r.height / 2;
    const mag = Math.max(31, Math.hypot(x, z));
    mx = x / mag;
    mz = z / mag;
    $('#pad i').style.transform = 'translate(' + mx * 31 + 'px,' + mz * 31 + 'px)';
  },
  () => {
    mx = mz = 0;
    $('#pad i').style.transform = '';
  },
);
drag(
  canvas,
  (x, y) => {
    if (!overview) {
      yaw -= x * 0.006;
      pitch = T.MathUtils.clamp(pitch + y * 0.004, -0.52, 1.02);
    }
  },
  () => {},
);
$('#run').onclick = () => {
  running = !running;
  $('#run').textContent = running ? '慢慢走' : '跑起来';
};
function move(dx: number, dz: number) {
  const x = p.x + dx,
    z = p.z + dz,
    az = Math.abs(z);
  const deck = x > 32.1 && x < 35.95 && az < 15.85,
    stairs = x > 33 && x < 50.9 && Math.abs(az - 14) < 1.56;
  if (bridge) {
    if (stairs || deck) {
      p.set(x, Math.min(6, ((50.9 - x) * 6) / 14.4), z);
      return;
    }
    if (x < 50.9 || p.y > 0.13) return;
    bridge = false;
  } else if (stairs && p.x >= 50.9) {
    bridge = true;
    p.set(x, ((50.9 - x) * 6) / 14.4, z);
    return;
  }
  // Approach the steps from the low end. Keep the moving lanes clear.
  if (x >= 36.5 && x < 50.9 && Math.abs(az - 14) < 2.43) return;
  if (az < 8.54) return;
  if (z > 0 && x < -100 && z + 0.525 * (x + 100) < 10.1) return;
  if (Math.abs(x - 163) < 12.1 && Math.abs(az - 13) > 1.9) return;
  if (x < -171 || x > 180 || z > 256 || z < -127) return;
  p.set(x, 0, z);
  collidePlayer(p);
}
function stride(actor: T.Group, a: number) {
  const { armL, armR, legL, legR } = actor.userData;
  armL.rotation.x = legR.rotation.x = a;
  armR.rotation.x = legL.rotation.x = -a;
}
const people = Array.from({ length: 16 }, (_, i) => {
  const o = makeStudent({
    top: [0xe2ded2, 0x2e6195, 0xbd4339][i % 3],
    bottom: 0x243750,
    ponytails: i % 2 === 0,
    backpack: i < 6,
  });
  o.scale.setScalar(0.41 + (i % 4) * 0.018);
  scene.add(o);
  return o;
});
function walkers(t: number) {
  people.forEach((o, i) => {
    const u = (i * 17 + t * (1.3 + (i % 3) * 0.3)) % 130,
      v = u < 65 ? u : 130 - u;
    if (i < 6) o.position.set(-2 + i * 0.86, 0, 27 + v);
    else if (i < 12) o.position.set((i % 2 ? 16.4 : 53.6) + (i % 3) * 0.78, 0, 93 + v);
    else o.position.set(-71 + v, 0, 12.5 + (i % 4));
    o.rotation.y = (i >= 12 ? Math.PI / 2 : 0) + (u < 65 ? 0 : Math.PI);
    stride(o, Math.sin(t * 7 + i) * 0.52);
    o.visible = overview || o.position.distanceToSquared(p) < 65 * 65;
  });
}
const ray = new T.Ray(),
  hit = new T.Vector3(),
  eye = new T.Vector3(),
  target = new T.Vector3();
const obstructions = colliders.map(
  (c) =>
    new T.Box3(new T.Vector3(c.x0 - 0.18, 0, c.z0 - 0.18), new T.Vector3(c.x1 + 0.18, c.height, c.z1 + 0.18)),
);
obstructions.push(new T.Box3(new T.Vector3(31.4, 5.3, -16.6), new T.Vector3(36.6, 7.25, 16.6)));
for (const s of [-1, 1])
  for (let i = 0; i < 36; i++)
    obstructions.push(
      new T.Box3(
        new T.Vector3(36.45 + i * 0.4, 5.45 - i / 6, s * 14 - 2.3),
        new T.Vector3(37 + i * 0.4, 7.2 - i / 6, s * 14 + 2.3),
      ),
    );
function view() {
  if (overview) {
    girl.visible = true;
    const h = Math.max(261, 194 / camera.aspect);
    camera.position.set(0, h, 90);
    camera.lookAt(0, 0, 58);
    camera.updateMatrixWorld();
    if (innerWidth > 670) {
      const order = [3, 5, 4, 9, 8, 0, 6, 2, 7, 1];
      for (let i = 0; i < stops.length; i++) {
        const rank = order[i],
          side = rank < 5 ? -1 : 1;
        const [, x, z] = stops[i],
          v = target.set(x, 1, z).project(camera);
        const lx = side < 0 ? innerWidth * 0.118 : innerWidth * 0.882,
          ly = innerHeight * (0.225 + 0.14 * (rank % 5));
        const dx = (0.5 + v.x * 0.5) * innerWidth - lx,
          dy = (0.5 - v.y * 0.5) * innerHeight - ly;
        const pin = pins[i];
        pin.style.left = lx + 'px';
        pin.style.top = ly + 'px';
        pin.style.setProperty('--length', Math.hypot(dx, dy) + 'px');
        pin.style.setProperty('--angle', Math.atan2(dy, dx) + 'rad');
      }
    }
    return;
  }
  target.copy(p);
  target.y += 1.39;
  ray.origin.copy(target);
  ray.direction.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  let d = bridge ? 3.45 : 5.4;
  for (const b of obstructions) if (ray.intersectBox(b, hit)) d = Math.min(d, hit.distanceTo(target) - 0.2);
  if (ray.direction.y < 0) d = Math.min(d, (target.y - 0.23) / -ray.direction.y);
  girl.visible = d > 0.95;
  ray.at(girl.visible ? d : 0, eye);
  camera.position.copy(eye);
  camera.rotation.set(-pitch - (girl.visible ? 0.105 : 0), yaw, 0, 'YXZ');
}
const hint = $('#hint'),
  door = $('#door') as HTMLAnchorElement;
function info() {
  const { x, z } = p;
  const place = overview
    ? '西安高新第一小学'
    : x < -106 && z < -15
      ? '枫叶新新家园'
      : x > 93 && x < 144 && z > 10
        ? '万科金域国际'
        : Math.abs(x + 100) < 13 && z < 0
          ? '高新二路'
          : bridge
            ? '高新一小人行天桥'
            : z < -21
              ? '科技三路北侧'
              : x > 99
                ? '高新一路街区'
                : z < 20
                  ? '科技三路'
                  : z > 194
                    ? '南侧街区'
                    : x > 58
                      ? '篮球场'
                      : x > 12 && z > 64
                        ? '田径场'
                        : z < 56
                          ? '西安高新第一小学'
                          : x < -6
                            ? '教学楼庭院'
                            : '校园主路';
  if ($('#spot').textContent !== place) $('#spot').textContent = place;
  const nearClass = x < -7 && x > -84 && z > 55 && z < 155;
  const toGym = x > -39 && x < 6 && z > 155 && z < 189;
  const nearGate = Math.abs(x) < 9 && z > 20 && z < 34;
  const label = nearClass ? '进教室上课' : toGym ? '去体育馆' : nearGate ? '去升旗广场' : '';
  door.hidden = !label;
  if (label && door.textContent !== label) {
    door.textContent = label;
    door.href = '?kids=1&visit=' + (nearClass ? 'lesson' : toGym ? 'gym' : 'assembly');
  }
  const text = bridge
    ? '沿桥面过街，两端向东下楼'
    : Math.abs(z) < 20 && x < 66 && x > -25
      ? '天桥楼梯在桥东侧 · 可从两端上桥'
      : z > 55 && z < 150 && x >= -6 && x < 12
        ? '往教学楼走，进入课堂'
        : '';
  if (text !== hint.textContent) hint.textContent = text;
}
let t = 0,
  last = performance.now(),
  phase = 0;
const old = new T.Vector3();
function frame(now: number) {
  const dt = Math.min(0.06, (now - last) * 0.001);
  last = now;
  t += dt;
  if (!overview) {
    yaw += dt * 2 * (+keys.has('ArrowLeft') - +keys.has('ArrowRight'));
    let x = mx + (+keys.has('KeyD') - +keys.has('KeyA')),
      z = mz + (+keys.has('KeyS') - +keys.has('KeyW')) + (+keys.has('ArrowDown') - +keys.has('ArrowUp'));
    const speed = (dt * (running || keys.has('ShiftLeft') ? 7 : 3.8)) / Math.max(1, Math.hypot(x, z));
    const dx = (x * Math.cos(yaw) + z * Math.sin(yaw)) * speed,
      dz = (z * Math.cos(yaw) - x * Math.sin(yaw)) * speed;
    old.copy(p);
    const steps = Math.ceil(Math.hypot(dx, dz) / 0.12);
    for (let i = 0; i < steps; i++) {
      move(dx / steps, 0);
      move(0, dz / steps);
    }
    const dist = old.distanceTo(p);
    if (dist > 0.0001) {
      girl.rotation.y = Math.atan2(dx, dz);
      phase += dist * 3;
      if (p.distanceTo(trail[0]) > 0.1) trail.unshift(p.clone());
      let n = 0,
        len = 0;
      while (n < trail.length - 1 && len < 1.17) {
        len += trail[n].distanceTo(trail[n + 1]);
        n++;
      }
      trail.length = n + 1;
    }
    stride(girl, dist > 0.001 ? Math.sin(phase) * 0.61 : 0);
    buddy.tick(dt, true, yaw, false, trail[trail.length - 1]);
    buddy.fox.scale.setScalar(0.53);
    sun.target.position.copy(p);
    sun.position.set(p.x - 45, 104, p.z + 56);
    info();
  }
  traffic(t);
  walkers(t);
  view();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
if (location.hash === '#debug')
  window.__game = {
    scene,
    camera,
    girl,
    visit,
    move,
    buddy,
    get bridge() {
      return bridge;
    },
  };
requestAnimationFrame(frame);
