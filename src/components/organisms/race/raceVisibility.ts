import * as THREE from 'three';

const _projScreenMatrix = new THREE.Matrix4();
const _cullSphere = new THREE.Sphere();

export const frameVisibility = {
  frustum: new THREE.Frustum(),
  camPos: new THREE.Vector3(-4, 24, 186),
  focusTarget: new THREE.Vector3(25, 14.5, 154),
  initialized: false,
};

/**
 * Updates the shared camera frustum & world focus once per frame after the broadcast camera moves.
 */
export function updateFrameVisibility(camera: THREE.Camera, lookAtTarget?: THREE.Vector3) {
  camera.updateMatrixWorld();
  _projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frameVisibility.frustum.setFromProjectionMatrix(_projScreenMatrix);
  frameVisibility.camPos.copy(camera.position);
  if (lookAtTarget) {
    frameVisibility.focusTarget.copy(lookAtTarget);
  }
  frameVisibility.initialized = true;
}

/**
 * Tests whether a bounding sphere lies inside both the active camera frustum and maximum view distance.
 */
export function testSphereVisibility(
  x: number,
  y: number,
  z: number,
  radius: number,
  maxDistSq: number
): { inView: boolean; distSq: number } {
  const dx = x - frameVisibility.camPos.x;
  const dy = y - frameVisibility.camPos.y;
  const dz = z - frameVisibility.camPos.z;
  const distSq = dx * dx + dy * dy + dz * dz;

  if (!frameVisibility.initialized) {
    return { inView: true, distSq };
  }
  if (distSq > maxDistSq) {
    return { inView: false, distSq };
  }
  // Never cull objects immediately surrounding/carrying an onboard camera lens
  const nearGuard = radius + 6;
  if (distSq <= nearGuard * nearGuard) {
    return { inView: true, distSq };
  }

  _cullSphere.center.set(x, y, z);
  _cullSphere.radius = radius;
  return {
    inView: frameVisibility.frustum.intersectsSphere(_cullSphere),
    distSq,
  };
}

/**
 * Splits instanced world transforms into spatial grid sectors so each sector gets
 * a tight bounding sphere for automatic Three.js frustum culling.
 */
export function sectorizeTransforms<T extends { position: [number, number, number] }>(
  items: T[],
  cols = 3,
  rows = 2
): T[][] {
  if (items.length <= 6) return items.length > 0 ? [items] : [];

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < items.length; i++) {
    const [x, , z] = items[i].position;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }

  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const buckets: T[][] = Array.from({ length: cols * rows }, () => []);

  for (let i = 0; i < items.length; i++) {
    const [x, , z] = items[i].position;
    const cx = Math.min(cols - 1, Math.max(0, Math.floor(((x - minX) / spanX) * cols)));
    const cz = Math.min(rows - 1, Math.max(0, Math.floor(((z - minZ) / spanZ) * rows)));
    buckets[cz * cols + cx].push(items[i]);
  }

  return buckets.filter((b) => b.length > 0);
}
