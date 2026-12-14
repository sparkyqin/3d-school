import { catalogue, isAisle, pals, starter, type Piece } from '../world/club';
import { notes } from './adventures';
import { visits } from '../world/architecture';

export function restoreLayouts(source: unknown): Piece[][] {
  return [0, 1, 2].map((index) => {
    const layout = Array.isArray(source) && source[index];
    if (!Array.isArray(layout)) return index === 0 ? starter.map((p) => ({ ...p })) : [];
    const used = new Set<number>();
    return layout.filter((item) => {
      if (
        !item ||
        ![item.slot, item.turn, item.id].every(Number.isInteger) ||
        item.slot < 0 ||
        item.slot >= 18 ||
        isAisle(item.slot) ||
        used.has(item.slot) ||
        !catalogue[item.id] ||
        item.turn < 0 ||
        item.turn > 3
      )
        return false;
      used.add(item.slot);
      return true;
    });
  });
}
type UI = {
  page: (title: string, msg: string, say?: boolean) => HTMLElement;
  btn: (label: string, action: () => void, css?: string, parent?: HTMLElement) => HTMLButtonElement;
  save: (line?: string) => void;
  read: (line: string) => void;
  sound: (note: number) => void;
  jump: (place: string) => void;
  close: () => void;
  arrange: (items: Piece[]) => void;
  cheer: () => void;
};
export function activities(state: { layouts: Piece[][]; layout: number; friends: number[] }, ui: UI) {
  const { page, btn, save, read, sound, jump, arrange, cheer } = ui;
  const layout = () => state.layouts[state.layout];
  let undo: Piece[][] = [];
  function design() {
    const wrap = page('狐狐小屋', '', false);
    wrap.className = 'club-editor';
    const plan = document.createElement('div'),
      tools = document.createElement('div'),
      hint = document.createElement('div');
    plan.className = 'club-floor';
    tools.className = 'club-tools';
    hint.className = 'club-tip';
    wrap.append(plan, tools, hint);
    let selected = -1,
      kind = -1;
    function say(text: string) {
      hint.textContent = text;
      read(text);
    }
    function commit(next: Piece[]) {
      undo.push(layout());
      if (undo.length > 30) undo.shift();
      state.layouts[state.layout] = next;
      arrange(next);
      save();
      sound(2);
    }
    function at(slot: number) {
      return layout().find((p) => p.slot === slot);
    }
    function move(target: number) {
      if (isAisle(target)) {
        say('给大家留条小路吧。');
        return;
      }
      if (at(target)) {
        kind = -1;
        selected = target;
        render();
        return;
      }
      if (kind >= 0) {
        commit([...layout(), { slot: target, id: kind, turn: target < 6 ? 0 : 2 }]);
        selected = target;
        kind = -1;
      } else if (selected >= 0) {
        commit(layout().map((p) => (p.slot === selected ? { ...p, slot: target } : p)));
        selected = target;
      } else {
        say('先选一件家具，再点空格。');
        return;
      }
      render();
    }
    function render() {
      plan.replaceChildren();
      tools.replaceChildren();
      const item = at(selected);
      hint.textContent = item
        ? catalogue[item.id] + '　点空格移动，箭头是朝向。'
        : kind >= 0
          ? catalogue[kind] + '　点空格摆放。'
          : '选一件家具，再点空格。也可以拖动已摆好的家具。';
      for (let slot = 0; slot < 18; slot++) {
        if (isAisle(slot)) {
          if (slot === 6) {
            const way = document.createElement('small');
            way.textContent = '窗边小路　　　　　　　　　入口 ←';
            plan.append(way);
          }
          continue;
        }
        const piece = at(slot);
        const b = btn(
          piece ? catalogue[piece.id].split(' ')[0] + ['↓', '→', '↑', '←'][piece.turn] : '＋',
          () => move(slot),
          selected === slot ? 'chosen' : '',
          plan,
        );
        b.dataset.slot = String(slot);
        b.setAttribute('aria-label', (piece ? catalogue[piece.id] : '空格') + (slot + 1));
        if (piece) {
          let sx = 0,
            sy = 0;
          b.onpointerdown = (e) => {
            sx = e.clientX;
            sy = e.clientY;
            b.setPointerCapture(e.pointerId);
          };
          b.onpointerup = (e) => {
            if (Math.hypot(e.clientX - sx, e.clientY - sy) < 8) return;
            const t = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement;
            const dst = Number(t?.dataset.slot);
            if (!Number.isInteger(dst) || at(dst)) {
              say('拖到空格就能移动。');
              return;
            }
            selected = slot;
            kind = -1;
            move(dst);
          };
        }
      }
      catalogue.forEach((label, id) => {
        const locked = id > 5 && !state.friends[id - 6];
        const b = btn(
          locked ? '🔒 ' + pals[id - 6].name : label,
          () => {
            if (locked) {
              meet(id - 6);
              return;
            }
            kind = id;
            selected = -1;
            render();
          },
          kind === id ? 'chosen' : '',
          tools,
        );
        b.dataset.kind = String(id);
      });
      btn(
        '↻ 转向',
        () => {
          commit(layout().map((p) => (p === item ? { ...p, turn: (p.turn + 1) % 4 } : p)));
          render();
        },
        '',
        tools,
      ).disabled = !item;
      btn(
        '收起',
        () => {
          commit(layout().filter((p) => p !== item));
          selected = -1;
          render();
        },
        '',
        tools,
      ).disabled = !item;
      btn(
        '撤销',
        () => {
          state.layouts[state.layout] = undo.pop()!;
          arrange(layout());
          save();
          selected = -1;
          kind = -1;
          render();
        },
        '',
        tools,
      ).disabled = !undo.length;
    }
    render();
    const actions = document.createElement('div');
    actions.className = 'club-actions';
    wrap.append(actions);
    for (let n = 0; n < 3; n++)
      btn(
        '方案 ' + (n + 1),
        () => {
          state.layout = n;
          undo = [];
          arrange(layout());
          save();
          design();
        },
        state.layout === n ? 'chosen' : '',
        actions,
      );
    btn('进小屋 →', () => jump('club'), 'primary', actions);
  }
  let nearby = -1;
  function friends() {
    page('好朋友的邀请', '去找朋友，完成小委托。每人第一次都会送你一件家具。');
    pals.forEach((p, i) =>
      btn(
        p.icon +
          ' ' +
          p.name +
          ' · ' +
          p.job +
          '　' +
          (state.friends[i] ? '♥ ' + state.friends[i] : '初次见面'),
        () => meet(i),
        'wide',
      ),
    );
    btn('🏡 布置狐狐小屋', design, 'primary wide');
  }
  function meet(i: number) {
    const p = pals[i],
      count = state.friends[i];
    const intro = [
      ['果果的生日快到了，一起给同学们分蛋糕吧。', '请帮我准备下午茶。', '我们今天在校园办野餐会！'],
      ['想给老师送一束花，你愿意帮忙吗？', '我想给奶奶送花。', '帮我装饰花园里的长椅吧。'],
      ['桥下的回声很好听，来跟我弹一小段。', '我们来排练二重奏。', '今天你来当领奏！'],
    ][i][count % 3];
    page(p.icon + ' ' + p.name, count ? p.thanks + ' ' + intro : intro);
    if (nearby === i) btn('一起玩', () => job(i), 'primary wide');
    else
      btn(
        '去' + visits[p.place][0] + '找' + p.name,
        () => {
          jump(p.place);
          read('看到' + p.name + '了吗？点一下上面的名字，一起玩。');
        },
        'primary wide',
      );
    btn('查看其他邀请', friends, 'wide');
  }
  function complete(i: number) {
    const p = pals[i],
      first = !state.friends[i];
    state.friends[i]++;
    save(
      '和' +
        p.name +
        '一起当' +
        p.job +
        (first ? '，收到' + catalogue[6 + i] : '，第' + state.friends[i] + '次合作'),
    );
    sound(7);
    cheer();
    page(
      '♥ ' + p.name + '　' + state.friends[i] + ' 次合作',
      first
        ? [
            '大家都分到了！这个蛋糕台送给你。',
            '这束花真好看！送你一个小花篮。',
            '合奏成功！你可以把小钢琴带回家啦。',
          ][i]
        : '谢谢你又来陪我！我们已经一起玩了' + state.friends[i] + '次。',
    );
    btn('🏡 去摆家具', design, 'primary');
    btn('挥挥手', ui.close);
    btn('再玩一次', () => job(i));
  }
  function job(i: number) {
    const round = state.friends[i] % 3;
    if (i === 0) {
      const target = [4, 6, 8][round],
        plates = [0, 0];
      const wrap = page('🧁 分一分', target + ' 块蛋糕，分给两位朋友。每人一样多。');
      const tray = document.createElement('article');
      tray.className = 'wide';
      wrap.append(tray);
      const refresh = () => (tray.textContent = '托盘　' + '🧁'.repeat(target - plates[0] - plates[1]));
      refresh();
      const buttons = ['小雨', '安安'].map((name, j) =>
        btn(name + '　＋', () => {
          if (plates[0] + plates[1] >= target) return;
          plates[j]++;
          refresh();
          sound(2 + j);
          buttons[j].textContent = name + '　' + plates[j] + ' 块';
          if (plates[0] + plates[1] === target) {
            if (plates[0] === plates[1]) complete(i);
            else {
              tray.textContent = '两边不一样多，点「重新分」再试试。';
              read(tray.textContent);
            }
          }
        }),
      );
      btn('重新分', () => job(i));
      return;
    }
    if (i === 1) {
      const flowers = ['🌷', '🌻', '🌼'],
        recipe = [
          [0, 1, 0, 1],
          [2, 0, 1, 2, 0, 1],
          [1, 1, 2, 1, 1, 2],
        ][round];
      const wrap = page('🌷 配一束花', '照着花卡，从左到右把花放进篮子里。');
      const card = document.createElement('article');
      card.className = 'wide card';
      wrap.append(card);
      let pos = 0;
      const refresh = () => (card.textContent = recipe.map((f, j) => (j < pos ? '✓' : flowers[f])).join(' '));
      refresh();
      flowers.forEach((f, n) =>
        btn(
          f,
          () => {
            if (n !== recipe[pos]) {
              read('看看第' + (pos + 1) + '朵花。');
              return;
            }
            sound(pos++);
            refresh();
            if (pos === recipe.length) complete(i);
          },
          'card',
        ),
      );
      return;
    }
    const tune = [
      [0, 1, 2, 0],
      [2, 1, 0, 1, 2],
      [0, 2, 4, 2, 1, 0],
    ][round];
    const wrap = page('🎵 回声合奏', '记住这一小段。可以随时再看一眼。');
    const sheet = document.createElement('article');
    sheet.className = 'wide';
    wrap.append(sheet);
    let pos = 0;
    const reveal = () => (sheet.textContent = tune.map((n) => notes[n]).join('　'));
    reveal();
    const piano = document.createElement('div');
    piano.className = 'piano wide';
    wrap.append(piano);
    notes.slice(0, 5).forEach((note, n) =>
      btn(
        note,
        () => {
          sound(n);
          if (n !== tune[pos]) {
            sheet.textContent = '下一音是 ' + notes[tune[pos]];
            return;
          }
          pos++;
          sheet.textContent = '⭐'.repeat(pos) + '　' + '○'.repeat(tune.length - pos);
          if (pos === tune.length) complete(i);
        },
        '',
        piano,
      ),
    );
    btn('再看一眼', reveal, 'wide');
  }
  return { design, friends, meet, setNearby: (i: number) => (nearby = i) };
}
