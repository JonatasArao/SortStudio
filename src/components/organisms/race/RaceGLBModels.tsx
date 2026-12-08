/// <reference types="vite/client" />
import React, { Component, ReactNode, useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { RaceTrackStyle } from '../../../types';
import {
  CIRCUIT_SAMPLES,
  DAYTONA_HALF_WIDTH,
  DAYTONA_LAKE_CENTER,
  LAKE_CENTER,
  TRACK_HALF_WIDTH,
  TRACK_SAMPLES,
  getCircuitConfig,
  getCircuitPosition,
  getNearestTrackInfo,
  terrainHeightAt,
} from './trackCircuit';
import { sectorizeTransforms } from './raceVisibility';

const MODEL_BASE = `${import.meta.env.BASE_URL}models/`;

export const CC0_MODELS = {
  cars: {
    f1: `${MODEL_BASE}cars/race-future.glb`,
    nascar: `${MODEL_BASE}cars/sedan-sports.glb`,
  },
  scenery: {
    grandStandCovered: `${MODEL_BASE}scenery/grandStandCovered.glb`,
    grandStandAwning: `${MODEL_BASE}scenery/grandStandAwning.glb`,
    pitsGarage: `${MODEL_BASE}scenery/pitsGarage.glb`,
    pitsOffice: `${MODEL_BASE}scenery/pitsOffice.glb`,
    tentClosedLong: `${MODEL_BASE}scenery/tentClosedLong.glb`,
    overheadLights: `${MODEL_BASE}scenery/overheadLights.glb`,
    bannerTowerRed: `${MODEL_BASE}scenery/bannerTowerRed.glb`,
    lightPostLarge: `${MODEL_BASE}scenery/lightPostLarge.glb`,
    camera: `${MODEL_BASE}scenery/camera_exclusive.glb`,
    flagCheckers: `${MODEL_BASE}scenery/flagCheckers.glb`,
    treeLarge: `${MODEL_BASE}scenery/treeLarge.glb`,
    treeOak: `${MODEL_BASE}scenery/tree_oak.glb`,
    treePalm: `${MODEL_BASE}scenery/tree_palmDetailedTall.glb`,
  },
} as const;

export function preloadCC0RaceAssets(trackStyle: RaceTrackStyle = 'interlagos') {
  useGLTF.preload(CC0_MODELS.scenery.grandStandCovered);
  useGLTF.preload(CC0_MODELS.scenery.grandStandAwning);
  useGLTF.preload(CC0_MODELS.scenery.pitsGarage);
  useGLTF.preload(CC0_MODELS.scenery.pitsOffice);
  useGLTF.preload(CC0_MODELS.scenery.tentClosedLong);
  useGLTF.preload(CC0_MODELS.scenery.overheadLights);
  useGLTF.preload(CC0_MODELS.scenery.bannerTowerRed);
  useGLTF.preload(CC0_MODELS.scenery.lightPostLarge);
  useGLTF.preload(CC0_MODELS.scenery.camera);
  useGLTF.preload(CC0_MODELS.scenery.flagCheckers);
  if (trackStyle === 'daytona') {
    useGLTF.preload(CC0_MODELS.scenery.treePalm);
  } else {
    useGLTF.preload(CC0_MODELS.scenery.treeLarge);
    useGLTF.preload(CC0_MODELS.scenery.treeOak);
  }
}

/**
 * Error boundary so any GLB load/decode failure degrades seamlessly to the procedural fallback.
 */
export class ModelErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

type PaintHueMode = 'blue' | 'red';

interface CachedLiveryEntry {
  texture: THREE.CanvasTexture;
  material: THREE.MeshPhysicalMaterial;
}

const liveryCache = new Map<string, CachedLiveryEntry>();
const MAX_LIVERY_CACHE = 72;

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}

/**
 * Generates and caches a participant-colored CanvasTexture + MeshPhysicalMaterial
 * from Kenney's shared CC0 colormap, recoloring ONLY the primary bodywork paint swatch
 * while keeping tires, dark glass, carbon/grey trim, rims, and lights intact.
 */
