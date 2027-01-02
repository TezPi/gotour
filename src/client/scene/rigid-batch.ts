import * as THREE from "three";

/**
 * Draws several separately moving pieces that share one material in a single
 * call. Piece `i` follows `setMatrixAt(i, ...)`. The pieces are always in view,
 * so neither culling nor sorting is worth its cost.
 */
export function rigidBatch(
  pieces: readonly THREE.BufferGeometry[],
  material?: THREE.Material,
) {
  const batch = new THREE.BatchedMesh(
    pieces.length,
    pieces.reduce((sum, piece) => sum + piece.attributes.position.count, 0),
    pieces.reduce((sum, piece) => sum + (piece.index?.count ?? 0), 0),
    material,
  );
  batch.frustumCulled =
    batch.perObjectFrustumCulled =
    batch.sortObjects =
      false;
  for (const piece of pieces) batch.addInstance(batch.addGeometry(piece));
  return batch;
}

/**
 * Frees the GPU side only. Unlike `BatchedMesh.dispose`, the batch still works
 * when React remounts it: Three uploads it again on the next frame.
 */
export function releaseBatch(batch: THREE.BatchedMesh) {
  batch.geometry.dispose();
  for (const value of Object.values(batch))
    if (value instanceof THREE.Texture) value.dispose();
}
