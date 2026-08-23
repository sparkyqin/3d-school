// 食堂点餐系统 —— 菜品数据 + 桌面餐盘/食物 3D 模型
import * as THREE from 'three';

/* ============================================================
   ┌─────────────── 家长修改指南 ───────────────┐
   │ 1. 加菜：往 DISHES 里加一条即可，点餐面板   │
   │    自动出现新按钮。                        │
   │ 2. 调效果：energy=体力恢复, mood=心情变化。 │
   │ 3. food 模型类型见 makeDishMesh：           │
   │    pork / ribs / tomatoegg / noodle / veg   │
   └────────────────────────────────────────────┘
============================================================ */
export interface Dish {
  name: string;      // 菜名
  icon: string;      // 面板图标（emoji）
  desc: string;      // 一句话描述
  energy: number;    // 体力恢复
  mood: number;      // 心情变化
  kind: string;      // 3D 食物模型类型
}

export const DISHES: Dish[] = [
  { name: '红烧肉',   icon: '🍖', desc: '软糯香甜，米饭杀手', energy: 30, mood: 7,  kind: 'pork' },
  { name: '糖醋里脊', icon: '🍗', desc: '酸甜酥脆，小朋友最爱', energy: 28, mood: 8,  kind: 'ribs' },
  { name: '西红柿炒蛋', icon: '🍅', desc: '红黄相间，营养下饭', energy: 22, mood: 5,  kind: 'tomatoegg' },
  { name: '牛肉面',   icon: '🍜', desc: '热汤面，连汤都要喝光', energy: 32, mood: 6,  kind: 'noodle' },
  { name: '清炒时蔬', icon: '🥦', desc: '清爽解腻，健康搭配',   energy: 16, mood: 3,  kind: 'veg' },
];

// 生成一份菜的 3D 模型（餐盘/碗 + 食物），摆在餐桌上
// group.userData.food 是食物部分（用餐时逐渐"吃掉"= 缩小）
export function makeDishMesh(dish: Dish): THREE.Group {
  const g = new THREE.Group();
  const food = new THREE.Group();

  const mat = (color: number, rough = 0.7) =>
    new THREE.MeshStandardMaterial({ color, roughness: rough });

  if (dish.kind === 'noodle') {
    // 一只面碗：碗身 + 汤面 + 面条 + 牛肉 + 葱花
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.18, 0.13, 20), mat(0xf5f5f5, 0.35));
    bowl.castShadow = true; g.add(bowl);
    const soup = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.02, 20), mat(0xd8b56c, 0.4));
    soup.position.y = 0.065; g.add(soup);
    // 面条：几根弯曲的细条
    for (let i = 0; i < 7; i++) {
      const noodle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.34, 6), mat(0xf3e17c));
      noodle.rotation.set(Math.PI / 2, 0, i * 0.9);
      noodle.position.set(Math.sin(i * 2.1) * 0.08, 0.085 + (i % 3) * 0.012, Math.cos(i * 1.7) * 0.07);
      food.add(noodle);
    }
    // 牛肉块
    for (let i = 0; i < 4; i++) {
      const beef = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.06), mat(0x7b4a2d));
      beef.position.set(Math.sin(i * 2.4) * 0.11, 0.1, Math.cos(i * 2.0) * 0.1);
      beef.rotation.y = i * 0.8; beef.castShadow = true;
      food.add(beef);
    }
    // 葱花点缀
    for (let i = 0; i < 5; i++) {
      const sc = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), mat(0x7cb342));
      sc.position.set(Math.sin(i * 1.3) * 0.14, 0.105, Math.cos(i * 1.9) * 0.13);
      food.add(sc);
    }
    food.position.y = 0.02;
  } else {
    // 普通餐盘：白瓷盘 + 主食
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.2, 0.05, 22), mat(0xfafafa, 0.3));
    plate.position.y = 0.025; plate.castShadow = true; g.add(plate);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.022, 8, 24), mat(0xffffff, 0.3));
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.05; g.add(rim);

    if (dish.kind === 'pork') {
      // 红烧肉：四块方肉（皮+瘦两层色）
      for (let i = 0; i < 4; i++) {
        const piece = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.09), mat(0x8b4513));
        const skin = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.09), mat(0xd9a066));
        skin.position.y = 0.035; piece.add(body); piece.add(skin);
        piece.position.set((i % 2 - 0.5) * 0.13, 0.09, (Math.floor(i / 2) - 0.5) * 0.11);
        piece.rotation.y = i * 0.6 + 0.3;
        body.castShadow = true;
        food.add(piece);
      }
    } else if (dish.kind === 'ribs') {
      // 糖醋里脊：金黄小段裹酱
      for (let i = 0; i < 6; i++) {
        const rib = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.09, 4, 8), mat(0xe8a33d, 0.5));
        rib.rotation.set(Math.PI / 2, i * 1.1, 0.5);
        rib.position.set(Math.sin(i * 2.2) * 0.1, 0.08, Math.cos(i * 1.8) * 0.09);
        rib.castShadow = true;
        food.add(rib);
      }
    } else if (dish.kind === 'tomatoegg') {
      // 西红柿炒蛋：红块 + 黄块交叠
      for (let i = 0; i < 5; i++) {
        const t = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.07), mat(0xe53935));
        t.position.set(Math.sin(i * 1.9) * 0.11, 0.075, Math.cos(i * 1.5) * 0.1);
        t.rotation.y = i * 0.9; t.castShadow = true;
        food.add(t);
      }
      for (let i = 0; i < 4; i++) {
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), mat(0xffca28, 0.5));
        e.position.set(Math.sin(i * 2.6 + 1) * 0.1, 0.085, Math.cos(i * 2.2 + 1) * 0.09);
        e.castShadow = true;
        food.add(e);
      }
    } else if (dish.kind === 'veg') {
      // 清炒时蔬：绿叶青菜
      for (let i = 0; i < 6; i++) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat(0x66bb6a, 0.6));
        leaf.scale.set(1, 0.6, 0.8);
        leaf.position.set(Math.sin(i * 2.0) * 0.1, 0.07, Math.cos(i * 1.6) * 0.09);
        leaf.rotation.y = i * 1.2;
        leaf.castShadow = true;
        food.add(leaf);
      }
    }
    food.position.y = 0.04;
  }

  // 一双筷子搭在盘边
  for (const dx of [-0.31, -0.36]) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.42, 6), mat(0xc89664, 0.6));
    stick.rotation.set(Math.PI / 2, 0, 0.12);
    stick.position.set(dx, 0.06, 0.02);
    g.add(stick);
  }

  g.add(food);
  g.userData.food = food;
  return g;
}
