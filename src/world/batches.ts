import * as T from 'three';

// Only call on static furniture and architecture. Keep batches local for frustum culling.
const unit = new T.BoxGeometry();
export function batchFixtures(root: T.Object3D) {
  const buckets = new Map<string, T.Mesh<T.BoxGeometry, T.MeshStandardMaterial>[]>();
  const inverse = root.matrixWorld;
  root.updateWorldMatrix(true, true);
  const local = inverse.clone().invert();
  root.traverseVisible((o) => {
    if (
      !(o instanceof T.Mesh) ||
      o.isInstancedMesh ||
      o.isSkinnedMesh ||
      o.children.length ||
      o.name ||
      Object.keys(o.userData).length
    )
      return;
    const m = o.material,
      g = o.geometry;
    if (
      !(m instanceof T.MeshStandardMaterial) ||
      !(g instanceof T.BoxGeometry) ||
      g.attributes.position.count !== 24 ||
      m.map ||
      m.normalMap ||
      m.lightMap ||
      m.envMap ||
      m.emissive.getHex() ||
      m.transparent ||
      m.vertexColors ||
      m.alphaTest ||
      m.side !== T.FrontSide
    )
      return;
    const { width, height, depth } = g.parameters;
    if (Math.max(width, height, depth) > 12 || g.attributes.position.getX(0) !== Math.fround(width / 2))
      return;
    const [x, , z] = new T.Vector3().setFromMatrixPosition(o.matrixWorld).toArray();
    const id = [
      Math.floor(x / 24),
      Math.floor(z / 24),
      m.roughness,
      m.metalness,
      o.castShadow,
      o.receiveShadow,
    ].join('/');
    if (!buckets.has(id)) buckets.set(id, []);
    buckets.get(id)!.push(o);
  });
  for (const list of buckets.values()) {
    if (list.length < 3) continue;
    const first = list[0],
      material = first.material.clone();
    material.color.set(0xffffff);
    const batch = new T.InstancedMesh(unit, material, list.length);
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    list.forEach((box, i) => {
      const { width, height, depth } = box.geometry.parameters;
      batch.setMatrixAt(
        i,
        new T.Matrix4().multiplyMatrices(local, box.matrixWorld).scale(new T.Vector3(width, height, depth)),
      );
      batch.setColorAt(i, box.material.color);
      box.removeFromParent();
    });
    root.add(batch);
  }
}
