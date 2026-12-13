() => {
  let n = performance.now();
  performance.now = () => n;
  const g = __game,
    p = g.girl.position;
  g.renderer.render = () => {};
  window.tick = () => {
    n += 40;
    nextFrame();
  };
  window.arrive = (x, z) => {
    let prev = -1,
      reps = 0;
    for (let j = 0; j < 450; j++) {
      const dx = x - p.x,
        dz = z - p.z,
        d = Math.hypot(dx, dz);
      if (d < 0.31) break;
      if (Math.abs(prev - d) < 0.001) reps++;
      else reps = 0;
      if (reps > 5) break;
      prev = d;
      const a = g.camYaw,
        fw = (-dx * Math.sin(a) - dz * Math.cos(a)) / d,
        right = (dx * Math.cos(a) - dz * Math.sin(a)) / d;
      const set = (down, code) =>
        window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }));
      set(fw > 0.4, 'KeyW');
      set(fw < -0.4, 'KeyS');
      set(right > 0.4, 'KeyD');
      set(right < -0.4, 'KeyA');
      tick();
      for (let k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) set(false, k);
    }
    return [p.x, p.z, g.floorY].map((q) => +q.toFixed(2));
  };
  const points = [
    [16.9, 203.35],
    [17.25, 206],
    [19.7, 206],
    [26.7, 205.7],
    [26.7, 210.3],
    [24, 210.6],
    [24, 214],
    [24, 196],
    [24, 179],
    [25.4, 160],
    [25.4, 131.8],
    [0, 131.6],
    [0, 106],
    [1, 56],
    [1, -11],
    [21.4, -12],
    [21.4, -40],
    [16.2, -40],
    [16.2, -20.4],
    [8.5, -20.4],
    [8.5, -26],
  ];
  const res = [];
  for (const [x, z] of points) {
    res.push(arrive(x, z));
    if (z === 210.6 || z === 214) {
      g.tryInteract();
      for (let i = 0; i < 12; i++) tick();
    }
    if (Math.hypot(p.x - x, p.z - z) > 1) throw Error('stuck at ' + JSON.stringify(res));
  }

  tick();
  const arrived = document.querySelector('#walkguide').textContent.includes('已到达');
  let arms = 0;
  g.girl.traverse((m) => {
    if (m.isSkinnedMesh && m.skeleton.bones.length === 2) arms++;
  });
  document.querySelector('#districts').click();
  [...document.querySelectorAll('#places section button')]
    .find((b) => b.textContent === '教学楼东梯')
    .click();
  tick();
  let r = [];
  for (let n = 1; n < 6; n++) {
    let x = n % 2 ? 21.4 : 25.65,
      z = n % 2 ? -40 : -20;
    r.push(arrive(x, n % 2 ? -20 : -40), arrive(x, z), arrive(16, z), arrive(x, z));
  }
  for (let n = 5; n > 0; n--) {
    let x = n % 2 ? 21.4 : 25.65;
    r.push(arrive(x, n % 2 ? -40 : -20), arrive(x, n % 2 ? -20 : -40));
  }
  const floors = [
    ...Array.from({ length: 5 }, (_, i) => r[i * 4 + 2][2]),
    ...Array.from({ length: 5 }, (_, i) => r[21 + i * 2][2]),
  ];
  if (r.slice(0, 20).some((v, i) => i % 4 === 2 && v[0] > 17)) throw Error('landing blocked');
  return { arrived, arms, floors, waypoints: res.length };
};
