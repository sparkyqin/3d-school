// world/skyenv.ts —— 程序化天空穹顶（昼夜渐变 + 太阳/月亮 + 星空）+ 环境贴图反射
// 对标业界做法：不依赖外部贴图，用 shader 渐变模拟大气散射，
// 并用 PMREMGenerator 从天空实时烘焙 scene.environment（金属/玻璃/湿地获得真实反射）。
import * as THREE from 'three';

/* ------------------------------------------------------------
   天空穹顶 shader：
   - 顶部/地平线双色随昼夜插值（uniform 由外部每帧驱动）
   - 太阳圆盘 + 光晕（沿太阳方向 dot 判断）
   - 星空：夜晚因子控制淡入，hash 噪声生成星点
------------------------------------------------------------ */
const skyVert = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const skyFrag = /* glsl */`
varying vec3 vDir;
uniform vec3 uTopColor;      // 天顶色
uniform vec3 uHorizonColor;  // 地平线色
uniform vec3 uSunColor;      // 太阳色
uniform vec3 uSunDir;        // 太阳方向（归一化）
uniform float uSunSize;      // 太阳盘大小（弧度近似）
uniform float uNight;        // 夜晚因子 0~1
uniform float uTime;         // 时间（星星闪烁）

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  float h = clamp(vDir.y, 0.0, 1.0);
  // 天顶 → 地平线 的平滑渐变
  vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.55));
  // 地平线下方（露出地面的部分）用地平线色压暗
  if (vDir.y < 0.0) col = uHorizonColor * (1.0 + vDir.y * 0.6);

  // 太阳/月亮圆盘 + 光晕
  float cosA = dot(normalize(vDir), normalize(uSunDir));
  float halo = pow(max(cosA, 0.0), 90.0);                 // 大光晕
  float disk = smoothstep(cos(uSunSize), cos(uSunSize * 0.6), cosA); // 硬盘
  col += uSunColor * (halo * 0.5 + disk * 1.6);

  // 星空（夜因子 > 0 才计算）：球面网格 hash 星点
  if (uNight > 0.01 && vDir.y > 0.02) {
    vec2 sp = vec2(atan(vDir.z, vDir.x) * 20.0, vDir.y * 40.0);
    vec2 cell = floor(sp);
    float star = hash(cell);
    if (star > 0.992) {
      // 星点在格内的位置与亮度（随时间轻微闪烁）
      vec2 f = fract(sp) - 0.5;
      float d = length(f);
      float tw = 0.7 + 0.3 * sin(uTime * 2.5 + star * 60.0);
      col += vec3(0.9, 0.95, 1.0) * smoothstep(0.25, 0.0, d) * uNight * tw * 1.4;
    }
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export interface SkyHandle {
  mesh: THREE.Mesh;
  /** 每帧更新天空颜色 / 太阳方向 / 夜晚因子 */
  update(params: {
    top: THREE.Color; horizon: THREE.Color; sunColor: THREE.Color;
    sunDir: THREE.Vector3; night: number; time: number;
  }): void;
}

export function createSky(scene: THREE.Scene, renderer: THREE.WebGLRenderer): SkyHandle {
  const uniforms = {
    uTopColor: { value: new THREE.Color(0x4a90d9) },
    uHorizonColor: { value: new THREE.Color(0xbcdff5) },
    uSunColor: { value: new THREE.Color(0xfff2d6) },
    uSunDir: { value: new THREE.Vector3(0.3, 0.8, 0.2) },
    uSunSize: { value: 0.035 },
    uNight: { value: 0 },
    uTime: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, vertexShader: skyVert, fragmentShader: skyFrag,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  // 穹顶比最远视距更大；跟随玩家移动（在 update 里同步 position）
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;
  scene.add(mesh);

  // ---- PMREM 环境贴图：从天空材质烘焙（低频反射，够用且免外部资源）----
  // 用一个小场景 + 天空材质的克隆做 equirect 渲染太贵；业界轻量做法：
  // 直接用 Scene.background 同源颜色的渐变 CubeTexture 烘焙。
  // 这里更简单：用 PMREMGenerator.fromScene 渲染一个只含天空球的环境场景。
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSkyMat = new THREE.ShaderMaterial({
    uniforms: {
      uTopColor: uniforms.uTopColor, uHorizonColor: uniforms.uHorizonColor,
      uSunColor: uniforms.uSunColor, uSunDir: uniforms.uSunDir,
      uSunSize: { value: 0.2 }, uNight: uniforms.uNight, uTime: { value: 0 },
    },
    vertexShader: skyVert, fragmentShader: skyFrag,
    side: THREE.BackSide, depthWrite: false,
  });
  const envSky = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 12), envSkyMat);
  envScene.add(envSky);
  let envRT: THREE.WebGLRenderTarget | null = pmrem.fromScene(envScene, 0, 0.1, 200);
  scene.environment = envRT?.texture ?? null;
  // 环境贴图整体强度：MeshStandardMaterial 默认 envMapIntensity=1，
  // 这里不逐材质设置，夜晚靠天空变暗自然降低反射亮度。

  // 天空变化明显时才重烘焙（PMREM 全量渲染有开销，节流到每 2 秒或昼夜状态变化时）
  let lastBake = -10;
  let lastNight = -1;

  return {
    mesh,
    update(p) {
      uniforms.uTopColor.value.copy(p.top);
      uniforms.uHorizonColor.value.copy(p.horizon);
      uniforms.uSunColor.value.copy(p.sunColor);
      uniforms.uSunDir.value.copy(p.sunDir).normalize();
      uniforms.uSunSize.value = p.night > 0.5 ? 0.02 : 0.035; // 夜晚月亮更小
      uniforms.uNight.value = p.night;
      uniforms.uTime.value = p.time;
      // 节流重烘焙：夜晚/白天切换时一次 + 每 3 秒一次（黄昏渐变平滑）
      const now = p.time;
      const phaseChanged = Math.abs(p.night - lastNight) > 0.25;
      if (phaseChanged || now - lastBake > 3) {
        lastBake = now;
        lastNight = p.night;
        envRT?.dispose();
        envRT = pmrem.fromScene(envScene, 0, 0.1, 200);
        scene.environment = envRT?.texture ?? null;
      }
    },
  };
}