function getTintedCarBodyMaterial(
  sourceTexture: THREE.Texture | null | undefined,
  targetHex: string,
  paintMode: PaintHueMode
): THREE.MeshPhysicalMaterial {
  const normalizedHex = targetHex.trim().toLowerCase();
  const cacheKey = `${paintMode}:${normalizedHex}`;
  const existing = liveryCache.get(cacheKey);
  if (existing) return existing.material;

  const targetColor = new THREE.Color(normalizedHex);
  const [tH, tS, tL] = rgbToHsl(targetColor.r, targetColor.g, targetColor.b);

  const img = sourceTexture?.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined;
  const width = img && 'width' in img && img.width > 0 ? img.width : 512;
  const height = img && 'height' in img && img.height > 0 ? img.height : 512;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx && img) {
    ctx.drawImage(img as CanvasImageSource, 0, 0, width, height);
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i] / 255;
      const g = data[i + 1] / 255;
      const b = data[i + 2] / 255;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;

      const isPaintPixel =
        paintMode === 'blue'
          ? sat > 0.26 && b > r * 1.32 && b > g * 1.12
          : sat > 0.26 && r > b * 1.45 && r > g * 1.25;

      if (!isPaintPixel) continue;

      const [, , srcL] = rgbToHsl(r, g, b);
      // Preserve baked ambient occlusion shading delta around the swatch midpoint (~0.56)
      const shadedL = THREE.MathUtils.clamp(tL + (srcL - 0.56) * 0.65, 0.08, 0.94);
      const [nr, ng, nb] = hslToRgb(tH, Math.max(tS, 0.04), shadedL);
      data[i] = nr;
      data[i + 1] = ng;
      data[i + 2] = nb;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  const tintedTex = new THREE.CanvasTexture(canvas);
  tintedTex.colorSpace = THREE.SRGBColorSpace;
  tintedTex.flipY = sourceTexture ? sourceTexture.flipY : false;
  tintedTex.anisotropy = 4;
  tintedTex.needsUpdate = true;

  const material = new THREE.MeshPhysicalMaterial({
    map: tintedTex,
    roughness: 0.24,
    metalness: 0.32,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.15,
  });

  if (liveryCache.size >= MAX_LIVERY_CACHE) {
    const oldestKey = liveryCache.keys().next().value;
    if (oldestKey) {
      const old = liveryCache.get(oldestKey);
      old?.texture.dispose();
      old?.material.dispose();
      liveryCache.delete(oldestKey);
    }
  }

  liveryCache.set(cacheKey, { texture: tintedTex, material });
  return material;
}

interface NormalizedCarRig {
  root: THREE.Group;
  frontLeftSteer: THREE.Group | null;
  frontRightSteer: THREE.Group | null;
  wheels: THREE.Mesh[];
  bodyMeshes: THREE.Mesh[];
  baseTexture: THREE.Texture | null;
  sharedWheelMaterial: THREE.Material | null;
}

function buildNormalizedCarRig(sourceScene: THREE.Object3D): NormalizedCarRig {
  const cloned = sourceScene.clone(true);
  const root = new THREE.Group();
  // Kenney Car Kit GLBs face +Z; rotate +90deg around Y so front aligns with +X in GrandPrixRacer
  root.rotation.y = Math.PI / 2;

  let frontLeftSteer: THREE.Group | null = null;
  let frontRightSteer: THREE.Group | null = null;
  const wheelBySlot: (THREE.Mesh | null)[] = [null, null, null, null];
  const bodyMeshes: THREE.Mesh[] = [];
  let baseTexture: THREE.Texture | null = null;
  let sharedWheelMaterial: THREE.Material | null = null;

  const wheelNodes: { name: string; node: THREE.Object3D }[] = [];

  cloned.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;

      const mat = Array.isArray(child.material) ? child.material[0] : child.material;
      if (!baseTexture && mat && 'map' in mat && mat.map instanceof THREE.Texture) {
        baseTexture = mat.map;
      }

      const lname = child.name.toLowerCase();
      if (lname.includes('wheel')) {
        child.userData.spinAxis = 'x';
        if (!sharedWheelMaterial && mat) {
          sharedWheelMaterial = mat.clone();
          if (sharedWheelMaterial instanceof THREE.MeshStandardMaterial) {
            sharedWheelMaterial.roughness = 0.78;
            sharedWheelMaterial.metalness = 0.14;
          }
        }
        if (sharedWheelMaterial) {
          child.material = sharedWheelMaterial;
        }
        wheelNodes.push({ name: lname, node: child });
      } else {
        bodyMeshes.push(child);
      }
    }
  });

  // Reparent front wheels inside dedicated steering pivot groups at exact axle translations
  for (const { name, node } of wheelNodes) {
    if (name.includes('front') && name.includes('left')) {
      const steer = new THREE.Group();
      steer.position.copy(node.position);
      node.position.set(0, 0, 0);
      node.parent?.remove(node);
      steer.add(node);
      root.add(steer);
      frontLeftSteer = steer;
      wheelBySlot[0] = node as THREE.Mesh;
    } else if (name.includes('front') && name.includes('right')) {
      const steer = new THREE.Group();
      steer.position.copy(node.position);
      node.position.set(0, 0, 0);
      node.parent?.remove(node);
      steer.add(node);
      root.add(steer);
      frontRightSteer = steer;
      wheelBySlot[1] = node as THREE.Mesh;
    } else if ((name.includes('back') || name.includes('rear')) && name.includes('left')) {
      wheelBySlot[2] = node as THREE.Mesh;
    } else if ((name.includes('back') || name.includes('rear')) && name.includes('right')) {
      wheelBySlot[3] = node as THREE.Mesh;
    }
  }

  root.add(cloned);

  // Measure bounds and ground min.y flush at y = 0
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (!box.isEmpty()) {
    const centerX = (box.min.x + box.max.x) * 0.5;
    const centerZ = (box.min.z + box.max.z) * 0.5;
    root.position.set(-centerX, -box.min.y, -centerZ);
  }

  return {
    root,
    frontLeftSteer,
    frontRightSteer,
    wheels: wheelBySlot.filter((w): w is THREE.Mesh => Boolean(w)),
    bodyMeshes,
    baseTexture,
    sharedWheelMaterial,
  };
}

