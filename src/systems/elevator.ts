// systems/elevator.ts —— 电梯系统（城市高楼：选楼层 / 楼顶）
// 抽取自 main.ts：楼层 UI 与跳转自包含；
// 玩家落位涉及 main 的可变全局（camYaw/onGround 等），通过回调 teleport 注入。

import * as THREE from 'three';

export interface ElevatorContext {
  accessibleBuildings: any[];
  girl: THREE.Object3D;
  getState(): { stateLock: boolean; chatActive: boolean; elevatorActive: boolean; currentRooftop: any };
  /** 淡出完成后执行落位（重置 camYaw/重力等属于 main 的可变状态） */
  teleport(x: number, y: number, z: number, camPitch: number): void;
  /** 各模式落位后的世界状态切换（floorLevel / currentRooftop / currentFloorBuilding / currentFloor） */
  setGround(): void;        // 1F：走出建筑回到地面
  setRooftop(b: any): void; // 楼顶
  setFloor(b: any, floorNum: number, floorHeight: number): void; // 普通楼层
  onLockHint(): void;       // 关闭面板后恢复准星提示
  startFade(action: () => void): void;
}

export function createElevator(ctx: ElevatorContext) {
  let elevatorActive = false;
  let currentElevatorBuilding: any = null;
  let currentFloor: number | string = 1;
  const elevatorEl = document.getElementById('elevator');
  const elevatorBuildingEl = document.getElementById('elevatorBuilding');
  const elevatorFloorsEl = document.getElementById('elevatorFloors');
  const elevatorCurrentFloorEl = document.getElementById('elevatorCurrentFloor');

  function open(building) {
    elevatorActive = true;
    currentElevatorBuilding = building;
    const saved = building.currentFloor;
    currentFloor = (typeof saved === 'number') ? saved : 1;

    if (document.pointerLockElement) document.exitPointerLock();

    elevatorBuildingEl.textContent = building.name;
    elevatorCurrentFloorEl.textContent = String(currentFloor);

    // 生成楼层按钮
    const totalFloors = Math.floor(building.h / 4); // 每层约4米高
    let html = '';
    for (let i = 1; i <= totalFloors; i++) {
      const isCurrent = i === currentFloor ? 'current' : '';
      // 1F 在地面：点击后走出建筑回到街道（避免被困在楼内）
      const label = i === 1 ? '离开' : (i + 'F');
      html += `<div class="floor-btn ${isCurrent}" data-floor="${i}">${label}</div>`;
    }
    // 添加楼顶按钮
    html += `<div class="floor-btn" data-floor="roof">楼顶</div>`;
    elevatorFloorsEl.innerHTML = html;

    // 绑定点击事件
    elevatorFloorsEl.querySelectorAll<HTMLDivElement>('.floor-btn').forEach(btn => {
      btn.onclick = () => selectFloor(btn.dataset.floor);
    });

    elevatorEl.style.display = 'block';
  }

  function close() {
    elevatorActive = false;
    currentElevatorBuilding = null;
    elevatorEl.style.display = 'none';
    ctx.onLockHint();
  }

  function selectFloor(floor) {
    if (!currentElevatorBuilding) return;

    const building = currentElevatorBuilding;

    if (floor === '1') {
      // 1F = 回到地面，走出建筑（避免被困在楼内）
      close();
      ctx.startFade(() => {
        ctx.setGround();
        building.currentFloor = 1;
        ctx.teleport(building.entry.x, 0, building.entry.z, -0.35);
      });
    } else if (floor === 'roof') {
      // 去楼顶
      close();
      ctx.startFade(() => {
        ctx.setRooftop(building);
        building.currentFloor = 'roof';
        ctx.teleport(building.x, building.h, building.z, -0.35);
      });
    } else {
      // 去指定楼层
      const floorNum = parseInt(floor);
      const floorHeight = (floorNum - 1) * 4; // 每层4米

      close();
      ctx.startFade(() => {
        ctx.setFloor(building, floorNum, floorHeight);
        building.currentFloor = floorNum;
        ctx.teleport(building.x, floorHeight, building.z, 0);
      });
    }
  }

  // 检查玩家是否在电梯口（按 E 打开电梯）
  function checkProximity() {
    const s = ctx.getState();
    if (s.elevatorActive || s.currentRooftop || s.stateLock || s.chatActive) return false;
    for (const building of ctx.accessibleBuildings) {
      if (ctx.girl.position.distanceTo(building.entry) < 5) {
        return building;
      }
    }
    return false;
  }

  return {
    open, close, checkProximity,
    get active() { return elevatorActive; },
    get building() { return currentElevatorBuilding; },
    get floor() { return currentFloor; },
    set floor(v: number | string) { currentFloor = v; },
  };
}
