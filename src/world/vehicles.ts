import * as THREE from 'three';
/* ============================================================
   车辆工厂
============================================================ */
export function makeCar(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.2, 1.8),
    new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.3 }));
  body.position.y = 0.9; body.castShadow = true; g.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1.6),
    new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.2, metalness: 0.5, transparent: true, opacity: 0.85 }));
  cabin.position.set(-0.2, 1.9, 0); cabin.castShadow = true; g.add(cabin);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });
  for (let wx of [-1.2, 1.2]) for (let wz of [-0.9, 0.9]) {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 12), wheelMat);
    wh.rotation.x = Math.PI / 2; wh.position.set(wx, 0.45, wz); g.add(wh);
  }
  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.4),
    new THREE.MeshStandardMaterial({ color: 0xfff59d, emissive: 0xfff59d, emissiveIntensity: 0.5 }));
  hl.position.set(1.8, 1, 0.5); g.add(hl);
  const hl2 = hl.clone(); hl2.position.z = -0.5; g.add(hl2);
  return g;
}
// 公交车工厂（单节大客车）
export function makeBus(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(8, 3, 2.6),
    new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.2 }));
  body.position.y = 1.8; body.castShadow = true; g.add(body);
  // 车窗带
  const winMat = new THREE.MeshStandardMaterial({ color: 0x1a3a4a, roughness: 0.1, metalness: 0.4, transparent: true, opacity: 0.75 });
  for (let i = 0; i < 4; i++) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 2.65), winMat);
    w.position.set(-2.6 + i * 1.75, 2.5, 0); g.add(w);
  }
  const frontWin = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 2.65), winMat);
  frontWin.position.set(3.4, 2.5, 0); g.add(frontWin);
  // 车头灯
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xfff59d, emissive: 0xfff59d, emissiveIntensity: 0.6 });
  [-0.9, 0.9].forEach(z => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.3), hlMat);
    hl.position.set(4.05, 1.4, z); g.add(hl);
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });
  for (let wx of [-3, 0, 3]) for (let wz of [-1.3, 1.3]) {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.35, 14), wheelMat);
    wh.rotation.x = Math.PI / 2; wh.position.set(wx, 0.55, wz); g.add(wh);
  }
  return g;
}
// 地铁车厢工厂（封闭车厢，侧窗 + 座椅）
export function makeSubwayCar() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(9, 3.2, 3),
    new THREE.MeshStandardMaterial({ color: 0x9aa7b0, roughness: 0.3, metalness: 0.6 }));
  body.position.y = 1.8; body.castShadow = true; g.add(body);
  const winMat = new THREE.MeshStandardMaterial({ color: 0x10243a, roughness: 0.05, metalness: 0.5, transparent: true, opacity: 0.7 });
  for (let i = 0; i < 5; i++) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 3.05), winMat);
    w.position.set(-3 + i * 1.5, 2.3, 0); g.add(w);
  }
  // 车厢顶部灯光条 + 车厢内实际点光源（否则隧道里车厢内外一片黑）
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xfff8e1, emissive: 0xfff8e1, emissiveIntensity: 1.6 });
  const lightBar = new THREE.Mesh(new THREE.BoxGeometry(8, 0.12, 1.2), lightMat);
  lightBar.position.set(0, 3.25, 0); g.add(lightBar);
  const innerLight = new THREE.PointLight(0xfff4d6, 30, 14, 1.8);
  innerLight.position.set(0, 3.0, 0); g.add(innerLight);
  return g;
}
