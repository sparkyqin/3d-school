// systems/canteenMenu.ts —— 食堂点餐系统（选菜 → 入座 → 餐桌上能看到吃的菜）
// 抽取自 main.ts：点菜面板 + 餐盘模型 + 用餐进度自包含；
// 入座（enterState('canteen')）与用餐时长（stateDefs.canteen.time）通过回调/getter 注入。

import * as THREE from 'three';
import { DISHES, makeDishMesh } from '../world/canteen';

export interface CanteenContext {
  scene: THREE.Scene;
  girl: THREE.Object3D;
  /** 用餐状态时长（秒），来自 stateDefs.canteen.time */
  getCanteenTime(): number;
  /** 是否处于"用餐中"状态且已入座（寻路结束、坐姿） */
  isSeatedEating(): boolean;
  onOrder(): void;               // 选完菜 → main 里 enterState('canteen', null)
  onLockHint(): void;            // 关闭面板后恢复准星提示
}

export function createCanteen(ctx: CanteenContext) {
  let menuActive = false;
  let currentDish: any = null;   // 当前吃的菜（Dish 对象）
  let dishMesh: THREE.Object3D | null = null;  // 餐桌上的餐盘模型
  let dishEaten = 0;             // 0..1 用餐进度（食物随之缩小）
  const menuEl = document.getElementById('menu');
  const menuOptsEl = document.getElementById('menuOpts');

  function openMenu() {
    if (menuActive) return;
    menuActive = true;
    if (document.pointerLockElement) document.exitPointerLock();
    document.body.classList.add('menu-open');
    menuOptsEl.innerHTML = '';
    DISHES.forEach(dish => {
      const btn = document.createElement('button');
      btn.className = 'menu-btn';
      btn.innerHTML =
        '<span class="menu-icon">' + dish.icon + '</span>' +
        '<span class="menu-info"><span class="menu-name">' + dish.name + '</span>' +
        '<div class="menu-desc">' + dish.desc + '</div></span>' +
        '<span class="menu-fx">体力 +' + dish.energy + '<br>心情 +' + dish.mood + '</span>';
      btn.onclick = () => orderDish(dish);
      menuOptsEl.appendChild(btn);
    });
    menuEl.style.display = 'block';
  }

  function closeMenu() {
    menuActive = false;
    menuEl.style.display = 'none';
    document.body.classList.remove('menu-open');
    ctx.onLockHint();
  }

  function orderDish(dish) {
    closeMenu();
    currentDish = dish;
    ctx.onOrder();
  }

  // 进入"用餐中"后：在面前餐桌上摆一份所选菜
  function spawnDishOnTable() {
    if (!currentDish) return;
    removeDish();
    dishMesh = makeDishMesh(currentDish);
    // 摆在玩家面前的桌面上（餐桌顶面 y=0.8），朝向与角色一致
    const fx = Math.sin(ctx.girl.rotation.y), fz = Math.cos(ctx.girl.rotation.y);
    dishMesh.position.set(
      ctx.girl.position.x + fx * 0.9, 0.8, ctx.girl.position.z + fz * 0.9
    );
    dishMesh.rotation.y = ctx.girl.rotation.y;
    ctx.scene.add(dishMesh);
    dishEaten = 0;
  }

  function removeDish() {
    if (dishMesh) { ctx.scene.remove(dishMesh); dishMesh = null; }
    dishEaten = 0;
  }

  function clearDish() {
    removeDish();
    currentDish = null;
  }

  function updateDishEating(dt: number) {
    if (!ctx.isSeatedEating() || !currentDish) return;
    // 入座后（自动寻路结束）才把菜端上桌
    if (!dishMesh && !ctx.girl.userData.path && ctx.girl.userData.sitting) spawnDishOnTable();
    if (!dishMesh) return;
    dishEaten = Math.min(1, dishEaten + dt / Math.max(1, ctx.getCanteenTime()));
    // 食物随用餐进度逐渐"吃掉"（缩到 25% 并下沉，碗筷保留）
    const s = 1 - dishEaten * 0.75;
    const food = dishMesh.userData.food;
    if (food) {
      food.scale.set(s, s, s);
      food.position.y = (currentDish && currentDish.kind === 'noodle' ? 0.02 : 0.04) - dishEaten * 0.02;
    }
  }

  return {
    openMenu, closeMenu, updateDishEating, removeDish, clearDish,
    get menuActive() { return menuActive; },
    get currentDish() { return currentDish; },
  };
}
