import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/* ============================================================
   玩家骨骼模型（GLTF + AnimationMixer）
   - Soldier.glb（three.js 官方示例模型，CC0）自带 idle/walk/run 三段动画
   - 异步加载：成功后隐藏程序化角色（parent.children[0] 即 makeStudent 的 inner），
     失败则静默保留程序化角色，游戏不受影响
   - 模型原始高约 1.8m，程序化角色约 3.7m（世界尺度都按它搭的），×2 对齐
   - Soldier 面朝 -Z，本项目朝向约定为 +Z（atan2(move.x, move.z)），故旋转 π
============================================================ */

export type PlayerAnimMode = 'idle' | 'walk' | 'run';

export interface PlayerAnim {
  readonly ready: boolean;
  setMode(mode: PlayerAnimMode): void;
  update(dt: number): void;
}

const MODEL_SCALE = 2.0;
const XFADE = 0.25;

export function attachGLTFPlayer(parent: THREE.Object3D): PlayerAnim {
  const state: {
    ready: boolean;
    mixer: THREE.AnimationMixer | null;
    actions: Partial<Record<PlayerAnimMode, THREE.AnimationAction>>;
    current: PlayerAnimMode | null;
    pending: PlayerAnimMode;
  } = { ready: false, mixer: null, actions: {}, current: null, pending: 'idle' };

  new GLTFLoader().load(
    'models/Soldier.glb',
    (gltf) => {
      const model = gltf.scene;
      model.scale.setScalar(MODEL_SCALE);
      model.rotation.y = Math.PI;
      model.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; } });
      parent.add(model);
      // 隐藏程序化兜底角色（makeStudent 的 inner 容器）
      if (parent.children[0] && parent.children[0] !== model) parent.children[0].visible = false;
      state.mixer = new THREE.AnimationMixer(model);
      for (const name of ['idle', 'walk', 'run'] as PlayerAnimMode[]) {
        const clip = THREE.AnimationClip.findByName(gltf.animations, name);
        if (clip) state.actions[name] = state.mixer.clipAction(clip);
      }
      if (state.actions[state.pending]) {
        state.actions[state.pending]!.play();
        state.current = state.pending;
      }
      state.ready = true;
    },
    undefined,
    () => { /* 加载失败：保留程序化角色 */ }
  );

  return {
    get ready() { return state.ready; },
    setMode(mode: PlayerAnimMode) {
      if (!state.ready) { state.pending = mode; return; }
      if (state.current === mode) return;
      const next = state.actions[mode];
      if (!next) return;
      const prev = state.current ? state.actions[state.current] : null;
      next.reset().fadeIn(XFADE).play();
      if (prev) prev.fadeOut(XFADE);
      state.current = mode;
    },
    update(dt: number) {
      if (state.mixer) state.mixer.update(dt);
    },
  };
}
