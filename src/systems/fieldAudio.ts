// Short, local sound effects. No recording permission or network is needed.
let ctx: AudioContext | undefined;
export function sample(kind: number, quality = 1) {
  try {
    const a = (ctx ??= new AudioContext());
    void a.resume();
    const rate = a.sampleRate;
    const clip = a.createBuffer(1, Math.floor(rate * 1.32), rate);
    const data = clip.getChannelData(0);
    let prev = 0,
      low = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / rate,
        noise = Math.random() * 2 - 1;
      low += 0.12 * (noise - low);
      let v = 0;
      if (kind === 0) {
        for (const start of [0, 0.48, 0.86, 1.16]) {
          const u = t - start;
          if (u >= 0)
            v +=
              Math.exp(-u * 19) *
              (0.62 * Math.sin(6.283 * (85 * u + 1.65 * (1 - Math.exp(-42 * u)))) +
                0.19 * noise * Math.exp(-90 * u));
        }
      } else if (kind === 1) {
        const envelope = Math.exp(-((t - 0.27) ** 2) * 77) + 0.85 * Math.exp(-((t - 0.82) ** 2) * 42);
        v = (noise - prev) * envelope * (0.11 + 0.05 * Math.sin(t * 87));
      } else if (kind === 2) {
        const u = t % 0.146;
        v =
          0.49 * low +
          0.037 * noise +
          0.09 * Math.exp(-u * 29) * Math.sin(6.283 * u * (690 + Math.sin(t * 7) * 130 + 920 * u));
      } else {
        for (const k of [0, 1, 2, 3]) {
          const u = t - 0.234 * k;
          if (u > 0) v += 0.22 * Math.sin(6.283 * [523, 659, 784, 1046][k] * u) * Math.exp(-u * 4);
        }
      }
      data[i] = (quality * v + (1 - quality) * 0.13 * noise) * Math.min(1, t * 220, (1.32 - t) * 16);
      prev = noise;
    }
    const node = a.createBufferSource();
    node.buffer = clip;
    node.connect(a.destination);
    node.start();
  } catch {
    /* The visual meter and captions also work in silent mode. */
  }
}
