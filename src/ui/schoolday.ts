import * as T from 'three';
import { makeStudent } from '../world/character';
import { visits } from '../world/architecture';

export const seasons = ['🌸 春天', '🌿 夏天', '🍁 秋天', '❄️ 冬天'];
// The last field gives a clue that can be heard even by beginning readers.
type Question = [string, string, string, string, string];
type Lesson = [string, Question, Question];
const lessons: Lesson[][] = [
  [
    [
      '自然课',
      ['种子发芽，先长出什么？', '根', '花', '果实', '它向下钻进土里，帮小苗喝水。'],
      ['小苗伸向窗户，是为了找什么？', '阳光', '玩具', '泥土', '太阳从窗户照进来。'],
    ],
    [
      '语文课',
      ['春眠不觉晓，下一句是什么？', '处处闻啼鸟', '风吹草低见牛羊', '低头思故乡', '清晨听见了小鸟的歌声。'],
      [
        '“夜来风雨声”后面是哪一句？',
        '花落知多少',
        '春风又绿江南岸',
        '疑是地上霜',
        '昨天夜里，风雨吹落了花瓣。',
      ],
    ],
  ],
  [
    [
      '数学课',
      ['池塘有 3 只青蛙，又跳来 2 只。现在有几只？', '5 只', '4 只', '6 只', '从三接着数两次。'],
      ['5 只青蛙跳走 1 只，还剩几只？', '4 只', '3 只', '5 只', '从五往回数一次。'],
    ],
    [
      '英语课',
      ['小鱼游来了。哪个词是鱼？', 'fish', 'bird', 'cat', '小鱼读作 fish。'],
      ['荷叶绿油油。绿色怎么说？', 'green', 'red', 'blue', '跟我读，green。'],
    ],
  ],
  [
    [
      '自然课',
      ['松鼠把什么藏起来过冬？', '松果', '石头', '雪花', '它找的是可以吃的种子。'],
      ['哪种树的叶子像小扇子？', '银杏', '松树', '柳树', '这种叶子到秋天会变成金黄色。'],
    ],
    [
      '数学课',
      ['篮子里有 6 个苹果，送给小雨 2 个，还剩几个？', '4 个', '5 个', '3 个', '从六往回数两次。'],
      ['把剩下的 4 个平均分给两位朋友，每人几个？', '2 个', '3 个', '1 个', '一人一个，分两轮。'],
    ],
  ],
  [
    [
      '语文课',
      ['“雪”的上半部分是哪个字？', '雨', '水', '白', '看看从天上落下的四个小点。'],
      [
        '哪一句写的是冬天？',
        '千山鸟飞绝，万径人踪灭',
        '小荷才露尖尖角',
        '二月春风似剪刀',
        '想想柳宗元写的《江雪》。',
      ],
    ],
    [
      '科学课',
      ['把冰块放在温暖的教室里，它会变成什么？', '水', '石头', '沙子', '手心的温度能让冰融化。'],
      ['把水放在足够冷的冰箱冷冻室过夜，会变成什么？', '冰', '糖', '牛奶', '这和上一题的变化正好相反。'],
    ],
  ],
];
type Day = {
  assemblyDay: number;
  term: number;
  schoolDay: number;
  period: number;
  bag: string;
  answer: number;
};
type UI = {
  page: (t: string, p: string) => HTMLElement;
  btn: (s: string, f: () => void, c?: string, p?: HTMLElement) => HTMLButtonElement;
  save: (s?: string) => void;
  read: (s: string) => void;
  sound: (i: number) => void;
  jump: (place: string) => void;
  close: () => void;
};
export function schoolday(scene: T.Scene, girl: T.Group, state: Day, ui: UI) {
  const { page, btn, read, save, sound, jump, close } = ui;
  const flag = scene.getObjectByName('school-flag')!;
  let raising = 0;
  const morning = () => state.period === 0 && state.assemblyDay !== state.schoolDay && !state.answer;
  const assembly = new T.Group();
  assembly.name = 'morning-assembly';
  scene.add(assembly);
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const pupil = makeStudent({ top: i % 2 ? 0x32668a : 0xad3035, ponytails: side === 1, backpack: false });
      pupil.position.set(side * 3.3, 0, 3.5 + i * 3.25);
      pupil.rotation.y = Math.PI;
      assembly.add(pupil);
    }
  function attend() {
    if (!morning()) return;
    previewing = -1;
    jump('assembly');
    raising = 0.001;
    read('早上八点，升旗仪式开始。请面向国旗，立正，行注目礼。');
  }
  if (!Number.isInteger(state.term) || !seasons[state.term]) state.term = 0;
  if (!Number.isSafeInteger(state.schoolDay) || state.schoolDay < 1) state.schoolDay = 1;
  if (![0, 1, 2].includes(state.period)) state.period = 0;
  if (![0, 1].includes(state.answer)) state.answer = 0;
  if (!['carry', 'lesson', 'desk'].includes(state.bag)) state.bag = 'carry';
  const pack = girl.getObjectByName('school-bag')!,
    body = pack.parent!;
  const classroom = new T.Group();
  scene.add(classroom);
  classroom.name = 'season-class';
  const teacher = makeStudent({ articulated: true, backpack: false, top: 0x286666, mouth: true });
  const receptionist = makeStudent({ top: 0x48698d, backpack: false, ponytails: true });
  receptionist.position.set(-9.3, 0.04, 67.72);
  receptionist.scale.setScalar(1.06);
  receptionist.name = 'service-desk';
  scene.add(receptionist);
  teacher.name = 'lesson-teacher';
  teacher.position.set(5.42, 7, -38.2);
  teacher.scale.setScalar(1.16);
  teacher.rotation.y = 0.5;
  classroom.add(teacher);
  for (const [x, z, c] of [
    [5.84, -33.88, 0xaf4240],
    [11.16, -33.88, 0x415bb3],
    [5.84, -28.35, 0xf09447],
  ]) {
    const kid = makeStudent({ articulated: true, backpack: false, top: c, ponytails: c !== 0x415bb3 });
    kid.position.set(x, 6.67, z);
    kid.rotation.y = Math.PI;
    kid.scale.setScalar(0.93);
    for (const leg of [kid.userData.legL, kid.userData.legR]) {
      leg.rotation.x = -1.38;
      leg.userData.knee.rotation.x = 1.43;
    }
    for (const arm of [kid.userData.armL, kid.userData.armR]) arm.rotation.x = -0.73;
    classroom.add(kid);
  }
  const cv = document.createElement('canvas');
  cv.width = 1200;
  cv.height = 440;
  const chalk = cv.getContext('2d')!,
    map = new T.CanvasTexture(cv);
  map.colorSpace = T.SRGBColorSpace;
  const board = new T.Mesh(
    new T.PlaneGeometry(8.85, 3.25),
    new T.MeshBasicMaterial({ map, toneMapped: false }),
  );
  board.position.set(8.5, 10.99, -41.08);
  classroom.add(board);
  const trigger = document.createElement('button');
  trigger.id = 'schooltime';
  trigger.hidden = true;
  document.body.append(trigger);
  let time = 0,
    old = '',
    active = false;
  const here = (key: string) => {
    const [, x, z, , y = 0] = visits[key],
      p = girl.position;
    return (
      Math.abs(p.y - y) < 1.4 &&
      (key === 'lesson'
        ? p.x > 3.2 && p.x < 13.8 && p.z < -23 && p.z > -41.8
        : Math.hypot(p.x - x, p.z - z) < 4.65)
    );
  };
  const subject = () => lessons[state.term][state.period];
  function redraw() {
    const label = seasons[state.term].split(' ')[1] + '  ·  第 ' + state.schoolDay + ' 天';
    chalk.fillStyle = '#143e37';
    chalk.fillRect(0, 0, 1200, 440);
    chalk.strokeStyle = '#d19955';
    chalk.lineWidth = 24;
    chalk.strokeRect(0, 0, 1200, 440);
    chalk.textAlign = 'center';
    chalk.fillStyle = '#ffdd8d';
    chalk.font = 'bold 57px sans-serif';
    chalk.fillText(label, 600, 98);
    chalk.fillStyle = '#fffbe9';
    chalk.font = 'bold 96px sans-serif';
    chalk.fillText(subject()?.[0] || '放学啦', 600, 245);
    chalk.font = '48px sans-serif';
    chalk.fillText(
      state.period === 2
        ? '明天见，记得带上书包'
        : state.bag === 'lesson'
          ? '请翻开课本，和老师一起想一想'
          : '我的座位  ·  右边后排',
      600,
      365,
    );
    map.needsUpdate = true;
  }
  function positionBag() {
    const loc = active ? state.bag : 'carry';
    pack.userData.location = loc;
    for (const part of pack.children) {
      if (part.name === 'strap') part.visible = loc === 'carry';
    }
    if (loc === 'carry') {
      body.add(pack);
      pack.position.set(0, 0, 0);
      pack.rotation.y = 0;
    } else {
      scene.add(pack);
      pack.rotation.y = Math.PI;
      if (loc === 'desk') pack.position.set(14.43, 6.63, 198.68);
      else pack.position.set(10.31, 7.74, -29.75);
    }
    redraw();
  }
  function moveBag(location: string) {
    state.bag = location;
    positionBag();
    save(location === 'carry' ? '背好书包' : location === 'desk' ? '把书包放回家' : '把书包放在教室右后排');
    sound(3);
    close();
    read(
      location === 'lesson'
        ? '书包放好了。点上方按钮就能上课。'
        : location === 'carry'
          ? '书包背好啦。'
          : '书包放好啦。',
    );
  }
  function question() {
    const lesson = subject();
    if (!lesson || !here('lesson') || state.bag !== 'lesson') return schedule();
    const [title, right, b, c, clue] = lesson[state.answer + 1] as Question;
    const wrap = page(
      '第 ' + (state.period + 1) + ' 节 · ' + lesson[0] + '　' + (state.answer + 1) + '/2',
      '老师问，' + title,
    );
    wrap.classList.add('lesson-answers');
    const tip = document.createElement('article');
    tip.className = 'wide';
    tip.hidden = true;
    const options = [right, b, c],
      offset = (state.term + state.period + state.answer + state.schoolDay) % 3;
    for (let j = 0; j < 3; j++) {
      const option = options[(j + offset) % 3];
      btn(
        option,
        () => {
          if (option !== right) {
            tip.hidden = false;
            tip.textContent = '💡 ' + clue;
            read(clue);
            return;
          }
          sound(5);
          if (state.answer === 0) {
            state.answer = 1;
            save();
            question();
            return;
          }
          state.answer = 0;
          state.period++;
          redraw();
          save(seasons[state.term] + ' · 上完了' + lesson[0]);
          page(
            '🔔 下课啦',
            state.period === 2
              ? '今天的课上完啦！记得拿书包，回家休息。'
              : '课间啦。可以先去玩，回来再上' + subject()[0] + '。',
          );
          if (state.period < 2) btn('下一节课', question, 'primary wide');
          else btn('背上书包', () => moveBag('carry'), 'primary wide');
          btn('出去玩', () => jump('campus'));
          btn('留在教室', close);
        },
        option.length > 7 ? 'wide' : '',
        wrap,
      );
    }
    wrap.append(tip);
    btn(
      '🔊 听选项',
      () =>
        read(
          [
            title,
            ...Array.from(wrap.querySelectorAll('button'))
              .slice(0, 3)
              .map((b) => b.textContent),
          ].join('。'),
        ),
      'wide',
    );
  }
  function schedule() {
    const done = state.period === 2;
    const location =
      state.bag === 'carry' ? '背在身上' : state.bag === 'lesson' ? '教室右后排' : '家里的书桌';
    page(
      seasons[state.term] + ' · 第 ' + state.schoolDay + ' 天',
      '🎒 书包在' +
        (state.bag === 'carry' ? '身上' : location) +
        '。' +
        (done ? '今天放学啦！' : '今天上' + lessons[state.term].map((l) => l[0]).join('和') + '。'),
    );
    if (morning() && state.bag !== 'desk') btn('08:00 · 参加升旗', attend, 'wide');
    if (state.bag !== 'carry' && !here(state.bag)) {
      btn(state.bag === 'desk' ? '回家取书包' : '回教室找书包', () => jump(state.bag), 'primary wide');
    } else if (state.bag === 'desk') btn('背上书包', () => moveBag('carry'), 'primary wide');
    else if (state.bag === 'lesson') {
      if (!done) btn('上' + subject()[0], question, 'primary wide');
      btn('背上书包', () => moveBag('carry'), done ? 'primary wide' : 'wide');
    } else {
      if (here('lesson') && !done) btn('放下书包', () => moveBag('lesson'), 'primary wide');
      else if (!done) btn('去二楼教室', () => jump('lesson'), 'primary wide');
      if (here('desk')) btn('把书包放在家里', () => moveBag('desk'), 'wide');
      else btn('回家放书包', () => jump('desk'), 'wide');
    }
    if (done && state.bag === 'desk' && here('desk'))
      btn(
        '睡一觉 · 迎接' + seasons[(state.term + 1) % 4],
        () => {
          state.term = (state.term + 1) % 4;
          state.schoolDay++;
          state.period = state.answer = 0;
          save('新的一天，来到' + seasons[state.term]);
          redraw();
          jump('desk');
          read('早上好，记得拿书包。');
        },
        'primary wide',
      );
    btn('看四季', preview);
    btn('回广场', () => jump('campus'));
    btn('回到游戏', close);
  }
  let previewing = -1;
  function preview() {
    page('四季观察', '选一个季节去校园看看。只改变风景，不会跳过课程。');
    seasons.forEach((name, i) =>
      btn(name, () => {
        previewing = i;
        jump('campus');
      }),
    );
    btn('恢复当天', () => {
      previewing = -1;
      close();
    });
  }
  trigger.onclick = () => {
    if (previewing >= 0) {
      previewing = -1;
      close();
      return;
    }
    schedule();
  };
  let wasActive = false;
  return {
    schedule,
    get hour() {
      if (!active) return null;
      if (raising) return 8;
      if (morning() && state.bag !== 'lesson') return 7.9;
      return [8.5, 10, 16][state.period];
    },
    get raising() {
      return raising > 0;
    },
    get lesson() {
      return active ? subject()?.[0] || '' : null;
    },
    get inClassroom() {
      const p = girl.position;
      return (
        active &&
        previewing < 0 &&
        (here('lesson') || (p.y < 1 && p.z < -18 && p.z > -41 && Math.abs(p.x) < 17))
      );
    },
    get season() {
      return active ? (previewing < 0 ? state.term : previewing) : 2;
    },
    tick(enabled: boolean, hide: boolean, dt: number) {
      active = enabled;
      if (!enabled || hide || !here('assembly')) raising = 0;
      if (raising) {
        raising += dt;
        if (raising >= 7) {
          raising = 0;
          state.assemblyDay = state.schoolDay;
          save('08:00 · 参加升旗仪式');
          read('礼毕。回教室上课啦！');
        }
      }
      assembly.visible = raising > 0;
      flag.position.y = enabled && morning() ? 1.55 + 6.27 * Math.min(raising / 6, 1) : 7.82;
      trigger.disabled = raising > 0;
      trigger.hidden = !enabled || hide;
      if (wasActive !== enabled) {
        wasActive = enabled;
        positionBag();
      }
      receptionist.visible =
        enabled && state.period < 2 && girl.position.distanceToSquared(receptionist.position) < 32 * 32;
      classroom.visible = enabled && Math.abs(girl.position.y - 7) < 2 && Math.abs(girl.position.z + 30) < 25;
      if (!enabled) {
        previewing = -1;
        return;
      }
      teacher.visible = state.period < 2;
      if (classroom.visible) {
        time += dt;
        teacher.userData.armR.rotation.z = 1.45 + Math.sin(time * 2) * 0.26;
        teacher.userData.head.rotation.y = 0.28 * Math.sin(time);
      }
      const action =
        state.bag === 'desk'
          ? here('desk')
            ? state.period === 2
              ? '睡一觉'
              : '拿书包'
            : '回家取包'
          : state.bag === 'lesson'
            ? here('lesson')
              ? state.period === 2
                ? '拿书包'
                : '上' + subject()[0]
              : '回教室'
            : state.period === 2
              ? '放学啦'
              : here('lesson')
                ? '放下书包'
                : here('desk')
                  ? '放书包'
                  : '去上课';
      const label = raising
        ? '08:00 · 升旗中'
        : morning() && action === '去上课'
          ? seasons[state.term] + ' · 升旗 / 上课'
          : previewing >= 0
            ? seasons[previewing] + ' · 结束预览'
            : seasons[state.term] + ' · ' + action;
      if (old !== label) {
        trigger.textContent = old = label;
      }
    },
  };
}
