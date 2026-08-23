// systems/audio.ts —— WebAudio 铃声与语音朗读

let audioCtx: AudioContext | null = null;

// 铃声（WebAudio）
export function playBell(high = false) {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    audioCtx = audioCtx || (AC ? new AC() : null);
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const notes = high ? [880, 1174] : [659, 880];
    notes.forEach((f, i) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.22, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      o.connect(g).connect(audioCtx.destination);
      o.start(now + i * 0.25); o.stop(now + i * 0.9);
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
    vs.find(v => /^zh[-_]CN/i.test(v.lang)) ||
    vs.find(v => /^zh[-_]Hans/i.test(v.lang)) ||
    vs.find(v => /^cmn[-_]Hans/i.test(v.lang)) ||
    vs.find(v => /^cmn[-_]CN/i.test(v.lang)) ||
    vs.find(v => /^zh[-_]SG/i.test(v.lang)) || // 新加坡华语也是普通话
    vs.find(v => /Chinese \(Simplified|普通话|国语/i.test(v.name + ' ' + v.lang));
  cachedVoice = zv || null;
  return cachedVoice;
}

// 部分浏览器首次 getVoices() 为空，异步加载后再缓存
if ('speechSynthesis' in window) {
  window.speechSynthesis.addEventListener?.('voiceschanged', () => { cachedVoice = undefined; });
}

export function speakText(text: string) {
  if (!('speechSynthesis' in window) || !text) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN'; u.rate = 0.9; u.pitch = 1.1;
    const zv = pickMandarinVoice();
    if (zv) u.voice = zv;
    window.speechSynthesis.speak(u);
  } catch (e) {}
}
