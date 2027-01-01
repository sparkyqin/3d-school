import * as T from 'three';
import { Kit } from '../world/architecture';
import { makeStudent } from '../world/character';
import { clothes } from '../world/fox';
import { tops, skirts } from '../ui/adventures';
import { wings, rooms, roomAt, gymAt } from './rooms';
import { seasons, lessons, type Question } from './lessons';

function ceremony(scene: T.Scene) {
  const k = new Kit(scene, 35, 71);
  k.box(0, 0.2, 0, 3.2, 0.4, 2, 0xb79f82);
  k.box(0, 5.3, 0, 0.11, 10, 0.11, 0xe7e8dd);
  k.block(0, 0, 3.2, 2, 10.3);
  k.finish();
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 400;
  const c = canvas.getContext('2d')!;
  c.scale(20, 20);
  c.fillStyle = '#e32220';
  c.fillRect(0, 0, 30, 20);
  c.fillStyle = '#ffdf13';
  for (const [x, y, r] of [
    [5, 5, 3],
    [10, 2, 1],
    [12, 4, 1],
    [12, 7, 1],
    [10, 9, 1],
  ]) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (r === 3 ? -Math.PI / 2 : Math.atan2(5 - y, 5 - x)) + (Math.PI * i) / 5,
        d = i % 2 ? r * 0.382 : r;
      c.lineTo(x + d * Math.cos(a), y + d * Math.sin(a));
    }
    c.fill();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const flag = new T.Mesh(
    new T.PlaneGeometry(3, 2, 24, 6).translate(1.5, 0, 0),
    new T.MeshBasicMaterial({ map, side: T.DoubleSide }),
  );
  flag.name = 'school-flag';
  flag.position.set(35, 1.6, 71);
  scene.add(flag);
  const line = new T.Group();
  line.name = 'morning-assembly';
  scene.add(line);
  for (const s of [-1, 1])
    for (let j = 0; j < 4; j++) {
      const a = makeStudent({ top: j % 2 ? 0x35608a : 0xb73131, ponytails: s > 0 });
      a.scale.setScalar(0.42);
      a.rotation.y = Math.PI;
      a.position.set(35 + s * 2, 0, 75 + j * 1.45);
      line.add(a);
    }
  return (t: number, progress: number, near: boolean) => {
    flag.position.y = 1.6 + 7.6 * progress;
    line.visible = near && progress < 1;
    const attr = flag.geometry.attributes.position;
    for (let i = 0; i < attr.count; i++)
      attr.setZ(i, attr.getX(i) * 0.08 * Math.sin(4 * attr.getX(i) - t * 4));
    attr.needsUpdate = true;
  };
}

