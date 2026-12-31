import * as T from 'three';
import { shops } from '../world/architecture';
import { makeStudent } from '../world/character';

type UI = {
  page: (title: string, text: string) => HTMLElement;
  btn: (label: string, click: () => void, css?: string) => HTMLButtonElement;
  save: (line?: string) => void;
  close: () => void;
  sound: (note: number) => void;
};
const books = [
  [
    '风的信封',
    '一阵风把梧桐叶塞进了我的书包。叶子上只有一个小洞。我把眼睛贴上去，看见一小块蓝天。',
    '我举着叶子追上狐狐。小洞里先是草地，又变成了它湿漉漉的鼻尖。',
    '原来风寄来的是一台小小的照相机。咔嚓！今天最喜欢的画面，就藏在我的记忆里。',
  ],
  [
    '借一颗星星',
    '小河里掉进了一颗星星。狐狐捧起一捧水，星星却从指缝里溜走了。',
    '它找来一只白瓷碗，舀起一碗水，轻轻放在窗台上。水面晃了晃，一颗星星亮了起来。',
    '狐狐抬头一看，天上也有一颗。它笑着说，明晚我要给每个朋友都借一颗！',
  ],
  [
    '不会开花的种子',
    '同桌给了我一颗圆圆的种子。我每天浇水，等了好久，一片叶子也没见到。',
    '同桌来我家，挖出种子，笑得直不起腰。那是他大衣上的木纽扣！',
    '我们给布熊缝上这颗纽扣。妈妈说，瞧，两张小脸都笑开了花。',
  ],
];
export function shopLife(scene: T.Scene, girl: T.Group, ui: UI) {
  const { page, btn, save, close, sound } = ui;
  // One identity per shop. Share immutable geometry and materials across matching uniforms.
  const uniforms = [
    [0xeebaa9, 0x674057, 0x3c232b],
    [0xb7d6cf, 0x265058, 0x542922],
    [0xdfacc7, 0x60344f, 0x292130],
    [0xf3cc91, 0x824237, 0x412825],
    [0xd3c6eb, 0x584d79, 0x6f4332],
  ].map(([top, bottom, hair]) => {
    const model = makeStudent({
      backpack: false,
      top,
      bottom,
      hair,
      mouth: true,
      ponytails: true,
      ribbon: true,
    });
    model.userData.head.name = 'clerk-head';
    return model.children[0];
  });
  const staff = shops.map((s, i) => {
    const actor = new T.Group(),
      style = (i + s.kind) % uniforms.length;
    actor.add(uniforms[style].clone());
    actor.name = 'shopkeeper';
    actor.userData = { shop: s.name, style };
    actor.scale.setScalar(1.08);
    actor.visible = false;
    const co = Math.cos(s.a),
      si = Math.sin(s.a);
    actor.position.set(s.x + 4 * co - 5.76 * si, 0.06, s.z - 4 * si - 5.76 * co);
    actor.rotation.y = s.a;
    scene.add(actor);
    return { actor, head: actor.getObjectByName('clerk-head')! };
  });
  type Shop = (typeof shops)[number];
  function inside() {
    const p = girl.position;
    return (
      p.y < 4 &&
      shops.find(
        (s) =>
          Math.abs(p.x - s.x) < (s.a === Math.PI ? 7.1 : 7.7) &&
          Math.abs(p.z - s.z) < (s.a === Math.PI ? 7.7 : 7.1),
      )
    );
  }
  function tick() {
    for (const { actor, head } of staff) {
      actor.visible = actor.position.distanceToSquared(girl.position) < 42 ** 2;
      if (!actor.visible) continue;
      const angle =
        Math.atan2(girl.position.x - actor.position.x, girl.position.z - actor.position.z) - actor.rotation.y;
      head.rotation.y = T.MathUtils.clamp(Math.sin(angle), -0.62, 0.62);
    }
  }
  function read(s: Shop, book: string[], n: number) {
    page('📖 ' + book[0] + '　' + n + '/3', book[n]);
    if (n > 1) btn('上一页', () => read(s, book, n - 1));
    if (n < 3) btn('下一页', () => read(s, book, n + 1), 'primary');
    else
      btn(
        '读完啦',
        () => {
          save('读完《' + book[0] + '》');
          sound(5);
          close();
        },
        'primary',
      );
    btn('换一本书', () => visit(s));
  }
  const coffee = (s: Shop) => s.name.endsWith('咖啡');
  function visit(s: Shop) {
    if (s.kind === 0) {
      page(s.name, '欢迎来读书。挑一本喜欢的故事吧。');
      for (const b of books) btn('📚 ' + b[0], () => read(s, b, 1), 'wide');
    } else {
      const items = coffee(s)
        ? ['无咖啡因牛奶咖啡', '热可可', '温牛奶']
        : s.kind === 2
          ? ['小面包', '苹果派']
          : s.kind === 3
            ? s.name.includes('茶社')
              ? ['桂花茶', '水果茶']
              : ['一碗面', '热豆浆']
            : s.kind === 4
              ? ['向日葵', '小雏菊']
              : s.name.includes('户外')
                ? ['小水壶', '望远镜']
                : s.name.includes('便利') || s.name.includes('杂货')
                  ? ['牛奶', '小饼干']
                  : ['彩色铅笔', '橡皮擦'];
      const drink = coffee(s) || s.name.includes('茶社');
      page(s.name, drink ? '欢迎光临，想喝点什么？' : '欢迎光临，想看看什么？');
      for (const item of items)
        btn(
          item,
          () => {
            page(
              (drink ? '☕ ' : '') + item,
              drink ? '店员端来一杯' + item + '。闻一闻，等凉一点再喝吧。' : '店员把' + item + '递给你。',
            );
            btn(
              drink ? '喝一口' : s.kind === 2 || s.kind === 3 ? '尝一口' : '仔细看看',
              () => {
                sound(4);
                save(s.name + ' · ' + item);
                page(
                  item,
                  drink
                    ? '咕嘟，咕嘟。暖暖的，真好喝！'
                    : s.kind === 2 || s.kind === 3
                      ? '真香！谢谢店员的招待。'
                      : s.kind === 4
                        ? '花瓣一层叠着一层，花心还藏着金色的花粉。'
                        : '看完了，把它轻轻放回原处。',
                );
                btn('谢谢店员', close, 'primary wide');
                btn('再看看', () => visit(s));
              },
              'primary wide',
            );
            btn('换一个', () => visit(s));
          },
          'wide',
        );
    }
    btn('继续逛逛', close);
  }
  return {
    tick,
    get action() {
      const s = inside();
      return !s ? '' : s.kind === 0 ? '挑一本书' : coffee(s) ? '点饮品' : '和店员说话';
    },
    use() {
      const s = inside();
      if (!s) return false;
      visit(s);
      return true;
    },
  };
}
