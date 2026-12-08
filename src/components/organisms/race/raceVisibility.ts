import * as THREE from 'three';

const _sphere = new THREE.Sphere();

export const frameVisibility = {
  focusTarget: new THREE.Vector3(),
  cameraPosition: new THREE.Vector3(),
  frustum: new THREE.Frustum(),
  projScreenMatrix: new THREE.Matrix4(),
  ready: false,
};

export const updateFrameVisibility = (
  camera: THREE.Camera,
  focusTarget: THREE.Vector3
): void => {
  camera.updateMatrixWorld();
  frameVisibility.cameraPosition.copy(camera.position);
  frameVisibility.focusTarget.copy(focusTarget);
  frameVisibility.projScreenMatrix.multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse
  );
  frameVisibility.frustum.setFromProjectionMatrix(frameVisibility.projScreenMatrix);
  frameVisibility.ready = true;
};

export const testSphereVisibility = (
  x: number,
  y: number,
  z: number,
  radius: number,
  maxDistSq: number
): { inView: boolean; distSq: number } => {
  if (!frameVisibility.ready) {
    return { inView: true, distSq: 0 };
  }

  const dx = x - frameVisibility.cameraPosition.x;
  const dy = y - frameVisibility.cameraPosition.y;
  const dz = z - frameVisibility.cameraPosition.z;
  const distSq = dx * dx + dy * dy + dz * dz;

  if (distSq > maxDistSq) {
    return { inView: false, distSq };
  }

  _sphere.center.set(x, y, z);
  _sphere.radius = radius;
  const inView = frameVisibility.frustum.intersectsSphere(_sphere);

  return { inView, distSq };
};

export const sectorizeTransforms = <T extends { position: [number, number, number] }>(
  transforms: T[],
  cols: number,
  rows: number
): T[][] => {
  if (transforms.length === 0) return [];
  const safeCols = Math.max(1, cols);
  const safeRows = Math.max(1, rows);

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < transforms.length; i++) {
    const [x, , z] = transforms[i].position;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }

  const spanX = Math.max(1e-3, maxX - minX);
  const spanZ = Math.max(1e-3, maxZ - minZ);
  const buckets = new Map<number, T[]>();

  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i];
    const [x, , z] = t.position;
    const col = Math.min(safeCols - 1, Math.floor(((x - minX) / spanX) * safeCols));
    const row = Math.min(safeRows - 1, Math.floor(((z - minZ) / spanZ) * safeRows));
    const key = row * safeCols + col;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = [];
      buckets.set(key, bucket);
    }
    bucket.push(t);
  }

  return Array.from(buckets.values());
};
