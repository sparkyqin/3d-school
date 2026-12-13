import * as T from 'three';
import { makeStudent } from '../world/character';
import { MAIN, LIB, LAB, ADMIN, DORM, GYM, CAF } from '../world/config';
import './radio.css';

const key = 'campus.radio.1';
type Step = 'meet' | 'run' | 'listen' | 'find' | 'mix' | 'end' | 'free';
type Save = { step: Step; route?: 'court' | 'books'; ending?: number };
type Choice = [string, () => void];
const spots = {
  meet: [-1, 39],
  court: [58, 33],
  books: [-55, -27],
  find: [15, 40],
  mix: [3, -13],
};
const finales = [
  [
    '不署名的第七人',
    '整座校园听见了球落地、翻书和喷泉的声音。最后一声是小满的笑。第二天，广播站的信箱塞满了大家画的“我听见的学校”。',
  ],
  [
    '空出来的三秒',
    '你把话筒递给小满。三秒钟过去了，她终于说出自己的名字。操场那头有人喊：“小满，明天还录吗？”她对着话筒说：“好。”',
  ],
  [
    '只给一个人的磁带',
    '你关掉直播，陪她坐到最后一班校车开来。一个月后，转学的小满寄回一段海浪声。开头有三秒空白，等你录下回答。',
  ],
];
export function createRadio(scene: T.Scene, girl: T.Group, camera: T.Camera, award: () => void) {
  let s: Save = { step: 'meet' };
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    if (v && ['meet', 'run', 'listen', 'find', 'mix', 'end', 'free'].includes(v.step)) s = v;
  } catch {}
  const root = document.createElement('div');
  root.id = 'radio';
  root.innerHTML =
    '<div id="brief"><small></small><strong></strong><span></span></div><canvas width="300" height="300"></canvas><button id="signal"></button><div id="keysHint"></div><div id="sceneTalk" hidden></div>';
  document.body.append(root);
  const el = (n: string) => root.querySelector<HTMLElement>(n)!;
  const panel = el('#sceneTalk'),
    signal = el('#signal'),
    map = root.querySelector('canvas')!.getContext('2d')!;
  const touch = () => document.body.classList.contains('touch');
  const friend = makeStudent({ top: 0x288780, bottom: 0x183553, mouth: true });
  const man = makeStudent({ top: 0xffab33, bottom: 0x21446c, mouth: true });
  const marker = new T.Group();
  const gold = new T.MeshBasicMaterial({ color: 0xffca0a, fog:false, toneMapped:false, side: T.FrontSide });
  const ring = new T.Mesh(new T.RingGeometry(1.45, 1.55, 48), gold);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.12;
  const diamond = new T.Mesh(new T.OctahedronGeometry(0.57), gold);
  diamond.scale.y = 1.4;
  diamond.add(new T.Mesh(new T.OctahedronGeometry(.69),new T.MeshBasicMaterial({color:0x162033,side:T.BackSide,fog:false})));
  marker.add(ring, diamond);
  scene.add(friend, man, marker);
  const tape = new T.Group();
  for (const [x, y, w, h, color] of [
    [0, 0, 1.45, 0.88, 0x142236],
    [0, 0.05, 1.27, 0.58, 0xff9342],
    [-0.34, 0.07, 0.2, 0.22, 0x182233],
    [0.34, 0.07, 0.2, 0.22, 0x182233],
  ]) {
    const part = new T.Mesh(new T.BoxGeometry(w, h, w / 10 + 0.04), new T.MeshStandardMaterial({ color }));
    part.position.set(x, y, w > 1.4 ? 0 : w > 1 ? 0.07 : 0.15);
    tape.add(part);
  }
  scene.add(tape);
  const slip = new T.Mesh(
    new T.BoxGeometry(1.15, 0.68, 0.035),
    new T.MeshStandardMaterial({ color: 0xfff3c7 }),
  );
  const stripe = new T.Mesh(
    new T.BoxGeometry(0.88, 0.12, 0.041),
    new T.MeshBasicMaterial({ color: 0x16a3a0 }),
  );
  stripe.position.y = 0.14;
  slip.add(stripe);
  scene.add(slip);
  const trail: T.Vector3[] = [];
  const fromFountain = new T.Vector3(15, 0, 40);
  let time = 0,
    seconds = 0,
    index = 0,
    open = false,
    closeUp = false;
  let audio: AudioContext;
  function note(i: number) {
    try {
      audio ??= new AudioContext();
      void audio.resume();
      const osc = audio.createOscillator(),
        gain = audio.createGain(),
        now = audio.currentTime;
      osc.frequency.value = [330, 494, 659][i];
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
      osc.connect(gain).connect(audio.destination);
      osc.start();
      osc.stop(now + 0.5);
    } catch {}
  }
  function close() {
    girl.visible = true;
    open = closeUp = false;
    panel.hidden = true;
    document.body.classList.remove('talking');
  }
  function say(who: string, line: string, choices: Choice[], portrait = false) {
    if (document.pointerLockElement) document.exitPointerLock();
    girl.userData.path = null;
    girl.userData.tapArrive = false;
    open = true;
    closeUp = portrait;
    document.body.classList.add('talking');
    panel.hidden = false;
    panel.innerHTML = '<small>' + who + '</small><p>' + line + '</p><section></section>';
    for (const [label, action] of choices) {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = () => {
        close();
        action();
      };
      panel.querySelector('section')!.append(b);
    }
  }
  function commit() {
    try {
      localStorage.setItem(key, JSON.stringify(s));
    } catch {}
    document.body.classList.toggle('episode', s.step !== 'free');
    document.body.classList.toggle('chase', s.step === 'run');
    const active = s.step !== 'free';
    marker.visible = active;
    man.visible = s.step === 'meet';
    friend.visible = ['find', 'mix', 'end'].includes(s.step);
    tape.visible = s.step === 'listen';
    slip.visible = s.step === 'run';
    root.hidden = !active;
    seconds = 0;
    index = 0;
    sync();
  }
  function go(step: Step) {
    s.step = step;
    commit();
    note(1);
  }
  const hoops = [[1, 30], [17, 24], [35, 26], spots.court];
  const shelves = [[-14, 29], [-31, 15], [-36, -11], spots.books];
  const path = () => (s.route === 'court' ? hoops : shelves);
  function sync() {
    const [x, z] =
      s.step === 'run' ? path()[index] : s.step === 'listen' ? spots[s.route!] : spots[s.step] || spots.mix;
    marker.position.set(x, 0, z);
    tape.position.set(x, 1.7, z);
    man.position.set(spots.meet[0], 0, spots.meet[1]);
    friend.position.set(x, 0, z);
    if (s.step === 'mix') {
      trail.length = 0;
      friend.position.copy(girl.position.distanceTo(fromFountain) < 8 ? fromFountain : girl.position);
    }
    const lines = {
      meet: ['01   /   消失的独白', '去找广播站的阿川', '广场 · 黄色标记'],
      run: ['02   /   追风录音', s.route === 'court' ? '穿过光圈，奔向球场' : '穿过光圈，奔向图书馆', ''],
      listen: ['03   /   第七轨', '拾起落下的磁带', '调查录音'],
      find: ['04   /   三秒空白', '去喷泉旁找小满', '广场东侧'],
      mix: ['05   /   最后一播', '在教学楼前接通广播', '还原录音顺序'],
      end: ['终章   /   放学之后', '与小满道别', '教学楼前'],
      free: ['', '', ''],
    }[s.step];
    ['small', 'strong', 'span'].forEach((tag, i) => (el('#brief ' + tag).textContent = lines[i]));
  }
  function start(route: 'books' | 'court') {
    s.route = route;
    go('run');
  }
  function ending() {
    const [title, body] = finales[s.ending!];
    say('片尾  /  ' + title, body, [
      [
        '继续校园生活',
        () => {
          go('free');
          award();
        },
      ],
      [
        '再走另一条路',
        () => {
          s = { step: 'meet' };
          commit();
        },
      ],
    ]);
  }
  function decide() {
    const finish = (n: number) => {
      s.ending = n;
      go('end');
      ending();
    };
    const choices: Choice[] = [
      ['匿名播出声音地图', () => finish(0)],
      ['留下磁带，陪她等车', () => finish(2)],
    ];
    if (s.route === 'books') choices.unshift(['等三秒，让小满自己开口', () => finish(1)]);
    say(
      '小满  /  直播前',
      '“剪掉我的独白吧。你可以只放那些声音，也可以关掉直播，把磁带留给我。”' +
        (s.route === 'books' ? '她看见你手里的借书卡，轻轻碰了碰话筒。' : ''),
      choices,
      true,
    );
  }
  function mix(n = 0, wrong = false) {
    const order = s.route === 'court' ? [0, 2, 1] : [1, 0, 2],
      names = ['篮球', '书页', '喷泉'];
    const hint = s.route === 'court' ? '先拍球，再洗手，最后去借书。' : '还完书，去拍球，最后在水边碰面。';
    const buttons: Choice[] = names.map((name, i) => [
      name,
      () => {
        note(i);
        if (i !== order[n]) return mix(0, true);
        if (n === 2) return decide();
        mix(n + 1);
      },
    ]);
    say('混音台  /  ' + n + ' · 3', (wrong ? '磁带倒回了。' : '') + '按便签还原声音顺序。' + hint, buttons);
  }
  function interact() {
    if (s.step === 'free') return false;
    if (open) return true;
    if (girl.position.distanceTo(marker.position) > 4 || s.step === 'run') return false;
    if (s.step === 'meet')
      say(
        '阿川  /  广播站',
        '“小满明天就要转学了。我们约好播她录的《校园的一天》，可她把最后一段抹掉了，人也不见了。风把磁带盒里的纸条吹散了，快追！”',
        [
          ['追球票 · 去球场', () => start('court')],
          ['追借书卡 · 去图书馆', () => start('books')],
        ],
        true,
      );
    if (s.step === 'listen')
      say(
        '随身听  /  第七轨',
        s.route === 'court'
          ? '篮球砰砰两声，接着是流动的水声。阿川说：“她总坐在喷泉东边，把水声录成海浪。”盒盖上写着：拍球、洗手、借书。'
          : '借书卡背面写着：“我说话慢。等我三秒，别急着替我说完。”耳机里传来喷泉声。录音顺序是还书、拍球、碰面。',
        [['带上磁带去喷泉', () => go('find')]],
      );
    if (s.step === 'find')
      say(
        '小满  /  喷泉东侧',
        '“我录了六遍，每次说到‘再见’就哭。大家听到我哭，一定也会难过。”' +
          (s.route === 'books' ? '你坐下来，安静地等她说完。' : '你放出那段水声，问她是不是很想去海边。') +
          ' “走吧，去教学楼。我想亲手把声音接起来。”',
        [['一起去广播点', () => go('mix')]],
        true,
      );
    if (s.step === 'mix') mix();
    if (s.step === 'end') ending();
    return true;
  }
  signal.onclick = () => {
    if (!open) interact();
  };
  function radar(yaw: number) {
    const c = map,
      p = girl.position;
    c.fillStyle = '#152c37';
    c.fillRect(0, 0, 300, 300);
    c.save();
    c.translate(150, 150);
    c.rotate(yaw);
    c.scale(1.65, 1.65);
    c.translate(-p.x, -p.z);
    c.fillStyle = '#30514e';
    c.fillRect(-90, -110, 180, 220);
    c.fillStyle = '#69817b';
    c.fillRect(-5, -18, 10, 128);
    c.fillRect(-70, -16, 140, 8);
    c.fillRect(-30, 10, 60, 60);
    c.fillStyle = '#172c38';
    for (const b of [MAIN, LIB, LAB, ADMIN, DORM, GYM, CAF])
      c.fillRect(b.cx - b.w / 2, b.cz - b.d / 2, b.w, b.d);
    const d = marker.position.clone().sub(p);
    d.y = 0;
    d.clampLength(0, 80);
    c.fillStyle = '#ffcf49';
    c.beginPath();
    c.arc(p.x + d.x, p.z + d.z, 5, 0, 7);
    c.fill();
    c.restore();
    c.fillStyle = 'white';
    c.beginPath();
    c.moveTo(150, 135);
    c.lineTo(160, 162);
    c.lineTo(150, 157);
    c.lineTo(140, 162);
    c.fill();
  }
  commit();
  return {
    interact,
    get open() {
      return open;
    },
    get active() {
      return s.step !== 'free';
    },
    close,
    tick(dt: number, yaw: number) {
      if (s.step === 'free') return;
      time += dt;
      const p = girl.position,
        m = marker.position,
        dist = p.distanceTo(m);
      const actor = man.visible ? man : friend;
      actor.rotation.y = Math.atan2(p.x - actor.position.x, p.z - actor.position.z);
      if (s.step === 'mix') {
        // Follow the player's actual trail so the companion also rounds obstacles.
        if (!trail.length || trail[trail.length - 1].distanceTo(p) > 0.65) trail.push(p.clone());
        if (dist < 4 || open) {
          friend.position.copy(m);
          trail.length = 0;
        } else if (friend.position.distanceTo(p) > 28) {
          friend.position.copy(p);
          trail.length = 0;
        } else if (trail.length > 3) {
          const v = trail[0].clone().sub(friend.position);
          v.y = 0;
          friend.position.add(v.clampLength(0, dt * 17));
          if (friend.position.distanceTo(trail[0]) < 0.9 || v.length() < 0.01) trail.shift();
        }
        const stride = trail.length > 3 ? Math.sin(time * 13) * 0.55 : 0;
        friend.userData.legL.rotation.x = stride;
        friend.userData.legR.rotation.x = -stride;
      }
      slip.position.set(m.x + 0.8 * Math.sin(time * 2), 1.8 + 0.45 * Math.cos(time * 3), m.z);
      slip.rotation.set(0.26, time * 2, 0.4 * Math.sin(time * 3));
      girl.visible = !(open && closeUp);
      marker.visible = !open;
      actor.userData.armL.rotation.x = 0.12 * Math.sin(time * 3);
      diamond.position.y = 4.55 + 0.22 * Math.sin(time * 3);
      diamond.rotation.y = time * 2;
      tape.rotation.y = time;
      if (open && closeUp) {
        const angle = actor.rotation.y + 0.48;
        camera.position.set(m.x + Math.sin(angle) * 4.6, 3.1, m.z + Math.cos(angle) * 4.6);
        camera.lookAt(m.x, 2.02, m.z);
      }
      radar(yaw);
      const a = Math.atan2(m.x - p.x, p.z - m.z) + yaw;
      signal.innerHTML =
        dist < 4 && s.step !== 'run'
          ? touch()
            ? '点击交谈 / 调查'
            : 'E　交谈 / 调查'
          : '<i style="transform:rotate(' + a + 'rad)">↑</i> ' + Math.ceil(dist) + ' m';
      el('#keysHint').textContent = touch() ? '' : 'WASD 移动　 Shift 奔跑　 点击画面转视角　 Esc 释放';
      if (s.step === 'run' && !open) {
        seconds += dt;
        el('#brief span').textContent = index + 1 + ' / 4　剩余 ' + Math.ceil(35 - seconds) + ' 秒';
        if (dist < 3.6) {
          note(index % 3);
          if (++index === 4) go('listen');
          else sync();
        } else if (seconds > 35)
          say('风停了', '纸条被树枝挂住了。可以从这段继续。', [
            [
              '继续追踪',
              () => {
                seconds = 0;
              },
            ],
          ]);
      }
    },
  };
}
