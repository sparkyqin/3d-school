import { sample } from './fieldAudio';
import * as T from 'three';
import { makeStudent } from '../world/character';
import { MAIN, LIB, LAB, ADMIN, DORM, GYM, CAF } from '../world/config';
import './radio.css';

const key = 'campus.radio.1';
type Step = 'meet' | 'run' | 'listen' | 'record' | 'find' | 'mix' | 'end' | 'free';
type Save = { step: Step; route?: 'court' | 'books'; ending?: number; take?: number; checkpoint?: number };
type Choice = [string, () => void];
const spots = {
  meet: [-1, 39],
  court: [58, 33],
  books: [-55, -27],
  find: [15, 40],
  mix: [3, -13],
};
const locations = [
  [58, 33],
  [-55, -27],
  [15, 40],
  [1, -8],
];
const captions = ['篮球落地', '翻动书页', '喷泉水声', '放学铃声'];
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
  [
    '明天见，海那边',
    '放学铃响起，整个操场接上了小满的最后一句：“明天见！”一个月后，你们收到了她寄来的第一期海边电台。片尾是海浪，也是那天的放学铃。',
  ],
];
export function createRadio(scene: T.Scene, girl: T.Group, camera: T.Camera, award: () => void) {
  let s: Save = { step: 'meet' };
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    if (v && ['meet', 'run', 'listen', 'record', 'find', 'mix', 'end', 'free'].includes(v.step)) s = v;
  } catch {}
  const root = document.createElement('div');
  root.id = 'radio';
  root.innerHTML =
    '<div id="brief"><small></small><strong></strong><span></span></div><canvas width="300" height="300"></canvas><button id="signal"></button><div id="keysHint"></div><div id="sceneTalk" hidden></div>';
  document.body.append(root);
  const el = (n: string) => root.querySelector<HTMLElement>(n)!;
  const panel = el('#sceneTalk'),
    signal = el('#signal') as HTMLButtonElement,
    map = root.querySelector('canvas')!.getContext('2d')!;
  const touch = () => document.body.classList.contains('touch');
  const friend = makeStudent({
    top: 0x288780,
    ribbon: true,
    hair: 0x663332,
    bottom: 0x183553,
    mouth: true,
  });
  const man = makeStudent({ top: 0xffab33, cap: true, hair: 0x2f1a22, bottom: 0x21446c, mouth: true });
  const encore = document.createElement('button');
  encore.id = 'encore';
  encore.textContent = '♫  广播站 · 重玩';
  document.body.append(encore);
  encore.onclick = () => {
    // Load the episode from a clean world, including after a saved commute.
    try {
      localStorage.setItem(key, JSON.stringify({ step: 'meet' }));
      location.reload();
    } catch {}
  };
  const marker = new T.Group();
  const gold = new T.MeshBasicMaterial({
    color: 0xffca0a,
    fog: false,
    toneMapped: false,
    side: T.FrontSide,
  });
  const ring = new T.Mesh(new T.RingGeometry(1.45, 1.55, 48), gold);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.12;
  const diamond = new T.Mesh(new T.OctahedronGeometry(0.57), gold);
  diamond.scale.y = 1.4;
  diamond.add(
    new T.Mesh(
      new T.OctahedronGeometry(0.69),
      new T.MeshBasicMaterial({ color: 0x162033, side: T.BackSide, fog: false }),
    ),
  );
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
  const mic = new T.Group();
  for (const [radius, height, y, color] of [
    [0.09, 1.9, 1, 0x203949],
    [0.39, 0.09, 0.15, 0x172730],
    [0.28, 0.55, 2, 0xe55832],
    [0.26, 0.12, 1.77, 0xffda53],
  ]) {
    const piece = new T.Mesh(
      new T.CylinderGeometry(radius, radius, height, 16),
      new T.MeshStandardMaterial({ color }),
    );
    piece.position.y = y;
    mic.add(piece);
  }
  const mesh = new T.Mesh(
    new T.SphereGeometry(0.29, 16, 12),
    new T.MeshStandardMaterial({ color: 0x233344 }),
  );
  mesh.position.y = 2.23;
  mic.add(mesh);
  scene.add(mic);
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
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(s));
    } catch {}
  }
  const source = () => (s.take === 1 ? 3 : s.route === 'court' ? 1 : 0);
  function commit() {
    save();
    document.body.classList.toggle('episode', s.step !== 'free');
    document.body.classList.toggle('chase', s.step === 'run');
    const active = s.step !== 'free';
    marker.visible = active;
    man.visible = s.step === 'meet';
    friend.visible = ['find', 'mix', 'end'].includes(s.step);
    tape.visible = s.step === 'listen';
    slip.visible = s.step === 'run';
    root.hidden = !active;
    encore.hidden = active;
    mic.visible = s.step === 'record';
    seconds = 0;
    index = s.step === 'run' ? Math.max(0, Math.min(3, s.checkpoint || 0)) : 0;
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
      s.step === 'record'
        ? locations[source()]
        : s.step === 'run'
          ? path()[index]
          : s.step === 'listen'
            ? spots[s.route!]
            : spots[s.step] || spots.mix;
    marker.position.set(x, 0, z);
    mic.position.copy(marker.position);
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
      record: [
        '支线   /   给明天的回信',
        ['去球场录下篮球声', '去图书馆收集翻书声', '', '到旗杆旁录下放学铃'][source()],
        '环境采音   ' + (s.take || 0) + ' / 2',
      ],
      find: ['04   /   三秒空白', '去喷泉旁找小满', '广场东侧'],
      mix: ['05   /   最后一播', '在教学楼前接通广播', '还原录音顺序'],
      end: ['终章   /   放学之后', '与小满道别', '教学楼前'],
      free: ['', '', ''],
    }[s.step];
    ['small', 'strong', 'span'].forEach((tag, i) => (el('#brief ' + tag).textContent = lines[i]));
  }
  function start(route: 'books' | 'court') {
    s.route = route;
    s.checkpoint = 0;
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
    if (s.take === 2)
      choices.push([
        '合播《给明天的回信》',
        () => {
          sample(3);
          finish(3);
        },
      ]);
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
        sample(i);
        if (i !== order[n]) return mix(0, true);
        if (n === 2) return decide();
        mix(n + 1);
      },
    ]);
    say('混音台  /  ' + n + ' · 3', (wrong ? '磁带倒回了。' : '') + '按便签还原声音顺序。' + hint, buttons);
  }
  function tune() {
    const kind = source(),
      target = [38, 71, 53, 59][kind];
    say('校园采音  /  ' + captions[kind], '拖动滑块寻找最清晰的声音，信号达到 90% 就能收录。', []);
    const meter = document.createElement('div');
    meter.className = 'dial';
    meter.innerHTML =
      '<output></output><input type="range" aria-label="调节收音频率" min="0" max="100" value="10"><div><button>试听</button><button>收录</button><button>稍后再来</button></div>';
    panel.append(meter);
    const knob = meter.querySelector('input')!,
      readout = meter.querySelector('output')!;
    const [listen, record, back] = Array.from(meter.querySelectorAll('button'));
    const quality = () => Math.max(0, 100 - 2 * Math.abs(+knob.value - target));
    function show() {
      readout.value =
        'FM  ' + (88 + Number(knob.value) * 0.2).toFixed(1) + ' MHz　·　信号 ' + quality() + '%';
      record.disabled = quality() < 90;
    }
    knob.oninput = show;
    knob.onchange = () => sample(kind, quality() / 100);
    listen.onclick = () => sample(kind, quality() / 100);
    back.onclick = close;
    record.onclick = () => {
      if (quality() < 90) return;
      sample(kind);
      s.take = (s.take || 0) + 1;
      close();
      go(s.take === 2 ? 'mix' : 'record');
      say(
        '已收录  /  ' + captions[kind],
        s.take === 2
          ? '铃声快结束的时候，耳机里传来全班同学的喊声：“明天见！”小满跑过来，眼睛亮了：“把这一段放在最后，好吗？”'
          : '阿川发来一条消息：“刚才大家排练了一句告别的话。去旗杆旁听听，铃声最后藏了个秘密。”',
        [['继续', () => {}]],
      );
    };
    show();
  }
  let suspended=false;
  function interact() {
    if(document.body.classList.contains('exploring'))return false;
    if (s.step === 'free') return false;
    if (open) return true;
    if (girl.position.distanceTo(marker.position) > 4 || s.step === 'run') return false;
    if (s.step === 'record') {
      tune();
      return true;
    }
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
    if (s.step === 'listen') {
      sample(s.route === 'court' ? 0 : 1);
      say(
        '随身听  /  第七轨',
        s.route === 'court'
          ? '篮球砰砰两声，接着是流动的水声。阿川说：“她总坐在喷泉东边，把水声录成海浪。”盒盖上写着：拍球、洗手、借书。'
          : '借书卡背面写着：“我说话慢。等我三秒，别急着替我说完。”耳机里传来喷泉声。录音顺序是还书、拍球、碰面。',
        [['带上磁带去喷泉', () => go('find')]],
      );
    }
    if (s.step === 'find') {
      sample(2);
      say(
        '小满  /  喷泉东侧',
        '“我录了六遍，每次说到‘再见’就哭。大家听到我哭，一定也会难过。”' +
          (s.route === 'books' ? '你坐下来，安静地等她说完。' : '你放出那段水声，问她是不是很想去海边。') +
          ' “走吧，去教学楼。我想亲手把声音接起来。”',
        [
          ['一起去广播点', () => go('mix')],
          [
            '再录一份告别礼物',
            () => {
              s.take = 0;
              go('record');
            },
          ],
        ],
        true,
      );
    }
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
      if(document.body.classList.contains('exploring')){
        suspended=true;
        marker.visible=tape.visible=slip.visible=mic.visible=false;
        return;
      }
      if(suspended){
        suspended=false;
        tape.visible=s.step==='listen';
        slip.visible=s.step==='run';
        mic.visible=s.step==='record';
      }
      time += dt;
      const p = girl.position,
        m = marker.position,
        dist = p.distanceTo(m);
      const actor = man.visible ? man : friend;
      actor.rotation.y = Math.atan2(p.x - actor.position.x, p.z - actor.position.z);
      actor.userData.eyes.scale.y = time % 3.3 < 0.13 ? 0.08 : 1;
      actor.userData.head.rotation.z = Math.sin(time * 1.73) * 0.06;
      actor.userData.head.rotation.x = open ? Math.sin(time * 3) * 0.08 : 0;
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
      mic.rotation.y = time;
      actor.userData.armL.rotation.x = 0.12 * Math.sin(time * 3);
      diamond.position.y = 4.55 + 0.22 * Math.sin(time * 3);
      diamond.rotation.y = time * 2;
      tape.rotation.y = time;
      if (open && closeUp) {
        const angle = actor.rotation.y + 0.48;
        camera.position.set(m.x + Math.sin(angle) * 3.3, 3.24, m.z + Math.cos(angle) * 3.3);
        camera.lookAt(m.x, 2.52, m.z);
      }
      radar(yaw);
      const a = Math.atan2(m.x - p.x, p.z - m.z) + yaw;
      signal.disabled = dist >= 4 || s.step === 'run';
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
          else {
            s.checkpoint = index;
            save();
            sync();
          }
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
