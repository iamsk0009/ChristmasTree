/**
 * Disposes Three.js geometries, materials, and attached textures
 * for a given Object3D hierarchy.
 */
export function disposeObject3D(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.geometry?.dispose?.();
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of materials) {
      if (!mat) continue;
      for (const key of Object.keys(mat)) {
        if (mat[key] && mat[key].isTexture) {
          mat[key].dispose();
        }
      }
      mat.dispose?.();
    }
  });
}
