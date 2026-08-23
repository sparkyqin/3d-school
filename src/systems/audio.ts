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

// 语音朗读（触屏自动、桌面手动）
export function speakText(text: string) {
  if (!('speechSynthesis' in window) || !text) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN'; u.rate = 0.9; u.pitch = 1.1;
    const vs = window.speechSynthesis.getVoices();
    const zv = vs.find(v => /zh|cmn/i.test(v.lang)) || vs.find(v => /Chinese/i.test(v.name));
    if (zv) u.voice = zv;
    window.speechSynthesis.speak(u);
  } catch (e) {}
}
