import type {HomeLayout} from '../world/companionRoute';
import { shopLife } from './shops';
import { schoolday } from './schoolday';
import { clubhouse, pals, type Piece } from '../world/club';
import { activities, restoreLayouts } from './clubhouse';
import * as T from 'three';
import { chapters, palette, tops, skirts, notes, frequencies, recipes, order } from './adventures';
import { companion, clothes, keepsakes } from '../world/fox';
import { visits } from '../world/architecture';
import './storybook.css';
const key = 'orchard-book-v1';
const initial = {
  assemblyDay: 0,
  term: 0,
  period: 0,
  schoolDay: 1,
  answer: 0,
  bag: 'carry',
  lamps: false,
  stage: 0,
  layouts: [] as Piece[][],
  layout: 0,
  friends: [0, 0, 0],
  curtain: 0,
  cover: 0,
  top: 0,
  skirt: 0,
  voice: true,
  pet: true,
  minutes: 20,
  log: [] as string[],
  art: '',
};
function load() {
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null');
    if (!data) return { ...initial };
    for (const name of ['stage', 'top', 'skirt', 'minutes'])
      if (!Number.isInteger(data[name])) return { ...initial };
    if (
      data.stage < 0 ||
      data.stage > 8 ||
      !tops[data.top] ||
      !skirts[data.skirt] ||
      typeof data.art !== 'string' ||
      !Array.isArray(data.log)
    )
      return { ...initial };
    return { ...initial, ...data } as typeof initial;
  } catch {
    return { ...initial };
  }
}
export function storybook(
  scene: T.Scene,
  girl: T.Group,
  layout:()=>HomeLayout,
  tour: { move: (key: string) => void; open: boolean; blocked: () => boolean },
) {
  const state = load(),
    club = clubhouse(scene, girl),
    pet = companion(scene, girl,layout),
    rewards = keepsakes(scene, palette),
    dress = clothes(girl);
  state.layouts = restoreLayouts(state.layouts);
  if (![0, 1, 2].includes(state.layout)) state.layout = 0;
  state.friends = pals.map((_, i) => {
    const n = state.friends?.[i];
    return Number.isSafeInteger(n) && n >= 0 ? n : 0;
  });
  function furnish(pieces: Piece[]) {
    club.arrange(pieces);
    club.light(state.lamps);
    if (club.inRoom()) girl.position.z = 214.43;
  }
  furnish(state.layouts[state.layout]);
  const bar = document.createElement('div'),
    start = document.createElement('button'),
    book = document.createElement('dialog');
  bar.id = 'foxbar';
  start.id = 'foxstart';
  start.textContent = '🦊 狐狐冒险';
  book.id = 'foxbook';
  bar.innerHTML = '<button>🦊 小手帐</button><button id="foxgo"></button>';
  document.body.append(start, bar, book);
  const palBtn = document.createElement('button');
  palBtn.id = 'foxpal';
  bar.append(palBtn);
  const go = bar.querySelector<HTMLButtonElement>('#foxgo')!;
  let active = new URLSearchParams(location.search).get('kids') === '1',
    saved = true;
  let timer = 0,
    elapsed = 0,
    stamp = performance.now(),
    pending = false;
  let audio: AudioContext | undefined;
  let selected = -1;
  function sound(i: number) {
    try {
      audio ??= new AudioContext();
      void audio.resume();
      const osc = audio.createOscillator(),
        gain = audio.createGain();
      osc.frequency.value = frequencies[i];
      const t = audio.currentTime;
      gain.gain.setValueAtTime(0.095, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      osc.connect(gain).connect(audio.destination);
      osc.start();
      osc.stop(t + 0.5);
    } catch {}
  }
  function read(line: string, force = false) {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    if ((state.voice || force) && line) {
      const u = new SpeechSynthesisUtterance(line);
      u.lang = 'zh-CN';
      u.rate = 0.86;
      speechSynthesis.speak(u);
    }
  }
  function save(entry = '') {
    if (entry) state.log.unshift(new Date().toLocaleDateString('zh-CN') + '　' + entry);
    state.log = state.log.slice(0, 60);
    try {
      localStorage.setItem(key, JSON.stringify(state));
      saved = true;
    } catch {
      saved = false;
    }
  }
  const frame = scene.getObjectByName('little-artist') as T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  let personal: T.Texture | undefined;
  function exhibit() {
    if (!frame || !state.art.startsWith('data:image/png;base64,')) return;
    const src = state.art;
    new T.TextureLoader().load(src, (texture) => {
      if (state.art !== src) {
        texture.dispose();
        return;
      }
      personal?.dispose();
      personal = texture;
      texture.colorSpace = T.SRGBColorSpace;
      rewards.picture(texture);
      frame.material.map = texture;
      frame.material.needsUpdate = true;
    });
  }
  exhibit();
  const curtains = ['#86a39b', '#f2b1bc', '#9fb7ea', '#e7c99a', '#b9a6ce'];
  const blankets = ['#ffffff', '#ff99bc', '#85eac4', '#9bcaff', '#ffcc66'];
  function sync() {
    rewards.update(state.stage, active);
    rewards.decorate(curtains[state.curtain] || curtains[0], blankets[state.cover] || blankets[0]);
    document.body.classList.toggle('kids', active);
    if (active) document.body.classList.add('exploring');
    dress(tops[state.top], skirts[state.skirt]);
    start.hidden = active;
    bar.hidden = !active;
  }
  function close() {
    clearTimeout(timer);
    read('');
    book.close();
  }
  book.oncancel = () => {
    clearTimeout(timer);
    read('');
  };
  window.addEventListener(
    'keydown',
    (e) => {
      if (book.open) e.stopImmediatePropagation();
    },
    true,
  );
  function btn(
    label: string,
    click: () => void,
    cls = '',
    parent: HTMLElement = book.querySelector('section')!,
  ) {
    const button = document.createElement('button');
    button.textContent = label;
    button.className = cls;
    button.onclick = click;
    parent.append(button);
    return button;
  }
  function page(title: string, msg: string, say = true) {
    clearTimeout(timer);
    if (document.pointerLockElement) document.exitPointerLock();
    girl.userData.path = null;
    girl.userData.tapArrive = false;
    book.innerHTML = '<header><h2></h2></header><p></p><section></section>';
    const header = book.querySelector('header')!;
    book.querySelector('h2')!.textContent = title;
    const p = book.querySelector('p')!;
    p.textContent = msg;
    p.hidden = !msg;
    const listen = btn('🔊', () => read(title + '。' + p.textContent, true), '', header);
    listen.setAttribute('aria-label', '念给我听');
    if (!('speechSynthesis' in window)) listen.hidden = true;
    btn('手帐', menu, '', header).hidden = title === '狐狐的彩虹手帐';
    btn('×', close, '', header).setAttribute('aria-label', '关闭');
    if (!saved) {
      const warn = document.createElement('small');
      warn.textContent = '设备空间不足或无法存档，进度只在本次有效。';
      header.after(warn);
    }
    if (!book.open) book.showModal();
    book.scrollTop = 0;
    if (say) read(msg);
    else read('');
    return book.querySelector('section')!;
  }
  function jump(place: string) {
    close();
    tour.move(place);
    document.body.classList.add('exploring');
  }
  function near(i: number) {
    const [, x, z, , y = 0] = visits[chapters[i][0]],
      p = girl.position;
    return Math.abs(p.y - y) < 1.5 && Math.hypot(p.x - x, p.z - z) < 6;
  }
  function locate(i: number) {
    selected = i;
    if (near(i)) {
      play(i);
      if (i !== 7) {
        const intro = document.createElement('div');
        intro.className = 'storyline';
        intro.textContent = chapters[i][3];
        const tip = book.querySelector('p')!;
        tip.before(intro);
        read(intro.textContent + tip.textContent);
      }
    } else {
      jump(chapters[i][0]);
      read('到了，点左上角的' + chapters[i][2] + '，我们一起玩吧。');
    }
  }
  const shops = shopLife(scene,girl,{page,btn,save,close,sound});
  const school = schoolday(scene, girl, state, { page, btn, read, save, sound, jump, close });
  const clubUI = activities(state, {
    page,
    btn,
    save,
    read,
    sound,
    jump,
    arrange: furnish,
    cheer: club.cheer,
    close,
  });
  function lounge() {
    const items = new Set(state.layouts[state.layout].map((item) => item.id));
    page('狐狐小屋', '摆好家具就能在这里玩。');
    btn('🏡 摆家具', clubUI.design, 'primary');
    if (items.has(8)) btn('🎹 弹钢琴', () => music(true));
    if (items.has(1)) btn('📚 故事书', shelf);
    if (items.has(4))
      btn(state.lamps ? '💡 关灯' : '💡 开灯', () => {
        state.lamps = !state.lamps;
        club.light(state.lamps);
        save();
        close();
      });
    if (items.has(5))
      btn('🧸 小熊来信', () => {
        page(
          '小熊写给你的信',
          [
            '今天我坐在窗边，数了七片金黄的叶子。你猜第八片落在哪里？在狐狐的尾巴上！',
            '昨晚我和月亮捉迷藏。它每次都躲在云朵里，我每次都假装找不到。',
            '谢谢你给我安排了一个家。今天想换个方向，看看窗外的小鸟。',
          ][state.log.length % 3],
        );
        btn('换个位置', clubUI.design, 'wide');
      });
    if (items.has(6)) btn('🧁 点心会', () => clubUI.meet(0));
    if (items.has(7)) btn('🌷 花艺课', () => clubUI.meet(1));
    btn('🦊 陪狐狐', care);
    btn('💌 找朋友', clubUI.friends);
  }
  let nearby = -1;
  palBtn.onclick = () => (club.inRoom() ? lounge() : nearby < 0 ? clubUI.friends() : clubUI.meet(nearby));
  function menu() {
    const i = Math.min(state.stage, 7),
      [place, icon, title, line] = chapters[i];
    const done = state.stage === 8;
    const wrap = page('狐狐的彩虹手帐', '', false);
    wrap.className = 'homegrid';
    btn('好友', clubUI.friends, '', book.querySelector('header')!);
    const summary = document.createElement('article');
    summary.className = 'wide';
    summary.innerHTML = '<small></small><div class="dots"></div><p></p>';
    summary.querySelector('small')!.textContent = done
      ? '🌈 彩虹收藏齐了'
      : '第 ' + (i + 1) + ' 章　' + title + '　·　' + visits[place][0];
    for (const [j, c] of palette.entries()) {
      const dot = document.createElement('i');
      dot.style.background = state.stage > j + 1 ? c : '#ede7da';
      summary.querySelector('.dots')!.append(dot);
    }
    summary.querySelector('p')!.textContent = done ? '美术馆正中央，挂着你亲手画的作品。' : line;
    wrap.append(summary);
    btn(
      done ? '🖼 看我的画' : icon + (near(i) ? ' 开始玩' : ' 去' + visits[place][0]),
      () => (done ? jump('gallery') : locate(i)),
      'primary wide',
    );
    btn('🦊 陪狐狐', care);
    btn('👗 换装', wardrobe);
    btn('🎨 画画', () => draw(false));
    btn('📖 故事', shelf);
    btn('💌 日记', diary);
    btn('☀️ 休息', settings);
    btn('🏠 回家', () => jump('living'));
    btn('🏫 回学校', () => jump('campus'));
    btn('🗺 西安高新一小', () => location.assign('?kids=1&visit=gaoxin'));
    btn('🛏 布置房间', room);
    book.querySelector('header button')!.addEventListener('click', () => read(summary.innerText, true));
    read(done ? '去美术馆看看你的画吧。' : line);
  }
  function shelf() {
    page('消失的彩虹', '点亮的故事可以再玩一次。');
    chapters.forEach(([, icon, title], i) => {
      btn(icon + ' ' + title, () => locate(i)).disabled = i > state.stage;
    });
    btn('🎹 自由弹琴', () => music(true));
  }
  function diary() {
    const wrap = page(
      '我的小日记',
      state.log.length ? '每一次发现都值得记下来。' : '摸摸小狐狸，写下第一件开心的事。',
    );
    for (const line of state.log) {
      const row = document.createElement('article');
      row.className = 'wide';
      row.textContent = line;
      wrap.append(row);
    }
  }
  function settings() {
    page('休息提醒', '只计算游戏在前台的时间。提醒可以关掉，画作和日记只保存在此浏览器。', false);
    for (const n of [10, 20, 30, 0])
      btn(
        n ? n + ' 分钟' : '不提醒',
        () => {
          state.minutes = n;
          elapsed = 0;
          pending = false;
          save();
          settings();
        },
        state.minutes === n ? 'chosen' : '',
      );
    btn(state.voice ? '🔊 自动读故事' : '🔇 手动朗读', () => {
      state.voice = !state.voice;
      save();
      read('');
      settings();
    });
    btn('返回原模式', () => {
      active = false;
      const url = new URL(location.href);
      url.searchParams.delete('kids');
      history.replaceState(null, '', url);
      close();
      selected = -1;
      sync();
      tour.move('campus');
    });
  }
  function care() {
    page('狐狐的小窝', '和我一起玩吧！');
    for (const [label, line] of [
      ['🍎 喂苹果', '狐狐吃得只剩下苹果核，想把种子送给你。'],
      ['🫧 洗泡泡澡', '狐狐抖了抖尾巴，泡泡飞到了你的鼻尖上。'],
      ['💕 摸摸头', '狐狐把脑袋靠在了你的手心里。'],
    ]) {
      btn(label, () => {
        club.cheer();
        pet.cheer();
        state.pet = true;
        save('和狐狐一起' + label);
        sound(4);
        close();
        read(line);
      });
    }
    btn(
      state.pet ? '让狐狐休息' : '叫狐狐回来',
      () => {
        state.pet = !state.pet;
        save();
        close();
      },
      'wide',
    );
  }
  function room() {
    const wrap = page(
      '我的房间',
      '挑一挑窗帘和床毯的颜色。' + (state.stage >= 4 ? '你的向日葵已经开在书桌上啦。' : ''),
    );
    for (const name of ['curtain', 'cover'] as const) {
      const row = document.createElement('div');
      row.className = 'wide swatches';
      wrap.append(row);
      row.textContent = name === 'curtain' ? '窗帘' : '床毯';
      (name === 'curtain' ? curtains : blankets).forEach((c, i) => {
        const b = btn(
          state[name] === i ? '✓' : '',
          () => {
            state[name] = i;
            sync();
            save();
            room();
          },
          '',
          row,
        );
        b.style.background = c;
        b.setAttribute('aria-label', row.firstChild!.textContent + (i + 1));
      });
    }
    btn('🛏 去卧室', () => jump('home'));
    btn('🌻 看书桌', () => jump('desk'));
    btn('🏡 摆家具', clubUI.design, 'primary');
  }
  function wardrobe() {
    const wrap = page('我的衣柜', '选一件上衣，再搭一条裙子。到室外就能看见新衣服。', false);
    for (const name of ['top', 'skirt'] as const) {
      const row = document.createElement('div');
      row.className = 'wide swatches';
      wrap.append(row);
      row.textContent = name === 'top' ? '上衣' : '裙子';
      (name === 'top' ? tops : skirts).forEach((c, i) => {
        const b = btn(
          state[name] === i ? '✓' : '',
          () => {
            state[name] = i;
            sync();
            save();
            wardrobe();
          },
          '',
          row,
        );
        b.style.background = c;
        b.style.color = 'white';
        b.setAttribute('aria-label', row.firstChild!.textContent + (i + 1));
      });
    }
    btn('穿好啦，去花园', () => jump('garden'), 'wide primary');
  }
  function finish(i: number) {
    if (i === state.stage) {
      state.stage++;
      rewards.update(state.stage, active);
      save('完成了《' + chapters[i][2] + '》');
    }
    if (selected === i) selected = -1;
    club.cheer();
    pet.cheer();
    sound(i);
    page(
      i === 0 ? '🦊 交到新朋友了' : i === 7 ? '🌈 彩虹回来了' : '✨ 找到第 ' + i + ' 种颜色',
      chapters[i][4],
    );
    btn(
      i === 7 ? '去美术馆' : i + 1 === state.stage ? '下一章 · ' + chapters[i + 1][2] : '回到手帐',
      () => (i === 7 ? jump('gallery') : i + 1 === state.stage ? locate(i + 1) : menu()),
      'primary wide',
    );
    if (i === 7) btn('🌈 去学校看彩虹', () => jump('campus'), 'wide');
    if (i === 3) btn('🌻 去书桌看花', () => jump('desk'), 'wide');
    btn('再玩一次', () => play(i), 'wide');
  }
  function play(i: number) {
    if (i === 7) return draw(true);
    if (i === 6) return music(false);
    if (i === 5) return pairs();
    const [, icon, title] = chapters[i];
    if (i === 1) {
      const wrap = page(icon + title, '帮果果找出三个红苹果。');
      let count = 0;
      for (const item of shuffle(['🍎', '🍊', '🍏', '🍎', '🍅', '🍎'])) {
        const b = btn(
          item,
          () => {
            if (item !== '🍎') {
              read('再找找，红苹果有一片小叶子。');
              return;
            }
            b.disabled = true;
            b.textContent = '✓';
            sound(count++);
            if (count === 3) finish(1);
            else hint('找到 ' + count + ' 个啦，再找 ' + (3 - count) + ' 个。');
          },
          'card',
          wrap,
        );
      }
      return;
    }
    const [items, tips] = recipes[i],
      steps = order[i];
    let pos = 0;
    const instruction = () =>
      i === 4
        ? '鱼戏莲叶间。点一点，把诗句排好。　' +
          steps
            .slice(0, pos)
            .map((n) => items[n])
            .join('')
        : tips[pos];
    page(icon + title, instruction());
    for (const n of shuffle(items.map((_, n) => n))) {
      const b = btn(
        items[n],
        () => {
          if (n !== steps[pos]) {
            hint('试试「' + items[steps[pos]] + '」吧。');
            return;
          }
          b.disabled = true;
          sound(pos);
          pos++;
          if (pos === steps.length) finish(i);
          else hint(instruction());
        },
        i === 4 ? 'card' : '',
      );
    }
  }
  function hint(line: string) {
    book.querySelector('p')!.textContent = line;
    read(line);
  }
  function shuffle<T>(a: T[]) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function pairs() {
    page('河边找朋友', '点开两张卡片，找出三对相同的小伙伴。');
    let first: HTMLButtonElement | null = null,
      wait = false,
      count = 0;
    for (const id of shuffle(['🐟', '🐠', '🐚', '🐟', '🐠', '🐚'])) {
      const b = btn(
        '🌊',
        () => {
          if (wait || b === first) return;
          b.textContent = id;
          if (!first) {
            first = b;
            return;
          }
          const a = first;
          first = null;
          if (a.textContent === id) {
            a.disabled = b.disabled = true;
            sound(++count);
            if (count === 3) finish(5);
          } else {
            wait = true;
            timer = window.setTimeout(() => {
              a.textContent = b.textContent = '🌊';
              wait = false;
            }, 950);
          }
        },
        'card',
      );
    }
  }
  function music(free: boolean) {
    const tune = [0, 2, 4, 4, 2, 0];
    let pos = 0;
    const wrap = page(
      '木桥音乐会',
      free ? '点琴键，弹一首你自己的曲子。' : '跟着金色琴键弹一弹。哆，咪，嗦，嗦，咪，哆。',
    );
    const keys = document.createElement('div');
    keys.className = 'wide piano';
    wrap.append(keys);
    const list = notes.map((note, n) =>
      btn(
        note,
        () => {
          sound(n);
          if (free || n !== tune[pos]) return;
          list[n].className = '';
          if (++pos === tune.length) {
            finish(6);
            return;
          }
          list[tune[pos]].className = 'chosen';
          book.querySelector('p')!.textContent = tune.map((k, j) => (j < pos ? '✓' : notes[k])).join('　');
        },
        !free && n === 0 ? 'chosen' : '',
        keys,
      ),
    );
  }
  function draw(chapter: boolean) {
    const wrap = page('我的小画室', '', false);
    const art = document.createElement('div'),
      row = document.createElement('div'),
      canvas = document.createElement('canvas');
    art.className = 'wide art';
    row.className = 'swatches';
    art.append(canvas, row);
    wrap.append(art);
    canvas.width = 640;
    canvas.height = 480;
    const c = canvas.getContext('2d')!;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    let color = palette[0],
      pointer = -1,
      marks = 0;
    const history: ImageData[] = [];
    function clear() {
      c.fillStyle = '#fff';
      c.fillRect(0, 0, 640, 480);
      marks = 0;
      history.length = 0;
    }
    clear();
    function point(e: PointerEvent) {
      const r = canvas.getBoundingClientRect();
      return [((e.clientX - r.left) * 640) / r.width, ((e.clientY - r.top) * 480) / r.height] as const;
    }
    canvas.onpointerdown = (e) => {
      if (pointer !== -1) return;
      pointer = e.pointerId;
      canvas.setPointerCapture(pointer);
      if (history.length >= 10) history.shift();
      history.push(c.getImageData(0, 0, 640, 480));
      marks++;
      const [x, y] = point(e);
      c.strokeStyle = color;
      c.lineWidth = color === '#ffffff' ? 38 : 12;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 0.01, y);
      c.stroke();
    };
    canvas.onpointermove = (e) => {
      if (e.pointerId === pointer) {
        c.lineTo(...point(e));
        c.stroke();
      }
    };
    canvas.onlostpointercapture = (e) => {
      if (pointer === e.pointerId) pointer = -1;
    };
    [...palette, '#253440', '#ffffff'].forEach((col, n) => {
      const b = btn(
        n === 8 ? '擦' : '',
        () => {
          color = col;
          row.querySelector('.chosen')?.classList.remove('chosen');
          b.classList.add('chosen');
        },
        n === 0 ? 'chosen' : '',
        row,
      );
      b.setAttribute('aria-label', ['红', '橙', '黄', '绿', '蓝', '靛', '紫', '黑', '橡皮'][n]);
      b.style.background = col;
    });
    btn(
      '撤销',
      () => {
        const prev = history.pop();
        if (prev) {
          c.putImageData(prev, 0, 0);
          marks--;
        }
      },
      '',
      row,
    );
    btn('重画', clear, '', row);
    const submit = btn(
      '挂到美术馆',
      () => {
        if (!marks || !c.getImageData(0, 0, 640, 480).data.some((v) => v < 240)) {
          submit.textContent = '先画几笔吧';
          read(submit.textContent);
          return;
        }
        state.art = canvas.toDataURL();
        exhibit();
        save('在东街美术馆展出了新画。');
        if (chapter || state.stage === 7) finish(7);
        else if (saved) jump('gallery');
        else {
          page('本次展出', '暂时不能保存到设备。');
          btn('去看画', () => jump('gallery'));
        }
      },
      'primary',
      row,
    );
    read((chapter ? chapters[7][3] : '') + '选一种颜色，画一幅画。点击挂到美术馆，可以替换上一幅画。');
  }
  start.onclick = () => {
    if (tour.blocked()) return;
    active = true;
    const url = new URL(location.href);
    url.searchParams.set('kids', '1');
    history.replaceState(null, '', url);
    sync();
    menu();
  };
  bar.querySelector('button')!.onclick = menu;
  go.onclick = () => {
    const i = selected >= 0 ? selected : state.stage;
    if (i === 8) jump('gallery');
    else locate(i);
  };
  sync();
  school.tick(active, false, 0);
  document.addEventListener('visibilitychange', () => {
    stamp = performance.now();
    if (document.hidden) read('');
  });
  let stalled = 0,
    last = new T.Vector3();
  return {
    get lesson(){return school.lesson},
    get hour(){return school.hour},
    get raising(){return school.raising},
    shops,
    classMenu: school.schedule,
    get inClassroom() {
      return school.inClassroom && !tour.blocked() && !tour.open && !book.open;
    },
    get season() {
      return school.season;
    },
    get open() {
      return book.open;
    },
    get active() {
      return active;
    },
    tick(dt: number, yaw: number) {
      const now = performance.now();
      if (active && !document.hidden && state.minutes) {
        elapsed += Math.min(now - stamp, 2000);
        if (elapsed >= state.minutes * 60000) pending = true;
      }
      stamp = now;
      const hide = tour.open || tour.blocked();
      shops.tick();
      school.tick(active, hide, dt);
      start.hidden = hide || active;
      bar.hidden = hide || !active;
      if (!book.open) {
        nearby = club.tick(active, dt);
        clubUI.setNearby(nearby);
        const label = club.inRoom()
          ? '🏡 小屋'
          : nearby < 0
            ? '💌 好友'
            : pals[nearby].icon + ' ' + pals[nearby].name;
        if (palBtn.textContent !== label) palBtn.textContent = label;
      }
      if (!active) {
        pet.fox.visible = false;
        return;
      }
      if (pending && !hide && !book.open) {
        pending = false;
        elapsed = 0;
        page('小狐狸伸了个懒腰', '一起休息一下吧。放下屏幕，看看窗外，再喝一口水。');
        btn('休息好了', close, 'primary wide');
      }
      const i = selected >= 0 ? selected : state.stage;
      const title =
        i === 8
          ? '🖼 看画'
          : near(i)
            ? chapters[i][1] + ' ' + chapters[i][2]
            : '去' + visits[chapters[i][0]][0] + ' →';
      if (go.textContent !== title) go.textContent = title;
      if (book.open) return;
      pet.tick(dt, state.pet, yaw, club.inRoom());
      if (girl.userData.path && girl.userData.tapArrive && girl.position.distanceToSquared(last) < 0.00001) {
        stalled += dt;
        if (stalled > 0.65) {
          girl.userData.path = null;
          girl.userData.tapArrive = false;
          read('前面有东西挡住了，点一下旁边的地面吧。');
        }
      } else stalled = 0;
      last.copy(girl.position);
    },
  };
}