/**
 * Renders a downloaded CC0 GLB Formula 1 or NASCAR race car with dynamic per-participant
 * bodywork tinting, rotating wheels, steerable front axle, rear brake/ERS light, and aero trails.
 */
export const CC0RaceCarModel = ({
  category,
  color,
  rainLightRef,
  wheelRefs,
  frontLeftSteerRef,
  frontRightSteerRef,
  shadowTex,
  aeroTrailRef,
}: {
  category: 'f1' | 'nascar';
  color: string;
  rainLightRef: React.RefObject<THREE.MeshStandardMaterial | null>;
  wheelRefs: React.MutableRefObject<(THREE.Mesh | null)[]>;
  frontLeftSteerRef: React.RefObject<THREE.Group | null>;
  frontRightSteerRef: React.RefObject<THREE.Group | null>;
  shadowTex: THREE.Texture;
  aeroTrailRef: React.RefObject<THREE.Group | null>;
}) => {
  const url = category === 'f1' ? CC0_MODELS.cars.f1 : CC0_MODELS.cars.nascar;
  const paintMode: PaintHueMode = category === 'f1' ? 'blue' : 'red';
  const gltf = useGLTF(url);

  const rig = useMemo(() => buildNormalizedCarRig(gltf.scene), [gltf.scene]);

  // Apply cached dynamic livery material to bodywork meshes whenever participant color changes
  useEffect(() => {
    const bodyMat = getTintedCarBodyMaterial(rig.baseTexture, color, paintMode);
    rig.bodyMeshes.forEach((mesh) => {
      mesh.material = bodyMat;
    });
  }, [rig, color, paintMode]);

  // Bind wheel & steering refs for 60fps Zero-GC kinematics inside GrandPrixRacer
  useEffect(() => {
    wheelRefs.current = [
      rig.wheels[0] || null,
      rig.wheels[1] || null,
      rig.wheels[2] || null,
      rig.wheels[3] || null,
    ];
    if (frontLeftSteerRef && 'current' in frontLeftSteerRef) {
      (frontLeftSteerRef as React.MutableRefObject<THREE.Group | null>).current = rig.frontLeftSteer;
    }
    if (frontRightSteerRef && 'current' in frontRightSteerRef) {
      (frontRightSteerRef as React.MutableRefObject<THREE.Group | null>).current = rig.frontRightSteer;
    }
    return () => {
      wheelRefs.current = [];
      if (frontLeftSteerRef && 'current' in frontLeftSteerRef) {
        (frontLeftSteerRef as React.MutableRefObject<THREE.Group | null>).current = null;
      }
      if (frontRightSteerRef && 'current' in frontRightSteerRef) {
        (frontRightSteerRef as React.MutableRefObject<THREE.Group | null>).current = null;
      }
    };
  }, [rig, wheelRefs, frontLeftSteerRef, frontRightSteerRef]);

  return (
    <group>
      {/* Grounded contact shadow directly beneath chassis */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.15, 1.56]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={0.86} depthWrite={false} />
      </mesh>

      {/* Normalized CC0 Car Geometry (scaled slightly on NASCAR for authentic boxy presence) */}
      <group scale={category === 'nascar' ? [1.02, 0.94, 1.04] : [1.02, 1.0, 1.04]}>
        <primitive object={rig.root} />
      </group>

      {/* Dynamic Rear Rain / Brake Light */}
      <mesh position={category === 'f1' ? [-1.34, 0.29, 0] : [-1.28, 0.42, 0]}>
        <boxGeometry args={category === 'f1' ? [0.04, 0.09, 0.08] : [0.04, 0.075, 0.72]} />
        <meshStandardMaterial
          ref={rainLightRef}
          color="#ef4444"
          emissive="#ef4444"
          emissiveIntensity={category === 'f1' ? 0.55 : 0.45}
          roughness={0.2}
        />
      </mesh>

      {/* Slipstream / Aero Vortex Trails */}
      <group ref={aeroTrailRef} visible={false}>
        {[-0.44, 0.44].map((zPos, i) => (
          <mesh
            key={`cc0-trail-${i}`}
            position={category === 'f1' ? [-2.25, 0.62, zPos] : [-2.18, 0.66, zPos]}
          >
            <boxGeometry args={[1.85, 0.02, 0.04]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.42} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

// =================== SCENERY NORMALIZATION & PROP RENDERING ===================

interface NormalizedPropMetrics {
  offset: [number, number, number];
  size: [number, number, number];
}

function getNormalizedProp(
  scene: THREE.Object3D,
  castShadow = true,
  receiveShadow = true
): {
  cloned: THREE.Object3D;
  metrics: NormalizedPropMetrics;
} {
  const cloned = scene.clone(true);
  cloned.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(cloned);
  const sizeVec = new THREE.Vector3();
  const centerVec = new THREE.Vector3();
  box.getSize(sizeVec);
  box.getCenter(centerVec);

  cloned.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = castShadow;
      child.receiveShadow = receiveShadow;
    }
  });

  return {
    cloned,
    metrics: {
      offset: [-centerVec.x, -box.min.y, -centerVec.z],
      size: [sizeVec.x || 1, sizeVec.y || 1, sizeVec.z || 1],
    },
  };
}

/**
 * Renders a CC0 GLB prop normalized so its bottom sits flush at local y = 0 and X/Z centered.
 */
const NormalizedGLBProp = ({
  url,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = [1, 1, 1],
  castShadow = true,
  receiveShadow = true,
}: {
  url: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number] | number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}) => {
  const gltf = useGLTF(url);
  const groupRef = useRef<THREE.Group>(null);
  const { cloned, metrics } = useMemo(
    () => getNormalizedProp(gltf.scene, castShadow, receiveShadow),
    [gltf.scene, castShadow, receiveShadow]
  );
  const scaleArr: [number, number, number] =
    typeof scale === 'number' ? [scale, scale, scale] : scale;

  useEffect(() => {
    const g = groupRef.current;
    if (!g) return;
    g.matrixAutoUpdate = true;
    g.updateMatrix();
    g.updateMatrixWorld(true);
    g.traverse((obj) => {
      obj.matrixAutoUpdate = false;
    });
  }, [position, rotation, scale, cloned]);

  return (
    <group ref={groupRef} position={position} rotation={rotation} scale={scaleArr}>
      <primitive object={cloned} position={metrics.offset} />
    </group>
  );
};

interface PropTransformEntry {
  position: [number, number, number];
  rotationY: number;
  scale: [number, number, number];
}

const InstancedGLBSector = ({
  subMeshes,
  transforms,
  castShadow,
  receiveShadow,
}: {
  subMeshes: { geometry: THREE.BufferGeometry; material: THREE.Material | THREE.Material[] }[];
  transforms: PropTransformEntry[];
  castShadow: boolean;
  receiveShadow: boolean;
}) => {
  const meshGroupRef = useRef<THREE.Group>(null);

  useEffect(() => {
    const group = meshGroupRef.current;
    if (!group || transforms.length === 0) return;
    const dummy = new THREE.Object3D();
    group.children.forEach((child) => {
      if (!(child instanceof THREE.InstancedMesh)) return;
      for (let i = 0; i < transforms.length; i++) {
        const tr = transforms[i];
        dummy.position.set(tr.position[0], tr.position[1], tr.position[2]);
        dummy.rotation.set(0, tr.rotationY, 0);
        dummy.scale.set(tr.scale[0], tr.scale[1], tr.scale[2]);
        dummy.updateMatrix();
        child.setMatrixAt(i, dummy.matrix);
      }
      child.count = transforms.length;
      child.instanceMatrix.needsUpdate = true;
      child.computeBoundingSphere();
      child.matrixAutoUpdate = false;
      child.updateMatrix();
    });
    group.matrixAutoUpdate = false;
    group.updateMatrixWorld(true);
  }, [transforms, subMeshes]);

  return (
    <group ref={meshGroupRef}>
      {subMeshes.map((sub, idx) => (
        <instancedMesh
          key={`inst-${idx}`}
          args={[sub.geometry, sub.material, transforms.length]}
          castShadow={castShadow}
          receiveShadow={receiveShadow}
          frustumCulled
        />
      ))}
    </group>
  );
};

/**
 * Renders N copies of a multi-part CC0 GLB prop partitioned into spatial sectors so
 * Three.js frustum culling skips off-camera quadrants cleanly with minimal draw calls.
 */
const InstancedGLBProp = ({
  url,
  transforms,
  castShadow = false,
  receiveShadow = true,
  sectorCols = 3,
  sectorRows = 2,
}: {
  url: string;
  transforms: PropTransformEntry[];
  castShadow?: boolean;
  receiveShadow?: boolean;
  sectorCols?: number;
  sectorRows?: number;
}) => {
  const gltf = useGLTF(url);

  const subMeshes = useMemo(() => {
    const root = gltf.scene;
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const center = new THREE.Vector3();
    box.getCenter(center);
    const offset = new THREE.Vector3(-center.x, -box.min.y, -center.z);

    const extracted: {
      geometry: THREE.BufferGeometry;
      material: THREE.Material | THREE.Material[];
    }[] = [];

    root.traverse((child) => {
      if (child instanceof THREE.Mesh && child.geometry) {
        const g = child.geometry.clone();
        const mat = child.matrixWorld.clone();
        g.applyMatrix4(mat);
        g.translate(offset.x, offset.y, offset.z);
        extracted.push({ geometry: g, material: child.material });
      }
    });
    return extracted;
  }, [gltf.scene]);

  useEffect(() => {
    return () => {
      subMeshes.forEach((s) => s.geometry.dispose());
    };
  }, [subMeshes]);

  const sectors = useMemo(
    () => sectorizeTransforms(transforms, sectorCols, sectorRows),
    [transforms, sectorCols, sectorRows]
  );

  if (sectors.length === 0) return null;

  return (
    <group>
      {sectors.map((sectorTransforms, sIdx) => (
        <InstancedGLBSector
          key={`sector-${sIdx}`}
          subMeshes={subMeshes}
          transforms={sectorTransforms}
          castShadow={castShadow}
          receiveShadow={receiveShadow}
        />
      ))}
    </group>
  );
};

/**
 * CC0 Ready-Made Grandstands, Pit Complex, Towers, Tents, Trackside Cameras & Atlantic Forest
 * calibrated strictly clear of the physical Interlagos GP asphalt spline.
 */
export const CC0InterlagosSceneryProps = () => {
  const totalS = CIRCUIT_SAMPLES[TRACK_SAMPLES - 1].s;

  const landmarks = useMemo(() => {
    const startPose = getCircuitPosition(0, 0, 'interlagos');
    const retaOpostaMid = getCircuitPosition(0.325 * totalS, TRACK_HALF_WIDTH + 25, 'interlagos');
    const sennaStand = getCircuitPosition(0.056 * totalS, TRACK_HALF_WIDTH + 29, 'interlagos');
    const cam1 = getCircuitPosition(0.068 * totalS, -TRACK_HALF_WIDTH - 4.2, 'interlagos');
    const cam2 = getCircuitPosition(0.42 * totalS, -TRACK_HALF_WIDTH - 4.2, 'interlagos');
    const cam3 = getCircuitPosition(0.84 * totalS, -TRACK_HALF_WIDTH - 4.2, 'interlagos');
    return { startPose, retaOpostaMid, sennaStand, cams: [cam1, cam2, cam3] };
  }, [totalS]);

  const { oakTrees, tallTrees } = useMemo(() => {
    const oaks: { position: [number, number, number]; rotationY: number; scale: [number, number, number] }[] = [];
    const talls: { position: [number, number, number]; rotationY: number; scale: [number, number, number] }[] = [];

    for (let i = 0; i < 1200 && oaks.length + talls.length < 220; i++) {
      const r1 = Math.sin(i * 12.9898) * 43758.5453;
      const rand1 = r1 - Math.floor(r1);
      const r2 = Math.sin(i * 78.233) * 43758.5453;
      const rand2 = r2 - Math.floor(r2);
      const r3 = Math.sin(i * 39.346) * 43758.5453;
      const rand3 = r3 - Math.floor(r3);

      const x = (rand1 - 0.5) * 640;
      const z = (rand2 - 0.5) * 540;

      const nearest = getNearestTrackInfo(x, z, 'interlagos');
      if (nearest.dist < 29) continue;
      if (x > -112 && x < 182 && z > 106 && z < 216) continue;

      const ldx = (x - LAKE_CENTER.x) / (LAKE_CENTER.radiusX + 7);
      const ldz = (z - LAKE_CENTER.z) / (LAKE_CENTER.radiusZ + 7);
      if (ldx * ldx + ldz * ldz < 1.0) continue;

      const groundY = terrainHeightAt(x, z, 'interlagos');
      const entry = {
        position: [x, groundY - 0.15, z] as [number, number, number],
        rotationY: rand1 * Math.PI * 2,
        scale:
          i % 2 === 0
            ? ([5.5 + rand3 * 3.8, 5.2 + rand2 * 3.6, 5.5 + rand3 * 3.8] as [number, number, number])
            : ([7.2 + rand3 * 4.5, 5.4 + rand2 * 3.2, 7.2 + rand3 * 4.5] as [number, number, number]),
      };

      if (i % 2 === 0) oaks.push(entry);
      else talls.push(entry);
    }
    return { oakTrees: oaks, tallTrees: talls };
  }, []);

  const lightPosts = useMemo(() => {
    const items: { position: [number, number, number]; rotationY: number; scale: [number, number, number] }[] = [];
    for (let i = 0; i < 16; i++) {
      const frac = i / 16;
      const p = getCircuitPosition(frac * totalS, TRACK_HALF_WIDTH + 13.5, 'interlagos');
      items.push({
        position: [p.x, p.y - 0.1, p.z],
        rotationY: p.angle - Math.PI / 2,
        scale: [9, 9, 9],
      });
    }
    return items;
  }, [totalS]);

  const cameraProps = useMemo(
    () =>
      landmarks.cams.map((c) => ({
        position: [c.x, c.y, c.z] as [number, number, number],
        rotationY: c.angle,
        scale: [4.5, 4.5, 4.5] as [number, number, number],
      })),
    [landmarks.cams]
  );

  return (
    <group>
      {/* Setor A: Main Straight Covered CC0 Grandstands */}
      {[-42, -14, 14, 42, 70].map((gx, i) => (
        <NormalizedGLBProp
          key={`int-main-gs-${i}`}
          url={i % 2 === 0 ? CC0_MODELS.scenery.grandStandCovered : CC0_MODELS.scenery.grandStandAwning}
          position={[gx, 9.2 + gx * 0.052, 182]}
          rotation={[0, Math.PI, 0.054]}
          scale={[26, 13, 18]}
        />
      ))}

      {/* Interlagos Pit Building / Paddock Complex (CC0 Pits Garage + Office) */}
      {[-44, -22, 0, 22, 44].map((px, i) => (
        <NormalizedGLBProp
          key={`int-pit-${i}`}
          url={i === 2 ? CC0_MODELS.scenery.pitsOffice : CC0_MODELS.scenery.pitsGarage}
          position={[px + 12, 9.8 + px * 0.052, 122.5]}
          rotation={[0, 0, 0.054]}
          scale={[21, 13.5, 11]}
        />
      ))}

      {/* Team Hospitality & Fan Zone Tents behind Main Grandstand (no shadow cast) */}
      {[-68, -28, 36, 76].map((tx, i) => (
        <NormalizedGLBProp
          key={`int-tent-${i}`}
          url={CC0_MODELS.scenery.tentClosedLong}
          position={[tx, terrainHeightAt(tx, 200, 'interlagos') - 0.1, 200]}
          rotation={[0, 0, 0]}
          scale={[11, 8.5, 9]}
          castShadow={false}
        />
      ))}

      {/* Interlagos Race Control Timing Tower */}
      <NormalizedGLBProp
        url={CC0_MODELS.scenery.bannerTowerRed}
        position={[88, 15.1, 122.5]}
        rotation={[0, Math.PI * 0.75, 0]}
        scale={[15, 20, 15]}
      />

      {/* Setor G: Reta Oposta Grandstand Row */}
      <group
        position={[landmarks.retaOpostaMid.x, landmarks.retaOpostaMid.y - 0.5, landmarks.retaOpostaMid.z]}
        rotation={[0, landmarks.retaOpostaMid.angle, 0]}
      >
        {[-28, 0, 28].map((ox, i) => (
          <NormalizedGLBProp
            key={`int-oposta-gs-${i}`}
            url={CC0_MODELS.scenery.grandStandCovered}
            position={[ox, 0, 0]}
            rotation={[0, Math.PI, 0]}
            scale={[26, 11.5, 14]}
          />
        ))}
      </group>

      {/* Arquibancada S do Senna */}
      <group
        position={[landmarks.sennaStand.x, landmarks.sennaStand.y - 0.5, landmarks.sennaStand.z]}
        rotation={[0, landmarks.sennaStand.angle, 0]}
      >
        {[-15, 15].map((sx, i) => (
          <NormalizedGLBProp
            key={`int-senna-gs-${i}`}
            url={CC0_MODELS.scenery.grandStandAwning}
            position={[sx, 0, 0]}
            rotation={[0, Math.PI, 0]}
            scale={[24, 10.5, 13]}
          />
        ))}
      </group>

      {/* Checkered Flags flanking Start/Finish (no shadow cast) */}
      <NormalizedGLBProp
        url={CC0_MODELS.scenery.flagCheckers}
        position={[landmarks.startPose.x + 2, landmarks.startPose.y, landmarks.startPose.z + TRACK_HALF_WIDTH + 2.2]}
        rotation={[0, landmarks.startPose.angle, 0]}
        scale={[7, 7, 7]}
        castShadow={false}
      />
      <NormalizedGLBProp
        url={CC0_MODELS.scenery.flagCheckers}
        position={[landmarks.startPose.x + 2, landmarks.startPose.y, landmarks.startPose.z - TRACK_HALF_WIDTH - 2.2]}
        rotation={[0, landmarks.startPose.angle, 0]}
        scale={[7, 7, 7]}
        castShadow={false}
      />

      {/* Sector-Culled Instanced Light Posts, Trackside Cameras & Atlantic Forest CC0 Trees */}
      <InstancedGLBProp url={CC0_MODELS.scenery.lightPostLarge} transforms={lightPosts} castShadow={false} receiveShadow={false} sectorCols={2} sectorRows={2} />
      <InstancedGLBProp url={CC0_MODELS.scenery.camera} transforms={cameraProps} castShadow={false} receiveShadow={false} sectorCols={1} sectorRows={1} />
      <InstancedGLBProp url={CC0_MODELS.scenery.treeOak} transforms={oakTrees} castShadow={false} receiveShadow={false} sectorCols={3} sectorRows={2} />
      <InstancedGLBProp url={CC0_MODELS.scenery.treeLarge} transforms={tallTrees} castShadow={false} receiveShadow={false} sectorCols={3} sectorRows={2} />
    </group>
  );
};

/**
 * CC0 Ready-Made Stadium Grandstands, Pit Garages, Scoring Tower, Light Masts & Florida Palms
 * calibrated strictly clear of the 31°-banked Daytona Tri-Oval asphalt spline.
 */
export const CC0DaytonaSceneryProps = () => {
  const totalS = getCircuitConfig('daytona').perimeter;
  const startPose = useMemo(() => getCircuitPosition(0, 0, 'daytona'), []);

  const palmTrees = useMemo(() => {
    const items: { position: [number, number, number]; rotationY: number; scale: [number, number, number] }[] = [];
    for (let i = 0; i < 1400 && items.length < 185; i++) {
      const r1 = Math.sin(i * 17.139) * 43758.5453;
      const rand1 = r1 - Math.floor(r1);
      const r2 = Math.sin(i * 63.719) * 43758.5453;
      const rand2 = r2 - Math.floor(r2);
      const r3 = Math.sin(i * 29.417) * 43758.5453;
      const rand3 = r3 - Math.floor(r3);

      const x = (rand1 - 0.5) * 800;
      const z = (rand2 - 0.5) * 580;

      const nearest = getNearestTrackInfo(x, z, 'daytona');
      if (nearest.dist < 42) continue;
      if (x > -195 && x < 195 && z > 35 && z < 240) continue;

      const ldx = (x - DAYTONA_LAKE_CENTER.x) / (DAYTONA_LAKE_CENTER.radiusX + 8);
      const ldz = (z - DAYTONA_LAKE_CENTER.z) / (DAYTONA_LAKE_CENTER.radiusZ + 8);
      if (ldx * ldx + ldz * ldz < 1.0) continue;

      const groundY = terrainHeightAt(x, z, 'daytona');
      const s = 5.4 + rand3 * 4.2;
      items.push({
        position: [x, groundY - 0.12, z],
        rotationY: rand1 * Math.PI * 2,
        scale: [s, s * (0.95 + rand2 * 0.35), s],
      });
    }
    return items;
  }, []);

  const floodlights = useMemo(() => {
    const coords: [number, number, number, number][] = [
      [-135, 0, 198, Math.PI],
      [-45, 0, 212, Math.PI],
      [45, 0, 212, Math.PI],
      [135, 0, 198, Math.PI],
      [298, 0, 0, -Math.PI / 2],
      [135, 0, -155, 0],
      [-135, 0, -155, 0],
      [-298, 0, 0, Math.PI / 2],
    ];
    return coords.map(([x, y, z, rot]) => ({
      position: [x, y, z] as [number, number, number],
      rotationY: rot,
      scale: [28, 44, 28] as [number, number, number],
    }));
  }, []);

  const tracksideCameras = useMemo(() => {
    return [0.08, 0.35, 0.65, 0.88].map((frac) => {
      const p = getCircuitPosition(frac * totalS, -DAYTONA_HALF_WIDTH - 6.8, 'daytona');
      return {
        position: [p.x, 0, p.z] as [number, number, number],
        rotationY: p.angle,
        scale: [5, 5, 5] as [number, number, number],
      };
    });
  }, [totalS]);

  const pitBoxes = useMemo(
    () => [
      { x: -72, z: 97.5, rot: -0.18 },
      { x: -48, z: 100.5, rot: -0.12 },
      { x: -24, z: 102.5, rot: -0.05 },
      { x: 0, z: 103.2, rot: 0 },
      { x: 24, z: 102.5, rot: 0.05 },
      { x: 48, z: 100.5, rot: 0.12 },
      { x: 72, z: 97.5, rot: 0.18 },
    ],
    []
  );

  return (
    <group>
      {/* 3-Wing Curved Daytona Tri-Oval CC0 Grandstands */}
      {[
        { x: 0, z: 192, rotY: 0, count: 5, step: 29 },
        { x: -124, z: 166, rotY: -0.28, count: 3, step: 31 },
        { x: 124, z: 166, rotY: 0.28, count: 3, step: 31 },
      ].map((wing, wIdx) => (
        <group key={`day-gs-wing-${wIdx}`} position={[wing.x, 0, wing.z]} rotation={[0, wing.rotY, 0]}>
          {Array.from({ length: wing.count }).map((_, i) => {
            const ox = (i - (wing.count - 1) / 2) * wing.step;
            return (
              <NormalizedGLBProp
                key={`day-gs-${wIdx}-${i}`}
                url={i % 2 === 0 ? CC0_MODELS.scenery.grandStandCovered : CC0_MODELS.scenery.grandStandAwning}
                position={[ox, 0, 0]}
                rotation={[0, Math.PI, 0]}
                scale={[28, 20, 26]}
              />
            );
          })}
        </group>
      ))}

      {/* Curved Daytona Infield Pit Garages & Team Offices */}
      {pitBoxes.map((pb, i) => (
        <NormalizedGLBProp
          key={`day-pit-${i}`}
          url={i === 3 ? CC0_MODELS.scenery.pitsOffice : CC0_MODELS.scenery.pitsGarage}
          position={[pb.x, 0, pb.z]}
          rotation={[0, pb.rot, 0]}
          scale={[14, 7.5, 7.5]}
        />
      ))}

      {/* Daytona Infield Fan Zone Hospitality Tents beside Lake Lloyd (no shadow cast) */}
      {[-52, 52].map((tx, i) => (
        <NormalizedGLBProp
          key={`day-tent-${i}`}
          url={CC0_MODELS.scenery.tentClosedLong}
          position={[tx, 0, 74]}
          rotation={[0, Math.PI, 0]}
          scale={[13, 8, 9]}
          castShadow={false}
        />
      ))}

      {/* Daytona Scoring Pylon Tower */}
      <NormalizedGLBProp
        url={CC0_MODELS.scenery.bannerTowerRed}
        position={[92, 0, 46]}
        rotation={[0, Math.PI * 0.25, 0]}
        scale={[16, 26, 16]}
      />

      {/* Checkered Flags at Tri-Oval Start/Finish (no shadow cast) */}
      <NormalizedGLBProp
        url={CC0_MODELS.scenery.flagCheckers}
        position={[startPose.x + 2, 0, startPose.z - DAYTONA_HALF_WIDTH - 6.5]}
        rotation={[0, startPose.angle, 0]}
        scale={[7.5, 7.5, 7.5]}
        castShadow={false}
      />

      {/* Sector-Culled Instanced Stadium Floodlights, Trackside Cameras & Florida Coastal Palms */}
      <InstancedGLBProp url={CC0_MODELS.scenery.lightPostLarge} transforms={floodlights} castShadow={false} receiveShadow={false} sectorCols={2} sectorRows={2} />
      <InstancedGLBProp url={CC0_MODELS.scenery.camera} transforms={tracksideCameras} castShadow={false} receiveShadow={false} sectorCols={1} sectorRows={1} />
      <InstancedGLBProp url={CC0_MODELS.scenery.treePalm} transforms={palmTrees} castShadow={false} receiveShadow={false} sectorCols={3} sectorRows={2} />
    </group>
  );
};
