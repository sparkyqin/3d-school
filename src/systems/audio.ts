// systems/audio.ts —— WebAudio 铃声与语音朗读

let audioCtx: AudioContext | null = null;

// 铃声（WebAudio）
export function playBell(high = false) {
  try {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    audioCtx = audioCtx || (AC ? new AC() : null);
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const notes = high ? [880, 1174] : [659, 880];
    notes.forEach((f, i) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.22, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      o.connect(g).connect(audioCtx.destination);
      o.start(now + i * 0.25);
      o.stop(now + i * 0.9);
    });
  } catch (e) {}
}

// 语音朗读（触屏自动、桌面手动）—— 优先普通话（zh-CN / zh-Hans / cmn-Hans）
let cachedVoice: SpeechSynthesisVoice | null | undefined;

function pickMandarinVoice(): SpeechSynthesisVoice | null {
  if (cachedVoice !== undefined) return cachedVoice;
  const vs = window.speechSynthesis.getVoices();
  // 严格普通话：大陆 zh-CN / 简体 zh-Hans / 普通话 cmn-Hans（排除 zh-TW、zh-HK 粤语等）
  const zv =
    vs.find((v) => /^zh[-_]CN/i.test(v.lang)) ||
    vs.find((v) => /^zh[-_]Hans/i.test(v.lang)) ||
    vs.find((v) => /^cmn[-_]Hans/i.test(v.lang)) ||
    vs.find((v) => /^cmn[-_]CN/i.test(v.lang)) ||
    vs.find((v) => /^zh[-_]SG/i.test(v.lang)) || // 新加坡华语也是普通话
    vs.find((v) => /Chinese \(Simplified|普通话|国语/i.test(v.name + ' ' + v.lang));
  cachedVoice = zv || null;
  return cachedVoice;
}

// 部分浏览器首次 getVoices() 为空，异步加载后再缓存
if ('speechSynthesis' in window) {
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    cachedVoice = undefined;
  });
}

export function speakText(text: string) {
  if (!('speechSynthesis' in window) || !text) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN';
    u.rate = 0.9;
    u.pitch = 1.1;
    const zv = pickMandarinVoice();
    if (zv) u.voice = zv;
    window.speechSynthesis.speak(u);
  } catch (e) {}
}

// One user-activated noise buffer supplies the fountain and short footfalls.
export function campusSound() {
  let noise: AudioBuffer, water: GainNode, pan: StereoPannerNode;
  let lastStep = -1;
  function activate() {
    try {
      const a = (audioCtx ??= new AudioContext());
      void a.resume();
      if (water) return;
      noise = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const source = a.createBufferSource(),
        filter = a.createBiquadFilter();
      source.buffer = noise;
      source.loop = true;
      filter.type = 'bandpass';
      filter.frequency.value = 1300;
      filter.Q.value = 0.54;
      water = a.createGain();
      water.gain.value = 0;
      pan = a.createStereoPanner();
      source.connect(filter).connect(water).connect(pan).connect(a.destination);
      source.start();
    } catch {}
  }
  addEventListener('pointerdown', activate, { passive: true });
  addEventListener('keydown', activate);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && water) water.gain.value = 0;
  });
  return (dx: number, dz: number, yaw: number, step: number, hard: boolean) => {
    const a = audioCtx;
    if (!a || !water || !pan || document.hidden) return;
    const r = Math.hypot(dx, dz),
      now = a.currentTime;
    water.gain.setTargetAtTime(0.125 * Math.max(0, 1 - r / 29) ** 2, now, 0.14);
    pan.pan.setTargetAtTime((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(1, r), now, 0.09);
    if (step < 0 || step === lastStep) return;
    lastStep = step;
    const tap = a.createBufferSource(),
      tone = a.createBiquadFilter(),
      gain = a.createGain();
    tap.buffer = noise;
    tone.type = hard ? 'lowpass' : 'bandpass';
    tone.frequency.value = (hard ? 480 : 1400) + Math.random() * 130;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(hard ? 0.36 : 0.09, now + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (hard ? 0.105 : 0.18));
    tap.connect(tone).connect(gain).connect(a.destination);
    tap.start(now, Math.random(), 0.2);
  };
}