export function day(
  scene: T.Scene,
  girl: T.Group,
  go: (x: number, z: number, yaw: number, pitch: number) => void,
) {
  const inside = rooms(scene, girl),
    wave = ceremony(scene),
    p = girl.position,
    dress = clothes(girl);
  const key = 'orchard-book-v1';
  let past: any = {};
  try {
    past = JSON.parse(localStorage.getItem(key) || '{}') || {};
  } catch {}
  const state = {
    schoolDay: 1,
    period: 0,
    term: 0,
    answer: 0,
    assemblyDay: 0,
    bag: 'carry',
    wing: 0,
    top: 0,
    skirt: 0,
    goals: 0,
    ...past,
  };
  for (const [k, max] of Object.entries({
    term: 3,
    period: 2,
    answer: 1,
    wing: 2,
    top: tops.length - 1,
    skirt: skirts.length - 1,
    goals: 1000000,
  }))
    if (!Number.isInteger(state[k]) || state[k] < 0 || state[k] > max) state[k] = 0;
  if (!Number.isSafeInteger(state.schoolDay) || state.schoolDay < 1) state.schoolDay = 1;
  if (state.bag !== 'lesson') state.bag = 'carry';
  const menu = document.querySelector<HTMLButtonElement>('#plan')!,
    panel = document.querySelector<HTMLDialogElement>('#sheet')!;
  let raising = 0,
    lastTerm = -1,
    shoot = 0;
  const leaves = scene.getObjectByName('season-leaves') as T.InstancedMesh;
  const lesson = () => lessons[state.term][state.period];
  const morning = () => !state.period && !state.answer && state.assemblyDay !== state.schoolDay;
  const bagRoom = () => (state.bag === 'lesson' ? state.wing : -1);
  const hour = () => (morning() ? '08:00' : ['08:30', '10:00', '16:00'][state.period]);
  function sync(save = true) {
    inside.bagAt(bagRoom());
    dress(tops[state.top], skirts[state.skirt]);
    inside.board(
      lesson()?.[0] || '放学啦',
      seasons[state.term].slice(3) + '  ·  第 ' + state.schoolDay + ' 天  ·  ' + hour(),
    );
    menu.textContent = seasons[state.term] + ' ' + hour();
    if (lastTerm !== state.term) {
      lastTerm = state.term;
      const colors = [
        [0x98b146, 0x709741, 0x74a653, 0x84a942],
        [0x467d3d, 0x518432, 0x71953f, 0x367140],
        [0xe1933e, 0xcb6a2c, 0xbb9534, 0xd3b64e],
        [0x7a8877, 0x62755d, 0xa2a392, 0x79846c],
      ][state.term];
      for (let i = 0; i < leaves.count; i++) leaves.setColorAt(i, new T.Color(colors[i % 4]));
      leaves.instanceColor!.needsUpdate = true;
      leaves.count = state.term === 3 ? 0 : leaves.instanceMatrix.count;
    }
    if (save)
      try {
        localStorage.setItem(key, JSON.stringify(state));
      } catch {
        menu.textContent = '未能保存';
      }
  }
  sync(false);
  function button(text: string, act: () => void) {
    const b = document.createElement('button');
    b.textContent = text;
    b.onclick = act;
    panel.append(b);
  }
  function title(text: string, sub: string) {
    panel.replaceChildren();
    const h = document.createElement('h2'),
      desc = document.createElement('p');
    h.textContent = text;
    desc.textContent = sub;
    panel.append(h, desc);
    if (!panel.open) panel.showModal();
    button('×', () => panel.close());
    return desc;
  }
  function assemble() {
    panel.close();
    go(35, 80, 0, -0.33);
    if (morning()) raising = 0.001;
  }
  function toRoom(i: number) {
    panel.close();
    go(-44, wings[i] + 5, 0, 0.02);
  }
  function setBag(i: number) {
    state.bag = i < 0 ? 'carry' : 'lesson';
    state.wing = Math.max(i, 0);
    sync();
    panel.close();
  }
  function quiz() {
    if (!lesson() || bagRoom() !== roomAt(p) || roomAt(p) < 0) return schedule();
    const [prompt, right, second, third, hint] = lesson()[1 + state.answer] as Question;
    const desc = title(lesson()[0] + ' · ' + (1 + state.answer) + '/2', prompt);
    const choices = [right, second, third];
    for (let i = 0; i < 3; i++) {
      const answer = choices[(state.schoolDay + state.term + state.period + state.answer + i) % 3];
      button(answer, () => {
        if (answer !== right) {
          desc.textContent = prompt + '　提示：' + hint;
          return;
        }
        if (!state.answer) {
          state.answer = 1;
          sync();
          quiz();
          return;
        }
        state.answer = 0;
        state.period++;
        sync();
        title(
          '下课啦',
          lesson() ? '下一节是' + lesson()[0] + '，先去操场跑跑吧。' : '今天的课上完啦，记得拿好书包。',
        );
        if (lesson()) button('下一节课', quiz);
        button('背上书包', () => setBag(-1));
        button('去操场', () => {
          panel.close();
          go(35, 161, 0, 0.1);
        });
      });
    }
  }
  function schedule() {
    const i = roomAt(p);
    title(
      '第 ' + state.schoolDay + ' 天 · ' + seasons[state.term],
      hour() +
        '　' +
        (morning() ? '升旗仪式' : lesson()?.[0] || '放学') +
        '　｜　书包' +
        (bagRoom() < 0 ? '在身上' : '在 ' + (state.wing + 1) + ' 号楼后排'),
    );
    if (morning()) button('去操场升旗', assemble);
    if (i < 0 || (bagRoom() >= 0 && bagRoom() !== i))
      button(bagRoom() < 0 ? '去教室' : '回教室找书包', () => toRoom(Math.max(0, bagRoom())));
    else if (bagRoom() < 0) button('放好书包', () => setBag(i));
    else {
      if (lesson()) button('开始上课', quiz);
      button('背上书包', () => setBag(-1));
    }
    if (!lesson() && bagRoom() < 0)
      button('迎接新一天', () => {
        state.term = (state.term + 1) % 4;
        state.schoolDay++;
        state.period = 0;
        sync();
        panel.close();
        go(-0.5, 10.7, Math.PI - 0.28, -0.045);
      });
    button('去体育馆', () => {
      panel.close();
      go(-16, 166, Math.PI / 2, 0.02);
    });
    button('换一件上衣', () => {
      state.top = (state.top + 1) % tops.length;
      sync();
      panel.close();
    });
    button('换一条裙子', () => {
      state.skirt = (state.skirt + 1) % skirts.length;
      sync();
      panel.close();
    });
  }
  menu.onclick = schedule;
  const ball = new T.Mesh(
    new T.SphereGeometry(0.125, 16, 12),
    new T.MeshStandardMaterial({ color: 0xd25719 }),
  );
  ball.visible = false;
  ball.castShadow = true;
  scene.add(ball);
  const start = new T.Vector3(),
    finish = new T.Vector3();
  function action(): [string, () => void] | undefined {
    const i = roomAt(p);
    if (i >= 0) {
      if (bagRoom() < 0) return ['放好书包', () => setBag(i)];
      if (bagRoom() !== i) return ['回教室找书包', () => toRoom(state.wing)];
      if (lesson()) return ['开始上课', quiz];
      return ['背上书包', () => setBag(-1)];
    }
    if (morning() && Math.hypot(p.x - 35, p.z - 71) < 15) return ['参加升旗', assemble];
    if (gymAt(p) || (p.x > 59 && p.x < 79 && p.z > 79 && p.z < 171)) {
      if (shoot) return;
      return [
        '投篮 · ' + state.goals + ' 球',
        () => {
          start.copy(p);
          start.y = 1.5;
          if (gymAt(p)) finish.set(-16 + Math.sign(p.x + 16 || -1) * 12.69, 3.05, 171);
          else {
            const z = 94 + 31 * Math.round((p.z - 94) / 31);
            finish.set(69, 3.05, z + Math.sign(p.z - z || 1) * 12.29);
          }
          girl.rotation.y = Math.atan2(finish.x - p.x, finish.z - p.z);
          shoot = 0.001;
        },
      ];
    }
  }
  function tick(t: number, dt: number) {
    inside.tick(t, p);
    if (raising) {
      raising += dt;
      if (raising >= 6) {
        raising = 0;
        state.assemblyDay = state.schoolDay;
        sync();
      }
    }
    wave(t, raising ? raising / 6 : morning() ? 0 : 1, p.distanceToSquared(new T.Vector3(35, 0, 71)) < 3600);
    if (shoot) {
      shoot += dt;
      ball.visible = true;
      const a = Math.min(1, shoot / 1.27);
      ball.position.lerpVectors(start, finish, a);
      ball.position.y += 10 * a * (1 - a) - Math.max(0, shoot - 1.27) * 6;
      if (shoot > 1.75) {
        shoot = 0;
        ball.visible = false;
        state.goals++;
        sync();
      }
    }
  }
  return {
    state,
    hour,
    action,
    tick,
    schedule,
    get paused() {
      return panel.open || !!raising;
    },
    get raising() {
      return !!raising;
    },
  };
}
