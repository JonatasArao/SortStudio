import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Billboard, Text } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { RaceTrackStyle } from '../../../types';
import {
  CC0DaytonaSceneryProps,
  CC0InterlagosSceneryProps,
  ModelErrorBoundary,
} from './RaceGLBModels';
import {
  TRACK_HALF_WIDTH,
  TRACK_WIDTH,
  DAYTONA_HALF_WIDTH,
  DAYTONA_TRACK_WIDTH,
  CIRCUIT_SAMPLES,
  TRACK_SAMPLES,
  CAR_VISUAL_SCALE,
  GRID_FIRST_DIST,
  GRID_STEP_DIST,
  GRID_LANE_MAG,
  DRS_ZONE_1_START,
  DRS_ZONE_1_END,
  DRS_ZONE_2_START,
  DRS_ZONE_2_END,
  LAKE_CENTER,
  DAYTONA_LAKE_CENTER,
  getCircuitConfig,
  getCircuitPosition,
  getCelebrationArenaPose,
  getNearestTrackInfo,
  getNearestNonLocalTrackDist,
  getInterlagosBarrierOffset,
  createCircuitRibbonGeometry,
  createVerticalWallRibbonGeometry,
  createPitLaneRibbonGeometry,
  createDaytonaPitLaneGeometry,
  createCircuitBarrierGeometry,
  createDaytonaEmbankmentGeometry,
  createTerrainGeometry,
  terrainHeightAt,
} from './trackCircuit';
import {
  LiveRacerTelemetry,
  SimFrame,
  SIM_FPS,
} from './raceSimulation';
import { testSphereVisibility } from './raceVisibility';

// Pre-allocated helpers at module scope for Zero-GC in 60fps useFrame loops
const _fxDummy = new THREE.Object3D();
const _fxColor = new THREE.Color();
const WATER_NORMAL_SCALE = new THREE.Vector2(0.27, 0.27);

// Shared module-level car geometry & wheel/smoke caches (eliminates 20x duplicate allocations)
let _sharedMonopostoGeoms: {
  spineGeom: THREE.ExtrudeGeometry;
  noseGeom: THREE.ExtrudeGeometry;
  sidepodGeom: THREE.ExtrudeGeometry;
  haloGeom: THREE.TubeGeometry;
  haloPillarGeom: THREE.TubeGeometry;
} | null = null;

function getSharedMonopostoGeometries() {
  if (_sharedMonopostoGeoms) return _sharedMonopostoGeoms;

  const spineShape = new THREE.Shape();
  spineShape.moveTo(-1.18, 0.08);
  spineShape.lineTo(0.56, 0.08);
  spineShape.lineTo(0.56, 0.30);
  spineShape.lineTo(0.24, 0.32);
  spineShape.lineTo(-0.02, 0.50);
  spineShape.lineTo(-0.28, 0.48);
  spineShape.lineTo(-0.98, 0.44);
  spineShape.lineTo(-1.18, 0.22);
  spineShape.closePath();

  const spineGeom = new THREE.ExtrudeGeometry(spineShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.024,
    bevelSegments: 2,
  });
  spineGeom.translate(0, 0, -0.12);
  spineGeom.computeVertexNormals();

  const noseShape = new THREE.Shape();
  noseShape.moveTo(0.50, -0.13);
  noseShape.lineTo(1.38, -0.052);
  noseShape.lineTo(1.42, 0);
  noseShape.lineTo(1.38, 0.052);
  noseShape.lineTo(0.50, 0.13);
  noseShape.closePath();

  const noseGeom = new THREE.ExtrudeGeometry(noseShape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  noseGeom.rotateX(Math.PI / 2);
  noseGeom.computeVertexNormals();

  const sidepodShape = new THREE.Shape();
  sidepodShape.moveTo(-0.78, 0.085);
  sidepodShape.lineTo(0.32, 0.095);
  sidepodShape.lineTo(0.34, 0.29);
  sidepodShape.lineTo(-0.18, 0.31);
  sidepodShape.lineTo(-0.74, 0.17);
  sidepodShape.closePath();

  const sidepodGeom = new THREE.ExtrudeGeometry(sidepodShape, {
    depth: 0.21,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.022,
    bevelSegments: 2,
  });
  sidepodGeom.translate(0, 0, -0.105);
  sidepodGeom.computeVertexNormals();

  const haloCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, 0.41, -0.155),
    new THREE.Vector3(0.24, 0.455, -0.105),
    new THREE.Vector3(0.36, 0.425, 0),
    new THREE.Vector3(0.24, 0.455, 0.105),
    new THREE.Vector3(-0.02, 0.41, 0.155),
  ]);
  const haloGeom = new THREE.TubeGeometry(haloCurve, 18, 0.021, 8, false);

  const haloPillarCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.45, 0.29, 0),
    new THREE.Vector3(0.36, 0.425, 0),
  ]);
  const haloPillarGeom = new THREE.TubeGeometry(haloPillarCurve, 6, 0.018, 8, false);

  _sharedMonopostoGeoms = { spineGeom, noseGeom, sidepodGeom, haloGeom, haloPillarGeom };
  return _sharedMonopostoGeoms;
}

let _sharedStockGeoms: {
  bodyGeom: THREE.ExtrudeGeometry;
  flareGeom: THREE.ExtrudeGeometry;
} | null = null;

function getSharedStockCarGeometries() {
  if (_sharedStockGeoms) return _sharedStockGeoms;

  const shape = new THREE.Shape();
  shape.moveTo(-1.22, 0.11);
  shape.lineTo(1.24, 0.105);
  shape.lineTo(1.27, 0.26);
  shape.lineTo(1.06, 0.32);
  shape.lineTo(0.45, 0.37);
  shape.lineTo(0.10, 0.62);
  shape.lineTo(-0.38, 0.62);
  shape.lineTo(-0.92, 0.43);
  shape.lineTo(-1.21, 0.40);
  shape.lineTo(-1.23, 0.22);
  shape.closePath();

  const bodyGeom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.92,
    bevelEnabled: true,
    bevelThickness: 0.042,
    bevelSize: 0.036,
    bevelSegments: 2,
  });
  bodyGeom.translate(0, 0, -0.46);
  bodyGeom.computeVertexNormals();

  const flareShape = new THREE.Shape();
  flareShape.moveTo(-1.08, 0.14);
  flareShape.lineTo(1.10, 0.14);
  flareShape.lineTo(1.02, 0.32);
  flareShape.lineTo(0.38, 0.37);
  flareShape.lineTo(-0.98, 0.38);
  flareShape.closePath();

  const flareGeom = new THREE.ExtrudeGeometry(flareShape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  flareGeom.translate(0, 0, -0.025);
  flareGeom.computeVertexNormals();

  _sharedStockGeoms = { bodyGeom, flareGeom };
  return _sharedStockGeoms;
}

const _sharedWheelMatsCache = new Map<string, THREE.Material[]>();
const _sharedDoorTexCache = new Map<string, THREE.CanvasTexture>();
let _sharedSmokeGeom: THREE.SphereGeometry | null = null;
let _sharedSmokeMat: THREE.MeshBasicMaterial | null = null;

function getSharedSmokeResources() {
  if (!_sharedSmokeGeom) {
    _sharedSmokeGeom = new THREE.SphereGeometry(0.25, 6, 6);
  }
  if (!_sharedSmokeMat) {
    _sharedSmokeMat = new THREE.MeshBasicMaterial({
      color: '#e2e8f0',
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
  }
  return { geom: _sharedSmokeGeom, mat: _sharedSmokeMat };
}

/**
 * Generates procedural studio environment reflections without external HDR network fetches.
 */
export const ProceduralEnvironment = ({
  trackStyle = 'interlagos',
}: {
  trackStyle?: RaceTrackStyle;
}) => {
  const { gl, scene } = useThree();
  const isDaytona = trackStyle === 'daytona';

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = isDaytona ? 0.85 : 0.72;

    return () => {
      scene.environment = null;
      envTarget.dispose();
      pmrem.dispose();
    };
  }, [gl, scene, isDaytona]);

  const skyTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      if (isDaytona) {
        // Bright sunny Daytona 500 Florida coastal sky
        grad.addColorStop(0.0, '#0284c7');
        grad.addColorStop(0.28, '#0ea5e9');
        grad.addColorStop(0.56, '#38bdf8');
        grad.addColorStop(0.78, '#bae6fd');
        grad.addColorStop(0.9, '#e0f2fe');
        grad.addColorStop(1.0, '#f1f5f9');
      } else {
        grad.addColorStop(0.0, '#0369a1');
        grad.addColorStop(0.28, '#0ea5e9');
        grad.addColorStop(0.54, '#7dd3fc');
        grad.addColorStop(0.76, '#bae6fd');
        grad.addColorStop(0.88, '#e0f2fe');
        grad.addColorStop(1.0, '#cbd5e1');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 256);

      ctx.fillStyle = isDaytona ? 'rgba(255, 255, 255, 0.36)' : 'rgba(255, 255, 255, 0.24)';
      for (let i = 0; i < (isDaytona ? 26 : 22); i++) {
        const cx = ((i * 89 + 23) % 512);
        const cy = (isDaytona ? 116 : 132) + ((i * 19) % 44);
        const rx = 28 + (i % 4) * 16;
        const ry = 7 + (i % 3) * 4;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [isDaytona]);

  useEffect(() => {
    return () => {
      skyTexture.dispose();
    };
  }, [skyTexture]);

  return (
    <>
      <color attach="background" args={[isDaytona ? '#cce9fc' : '#bae6fd']} />
      <fogExp2 attach="fog" args={[isDaytona ? '#e0f2fe' : '#cfe8f7', isDaytona ? 0.00095 : 0.0014]} />
      <mesh scale={[-1, 1, 1]}>
        <sphereGeometry args={[640, 24, 18]} />
        <meshBasicMaterial map={skyTexture} side={THREE.BackSide} depthWrite={false} fog={false} />
      </mesh>
    </>
  );
};

function createAsphaltMaps(maxAnisotropy: number, isDaytona = false) {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 512;
  colorCanvas.height = 512;
  const ctx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 512;
  const rCtx = roughCanvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = isDaytona ? '#2b303a' : '#242831';
    ctx.fillRect(0, 0, 512, 512);

    const grooves = ctx.createLinearGradient(0, 0, 512, 0);
    if (isDaytona) {
      grooves.addColorStop(0.0, 'rgba(18, 21, 28, 0.20)');
      grooves.addColorStop(0.24, 'rgba(9, 11, 15, 0.36)');
      grooves.addColorStop(0.5, 'rgba(7, 9, 14, 0.46)');
      grooves.addColorStop(0.76, 'rgba(9, 11, 15, 0.36)');
      grooves.addColorStop(1.0, 'rgba(18, 21, 28, 0.28)');
    } else {
      grooves.addColorStop(0.0, 'rgba(18, 20, 26, 0.25)');
      grooves.addColorStop(0.14, 'rgba(25, 28, 36, 0)');
      grooves.addColorStop(0.35, 'rgba(10, 12, 16, 0.42)');
      grooves.addColorStop(0.5, 'rgba(7, 9, 13, 0.56)');
      grooves.addColorStop(0.65, 'rgba(10, 12, 16, 0.42)');
      grooves.addColorStop(0.86, 'rgba(25, 28, 36, 0)');
      grooves.addColorStop(1.0, 'rgba(18, 20, 26, 0.25)');
    }
    ctx.fillStyle = grooves;
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 9500; i++) {
      const x = (i * 73) % 512;
      const y = (i * 197 + Math.floor(i / 512) * 31) % 512;
      const shade =
        i % 4 === 0
          ? 'rgba(255,255,255,0.055)'
          : i % 3 === 0
          ? 'rgba(200,210,225,0.035)'
          : 'rgba(0,0,0,0.12)';
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, 2, 2);
    }

    if (isDaytona) {
      // Iconic NASCAR Double Yellow Inner Apron Boundary Lines (u near 0)
      ctx.fillStyle = '#facc15';
      ctx.fillRect(7, 0, 7, 512);
      ctx.fillRect(19, 0, 7, 512);

      // Subtle dashed lane dividers across 3-wide racing grooves
      ctx.fillStyle = 'rgba(248, 250, 252, 0.28)';
      for (let y = 0; y < 512; y += 64) {
        ctx.fillRect(184, y, 4, 22);
        ctx.fillRect(334, y, 4, 22);
      }

      // Crisp White Outer SAFER Wall Boundary Line (u near 1)
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(492, 0, 11, 512);
    } else {
      // Crisp FIA white track limit lines
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(10, 0, 11, 512);
      ctx.fillRect(491, 0, 11, 512);
    }
  }

  if (rCtx) {
    // Rougher shoulders (~225), smoother rubbered-in racing grooves (~140)
    const rGrad = rCtx.createLinearGradient(0, 0, 512, 0);
    rGrad.addColorStop(0.0, '#e2e2e2');
    rGrad.addColorStop(0.25, '#a4a4a4');
    rGrad.addColorStop(0.5, '#8c8c8c');
    rGrad.addColorStop(0.75, '#a4a4a4');
    rGrad.addColorStop(1.0, '#e2e2e2');
    rCtx.fillStyle = rGrad;
    rCtx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 6000; i++) {
      const x = (i * 89) % 512;
      const y = (i * 163) % 512;
      rCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)';
      rCtx.fillRect(x, y, 2, 2);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

function createApronTexture(maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#333a47';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
      const x = (i * 53) % 256;
      const y = (i * 131) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, y, 2, 2);
    }
    // Crisp infield grass border strip on apron edge
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(8, 0, 5, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createPitAsphaltTexture(maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#2c323e';
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 2400; i++) {
      const x = (i * 53) % 256;
      const y = (i * 131) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.1)';
      ctx.fillRect(x, y, 2, 2);
    }

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(14, 0, 6, 256);
    ctx.fillRect(236, 0, 6, 256);
    ctx.fillStyle = '#eab308';
    for (let y = 0; y < 256; y += 32) {
      ctx.fillRect(126, y, 4, 18);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createKerbTexture(maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Authentic Interlagos Brazilian Flag Kerbs (Green / Yellow / White)
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 64, 64, 64);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 128, 64, 64);

    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, 0, 64, 4);
    ctx.fillRect(0, 64, 64, 4);
    ctx.fillRect(0, 128, 64, 4);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.fillRect(0, 0, 10, 192);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createGravelTexture(maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#b6ad9d';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 6500; i++) {
      const x = (i * 67 + Math.floor(i / 256) * 19) % 256;
      const y = (i * 151) % 256;
      ctx.fillStyle =
        i % 3 === 0 ? 'rgba(255,250,240,0.22)' : i % 2 === 0 ? 'rgba(85,75,62,0.24)' : 'rgba(130,120,104,0.18)';
      ctx.fillRect(x, y, 2, 2);
    }
    // Subtle FIA raked gravel lines
    ctx.fillStyle = 'rgba(68, 60, 48, 0.12)';
    for (let x = 0; x < 256; x += 16) {
      ctx.fillRect(x, 0, 3, 256);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createTurfTexture(maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d4e6cf';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#c6dcb8';
    for (let y = 0; y < 512; y += 64) {
      ctx.fillRect(0, y, 512, 32);
    }
    for (let i = 0; i < 6500; i++) {
      const x = (i * 113) % 512;
      const y = (i * 251) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(20,40,15,0.12)';
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(52, 52);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createWaterNormalMap(maxAnisotropy: number) {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const dx = Math.cos(u * 4 + v * 2) * 0.35 + Math.cos(u * 7 - v * 5) * 0.2;
      const dy = Math.sin(v * 5 + u * 3) * 0.35 + Math.sin(v * 8 + u * 4) * 0.2;
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((dx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((dy * 0.5 + 0.5) * 255);
      data[idx + 2] = 240;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}


function createCatchFenceTexture(maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    // Fine diagonal chain-link steel mesh
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.lineWidth = 2;
    for (let i = -256; i < 512; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(i, 256);
      ctx.lineTo(i + 256, 0);
      ctx.stroke();
    }
    // Heavy horizontal NASCAR/FIA tension cables
    ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
    [32, 92, 154, 218].forEach((y) => {
      ctx.fillRect(0, y, 256, 5);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSuperOvalTurfEmblemTexture(maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 0, 1024, 256);

    // Mowed infield grass stripes
    ctx.fillStyle = '#166534';
    for (let x = 0; x < 1024; x += 64) {
      ctx.fillRect(x, 0, 32, 256);
    }

    // Neutral competition yellow/red/slate speedway accent ribbons
    ctx.fillStyle = '#facc15';
    ctx.fillRect(44, 20, 936, 22);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(44, 214, 936, 22);
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(44, 194, 936, 16);

    // Bold painted white "SUPER OVAL" stadium turf typography
    ctx.save();
    ctx.translate(512, 134);
    ctx.transform(1, 0, -0.18, 1, 0, 0);
    ctx.font = '900 110px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#0f172a';
    ctx.strokeText('SUPER OVAL', 0, 0);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('SUPER OVAL', 0, 0);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createRacingWheelTexture(ringColor: string, spokeCount: number, isStock: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = 128;
    const cy = 128;
    // Matte rubber sidewall base
    ctx.fillStyle = '#14171d';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle concentric sidewall contour
    ctx.strokeStyle = '#20242d';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, 114, 0, Math.PI * 2);
    ctx.stroke();

    // Compound / sidewall stripe ring
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = isStock ? 7 : 6;
    ctx.beginPath();
    if (isStock) {
      ctx.setLineDash([34, 16]);
      ctx.arc(cx, cy, 102, 0, Math.PI * 2);
    } else {
      ctx.setLineDash([74, 16]);
      ctx.arc(cx, cy, 98, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Recessed brake rotor/rim well
    ctx.fillStyle = '#090b10';
    ctx.beginPath();
    ctx.arc(cx, cy, isStock ? 82 : 76, 0, Math.PI * 2);
    ctx.fill();

    // Rim lip
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, isStock ? 80 : 74, 0, Math.PI * 2);
    ctx.stroke();

    // Alloy spokes (so wheel spin reads sharply in motion)
    ctx.strokeStyle = isStock ? '#e2e8f0' : '#94a3b8';
    ctx.lineWidth = isStock ? 8 : 6;
    ctx.lineCap = 'round';
    for (let s = 0; s < spokeCount; s++) {
      const a = (s / spokeCount) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18);
      ctx.lineTo(cx + Math.cos(a) * (isStock ? 76 : 70), cy + Math.sin(a) * (isStock ? 76 : 70));
      ctx.stroke();
    }

    // Center wheel locknut
    ctx.fillStyle = isStock ? '#facc15' : '#e11d48';
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createDoorNumberTexture(carNumber: number, accentColor: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 0, 256, 18);
    ctx.fillRect(0, 142, 256, 18);

    ctx.save();
    ctx.translate(128, 84);
    ctx.transform(1, 0, -0.18, 1, 0, 0);
    ctx.font = '900 104px "Barlow Condensed", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#0f172a';
    const label = String(((carNumber % 99) + 1)).padStart(2, '0');
    ctx.strokeText(label, 0, 0);
    ctx.fillStyle = '#0f172a';
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createBrakeMarkerTexture(label: string, maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 128, 96);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, 128, 14);
    ctx.fillRect(0, 82, 128, 14);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 46px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 64, 50);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createCheckeredTexture(maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#0f172a';
    for (let i = 0; i < 16; i++) {
      for (let j = 0; j < 4; j++) {
        if ((i + j) % 2 === 0) {
          ctx.fillRect(i * 32, j * 32, 32, 32);
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 60);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.32)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

const StartLightGantry = ({
  lightsCount,
  isLightsOut,
  trackStyle = 'interlagos',
}: {
  lightsCount: number;
  isLightsOut: boolean;
  trackStyle?: RaceTrackStyle;
}) => {
  const isDaytona = trackStyle === 'daytona';
  const cfg = getCircuitConfig(trackStyle);
  const halfW = cfg.trackHalfWidth;
  const trackW = cfg.trackWidth;
  const startPose = useMemo(() => getCircuitPosition(0, 0, trackStyle), [trackStyle]);

  // Daytona uses strictly vertical towers anchored outside the 18° banked track & SAFER wall;
  // Interlagos sits upright along the flat-banked Subida dos Boxes climb.
  const baseY = isDaytona ? 0 : startPose.y;
  const innerTowerZ = isDaytona ? -(halfW + 2.6) : -(halfW + 2.0);
  const outerTowerZ = isDaytona ? halfW + 2.1 : halfW + 2.0;
  const spanY = isDaytona ? 11.2 : 9.0;
  const podY = isDaytona ? 9.5 : 7.4;
  const towerHeight = isDaytona ? 11.8 : 11.6;
  const towerCenterY = isDaytona ? 5.6 : 4.2;
  const spanWidth = outerTowerZ - innerTowerZ + 1.8;
  const spanCenterZ = (outerTowerZ + innerTowerZ) * 0.5;

  return (
    <group position={[startPose.x, baseY, startPose.z]} rotation={[0, startPose.angle, 0]}>
      <group rotation={[0, 0, isDaytona ? 0 : startPose.pitchAngle]}>
        {/* Concrete Footings & Steel Truss Towers strictly clear of racing surface */}
        <mesh position={[0, towerCenterY, outerTowerZ]} castShadow receiveShadow>
          <boxGeometry args={[1.05, towerHeight, 1.05]} />
          <meshStandardMaterial color={isDaytona ? '#0f172a' : '#1e293b'} metalness={0.85} roughness={0.25} />
        </mesh>
        <mesh position={[0, towerCenterY, innerTowerZ]} castShadow receiveShadow>
          <boxGeometry args={[1.05, towerHeight, 1.05]} />
          <meshStandardMaterial color={isDaytona ? '#0f172a' : '#1e293b'} metalness={0.85} roughness={0.25} />
        </mesh>

        {/* Overhead Bridge Span */}
        <mesh position={[0, spanY, spanCenterZ]} castShadow receiveShadow>
          <boxGeometry args={[1.45, 0.95, spanWidth]} />
          <meshStandardMaterial color="#0f172a" metalness={0.88} roughness={0.18} />
        </mesh>

        {/* Timing Fascia (Daytona 500 Royal Blue & Gold OR Interlagos Green & Yellow) */}
        <mesh position={[-0.64, spanY, spanCenterZ]}>
          <boxGeometry args={[0.26, 0.78, trackW + 2.0]} />
          <meshStandardMaterial color={isDaytona ? '#0369a1' : '#15803d'} metalness={0.25} roughness={0.45} />
        </mesh>
        <mesh position={[-0.68, spanY - 0.36, spanCenterZ]}>
          <boxGeometry args={[0.22, 0.16, trackW + 2.0]} />
          <meshStandardMaterial color={isDaytona ? '#f59e0b' : '#facc15'} metalness={0.2} roughness={0.4} />
        </mesh>
        <mesh position={[0.64, spanY, spanCenterZ]}>
          <boxGeometry args={[0.26, 0.78, trackW + 2.0]} />
          <meshStandardMaterial color={isDaytona ? '#0369a1' : '#15803d'} metalness={0.25} roughness={0.45} />
        </mesh>
        <mesh position={[0.68, spanY - 0.36, spanCenterZ]}>
          <boxGeometry args={[0.22, 0.16, trackW + 2.0]} />
          <meshStandardMaterial color={isDaytona ? '#f59e0b' : '#facc15'} metalness={0.2} roughness={0.4} />
        </mesh>

        {/* Light Pod Housing centered over the racing lanes */}
        <mesh position={[0, podY, 0]} castShadow>
          <boxGeometry args={[1.35, 1.45, 11.2]} />
          <meshStandardMaterial color="#020617" metalness={0.9} roughness={0.15} />
        </mesh>

        {/* 5 Dual Light Columns facing -X directly toward the Starting Grid */}
        {[-4.0, -2.0, 0, 2.0, 4.0].map((zOffset, idx) => {
          const isRedLit = !isLightsOut && idx < lightsCount;
          const isGreenLit = isLightsOut;

          return (
            <group key={idx} position={[-0.7, podY, zOffset]}>
              <mesh position={[0.04, 0, 0]}>
                <boxGeometry args={[0.08, 1.25, 1.45]} />
                <meshStandardMaterial color="#000000" roughness={0.9} />
              </mesh>

              {/* Top Dual Red Lights */}
              {[-0.32, 0.32].map((lz, j) => (
                <mesh key={`r-${j}`} position={[-0.03, 0.3, lz]}>
                  <sphereGeometry args={[0.19, 14, 14]} />
                  <meshStandardMaterial
                    color={isRedLit ? '#ff1e1e' : '#220606'}
                    emissive={isRedLit ? '#ff1e1e' : '#000000'}
                    emissiveIntensity={isRedLit ? 5.5 : 0}
                    roughness={0.2}
                  />
                </mesh>
              ))}

              {/* Bottom Dual Green Lights */}
              {[-0.32, 0.32].map((lz, j) => (
                <mesh key={`g-${j}`} position={[-0.03, -0.3, lz]}>
                  <sphereGeometry args={[0.19, 14, 14]} />
                  <meshStandardMaterial
                    color={isGreenLit ? '#10b981' : '#022017'}
                    emissive={isGreenLit ? '#10b981' : '#000000'}
                    emissiveIntensity={isGreenLit ? 5.5 : 0}
                    roughness={0.2}
                  />
                </mesh>
              ))}
            </group>
          );
        })}
      </group>
    </group>
  );
};

const StartingGridMarkings = ({
  total,
  trackStyle = 'interlagos',
}: {
  total: number;
  trackStyle?: RaceTrackStyle;
}) => {
  const usableHalfW = getCircuitConfig(trackStyle).usableHalfWidth;
  const frontMeshRef = useRef<THREE.InstancedMesh>(null);
  const sideMeshRef = useRef<THREE.InstancedMesh>(null);

  const slots = useMemo(() => {
    return Array.from({ length: total }).map((_, idx) => {
      const startDist = GRID_FIRST_DIST - idx * GRID_STEP_DIST;
      const laneSide = idx % 2 === 0 ? -GRID_LANE_MAG : GRID_LANE_MAG;
      const laneOffset = laneSide * usableHalfW;
      return getCircuitPosition(startDist, laneOffset, trackStyle);
    });
  }, [total, trackStyle, usableHalfW]);

  useEffect(() => {
    if (!frontMeshRef.current || !sideMeshRef.current || slots.length === 0) return;
    const dummy = new THREE.Object3D();
    const localOffset = new THREE.Vector3();
    const euler = new THREE.Euler(0, 0, 0, 'YXZ');

    for (let i = 0; i < slots.length; i++) {
      const pos = slots[i];
      euler.set(-pos.bankAngle, pos.angle, pos.pitchAngle, 'YXZ');
      dummy.rotation.copy(euler);

      // Front Grid Bar
      localOffset.set(1.0, 0.02, 0).applyEuler(euler);
      dummy.position.set(pos.x + localOffset.x, pos.y + localOffset.y, pos.z + localOffset.z);
      dummy.rotateX(-Math.PI / 2);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      frontMeshRef.current.setMatrixAt(i, dummy.matrix);

      // Side Brackets (left & right)
      for (let s = 0; s < 2; s++) {
        dummy.rotation.copy(euler);
        localOffset.set(0.58, 0.02, s === 0 ? 0.74 : -0.74).applyEuler(euler);
        dummy.position.set(pos.x + localOffset.x, pos.y + localOffset.y, pos.z + localOffset.z);
        dummy.rotateX(-Math.PI / 2);
        dummy.updateMatrix();
        sideMeshRef.current.setMatrixAt(i * 2 + s, dummy.matrix);
      }
    }

    frontMeshRef.current.count = slots.length;
    sideMeshRef.current.count = slots.length * 2;
    frontMeshRef.current.instanceMatrix.needsUpdate = true;
    sideMeshRef.current.instanceMatrix.needsUpdate = true;
    frontMeshRef.current.computeBoundingSphere();
    sideMeshRef.current.computeBoundingSphere();
    frontMeshRef.current.matrixAutoUpdate = false;
    sideMeshRef.current.matrixAutoUpdate = false;
  }, [slots]);

  if (slots.length === 0) return null;

  return (
    <group>
      <instancedMesh ref={frontMeshRef} args={[undefined, undefined, slots.length]}>
        <planeGeometry args={[0.2, 1.55]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.6} polygonOffset polygonOffsetFactor={-2} />
      </instancedMesh>
      <instancedMesh ref={sideMeshRef} args={[undefined, undefined, slots.length * 2]}>
        <planeGeometry args={[0.9, 0.12]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.6} polygonOffset polygonOffsetFactor={-2} />
      </instancedMesh>
    </group>
  );
};

const TyreSmoke = ({ intensityRef }: { intensityRef: React.MutableRefObject<number> }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const { geom, mat } = useMemo(() => getSharedSmokeResources(), []);
  const particles = useMemo(
    () =>
      Array.from({ length: 14 }).map((_, i) => ({
        side: i % 2 === 0 ? 1 : -1,
        seed: i * 0.37,
        speed: 1.45 + (i % 4) * 0.35,
      })),
    []
  );

  useFrame((state) => {
    const inst = meshRef.current;
    if (!inst) return;
    const intensity = intensityRef.current;
    const shouldShow = intensity > 0.04;
    inst.visible = shouldShow;
    if (!shouldShow) return;

    const t = state.clock.elapsedTime;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const age = (t * p.speed + p.seed) % 1.05;
      const prog = age / 1.05;
      _fxDummy.position.set(
        -0.9 - prog * 2.5,
        0.12 + prog * 0.68,
        p.side * 0.44 + Math.sin(age * 11 + p.seed) * 0.1
      );
      const fade = prog < 0.2 ? prog * 5 : Math.max(0, 1 - prog);
      const s = (0.24 + prog * 1.15) * (0.65 + intensity * 0.55) * (0.35 + fade * 0.65);
      _fxDummy.rotation.set(0, 0, 0);
      _fxDummy.scale.set(s, s, s);
      _fxDummy.updateMatrix();
      inst.setMatrixAt(i, _fxDummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={meshRef} args={[geom, mat, particles.length]} visible={false} />;
};

/**
 * Shared Zero-GC InstancedMesh pool rendering asphalt tyre skid marks and titanium plank sparks.
 */
export const TrackEffectsPool = ({
  positionsRef,
  isSpinning,
  startPhase,
  isCelebrating = false,
  isReplayActive = false,
  simTimeRef,
  timeScaleRef,
}: {
  positionsRef: React.MutableRefObject<LiveRacerTelemetry[]>;
  isSpinning: boolean;
  startPhase: string;
  isCelebrating?: boolean;
  isReplayActive?: boolean;
  simTimeRef?: React.MutableRefObject<number>;
  timeScaleRef?: React.MutableRefObject<number>;
}) => {
  const SKID_COUNT = 540;
  const SPARK_COUNT = 160;

  const skidMeshRef = useRef<THREE.InstancedMesh>(null);
  const sparkMeshRef = useRef<THREE.InstancedMesh>(null);

  const skidGeom = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);

  useEffect(() => {
    return () => {
      skidGeom.dispose();
    };
  }, [skidGeom]);

  const skidCursorRef = useRef(0);
  const lastSkidTimeRef = useRef(-1);
  const hadActiveSparksRef = useRef(false);

  // Pre-allocated spark particle state arrays (Zero-GC)
  const sparkDataRef = useRef({
    active: new Uint8Array(SPARK_COUNT),
    age: new Float32Array(SPARK_COUNT),
    life: new Float32Array(SPARK_COUNT),
    px: new Float32Array(SPARK_COUNT),
    py: new Float32Array(SPARK_COUNT),
    pz: new Float32Array(SPARK_COUNT),
    vx: new Float32Array(SPARK_COUNT),
    vy: new Float32Array(SPARK_COUNT),
    vz: new Float32Array(SPARK_COUNT),
    yaw: new Float32Array(SPARK_COUNT),
    cursor: 0,
  });

  // Clear pools only when returning to idle (keep marks during replay & celebration)
  useEffect(() => {
    if (!isSpinning && !isCelebrating && !isReplayActive) {
      if (skidMeshRef.current) {
        _fxDummy.scale.set(0, 0, 0);
        _fxDummy.updateMatrix();
        for (let i = 0; i < SKID_COUNT; i++) {
          skidMeshRef.current.setMatrixAt(i, _fxDummy.matrix);
        }
        skidMeshRef.current.instanceMatrix.needsUpdate = true;
      }
      skidCursorRef.current = 0;
      lastSkidTimeRef.current = -1;
    }
  }, [isSpinning, isCelebrating, isReplayActive]);

  useFrame((state, delta) => {
    const scale = isSpinning || isReplayActive ? (timeScaleRef?.current ?? 1) : 1;
    const dt = Math.min(0.05, delta) * scale;
    const elapsed = (isSpinning || isReplayActive) && simTimeRef ? simTimeRef.current : state.clock.elapsedTime;
    const cars = positionsRef.current;

    // 1. Stamp asphalt skid marks on hard braking, launch wheelspin, kerb slip, or celebratory donuts
    if (skidMeshRef.current && cars && cars.length > 0 && ((isSpinning && startPhase === 'racing') || isReplayActive || isCelebrating)) {
      if (scale > 0 && (lastSkidTimeRef.current < 0 || Math.abs(elapsed - lastSkidTimeRef.current) >= 0.04)) {
        lastSkidTimeRef.current = elapsed;
        let updatedSkids = false;

        for (let c = 0; c < cars.length; c++) {
          const tel = cars[c];
          if (!tel) continue;
          const shouldMark = (tel.brakeIntensity > 0.65 && tel.displayKmh > 95) || tel.tireSmoke > 0.45;
          if (!shouldMark) continue;

          const cosA = Math.cos(tel.angle);
          const sinA = Math.sin(tel.angle);
          // Rear axle lies ~1.05m behind car center, wheels ±0.70m laterally at 1.45x scale
          const rearX = tel.x - cosA * 1.05;
          const rearZ = tel.z + sinA * 1.05;
          const sideX = sinA;
          const sideZ = cosA;

          for (let side = -1; side <= 1; side += 2) {
            const idx = skidCursorRef.current;
            skidCursorRef.current = (idx + 1) % SKID_COUNT;
            const bank = tel.bankAngle || 0;
            const cosB = Math.cos(bank);
            const sinB = Math.sin(bank);
            const lat = side * 0.7;
            _fxDummy.position.set(
              rearX + sideX * lat * cosB,
              tel.y + 0.022 + lat * sinB,
              rearZ + sideZ * lat * cosB
            );
            _fxDummy.rotation.set(-bank, tel.angle, tel.pitchAngle || 0, 'YXZ');
            _fxDummy.scale.set(1.15, 1, 0.24);
            _fxDummy.updateMatrix();
            skidMeshRef.current.setMatrixAt(idx, _fxDummy.matrix);
            updatedSkids = true;
          }
        }

        if (updatedSkids) {
          skidMeshRef.current.instanceMatrix.needsUpdate = true;
        }
      }
    }

    // 2. Emit & advance titanium plank sparks under kerbs & high-speed compressions
    if (sparkMeshRef.current) {
      const sd = sparkDataRef.current;
      if (scale > 0 && cars && cars.length > 0 && ((isSpinning && startPhase === 'racing') || isReplayActive)) {
        for (let c = 0; c < cars.length; c++) {
          const tel = cars[c];
          if (!tel || tel.sparks < 0.28) continue;
          // Emit 1-2 sparks per active car per frame deterministically
          const emitCount = tel.sparks > 0.65 ? 2 : 1;
          for (let e = 0; e < emitCount; e++) {
            if (((c + e + Math.floor(elapsed * 60)) % 3) !== 0 && tel.sparks < 0.6) continue;
            const idx = sd.cursor;
            sd.cursor = (idx + 1) % SPARK_COUNT;
            const cosA = Math.cos(tel.angle);
            const sinA = Math.sin(tel.angle);
            const jitterSide = (((idx * 37) % 100) / 100 - 0.5) * 0.62;
            const jitterUp = (((idx * 73) % 100) / 100) * 1.6 + 0.8;

            sd.active[idx] = 1;
            sd.age[idx] = 0;
            sd.life[idx] = 0.18 + (((idx * 19) % 100) / 100) * 0.14;
            sd.px[idx] = tel.x - cosA * 1.3 + sinA * jitterSide;
            sd.py[idx] = tel.y + 0.14;
            sd.pz[idx] = tel.z + sinA * 1.3 + cosA * jitterSide;
            // Sparks shoot backward relative to car heading with upward bounce
            const ejectSpeed = Math.max(12, tel.speed * 0.45);
            sd.vx[idx] = -cosA * ejectSpeed + sinA * jitterSide * 4;
            sd.vy[idx] = jitterUp;
            sd.vz[idx] = sinA * ejectSpeed + cosA * jitterSide * 4;
            sd.yaw[idx] = tel.angle;
          }
        }
      }

      let anySparkVisible = false;
      for (let i = 0; i < SPARK_COUNT; i++) {
        if (sd.active[i]) {
          anySparkVisible = true;
          break;
        }
      }

      if (anySparkVisible || hadActiveSparksRef.current) {
        let stillActive = false;
        let anyColorUpdated = false;
        for (let i = 0; i < SPARK_COUNT; i++) {
          if (sd.active[i]) {
            sd.age[i] += dt;
            if (sd.age[i] >= sd.life[i]) {
              sd.active[i] = 0;
              _fxDummy.scale.set(0, 0, 0);
              _fxDummy.updateMatrix();
              sparkMeshRef.current.setMatrixAt(i, _fxDummy.matrix);
            } else {
              stillActive = true;
              anyColorUpdated = true;
              sd.vy[i] -= 11.5 * dt;
              sd.px[i] += sd.vx[i] * dt;
              sd.py[i] = sd.py[i] + sd.vy[i] * dt;
              sd.pz[i] += sd.vz[i] * dt;

              const lifeFrac = 1 - sd.age[i] / sd.life[i];
              _fxDummy.position.set(sd.px[i], sd.py[i], sd.pz[i]);
              _fxDummy.rotation.set(0, sd.yaw[i], 0);
              _fxDummy.scale.set(0.6 + lifeFrac * 0.9, 0.7 * lifeFrac, 0.7 * lifeFrac);
              _fxDummy.updateMatrix();
              sparkMeshRef.current.setMatrixAt(i, _fxDummy.matrix);

              _fxColor.setRGB(1.0, 0.55 + lifeFrac * 0.4, 0.12 * lifeFrac);
              sparkMeshRef.current.setColorAt(i, _fxColor);
            }
          } else if (hadActiveSparksRef.current) {
            _fxDummy.scale.set(0, 0, 0);
            _fxDummy.updateMatrix();
            sparkMeshRef.current.setMatrixAt(i, _fxDummy.matrix);
          }
        }
        sparkMeshRef.current.visible = stillActive;
        sparkMeshRef.current.instanceMatrix.needsUpdate = true;
        if (anyColorUpdated && sparkMeshRef.current.instanceColor) {
          sparkMeshRef.current.instanceColor.needsUpdate = true;
        }
        hadActiveSparksRef.current = stillActive;
      } else {
        sparkMeshRef.current.visible = false;
      }
    }
  });

  return (
    <group>
      <instancedMesh ref={skidMeshRef} args={[skidGeom, undefined, SKID_COUNT]} frustumCulled={false}>
        <meshBasicMaterial
          color="#090b0f"
          transparent
          opacity={0.42}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </instancedMesh>
      <instancedMesh ref={sparkMeshRef} args={[undefined, undefined, SPARK_COUNT]} frustumCulled={false}>
        <boxGeometry args={[0.55, 0.032, 0.032]} />
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.92} depthWrite={false} />
      </instancedMesh>
    </group>
  );
};

/**
 * High-fidelity sculpted open-wheel Monoposto with needle nose cone, multi-element front wing,
 * exposed double-wishbone suspension arms, undercut sidepods, dorsal shark-fin airbox,
 * titanium Halo, driver helmet/visor, articulated DRS rear wing, and compound-striped slick tires.
 */
const MonopostoCarModel = ({
  color,
  index,
  drsFlapRef,
  rainLightRef,
  wheelRefs,
  frontLeftSteerRef,
  frontRightSteerRef,
  shadowTex,
  aeroTrailRef,
}: {
  color: string;
  index: number;
  drsFlapRef: React.RefObject<THREE.Group | null>;
  rainLightRef: React.RefObject<THREE.MeshStandardMaterial | null>;
  wheelRefs: React.MutableRefObject<(THREE.Mesh | null)[]>;
  frontLeftSteerRef: React.RefObject<THREE.Group | null>;
  frontRightSteerRef: React.RefObject<THREE.Group | null>;
  shadowTex: THREE.Texture;
  aeroTrailRef: React.RefObject<THREE.Group | null>;
}) => {
  const geometries = useMemo(() => getSharedMonopostoGeometries(), []);

  const wheelMaterials = useMemo(() => {
    const compoundHex = index % 3 === 0 ? '#ef4444' : index % 3 === 1 ? '#facc15' : '#f8fafc';
    const cacheKey = `f1:${compoundHex}`;
    let mats = _sharedWheelMatsCache.get(cacheKey);
    if (!mats) {
      const sidewallTex = createRacingWheelTexture(compoundHex, 10, false);
      const treadMat = new THREE.MeshStandardMaterial({
        color: '#12151b',
        roughness: 0.88,
        metalness: 0.05,
      });
      const capMat = new THREE.MeshStandardMaterial({
        map: sidewallTex,
        roughness: 0.45,
        metalness: 0.35,
      });
      mats = [treadMat, capMat, capMat];
      _sharedWheelMatsCache.set(cacheKey, mats);
    }
    return { mats };
  }, [index]);

  return (
    <group>
      {/* Ground Contact Shadow */}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.4, 1.95]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={0.86} depthWrite={false} />
      </mesh>

      {/* Carbon Venturi Floor & Rear Diffuser */}
      <mesh position={[-0.22, 0.068, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.88, 0.032, 0.94]} />
        <meshStandardMaterial color="#0f172a" roughness={0.68} metalness={0.28} />
      </mesh>
      <mesh position={[-1.18, 0.11, 0]} rotation={[0, 0, 0.24]} castShadow>
        <boxGeometry args={[0.26, 0.03, 0.62]} />
        <meshStandardMaterial color="#090d14" roughness={0.72} metalness={0.22} />
      </mesh>

      {/* Narrow Central Monocoque Spine & Airbox Fin */}
      <mesh geometry={geometries.spineGeom} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={color}
          metalness={0.48}
          roughness={0.18}
          clearcoat={1.0}
          clearcoatRoughness={0.08}
        />
      </mesh>

      {/* Sloped Narrow Needle Nose Cone */}
      <mesh
        geometry={geometries.noseGeom}
        position={[0, 0.26, 0]}
        rotation={[0, 0, -0.14]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          color={color}
          metalness={0.48}
          roughness={0.18}
          clearcoat={1.0}
          clearcoatRoughness={0.08}
        />
      </mesh>

      {/* Left & Right Sculpted Undercut Sidepods */}
      {[-0.24, 0.24].map((zPos, i) => (
        <group key={`sp-${i}`}>
          <mesh geometry={geometries.sidepodGeom} position={[0, 0, zPos]} castShadow receiveShadow>
            <meshPhysicalMaterial
              color={color}
              metalness={0.46}
              roughness={0.2}
              clearcoat={1.0}
              clearcoatRoughness={0.1}
            />
          </mesh>
          {/* Recessed Carbon Sidepod Cooling Intake */}
          <mesh position={[0.36, 0.20, zPos]}>
            <boxGeometry args={[0.04, 0.14, 0.17]} />
            <meshStandardMaterial color="#05070a" roughness={0.86} />
          </mesh>
          {/* Carbon Bargeboard Aero Turning Vanes */}
          <mesh position={[0.42, 0.12, zPos > 0 ? 0.36 : -0.36]}>
            <boxGeometry args={[0.18, 0.12, 0.025]} />
            <meshStandardMaterial color="#111827" roughness={0.55} metalness={0.35} />
          </mesh>
        </group>
      ))}

      {/* Airbox Intake Opening & Overhead T-Cam Mini Pod */}
      <mesh position={[-0.01, 0.45, 0]}>
        <boxGeometry args={[0.06, 0.075, 0.11]} />
        <meshStandardMaterial color="#05070a" roughness={0.85} />
      </mesh>
      <mesh position={[-0.08, 0.545, 0]}>
        <boxGeometry args={[0.10, 0.025, 0.24]} />
        <meshStandardMaterial color="#0f172a" roughness={0.4} metalness={0.7} />
      </mesh>

      {/* Recessed Cockpit Well & Driver Helmet + Iridescent Visor */}
      <mesh position={[0.12, 0.26, 0]}>
        <boxGeometry args={[0.44, 0.06, 0.23]} />
        <meshStandardMaterial color="#07090f" roughness={0.9} />
      </mesh>
      <mesh position={[0.08, 0.355, 0]}>
        <sphereGeometry args={[0.108, 12, 12]} />
        <meshPhysicalMaterial color="#f8fafc" metalness={0.35} roughness={0.16} clearcoat={1.0} />
      </mesh>
      <mesh position={[0.14, 0.365, 0]}>
        <boxGeometry args={[0.08, 0.055, 0.145]} />
        <meshStandardMaterial color="#0b1120" metalness={0.95} roughness={0.06} />
      </mesh>

      {/* Titanium 3-Point Halo Structure */}
      <mesh geometry={geometries.haloGeom}>
        <meshStandardMaterial color="#1e293b" metalness={0.82} roughness={0.26} />
      </mesh>
      <mesh geometry={geometries.haloPillarGeom}>
        <meshStandardMaterial color="#1e293b" metalness={0.82} roughness={0.26} />
      </mesh>

      {/* Multi-Element Front Wing + Swept Endplates */}
      <mesh position={[1.28, 0.075, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.26, 0.028, 1.24]} />
        <meshStandardMaterial color="#0f172a" roughness={0.55} metalness={0.35} />
      </mesh>
      <mesh position={[1.23, 0.105, 0]} rotation={[0, 0, -0.14]} castShadow>
        <boxGeometry args={[0.16, 0.022, 1.20]} />
        <meshPhysicalMaterial color={color} metalness={0.46} roughness={0.22} clearcoat={0.9} />
      </mesh>
      {[-0.62, 0.62].map((zPos, i) => (
        <mesh key={`fwe-${i}`} position={[1.26, 0.135, zPos]} castShadow>
          <boxGeometry args={[0.30, 0.13, 0.028]} />
          <meshPhysicalMaterial color={color} metalness={0.42} roughness={0.28} clearcoat={0.8} />
        </mesh>
      ))}

      {/* Twin-Pylon Rear Wing, Curved Endplates & Articulated DRS Flap */}
      <mesh position={[-1.12, 0.36, 0]}>
        <boxGeometry args={[0.14, 0.24, 0.04]} />
        <meshStandardMaterial color="#0f172a" metalness={0.65} roughness={0.32} />
      </mesh>
      {[-0.37, 0.37].map((zPos, i) => (
        <mesh key={`rwe-${i}`} position={[-1.16, 0.45, zPos]} castShadow>
          <boxGeometry args={[0.34, 0.44, 0.028]} />
          <meshStandardMaterial color="#0f172a" roughness={0.48} metalness={0.42} />
        </mesh>
      ))}
      <mesh position={[-1.15, 0.51, 0]} castShadow>
        <boxGeometry args={[0.22, 0.03, 0.72]} />
        <meshStandardMaterial color="#111827" roughness={0.5} metalness={0.4} />
      </mesh>
      <group ref={drsFlapRef} position={[-1.20, 0.585, 0]}>
        <mesh position={[0.04, 0.02, 0]} rotation={[0, 0, -0.35]} castShadow>
          <boxGeometry args={[0.16, 0.024, 0.70]} />
          <meshPhysicalMaterial color={color} metalness={0.48} roughness={0.2} clearcoat={0.95} />
        </mesh>
      </group>

      {/* Rear Rain / ERS Strobe Light */}
      <mesh position={[-1.25, 0.19, 0]}>
        <boxGeometry args={[0.04, 0.09, 0.065]} />
        <meshStandardMaterial
          ref={rainLightRef}
          color="#ef4444"
          emissive="#ef4444"
          emissiveIntensity={0.6}
          roughness={0.2}
        />
      </mesh>

      {/* Exposed Double-Wishbone Suspension Arms & Pushrods (Visible Open-Wheel Air Gap) */}
      {[-1, 1].map((side) => (
        <group key={`susp-${side}`}>
          {/* Front upper & lower wishbone + pushrod */}
          <mesh position={[0.82, 0.21, side * 0.29]} rotation={[side * -0.06, side * 0.18, 0]}>
            <boxGeometry args={[0.04, 0.022, 0.42]} />
            <meshStandardMaterial color="#1e293b" metalness={0.78} roughness={0.32} />
          </mesh>
          <mesh position={[0.76, 0.14, side * 0.29]} rotation={[side * 0.05, side * -0.15, 0]}>
            <boxGeometry args={[0.04, 0.022, 0.42]} />
            <meshStandardMaterial color="#1e293b" metalness={0.78} roughness={0.32} />
          </mesh>
          {/* Rear upper & lower suspension arms */}
          <mesh position={[-0.82, 0.22, side * 0.30]} rotation={[side * -0.06, side * -0.15, 0]}>
            <boxGeometry args={[0.045, 0.025, 0.42]} />
            <meshStandardMaterial color="#1e293b" metalness={0.78} roughness={0.32} />
          </mesh>
          <mesh position={[-0.78, 0.14, side * 0.30]} rotation={[side * 0.04, side * 0.12, 0]}>
            <boxGeometry args={[0.045, 0.025, 0.42]} />
            <meshStandardMaterial color="#1e293b" metalness={0.78} roughness={0.32} />
          </mesh>
        </group>
      ))}

      {/* Front Left Wheel (Steerable) */}
      <group ref={frontLeftSteerRef} position={[0.82, 0.185, 0.50]}>
        <mesh
          ref={(el) => {
            wheelRefs.current[0] = el;
          }}
          rotation={[Math.PI / 2, 0, 0]}
          material={wheelMaterials.mats}
          castShadow
        >
          <cylinderGeometry args={[0.185, 0.185, 0.21, 24]} />
        </mesh>
      </group>

      {/* Front Right Wheel (Steerable) */}
      <group ref={frontRightSteerRef} position={[0.82, 0.185, -0.50]}>
        <mesh
          ref={(el) => {
            wheelRefs.current[1] = el;
          }}
          rotation={[Math.PI / 2, 0, 0]}
          material={wheelMaterials.mats}
          castShadow
        >
          <cylinderGeometry args={[0.185, 0.185, 0.21, 24]} />
        </mesh>
      </group>

      {/* Rear Left Wide Slick Wheel */}
      <group position={[-0.82, 0.205, 0.52]}>
        <mesh
          ref={(el) => {
            wheelRefs.current[2] = el;
          }}
          rotation={[Math.PI / 2, 0, 0]}
          material={wheelMaterials.mats}
          castShadow
        >
          <cylinderGeometry args={[0.205, 0.205, 0.26, 24]} />
        </mesh>
      </group>

      {/* Rear Right Wide Slick Wheel */}
      <group position={[-0.82, 0.205, -0.52]}>
        <mesh
          ref={(el) => {
            wheelRefs.current[3] = el;
          }}
          rotation={[Math.PI / 2, 0, 0]}
          material={wheelMaterials.mats}
          castShadow
        >
          <cylinderGeometry args={[0.205, 0.205, 0.26, 24]} />
        </mesh>
      </group>

      {/* Slipstream / DRS Wingtip Aero Streaks */}
      <group ref={aeroTrailRef} visible={false}>
        {[-0.37, 0.37].map((zPos, i) => (
          <mesh key={`trail-${i}`} position={[-2.18, 0.56, zPos]}>
            <boxGeometry args={[1.8, 0.018, 0.035]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.45} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

/**
 * High-fidelity full-bodied Stock Car with wide sculpted fender flares,
 * carbon front splitter + struts, aggressive grille & headlight clusters,
 * hood cowl vents, tinted fastback greenhouse with roll-cage silhouette,
 * crisp door number graphics, side rocker exhaust, rear spoiler & racing slicks.
 */
const StockCarModel = ({
  color,
  index,
  rainLightRef,
  wheelRefs,
  frontLeftSteerRef,
  frontRightSteerRef,
  shadowTex,
  aeroTrailRef,
}: {
  color: string;
  index: number;
  rainLightRef: React.RefObject<THREE.MeshStandardMaterial | null>;
  wheelRefs: React.MutableRefObject<(THREE.Mesh | null)[]>;
  frontLeftSteerRef: React.RefObject<THREE.Group | null>;
  frontRightSteerRef: React.RefObject<THREE.Group | null>;
  shadowTex: THREE.Texture;
  aeroTrailRef: React.RefObject<THREE.Group | null>;
}) => {
  const geometries = useMemo(() => getSharedStockCarGeometries(), []);

  const stockTextures = useMemo(() => {
    let wheelMats = _sharedWheelMatsCache.get('stock');
    if (!wheelMats) {
      const wheelTex = createRacingWheelTexture('#facc15', 6, true);
      const treadMat = new THREE.MeshStandardMaterial({
        color: '#12151b',
        roughness: 0.86,
        metalness: 0.06,
      });
      const capMat = new THREE.MeshStandardMaterial({
        map: wheelTex,
        roughness: 0.42,
        metalness: 0.4,
      });
      wheelMats = [treadMat, capMat, capMat];
      _sharedWheelMatsCache.set('stock', wheelMats);
    }

    const doorKey = `${index % 99}:${color.toLowerCase()}`;
    let doorTex = _sharedDoorTexCache.get(doorKey);
    if (!doorTex) {
      doorTex = createDoorNumberTexture(index, color);
      if (_sharedDoorTexCache.size > 64) {
        const firstKey = _sharedDoorTexCache.keys().next().value;
        if (firstKey) {
          _sharedDoorTexCache.get(firstKey)?.dispose();
          _sharedDoorTexCache.delete(firstKey);
        }
      }
      _sharedDoorTexCache.set(doorKey, doorTex);
    }

    return {
      doorTex,
      wheelMats,
    };
  }, [index, color]);

  return (
    <group>
      {/* Ground Contact Shadow */}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.35, 1.98]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={0.86} depthWrite={false} />
      </mesh>

      {/* Carbon Front Splitter, Rocker Skirts & Underbody Tray */}
      <mesh position={[0.04, 0.078, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.56, 0.042, 1.06]} />
        <meshStandardMaterial color="#0f172a" roughness={0.68} metalness={0.3} />
      </mesh>
      {[-0.22, 0.22].map((zPos, i) => (
        <mesh key={`spl-rod-${i}`} position={[1.27, 0.14, zPos]} rotation={[0, 0, 0.32]}>
          <cylinderGeometry args={[0.01, 0.01, 0.13, 8]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
        </mesh>
      ))}

      {/* Primary Painted Stock Car Fastback Body */}
      <mesh geometry={geometries.bodyGeom} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={color}
          metalness={0.44}
          roughness={0.18}
          clearcoat={1.0}
          clearcoatRoughness={0.07}
        />
      </mesh>

      {/* Sculpted Wide-Body Quarter & Fender Flares (Left & Right) */}
      {[-0.49, 0.49].map((zPos, i) => (
        <mesh key={`flare-${i}`} geometry={geometries.flareGeom} position={[0, 0, zPos]} castShadow>
          <meshPhysicalMaterial
            color={color}
            metalness={0.44}
            roughness={0.18}
            clearcoat={1.0}
            clearcoatRoughness={0.08}
          />
        </mesh>
      ))}

      {/* Hood & Roof Racing Twin Stripes + Hood Louver Vents */}
      <mesh position={[0.02, 0.388, 0]} rotation={[0, 0, -0.05]}>
        <boxGeometry args={[1.48, 0.018, 0.26]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.34} />
      </mesh>
      <mesh position={[-0.14, 0.658, 0]}>
        <boxGeometry args={[0.52, 0.018, 0.30]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.34} />
      </mesh>
      <mesh position={[0.72, 0.355, 0]} castShadow>
        <boxGeometry args={[0.38, 0.042, 0.36]} />
        <meshStandardMaterial color="#111827" roughness={0.55} metalness={0.35} />
      </mesh>

      {/* Front Grille Mesh + Lower Brake Ducts + Angled Headlight Clusters */}
      <mesh position={[1.295, 0.19, 0]}>
        <boxGeometry args={[0.04, 0.14, 0.58]} />
        <meshStandardMaterial color="#05070a" roughness={0.86} />
      </mesh>
      {[-0.36, 0.36].map((zPos, i) => (
        <mesh key={`hl-${i}`} position={[1.29, 0.255, zPos]} rotation={[0, zPos > 0 ? -0.12 : 0.12, 0]}>
          <boxGeometry args={[0.035, 0.06, 0.20]} />
          <meshStandardMaterial color="#f8fafc" emissive="#fef08a" emissiveIntensity={0.48} roughness={0.18} />
        </mesh>
      ))}

      {/* Dark Tinted Windshield + Center Brace + Fastback Rear Glass & Louvers */}
      <mesh position={[0.27, 0.495, 0]} rotation={[0, 0, -0.72]}>
        <boxGeometry args={[0.03, 0.40, 0.82]} />
        <meshPhysicalMaterial color="#090d16" metalness={0.95} roughness={0.05} clearcoat={1.0} />
      </mesh>
      <mesh position={[0.285, 0.495, 0]} rotation={[0, 0, -0.72]}>
        <boxGeometry args={[0.034, 0.38, 0.032]} />
        <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[-0.66, 0.525, 0]} rotation={[0, 0, 1.21]}>
        <boxGeometry args={[0.03, 0.54, 0.78]} />
        <meshPhysicalMaterial color="#090d16" metalness={0.95} roughness={0.05} clearcoat={1.0} />
      </mesh>

      {/* Side Greenhouse Windows, Roll-Cage Bars, Number Plates & Rocker Exhaust */}
      {[-0.49, 0.49].map((zPos, i) => (
        <group key={`win-${i}`}>
          <mesh position={[-0.12, 0.495, zPos]}>
            <boxGeometry args={[0.64, 0.16, 0.03]} />
            <meshPhysicalMaterial color="#090d16" metalness={0.9} roughness={0.08} />
          </mesh>
          {/* Crisp Printed Racing Door Number Plate */}
          <mesh
            position={[0.0, 0.26, zPos + (zPos > 0 ? 0.035 : -0.035)]}
            rotation={[0, zPos > 0 ? 0 : Math.PI, 0]}
          >
            <planeGeometry args={[0.42, 0.21]} />
            <meshStandardMaterial
              map={stockTextures.doorTex}
              roughness={0.35}
              polygonOffset
              polygonOffsetFactor={-1}
            />
          </mesh>
          {/* Side Rocker Exhaust Pipe */}
          <mesh position={[-0.16, 0.112, zPos + (zPos > 0 ? 0.035 : -0.035)]}>
            <boxGeometry args={[0.28, 0.042, 0.042]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.22} />
          </mesh>
        </group>
      ))}

      {/* Wide Swept Stock Car Rear Spoiler Blade & Aluminum Struts */}
      <group position={[-1.18, 0.525, 0]}>
        <mesh rotation={[0, 0, -0.38]} castShadow>
          <boxGeometry args={[0.19, 0.03, 1.02]} />
          <meshPhysicalMaterial color="#0f172a" metalness={0.55} roughness={0.26} clearcoat={0.85} />
        </mesh>
        <mesh position={[0.02, 0.02, 0]} rotation={[0, 0, -0.38]}>
          <boxGeometry args={[0.15, 0.034, 0.98]} />
          <meshPhysicalMaterial color={color} metalness={0.46} roughness={0.2} clearcoat={1.0} />
        </mesh>
        {[-0.34, -0.11, 0.11, 0.34].map((zPos, i) => (
          <mesh key={`sp-strut-${i}`} position={[0.03, -0.06, zPos]}>
            <boxGeometry args={[0.05, 0.11, 0.024]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.22} />
          </mesh>
        ))}
      </group>

      {/* Rear Brake / Bumper Tail-Light Bar */}
      <mesh position={[-1.25, 0.285, 0]}>
        <boxGeometry args={[0.04, 0.065, 0.72]} />
        <meshStandardMaterial
          ref={rainLightRef}
          color="#ef4444"
          emissive="#ef4444"
          emissiveIntensity={0.45}
          roughness={0.2}
        />
      </mesh>

      {/* Front Left Wheel (Steerable & Tucked cleanly inside fender flare) */}
      <group ref={frontLeftSteerRef} position={[0.75, 0.205, 0.46]}>
        <mesh
          ref={(el) => {
            wheelRefs.current[0] = el;
          }}
          rotation={[Math.PI / 2, 0, 0]}
          material={stockTextures.wheelMats}
          castShadow
        >
          <cylinderGeometry args={[0.205, 0.205, 0.21, 24]} />
        </mesh>
      </group>

      {/* Front Right Wheel (Steerable) */}
      <group ref={frontRightSteerRef} position={[0.75, 0.205, -0.46]}>
        <mesh
          ref={(el) => {
            wheelRefs.current[1] = el;
          }}
          rotation={[Math.PI / 2, 0, 0]}
          material={stockTextures.wheelMats}
          castShadow
        >
          <cylinderGeometry args={[0.205, 0.205, 0.21, 24]} />
        </mesh>
      </group>

      {/* Rear Left Wheel */}
      <group position={[-0.75, 0.21, 0.465]}>
        <mesh
          ref={(el) => {
            wheelRefs.current[2] = el;
          }}
          rotation={[Math.PI / 2, 0, 0]}
          material={stockTextures.wheelMats}
          castShadow
        >
          <cylinderGeometry args={[0.21, 0.21, 0.225, 24]} />
        </mesh>
      </group>

      {/* Rear Right Wheel */}
      <group position={[-0.75, 0.21, -0.465]}>
        <mesh
          ref={(el) => {
            wheelRefs.current[3] = el;
          }}
          rotation={[Math.PI / 2, 0, 0]}
          material={stockTextures.wheelMats}
          castShadow
        >
          <cylinderGeometry args={[0.21, 0.21, 0.225, 24]} />
        </mesh>
      </group>

      {/* Stock Car Draft Slipstream Vortex Ribbons off Rear Spoiler */}
      <group ref={aeroTrailRef} visible={false}>
        {[-0.46, 0.46].map((zPos, i) => (
          <mesh key={`trail-${i}`} position={[-2.20, 0.56, zPos]}>
            <boxGeometry args={[1.85, 0.02, 0.04]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.42} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

export const GrandPrixRacer = ({
  item,
  color,
  index,
  isSpinning,
  spinDurationSeconds,
  expectedWinnerId,
  onUpdatePosition,
  simProfile,
  isWinner,
  startPhase,
  shadowTex,
  textScale,
  trackStyle = 'interlagos',
  simTimeRef,
  timeScaleRef,
  isReplayActive = false,
}: {
  item: { id: string; text: string };
  color: string;
  index: number;
  isSpinning: boolean;
  spinDurationSeconds: number;
  expectedWinnerId?: string;
  onUpdatePosition: (index: number, telemetry: LiveRacerTelemetry, racerId: string) => void;
  simProfile: SimFrame[] | null;
  isWinner: boolean;
  startPhase: string;
  shadowTex: THREE.Texture;
  textScale: number;
  trackStyle?: RaceTrackStyle;
  simTimeRef: React.MutableRefObject<number>;
  timeScaleRef: React.MutableRefObject<number>;
  isReplayActive?: boolean;
}) => {
  const isDaytona = trackStyle === 'daytona';
  const groupRef = useRef<THREE.Group>(null);
  const visualRootRef = useRef<THREE.Group>(null);
  const labelGroupRef = useRef<THREE.Group>(null);
  const bankPitchRef = useRef<THREE.Group>(null);
  const chassisTiltRef = useRef<THREE.Group>(null);
  const drsFlapRef = useRef<THREE.Group>(null);
  const rainLightRef = useRef<THREE.MeshStandardMaterial>(null);
  const aeroTrailRef = useRef<THREE.Group>(null);
  const wheelRefs = useRef<(THREE.Mesh | null)[]>([]);
  const frontLeftSteerRef = useRef<THREE.Group>(null);
  const frontRightSteerRef = useRef<THREE.Group>(null);
  const smokeIntensityRef = useRef(0);

  const raceData = useRef({
    prevSimTime: 0,
    celebrateStartTime: 0,
    wheelSpin: 0,
    finalPose: null as LiveRacerTelemetry | null,
  });

  const usableHalfWidth = useMemo(() => getCircuitConfig(trackStyle).usableHalfWidth, [trackStyle]);
  const gridLane = index % 2 === 0 ? -GRID_LANE_MAG : GRID_LANE_MAG;
  const gridStartDist = GRID_FIRST_DIST - index * GRID_STEP_DIST;
  const gridPose = useMemo(
    () => getCircuitPosition(gridStartDist, gridLane * usableHalfWidth, trackStyle),
    [gridStartDist, gridLane, usableHalfWidth, trackStyle]
  );
  const donutCenterPose = useMemo(() => getCelebrationArenaPose(trackStyle), [trackStyle]);
  const parcFermePose = useMemo(() => {
    if (isDaytona) {
      const base = getCircuitPosition(44 + index * 5.8, 0, 'daytona');
      const apronOffset = -DAYTONA_HALF_WIDTH - 2.4;
      return {
        ...base,
        x: base.x + base.nx * apronOffset,
        y: 0.01,
        z: base.z + base.nz * apronOffset,
        bankAngle: 0,
        pitchAngle: 0,
      };
    }
    return getCircuitPosition(
      44 + index * 5.2,
      (index % 2 === 0 ? -0.58 : 0.58) * usableHalfWidth,
      'interlagos'
    );
  }, [index, isDaytona, usableHalfWidth]);

  useFrame((state, delta) => {
    if (!groupRef.current || !bankPitchRef.current || !chassisTiltRef.current) return;
    const clampedDelta = Math.min(0.05, delta);
    const elapsedClock = state.clock.elapsedTime;
    const isSimPlayback = (isSpinning && startPhase === 'racing') || isReplayActive;

    if (isSpinning || isReplayActive) {
      raceData.current.celebrateStartTime = 0;
      if (isSimPlayback) {
        const elapsed = simTimeRef.current;
        const simDelta = elapsed - raceData.current.prevSimTime;
        raceData.current.prevSimTime = elapsed;
        const effectiveDt = timeScaleRef.current === 0 ? clampedDelta : Math.max(0.0001, clampedDelta * timeScaleRef.current);

        let dist = gridStartDist;
        let lane = gridLane;
        let speed = 0;
        let displayKmh = 0;
        let gear = 1;
        let rpmRatio = 0.22;
        let steerAngle = 0;
        let yawAngle = 0;
        let longAccel = 0;
        let latAccel = 0;
        let brakeIntensity = 0;
        let drsActive = false;
        let inSlipstream = false;
        let braking = false;
        let onKerb = false;
        let tireSmoke = 0;
        let sparks = 0;
        let battleState: LiveRacerTelemetry['battleState'] = 'CRUISE';

        if (simProfile && simProfile.length > 0) {
          const maxIndex = simProfile.length - 1;
          const simDt = 1 / SIM_FPS;
          const exactIdx = elapsed / simDt;
          const idx = Math.min(Math.floor(exactIdx), maxIndex);
          const frac = Math.max(0, Math.min(1, exactIdx - idx));

          if (idx >= maxIndex) {
            const p = simProfile[maxIndex];
            dist = p.dist;
            lane = p.lane;
            speed = p.speed;
            displayKmh = p.displayKmh;
            gear = p.gear;
            rpmRatio = p.rpmRatio;
            steerAngle = p.steerAngle;
            yawAngle = p.yawAngle;
            longAccel = p.longAccel;
            latAccel = p.latAccel;
            brakeIntensity = p.brakeIntensity;
            drsActive = p.drsActive;
            inSlipstream = p.inSlipstream;
            braking = p.braking;
            onKerb = p.onKerb;
            tireSmoke = p.tireSmoke;
            sparks = p.sparks;
            battleState = p.battleState;
          } else {
            const p1 = simProfile[idx];
            const p2 = simProfile[idx + 1];
            dist = p1.dist + (p2.dist - p1.dist) * frac;
            lane = p1.lane + (p2.lane - p1.lane) * frac;
            speed = p1.speed + (p2.speed - p1.speed) * frac;
            displayKmh = Math.round(p1.displayKmh + (p2.displayKmh - p1.displayKmh) * frac);
            gear = p1.gear;
            rpmRatio = p1.rpmRatio + (p2.rpmRatio - p1.rpmRatio) * frac;
            steerAngle = p1.steerAngle + (p2.steerAngle - p1.steerAngle) * frac;
            yawAngle = p1.yawAngle + (p2.yawAngle - p1.yawAngle) * frac;
            longAccel = p1.longAccel + (p2.longAccel - p1.longAccel) * frac;
            latAccel = p1.latAccel + (p2.latAccel - p1.latAccel) * frac;
            brakeIntensity = p1.brakeIntensity + (p2.brakeIntensity - p1.brakeIntensity) * frac;
            drsActive = p1.drsActive;
            inSlipstream = p1.inSlipstream;
            braking = p1.braking;
            onKerb = p1.onKerb;
            tireSmoke = p1.tireSmoke + (p2.tireSmoke - p1.tireSmoke) * frac;
            sparks = p1.sparks + (p2.sparks - p1.sparks) * frac;
            battleState = p1.battleState;
          }
        }

        const trackPose = getCircuitPosition(dist, lane * usableHalfWidth, trackStyle);
        const worldHeading = trackPose.angle + yawAngle;

        const { inView, distSq } = testSphereVisibility(
          trackPose.x,
          trackPose.y + 0.65,
          trackPose.z,
          5.5,
          440 * 440
        );

        if (visualRootRef.current) {
          visualRootRef.current.visible = inView;
        }
        if (labelGroupRef.current) {
          labelGroupRef.current.visible = inView && distSq < 155 * 155;
        }

        if (inView) {
          groupRef.current.position.set(trackPose.x, trackPose.y + 0.012, trackPose.z);
          groupRef.current.rotation.set(0, worldHeading, 0);
          bankPitchRef.current.rotation.set(-trackPose.bankAngle, 0, trackPose.pitchAngle);

          // Physically grounded suspension dynamics:
          const targetPitch = Math.max(-0.075, Math.min(0.065, longAccel * 0.062));
          const targetRoll = Math.max(-0.095, Math.min(0.095, latAccel * (isDaytona ? 0.055 : 0.072)));
          const kerbBump = onKerb ? Math.sin(elapsed * 58 + index * 2.1) * 0.018 + 0.015 : 0;

          chassisTiltRef.current.rotation.z = THREE.MathUtils.damp(
            chassisTiltRef.current.rotation.z,
            targetPitch,
            11,
            effectiveDt
          );
          chassisTiltRef.current.rotation.x = THREE.MathUtils.damp(
            chassisTiltRef.current.rotation.x,
            targetRoll,
            10,
            effectiveDt
          );
          chassisTiltRef.current.position.y = THREE.MathUtils.damp(
            chassisTiltRef.current.position.y,
            kerbBump,
            18,
            effectiveDt
          );
          chassisTiltRef.current.rotation.y =
            elapsed < 1.1 ? Math.sin(elapsed * 26 + index * 2.4) * 0.016 * (1 - elapsed / 1.1) : 0;

          // Wheel angular velocity & front steering angle scaled by simulation delta
          const isGlbWheels = wheelRefs.current[0]?.userData.spinAxis === 'x';
          const wheelRad = isGlbWheels ? 0.3 : isDaytona ? 0.21 : 0.19;
          raceData.current.wheelSpin -= (speed / (wheelRad * CAR_VISUAL_SCALE)) * simDelta;
          for (let w = 0; w < 4; w++) {
            const wm = wheelRefs.current[w];
            if (wm) {
              if (wm.userData.spinAxis === 'x') {
                wm.rotation.x = -raceData.current.wheelSpin;
              } else {
                wm.rotation.y = raceData.current.wheelSpin;
              }
            }
          }
          if (frontLeftSteerRef.current) {
            frontLeftSteerRef.current.rotation.y = THREE.MathUtils.damp(
              frontLeftSteerRef.current.rotation.y,
              steerAngle,
              16,
              effectiveDt
            );
          }
          if (frontRightSteerRef.current) {
            frontRightSteerRef.current.rotation.y = THREE.MathUtils.damp(
              frontRightSteerRef.current.rotation.y,
              steerAngle,
              16,
              effectiveDt
            );
          }

          // DRS flap articulation (F1 only)
          if (drsFlapRef.current) {
            const targetDrsRot = drsActive ? 0.5 : 0;
            drsFlapRef.current.rotation.z = THREE.MathUtils.damp(
              drsFlapRef.current.rotation.z,
              targetDrsRot,
              15,
              effectiveDt
            );
          }

          // Brake / ERS rain light
          if (rainLightRef.current) {
            const ersBlink = !isDaytona && inSlipstream && !braking ? (Math.sin(elapsed * 24) > 0 ? 2.2 : 0.35) : 0.4;
            rainLightRef.current.emissiveIntensity = braking
              ? 1.5 + brakeIntensity * 5.2
              : ersBlink;
          }

          // Slipstream / DRS aero ribbons
          if (aeroTrailRef.current) {
            aeroTrailRef.current.visible = drsActive || (inSlipstream && displayKmh > (isDaytona ? 255 : 210));
          }

          smokeIntensityRef.current = timeScaleRef.current === 0 || distSq > 190 * 190 ? 0 : tireSmoke;
        } else {
          smokeIntensityRef.current = 0;
          if (aeroTrailRef.current) aeroTrailRef.current.visible = false;
        }

        const liveTelemetry: LiveRacerTelemetry = {
          id: item.id,
          x: trackPose.x,
          y: trackPose.y,
          z: trackPose.z,
          angle: worldHeading,
          trackAngle: trackPose.angle,
          pitchAngle: trackPose.pitchAngle,
          bankAngle: trackPose.bankAngle,
          yawAngle,
          totalDistance: dist,
          lane,
          speed,
          displayKmh,
          gear,
          rpmRatio,
          steerAngle,
          longAccel,
          latAccel,
          brakeIntensity,
          drsActive,
          inSlipstream,
          braking,
          onKerb,
          tireSmoke,
          sparks,
          battleState,
          curvature: trackPose.curvature,
          signedCurvature: trackPose.signedCurvature,
          drsZone: trackPose.drsZone,
          sector: trackPose.sector,
        };
        raceData.current.finalPose = liveTelemetry;
        onUpdatePosition(index, liveTelemetry, item.id);
      } else {
        // Pre-start grid lineup
        raceData.current.prevSimTime = 0;
        const { inView, distSq } = testSphereVisibility(
          gridPose.x,
          gridPose.y + 0.65,
          gridPose.z,
          5.5,
          440 * 440
        );
        if (visualRootRef.current) visualRootRef.current.visible = inView;
        if (labelGroupRef.current) labelGroupRef.current.visible = inView && distSq < 155 * 155;

        if (inView) {
          groupRef.current.position.set(gridPose.x, gridPose.y + 0.012, gridPose.z);
          groupRef.current.rotation.set(0, gridPose.angle, 0);
          bankPitchRef.current.rotation.set(-gridPose.bankAngle, 0, gridPose.pitchAngle);
          chassisTiltRef.current.rotation.set(0, 0, 0);
          chassisTiltRef.current.position.y = 0;
          if (drsFlapRef.current) drsFlapRef.current.rotation.z = 0;
          if (aeroTrailRef.current) aeroTrailRef.current.visible = false;
          smokeIntensityRef.current = startPhase === 'lights_hold' ? 0.18 : 0;
        } else {
          smokeIntensityRef.current = 0;
        }

        const gridTelemetry: LiveRacerTelemetry = {
          id: item.id,
          x: gridPose.x,
          y: gridPose.y,
          z: gridPose.z,
          angle: gridPose.angle,
          trackAngle: gridPose.angle,
          pitchAngle: gridPose.pitchAngle,
          bankAngle: gridPose.bankAngle,
          yawAngle: 0,
          totalDistance: gridStartDist,
          lane: gridLane,
          speed: 0,
          displayKmh: 0,
          gear: 1,
          rpmRatio: startPhase === 'lights_hold' ? 0.85 : 0.25,
          steerAngle: 0,
          longAccel: 0,
          latAccel: 0,
          brakeIntensity: 0,
          drsActive: false,
          inSlipstream: false,
          braking: false,
          onKerb: false,
          tireSmoke: 0,
          sparks: 0,
          battleState: 'CRUISE',
          curvature: 0,
          signedCurvature: 0,
          drsZone: 1,
          sector: 1,
        };
        onUpdatePosition(index, gridTelemetry, item.id);
      }
    } else {
      raceData.current.prevSimTime = 0;
      const useFinish = (expectedWinnerId || isWinner) && raceData.current.finalPose;
      const pose = useFinish ? raceData.current.finalPose! : null;

      if (pose) {
        if (raceData.current.celebrateStartTime === 0) {
          raceData.current.celebrateStartTime = elapsedClock;
        }
        const celebElapsed = elapsedClock - raceData.current.celebrateStartTime;

        if (isWinner) {
          if (visualRootRef.current) visualRootRef.current.visible = true;
          if (labelGroupRef.current) labelGroupRef.current.visible = true;
          // Real circular donuts on the Main Straight / Tri-Oval Infield with oversteer drift angle & counter-steer
          const radius = 4.4;
          const phi = celebElapsed * 2.65;
          const targetX = donutCenterPose.x + radius * Math.cos(phi);
          const targetZ = donutCenterPose.z - radius * Math.sin(phi);
          const targetY = donutCenterPose.y + 0.012 + Math.sin(donutCenterPose.pitchAngle) * (radius * Math.cos(phi));
          const targetAngle = phi + Math.PI / 2 + 0.56;

          const blendRate = celebElapsed < 1.2 ? 3.8 : 11.5;
          groupRef.current.position.x = THREE.MathUtils.damp(
            groupRef.current.position.x,
            targetX,
            blendRate,
            clampedDelta
          );
          groupRef.current.position.y = THREE.MathUtils.damp(
            groupRef.current.position.y,
            targetY,
            blendRate,
            clampedDelta
          );
          groupRef.current.position.z = THREE.MathUtils.damp(
            groupRef.current.position.z,
            targetZ,
            blendRate,
            clampedDelta
          );

          let angleDiff = targetAngle - groupRef.current.rotation.y;
          while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
          while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
          groupRef.current.rotation.y += angleDiff * Math.min(1, clampedDelta * (celebElapsed < 1.2 ? 5 : 14));
          groupRef.current.rotation.x = 0;
          groupRef.current.rotation.z = 0;

          bankPitchRef.current.rotation.set(
            0,
            0,
            isDaytona ? 0 : donutCenterPose.pitchAngle * Math.cos(groupRef.current.rotation.y)
          );

          chassisTiltRef.current.rotation.y = 0;
          chassisTiltRef.current.rotation.x = THREE.MathUtils.damp(
            chassisTiltRef.current.rotation.x,
            0.088,
            8,
            clampedDelta
          );
          chassisTiltRef.current.rotation.z = THREE.MathUtils.damp(
            chassisTiltRef.current.rotation.z,
            0.048,
            8,
            clampedDelta
          );
          chassisTiltRef.current.position.y = 0;

          raceData.current.wheelSpin -= 28 * clampedDelta;
          for (let w = 0; w < 4; w++) {
            const wm = wheelRefs.current[w];
            if (wm) {
              if (wm.userData.spinAxis === 'x') {
                wm.rotation.x = -raceData.current.wheelSpin;
              } else {
                wm.rotation.y = raceData.current.wheelSpin;
              }
            }
          }
          if (frontLeftSteerRef.current) {
            frontLeftSteerRef.current.rotation.y = THREE.MathUtils.damp(
              frontLeftSteerRef.current.rotation.y,
              -0.42,
              10,
              clampedDelta
            );
          }
          if (frontRightSteerRef.current) {
            frontRightSteerRef.current.rotation.y = THREE.MathUtils.damp(
              frontRightSteerRef.current.rotation.y,
              -0.42,
              10,
              clampedDelta
            );
          }
          if (rainLightRef.current) {
            rainLightRef.current.emissiveIntensity = Math.sin(elapsedClock * 18) > 0 ? 3.2 : 0.6;
          }

          smokeIntensityRef.current = celebElapsed > 0.35 ? 0.94 : celebElapsed * 2.4;

          onUpdatePosition(index, {
            ...pose,
            x: groupRef.current.position.x,
            y: groupRef.current.position.y,
            z: groupRef.current.position.z,
            angle: groupRef.current.rotation.y,
            bankAngle: 0,
            pitchAngle: 0,
            tireSmoke: celebElapsed > 0.45 ? 0.96 : 0,
            brakeIntensity: 0,
            displayKmh: 94,
          }, item.id);
        } else {
          // Non-winners smoothly pull off into staggered parc ferme formation
          const { inView, distSq } = testSphereVisibility(
            parcFermePose.x,
            parcFermePose.y + 0.65,
            parcFermePose.z,
            5.5,
            440 * 440
          );
          if (visualRootRef.current) visualRootRef.current.visible = inView;
          if (labelGroupRef.current) labelGroupRef.current.visible = inView && distSq < 155 * 155;

          groupRef.current.position.x = THREE.MathUtils.damp(
            groupRef.current.position.x,
            parcFermePose.x,
            2.4,
            clampedDelta
          );
          groupRef.current.position.y = THREE.MathUtils.damp(
            groupRef.current.position.y,
            parcFermePose.y + 0.012,
            2.4,
            clampedDelta
          );
          groupRef.current.position.z = THREE.MathUtils.damp(
            groupRef.current.position.z,
            parcFermePose.z,
            2.4,
            clampedDelta
          );
          let parkDiff = parcFermePose.angle - groupRef.current.rotation.y;
          while (parkDiff > Math.PI) parkDiff -= Math.PI * 2;
          while (parkDiff < -Math.PI) parkDiff += Math.PI * 2;
          groupRef.current.rotation.y += parkDiff * Math.min(1, clampedDelta * 3.5);
          groupRef.current.rotation.x = 0;
          groupRef.current.rotation.z = 0;
          bankPitchRef.current.rotation.set(-parcFermePose.bankAngle, 0, parcFermePose.pitchAngle);

          chassisTiltRef.current.rotation.set(0, 0, 0);
          chassisTiltRef.current.position.y = 0;
          if (frontLeftSteerRef.current) {
            frontLeftSteerRef.current.rotation.y = THREE.MathUtils.damp(
              frontLeftSteerRef.current.rotation.y,
              0,
              8,
              clampedDelta
            );
          }
          if (frontRightSteerRef.current) {
            frontRightSteerRef.current.rotation.y = THREE.MathUtils.damp(
              frontRightSteerRef.current.rotation.y,
              0,
              8,
              clampedDelta
            );
          }
          if (rainLightRef.current) {
            rainLightRef.current.emissiveIntensity = celebElapsed < 1.4 ? 2.4 : 0.4;
          }
          smokeIntensityRef.current = 0;
        }
      } else {
        raceData.current.celebrateStartTime = 0;
        const { inView, distSq } = testSphereVisibility(
          gridPose.x,
          gridPose.y + 0.65,
          gridPose.z,
          5.5,
          440 * 440
        );
        if (visualRootRef.current) visualRootRef.current.visible = inView;
        if (labelGroupRef.current) labelGroupRef.current.visible = inView && distSq < 155 * 155;
        groupRef.current.position.set(gridPose.x, gridPose.y + 0.012, gridPose.z);
        groupRef.current.rotation.set(0, gridPose.angle, 0);
        bankPitchRef.current.rotation.set(-gridPose.bankAngle, 0, gridPose.pitchAngle);
        chassisTiltRef.current.rotation.set(0, 0, 0);
        chassisTiltRef.current.position.y = 0;
        smokeIntensityRef.current = 0;
      }

      if (aeroTrailRef.current) aeroTrailRef.current.visible = false;
    }
    void spinDurationSeconds;
  });

  const labelFontSize = Math.max(0.45, Math.min(0.88, 0.64 * textScale));

  return (
    <group ref={groupRef} position={[gridPose.x, gridPose.y + 0.012, gridPose.z]}>
      <group ref={visualRootRef}>
        <group ref={bankPitchRef} rotation={[-gridPose.bankAngle, 0, gridPose.pitchAngle]}>
          <group ref={chassisTiltRef} scale={[CAR_VISUAL_SCALE, CAR_VISUAL_SCALE, CAR_VISUAL_SCALE]}>
            {isDaytona ? (
              <StockCarModel
                color={color}
                index={index}
                rainLightRef={rainLightRef}
                wheelRefs={wheelRefs}
                frontLeftSteerRef={frontLeftSteerRef}
                frontRightSteerRef={frontRightSteerRef}
                shadowTex={shadowTex}
                aeroTrailRef={aeroTrailRef}
              />
            ) : (
              <MonopostoCarModel
                color={color}
                index={index}
                drsFlapRef={drsFlapRef}
                rainLightRef={rainLightRef}
                wheelRefs={wheelRefs}
                frontLeftSteerRef={frontLeftSteerRef}
                frontRightSteerRef={frontRightSteerRef}
                shadowTex={shadowTex}
                aeroTrailRef={aeroTrailRef}
              />
            )}
            <TyreSmoke intensityRef={smokeIntensityRef} />
          </group>

          <group ref={labelGroupRef}>
            <Billboard position={[0, isDaytona ? 1.82 : 1.66, 0]}>
              <Text
                fontSize={labelFontSize}
                color="#f8fafc"
                anchorX="center"
                anchorY="middle"
                outlineWidth={0.075}
                outlineColor="#020617"
                fontWeight={700}
              >
                {item.text}
              </Text>
            </Billboard>
          </group>
        </group>
      </group>
    </group>
  );
};

const InterlagosCircuitScenery = ({
  totalRacers,
  lightsCount,
  isLightsOut,
}: {
  totalRacers: number;
  lightsCount: number;
  isLightsOut: boolean;
}) => {
  const { gl } = useThree();
  const maxAniso = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);

  const textures = useMemo(() => {
    const asphaltMaps = createAsphaltMaps(maxAniso, false);
    return {
      asphalt: asphaltMaps.map,
      asphaltRoughness: asphaltMaps.roughnessMap,
      pitAsphalt: createPitAsphaltTexture(maxAniso),
      kerb: createKerbTexture(maxAniso),
      gravel: createGravelTexture(maxAniso),
      turf: createTurfTexture(maxAniso),
      waterNormal: createWaterNormalMap(maxAniso),
      checkered: createCheckeredTexture(maxAniso),
      catchFence: createCatchFenceTexture(maxAniso),
      brake150: createBrakeMarkerTexture('150', maxAniso),
      brake100: createBrakeMarkerTexture('100', maxAniso),
      brake50: createBrakeMarkerTexture('50', maxAniso),
    };
  }, [maxAniso]);

  const geometries = useMemo(() => {
    const terrain = createTerrainGeometry('interlagos');
    const asphalt = createCircuitRibbonGeometry(-TRACK_HALF_WIDTH, TRACK_HALF_WIDTH, 0, 20);
    const pitLane = createPitLaneRibbonGeometry(3.2, 0.015);

    const outerKerb = createCircuitRibbonGeometry(TRACK_HALF_WIDTH, TRACK_HALF_WIDTH + 1.2, 0.014, 7.5);
    const innerKerb = createCircuitRibbonGeometry(-TRACK_HALF_WIDTH - 1.2, -TRACK_HALF_WIDTH, 0.014, 7.5);

    // DRS Zone strips along inside edges of Reta dos Boxes (Zone 1) & Reta Oposta (Zone 2)
    const drsStrip1a = createCircuitRibbonGeometry(-TRACK_HALF_WIDTH + 0.45, -TRACK_HALF_WIDTH + 1.05, 0.02, 12, DRS_ZONE_1_START, 1.0);
    const drsStrip1b = createCircuitRibbonGeometry(-TRACK_HALF_WIDTH + 0.45, -TRACK_HALF_WIDTH + 1.05, 0.02, 12, 0.0, DRS_ZONE_1_END);
    const drsStrip2 = createCircuitRibbonGeometry(-TRACK_HALF_WIDTH + 0.45, -TRACK_HALF_WIDTH + 1.05, 0.02, 12, DRS_ZONE_2_START, DRS_ZONE_2_END);

    // Painted green/blue Interlagos asphalt runoff aprons strictly inside barriers & clearance-checked
    const runoffSenna = createCircuitRibbonGeometry(TRACK_HALF_WIDTH + 1.2, TRACK_HALF_WIDTH + 6.2, -0.02, 16, 0.052, 0.142, 'interlagos', undefined, true);
    const runoffSol = createCircuitRibbonGeometry(TRACK_HALF_WIDTH + 1.2, TRACK_HALF_WIDTH + 5.8, -0.02, 16, 0.168, 0.232, 'interlagos', undefined, true);
    const runoffLago = createCircuitRibbonGeometry(TRACK_HALF_WIDTH + 1.2, TRACK_HALF_WIDTH + 6.2, -0.02, 16, 0.388, 0.478, 'interlagos', undefined, true);
    const runoffJuncao = createCircuitRibbonGeometry(TRACK_HALF_WIDTH + 1.2, TRACK_HALF_WIDTH + 5.8, -0.02, 16, 0.822, 0.898, 'interlagos', undefined, true);

    // Gravel runoff beds strictly contained inside the widened outer/inner barrier envelope
    const gravelSenna = createCircuitRibbonGeometry(TRACK_HALF_WIDTH + 6.2, TRACK_HALF_WIDTH + 11.0, -0.04, 14, 0.062, 0.132, 'interlagos', undefined, true);
    const gravelLago = createCircuitRibbonGeometry(TRACK_HALF_WIDTH + 6.2, TRACK_HALF_WIDTH + 11.0, -0.04, 14, 0.398, 0.472, 'interlagos', undefined, true);
    const gravelBico = createCircuitRibbonGeometry(-TRACK_HALF_WIDTH - 6.6, -TRACK_HALF_WIDTH - 1.2, -0.04, 14, 0.722, 0.785, 'interlagos', undefined, true);

    // Dynamic continuous 3D safety barriers that widen smoothly around gravel beds & skip Pit Entry/Exit
    const outerBarrier = createCircuitBarrierGeometry(
      (idx) => getInterlagosBarrierOffset(idx, 'outer'),
      1.25,
      0.68,
      -0.2,
      0,
      1,
      'interlagos'
    );
    const innerBarrier = createCircuitBarrierGeometry(
      (idx) => getInterlagosBarrierOffset(idx, 'inner'),
      1.05,
      0.58,
      -0.2,
      0.138,
      0.895,
      'interlagos'
    );

    return {
      terrain,
      asphalt,
      pitLane,
      outerKerb,
      innerKerb,
      drsStrip1a,
      drsStrip1b,
      drsStrip2,
      runoffSenna,
      runoffSol,
      runoffLago,
      runoffJuncao,
      gravelSenna,
      gravelLago,
      gravelBico,
      outerBarrier,
      innerBarrier,
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(textures).forEach((t) => t.dispose());
      Object.values(geometries).forEach((g) => g.dispose());
    };
  }, [textures, geometries]);

  const startPose = useMemo(() => getCircuitPosition(0, 0), []);

  // Key Interlagos landmark poses derived directly from the 3D spline with strict track clearance
  const landmarks = useMemo(() => {
    const totalS = CIRCUIT_SAMPLES[TRACK_SAMPLES - 1].s;
    const drs1 = getCircuitPosition((DRS_ZONE_1_START + 0.015) * totalS, -TRACK_HALF_WIDTH - 1.8);
    const drs2 = getCircuitPosition((DRS_ZONE_2_START + 0.015) * totalS, -TRACK_HALF_WIDTH - 1.8);

    // Pedestrian/Sponsor Bridge spanning Reta Oposta with towers strictly outside barriers
    const bridgeOposta = getCircuitPosition(0.265 * totalS, 0);

    // Braking distance boards (150m, 100m, 50m) cleanly on outer kerb shoulder
    const brakeBoards = [
      { pose: getCircuitPosition(0.036 * totalS, TRACK_HALF_WIDTH + 1.8), label: '150' as const },
      { pose: getCircuitPosition(0.048 * totalS, TRACK_HALF_WIDTH + 1.8), label: '100' as const },
      { pose: getCircuitPosition(0.060 * totalS, TRACK_HALF_WIDTH + 1.8), label: '50' as const },
      { pose: getCircuitPosition(0.365 * totalS, TRACK_HALF_WIDTH + 1.8), label: '150' as const },
      { pose: getCircuitPosition(0.382 * totalS, TRACK_HALF_WIDTH + 1.8), label: '100' as const },
      { pose: getCircuitPosition(0.398 * totalS, TRACK_HALF_WIDTH + 1.8), label: '50' as const },
    ];

    return { drs1, drs2, bridgeOposta, brakeBoards };
  }, []);

  // Instanced FIA Tecpro / Tire Barrier Stacks inside corner outer barriers
  const tecproRef = useRef<THREE.InstancedMesh>(null);
  const tecproCount = 96;

  useEffect(() => {
    if (!tecproRef.current) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const ranges: [number, number, 'outer' | 'inner'][] = [
      [0.062, 0.132, 'outer'],
      [0.172, 0.228, 'outer'],
      [0.402, 0.472, 'outer'],
      [0.725, 0.785, 'inner'],
      [0.832, 0.895, 'outer'],
    ];
    let placed = 0;
    const totalS = CIRCUIT_SAMPLES[TRACK_SAMPLES - 1].s;

    for (const [fStart, fEnd, side] of ranges) {
      const steps = 18;
      for (let k = 0; k < steps && placed < tecproCount; k++) {
        const frac = fStart + (k / (steps - 1)) * (fEnd - fStart);
        const sIdx = Math.floor(frac * TRACK_SAMPLES) % TRACK_SAMPLES;
        const baseOff = getInterlagosBarrierOffset(sIdx, side);
        const latOff = side === 'outer' ? baseOff - 0.82 : baseOff + 0.82;
        const p = getCircuitPosition(frac * totalS, latOff, 'interlagos');
        const nonLocal = getNearestNonLocalTrackDist(p.x, p.z, sIdx, 30, 'interlagos');
        if (nonLocal < TRACK_HALF_WIDTH + 3.6) continue;

        dummy.position.set(p.x, p.y + 0.45, p.z);
        dummy.rotation.set(0, p.angle, p.pitchAngle);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        tecproRef.current.setMatrixAt(placed, dummy.matrix);
        color.set(placed % 3 === 0 ? '#dc2626' : placed % 3 === 1 ? '#f8fafc' : '#0284c7');
        tecproRef.current.setColorAt(placed, color);
        placed++;
      }
    }
    tecproRef.current.count = placed;
    tecproRef.current.instanceMatrix.needsUpdate = true;
    if (tecproRef.current.instanceColor) tecproRef.current.instanceColor.needsUpdate = true;
    tecproRef.current.computeBoundingSphere();
  }, []);

  // Instanced Pit Wall Posts along Muro dos Boxes
  const pitPostRef = useRef<THREE.InstancedMesh>(null);
  const pitPostOffsets = useMemo(() => [-70, -56, -42, -28, -14, 0, 14, 28, 42, 56, 70], []);
  useEffect(() => {
    if (!pitPostRef.current) return;
    const dummy = new THREE.Object3D();
    pitPostOffsets.forEach((px, idx) => {
      dummy.position.set(px, 2.05, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pitPostRef.current!.setMatrixAt(idx, dummy.matrix);
    });
    pitPostRef.current.instanceMatrix.needsUpdate = true;
    pitPostRef.current.computeBoundingSphere();
  }, [pitPostOffsets]);

  // Instanced Atlantic Forest trees grounded via fast terrainHeightAt(x, z)
  const treeCount = 240;
  const trunkMeshRef = useRef<THREE.InstancedMesh>(null);
  const crownMeshRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (!trunkMeshRef.current || !crownMeshRef.current) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let placed = 0;

    for (let i = 0; i < 1400 && placed < treeCount; i++) {
      const r1 = Math.sin(i * 12.9898) * 43758.5453;
      const rand1 = r1 - Math.floor(r1);
      const r2 = Math.sin(i * 78.233) * 43758.5453;
      const rand2 = r2 - Math.floor(r2);
      const r3 = Math.sin(i * 39.346) * 43758.5453;
      const rand3 = r3 - Math.floor(r3);

      const x = (rand1 - 0.5) * 640;
      const z = (rand2 - 0.5) * 540;

      // Clear of main track corridor (> 28m)
      const nearest = getNearestTrackInfo(x, z, 'interlagos');
      if (nearest.dist < 28) continue;

      // Clear of Pit Complex, Main Grandstand, Senna Grandstand & Lago de Interlagos
      if (x > -105 && x < 175 && z > 106 && z < 210) continue;
      const ldx = (x - LAKE_CENTER.x) / (LAKE_CENTER.radiusX + 6);
      const ldz = (z - LAKE_CENTER.z) / (LAKE_CENTER.radiusZ + 6);
      if (ldx * ldx + ldz * ldz < 1.0) continue;

      const groundY = terrainHeightAt(x, z, 'interlagos');
      const scale = 0.85 + rand3 * 0.75;

      dummy.position.set(x, groundY + 1.3 * scale - 0.25, z);
      dummy.scale.set(scale, scale, scale);
      dummy.rotation.y = rand1 * Math.PI * 2;
      dummy.updateMatrix();
      trunkMeshRef.current.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(x, groundY + 4.1 * scale - 0.25, z);
      dummy.scale.set(scale * 1.15, scale * (0.95 + rand2 * 0.3), scale * 1.15);
      dummy.updateMatrix();
      crownMeshRef.current.setMatrixAt(placed, dummy.matrix);

      color.setHSL(0.32 + (rand3 - 0.5) * 0.06, 0.52, 0.24 + rand1 * 0.1);
      crownMeshRef.current.setColorAt(placed, color);
      placed++;
    }

    trunkMeshRef.current.count = placed;
    crownMeshRef.current.count = placed;
    trunkMeshRef.current.instanceMatrix.needsUpdate = true;
    crownMeshRef.current.instanceMatrix.needsUpdate = true;
    if (crownMeshRef.current.instanceColor) crownMeshRef.current.instanceColor.needsUpdate = true;
    trunkMeshRef.current.computeBoundingSphere();
    crownMeshRef.current.computeBoundingSphere();
  }, []);

  return (
    <group>
      {/* Sculpted 3D Interlagos Terrain */}
      <mesh geometry={geometries.terrain} receiveShadow>
        <meshStandardMaterial
          map={textures.turf}
          vertexColors
          roughness={0.94}
          metalness={0.0}
        />
      </mesh>

      {/* Lago de Interlagos (Infield Lake beside Descida do Lago with Normal-Mapped Ripples) */}
      <mesh
        position={[LAKE_CENTER.x, LAKE_CENTER.y, LAKE_CENTER.z]}
        rotation={[-Math.PI / 2, 0, -0.12]}
        scale={[1.08, 0.74, 1]}
        receiveShadow
      >
        <circleGeometry args={[32, 36]} />
        <meshStandardMaterial
          color="#0e7490"
          normalMap={textures.waterNormal}
          normalScale={WATER_NORMAL_SCALE}
          roughness={0.12}
          metalness={0.62}
          envMapIntensity={1.35}
        />
      </mesh>

      {/* Main Circuit Asphalt Ribbon (PBR Rubbered Racing Groove) */}
      <mesh geometry={geometries.asphalt} receiveShadow>
        <meshStandardMaterial
          map={textures.asphalt}
          roughnessMap={textures.asphaltRoughness}
          roughness={0.85}
          metalness={0.06}
        />
      </mesh>

      {/* Dedicated FIA Pit Lane Asphalt seamlessly connected at Junção exit & T1 entry */}
      <mesh geometry={geometries.pitLane} receiveShadow>
        <meshStandardMaterial map={textures.pitAsphalt} roughness={0.82} metalness={0.04} />
      </mesh>

      {/* Interlagos Brazilian Green / Yellow / White Kerbs */}
      <mesh geometry={geometries.outerKerb} receiveShadow>
        <meshStandardMaterial
          map={textures.kerb}
          roughness={0.68}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>
      <mesh geometry={geometries.innerKerb} receiveShadow>
        <meshStandardMaterial
          map={textures.kerb}
          roughness={0.68}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* Painted Interlagos Asphalt Runoff Zones */}
      {[
        geometries.runoffSenna,
        geometries.runoffSol,
        geometries.runoffLago,
        geometries.runoffJuncao,
      ].map((g, idx) => (
        <mesh key={`runoff-${idx}`} geometry={g} receiveShadow>
          <meshStandardMaterial color={idx % 2 === 0 ? '#166534' : '#0369a1'} roughness={0.84} />
        </mesh>
      ))}

      {/* DRS Zone Emerald Edge Strips */}
      {[geometries.drsStrip1a, geometries.drsStrip1b, geometries.drsStrip2].map((g, i) => (
        <mesh key={`drs-${i}`} geometry={g}>
          <meshStandardMaterial
            color="#10b981"
            emissive="#10b981"
            emissiveIntensity={0.4}
            roughness={0.5}
            polygonOffset
            polygonOffsetFactor={-2}
          />
        </mesh>
      ))}

      {/* Textured Gravel Runoff Traps strictly enclosed inside outer/inner barriers */}
      {[geometries.gravelSenna, geometries.gravelLago, geometries.gravelBico].map((g, i) => (
        <mesh key={`gravel-${i}`} geometry={g} receiveShadow>
          <meshStandardMaterial map={textures.gravel} roughness={0.98} />
        </mesh>
      ))}

      {/* Continuous Clearance-Verified 3D Safety Barriers (receive shadows only to keep shadow pass focused on cars & main structures) */}
      <mesh geometry={geometries.outerBarrier} receiveShadow>
        <meshStandardMaterial color="#cbd5e1" roughness={0.52} metalness={0.35} />
      </mesh>
      <mesh geometry={geometries.innerBarrier} receiveShadow>
        <meshStandardMaterial color="#94a3b8" roughness={0.58} metalness={0.28} />
      </mesh>

      {/* Instanced FIA Tecpro / Tire Barrier Stacks */}
      <instancedMesh ref={tecproRef} args={[undefined, undefined, tecproCount]} receiveShadow>
        <boxGeometry args={[1.65, 0.9, 0.85]} />
        <meshStandardMaterial roughness={0.72} metalness={0.1} />
      </instancedMesh>

      {/* Checkered Start/Finish Line aligned flush with uphill Subida dos Boxes gradient */}
      <group
        position={[startPose.x, startPose.y + 0.025, startPose.z]}
        rotation={[0, startPose.angle, startPose.pitchAngle]}
      >
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[3.6, TRACK_WIDTH - 0.6]} />
          <meshStandardMaterial
            map={textures.checkered}
            roughness={0.72}
            polygonOffset
            polygonOffsetFactor={-2}
          />
        </mesh>
      </group>

      {/* Start Light Gantry & Sloped Grid Markings */}
      <StartLightGantry lightsCount={lightsCount} isLightsOut={isLightsOut} />
      <StartingGridMarkings total={totalRacers} />

      {/* Muro dos Boxes (Concrete Pit Wall between Main Straight & Pit Lane) */}
      <group position={[24, 13.35, 141.6]} rotation={[0, 0, 0.054]}>
        <mesh position={[0, -0.3, 0]} castShadow receiveShadow>
          <boxGeometry args={[146, 3.4, 0.65]} />
          <meshStandardMaterial color="#475569" roughness={0.75} metalness={0.2} />
        </mesh>
        <mesh position={[0, 1.45, 0]}>
          <boxGeometry args={[146, 0.12, 0.72]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.4} />
        </mesh>
        <mesh position={[0, 2.15, 0]}>
          <planeGeometry args={[144, 1.35]} />
          <meshStandardMaterial
            map={textures.catchFence}
            transparent
            alphaTest={0.25}
            side={THREE.DoubleSide}
            roughness={0.45}
            metalness={0.65}
          />
        </mesh>
        <instancedMesh ref={pitPostRef} args={[undefined, undefined, pitPostOffsets.length]}>
          <boxGeometry args={[0.1, 1.4, 0.1]} />
          <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.3} />
        </instancedMesh>
      </group>

      {/* Overhead Sponsor / Pedestrian Bridge spanning Reta Oposta (towers outside 12.6m barriers) */}
      <group
        position={[landmarks.bridgeOposta.x, landmarks.bridgeOposta.y, landmarks.bridgeOposta.z]}
        rotation={[0, landmarks.bridgeOposta.angle, 0]}
      >
        <mesh position={[0, 4.2, TRACK_HALF_WIDTH + 4.4]} castShadow>
          <boxGeometry args={[1.4, 9.2, 1.4]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0, 4.2, -TRACK_HALF_WIDTH - 4.4]} castShadow>
          <boxGeometry args={[1.4, 9.2, 1.4]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0, 8.5, 0]} castShadow>
          <boxGeometry args={[2.4, 1.8, TRACK_WIDTH + 10.6]} />
          <meshStandardMaterial color="#15803d" roughness={0.45} metalness={0.2} />
        </mesh>
        <mesh position={[0, 7.7, 0]}>
          <boxGeometry args={[2.5, 0.35, TRACK_WIDTH + 10.6]} />
          <meshStandardMaterial color="#facc15" roughness={0.35} />
        </mesh>
      </group>

      {/* Trackside DRS Zone Indicator Boards */}
      {[landmarks.drs1, landmarks.drs2].map((b, i) => (
        <group key={`drs-board-${i}`} position={[b.x, b.y + 1.1, b.z]} rotation={[0, b.angle, 0]}>
          <mesh>
            <boxGeometry args={[0.25, 1.9, 0.25]} />
            <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.9, 0]}>
            <boxGeometry args={[2.2, 0.85, 0.2]} />
            <meshStandardMaterial color="#064e3b" emissive="#10b981" emissiveIntensity={1.1} />
          </mesh>
        </group>
      ))}

      {/* Crisp 150m / 100m / 50m Braking Distance Marker Boards */}
      {landmarks.brakeBoards.map(({ pose: b, label }, i) => {
        const tex = label === '150' ? textures.brake150 : label === '100' ? textures.brake100 : textures.brake50;
        return (
          <group key={`brake-board-${i}`} position={[b.x, b.y + 0.85, b.z]} rotation={[0, b.angle, 0]}>
            <mesh>
              <boxGeometry args={[0.14, 1.5, 0.14]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            <mesh position={[0, 0.65, 0]}>
              <boxGeometry args={[0.16, 0.95, 1.4]} />
              <meshStandardMaterial map={tex} roughness={0.45} />
            </mesh>
          </group>
        );
      })}

      {/* Downloaded CC0 Grandstands, Pit Complex, Towers, Cameras & Atlantic Forest */}
      <ModelErrorBoundary fallback={null}>
        <Suspense
          fallback={
            <group>
              <instancedMesh ref={trunkMeshRef} args={[undefined, undefined, treeCount]}>
                <cylinderGeometry args={[0.22, 0.38, 2.6, 7]} />
                <meshStandardMaterial color="#452719" roughness={0.95} />
              </instancedMesh>
              <instancedMesh ref={crownMeshRef} args={[undefined, undefined, treeCount]}>
                <coneGeometry args={[2.2, 4.9, 7]} />
                <meshStandardMaterial color="#166534" roughness={0.88} />
              </instancedMesh>
            </group>
          }
        >
          <CC0InterlagosSceneryProps />
        </Suspense>
      </ModelErrorBoundary>
    </group>
  );
};

const DaytonaCircuitScenery = ({
  totalRacers,
  lightsCount,
  isLightsOut,
}: {
  totalRacers: number;
  lightsCount: number;
  isLightsOut: boolean;
}) => {
  const { gl } = useThree();
  const maxAniso = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);

  const textures = useMemo(() => {
    const asphaltMaps = createAsphaltMaps(maxAniso, true);
    return {
      asphalt: asphaltMaps.map,
      asphaltRoughness: asphaltMaps.roughnessMap,
      apron: createApronTexture(maxAniso),
      pitAsphalt: createPitAsphaltTexture(maxAniso),
      turf: createTurfTexture(maxAniso),
      waterNormal: createWaterNormalMap(maxAniso),
      checkered: createCheckeredTexture(maxAniso),
      catchFence: createCatchFenceTexture(maxAniso),
      turfEmblem: createSuperOvalTurfEmblemTexture(maxAniso),
    };
  }, [maxAniso]);

  const geometries = useMemo(() => {
    const terrain = createTerrainGeometry('daytona');
    const asphalt = createCircuitRibbonGeometry(-DAYTONA_HALF_WIDTH, DAYTONA_HALF_WIDTH, 0, 20, 0, 1, 'daytona');
    // Watertight flat 5.5m inner apron flush with inner banked edge (y = 0)
    const innerApron = createCircuitRibbonGeometry(-DAYTONA_HALF_WIDTH - 5.5, -DAYTONA_HALF_WIDTH, 0, 18, 0, 1, 'daytona', 0);
    const pitLane = createDaytonaPitLaneGeometry(3.8, 0.018);

    // Outer 31°-banked SAFER concrete barrier (0.35m margin outside white line) + top red/white rail
    const outerBarrier = createCircuitBarrierGeometry(DAYTONA_HALF_WIDTH + 0.72, 1.55, 0.72, -0.15, 0, 1, 'daytona');
    const outerRail = createCircuitBarrierGeometry(DAYTONA_HALF_WIDTH + 0.72, 0.24, 0.78, 1.4, 0, 1, 'daytona');
    // Continuous semi-transparent Catch Fence mesh mounted atop the SAFER wall
    const catchFence = createVerticalWallRibbonGeometry(DAYTONA_HALF_WIDTH + 0.82, 1.55, 2.55, 11, 'daytona');
    // Smooth spline-aligned grass embankment behind the outer SAFER wall
    const outerBerm = createDaytonaEmbankmentGeometry();

    return {
      terrain,
      asphalt,
      innerApron,
      pitLane,
      outerBarrier,
      outerRail,
      catchFence,
      outerBerm,
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(textures).forEach((t) => t.dispose());
      Object.values(geometries).forEach((g) => g.dispose());
    };
  }, [textures, geometries]);

  const startPose = useMemo(() => getCircuitPosition(0, 0, 'daytona'), []);

  // Instanced Catch Fence Steel Posts (72 posts -> 1 draw call)
  const fencePostCount = 72;
  const fencePostRef = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    if (!fencePostRef.current) return;
    const dummy = new THREE.Object3D();
    const totalS = getCircuitConfig('daytona').perimeter;
    for (let i = 0; i < fencePostCount; i++) {
      const p = getCircuitPosition((i / fencePostCount) * totalS, DAYTONA_HALF_WIDTH + 0.85, 'daytona');
      dummy.position.set(p.x, p.y + 2.8, p.z);
      dummy.rotation.set(0, p.angle, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fencePostRef.current.setMatrixAt(i, dummy.matrix);
    }
    fencePostRef.current.instanceMatrix.needsUpdate = true;
    fencePostRef.current.computeBoundingSphere();
  }, []);

  // Instanced Florida palm & coastal trees grounded via fast terrainHeightAt(x, z, 'daytona')
  const treeCount = 190;
  const trunkMeshRef = useRef<THREE.InstancedMesh>(null);
  const crownMeshRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (!trunkMeshRef.current || !crownMeshRef.current) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let placed = 0;

    for (let i = 0; i < 1400 && placed < treeCount; i++) {
      const r1 = Math.sin(i * 17.139) * 43758.5453;
      const rand1 = r1 - Math.floor(r1);
      const r2 = Math.sin(i * 63.719) * 43758.5453;
      const rand2 = r2 - Math.floor(r2);
      const r3 = Math.sin(i * 29.417) * 43758.5453;
      const rand3 = r3 - Math.floor(r3);

      const x = (rand1 - 0.5) * 800;
      const z = (rand2 - 0.5) * 580;

      // Stay clear of track corridor (> 42m), Tri-Oval Pit Road & 3-Wing Stadium
      const nearest = getNearestTrackInfo(x, z, 'daytona');
      if (nearest.dist < 42) continue;

      if (x > -190 && x < 190 && z > 35 && z < 235) continue;
      const ldx = (x - DAYTONA_LAKE_CENTER.x) / (DAYTONA_LAKE_CENTER.radiusX + 8);
      const ldz = (z - DAYTONA_LAKE_CENTER.z) / (DAYTONA_LAKE_CENTER.radiusZ + 8);
      if (ldx * ldx + ldz * ldz < 1.0) continue;

      const groundY = terrainHeightAt(x, z, 'daytona');
      const scale = 0.9 + rand3 * 0.75;

      dummy.position.set(x, groundY + 1.8 * scale - 0.25, z);
      dummy.scale.set(scale * 0.85, scale * 1.4, scale * 0.85);
      dummy.rotation.y = rand1 * Math.PI * 2;
      dummy.updateMatrix();
      trunkMeshRef.current.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(x, groundY + 4.4 * scale - 0.15, z);
      dummy.scale.set(scale * 1.3, scale * 0.8, scale * 1.3);
      dummy.updateMatrix();
      crownMeshRef.current.setMatrixAt(placed, dummy.matrix);

      color.setHSL(0.31 + (rand3 - 0.5) * 0.05, 0.56, 0.27 + rand1 * 0.1);
      crownMeshRef.current.setColorAt(placed, color);
      placed++;
    }

    trunkMeshRef.current.count = placed;
    crownMeshRef.current.count = placed;
    trunkMeshRef.current.instanceMatrix.needsUpdate = true;
    crownMeshRef.current.instanceMatrix.needsUpdate = true;
    if (crownMeshRef.current.instanceColor) crownMeshRef.current.instanceColor.needsUpdate = true;
    trunkMeshRef.current.computeBoundingSphere();
    crownMeshRef.current.computeBoundingSphere();
  }, []);

  return (
    <group>
      {/* Flat Florida Coastal Speedbowl Terrain */}
      <mesh geometry={geometries.terrain} receiveShadow>
        <meshStandardMaterial map={textures.turf} vertexColors roughness={0.93} metalness={0.0} />
      </mesh>

      {/* Smooth Spline-Aligned Outer Coastal Berm behind the SAFER Barrier */}
      <mesh geometry={geometries.outerBerm} receiveShadow>
        <meshStandardMaterial map={textures.turf} color="#4d7c38" roughness={0.93} metalness={0.0} />
      </mesh>

      {/* Lake Lloyd (Sunlit Daytona Infield Lake with Normal-Mapped Ripples) */}
      <mesh
        position={[DAYTONA_LAKE_CENTER.x, DAYTONA_LAKE_CENTER.y, DAYTONA_LAKE_CENTER.z]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[1.15, 0.52, 1]}
        receiveShadow
      >
        <circleGeometry args={[58, 40]} />
        <meshStandardMaterial
          color="#0284c7"
          normalMap={textures.waterNormal}
          normalScale={WATER_NORMAL_SCALE}
          roughness={0.11}
          metalness={0.64}
          envMapIntensity={1.38}
        />
      </mesh>

      {/* Banked 31° Tri-Oval Asphalt Ribbon (PBR 3-Groove Rubbered Tarmac) */}
      <mesh geometry={geometries.asphalt} receiveShadow>
        <meshStandardMaterial
          map={textures.asphalt}
          roughnessMap={textures.asphaltRoughness}
          roughness={0.84}
          metalness={0.06}
        />
      </mesh>

      {/* Watertight Flat 5.5m Inner Apron */}
      <mesh geometry={geometries.innerApron} receiveShadow>
        <meshStandardMaterial map={textures.apron} roughness={0.82} metalness={0.04} />
      </mesh>

      {/* Curved Daytona Infield Pit Road branching cleanly off Turn 4 into Turn 1 */}
      <mesh geometry={geometries.pitLane} receiveShadow>
        <meshStandardMaterial map={textures.pitAsphalt} roughness={0.8} metalness={0.04} />
      </mesh>

      {/* Outer SAFER Barrier Wall, Red/White Cap & Semi-Transparent Catch Fence */}
      <mesh geometry={geometries.outerBarrier} receiveShadow>
        <meshStandardMaterial color="#e2e8f0" roughness={0.5} metalness={0.25} />
      </mesh>
      <mesh geometry={geometries.outerRail}>
        <meshStandardMaterial color="#dc2626" roughness={0.45} metalness={0.3} />
      </mesh>
      <mesh geometry={geometries.catchFence}>
        <meshStandardMaterial
          map={textures.catchFence}
          transparent
          alphaTest={0.25}
          side={THREE.DoubleSide}
          roughness={0.4}
          metalness={0.7}
        />
      </mesh>

      {/* Instanced Perimeter Catch Fence Steel Posts (1 draw call) */}
      <instancedMesh ref={fencePostRef} args={[undefined, undefined, fencePostCount]}>
        <boxGeometry args={[0.14, 2.6, 0.14]} />
        <meshStandardMaterial color="#475569" metalness={0.8} roughness={0.35} />
      </instancedMesh>

      {/* Checkered Start/Finish Line flush with 18° Tri-Oval banking */}
      <group position={[startPose.x, startPose.y + 0.025, startPose.z]} rotation={[0, startPose.angle, 0]}>
        <group rotation={[-startPose.bankAngle, 0, startPose.pitchAngle]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[3.8, DAYTONA_TRACK_WIDTH - 0.8]} />
            <meshStandardMaterial
              map={textures.checkered}
              roughness={0.72}
              polygonOffset
              polygonOffsetFactor={-2}
            />
          </mesh>
        </group>
      </group>

      {/* Vertical Daytona Starter Gantry & Sloped Tri-Oval Starting Grid Markings */}
      <StartLightGantry lightsCount={lightsCount} isLightsOut={isLightsOut} trackStyle="daytona" />
      <StartingGridMarkings total={totalRacers} trackStyle="daytona" />

      {/* Iconic Tri-Oval Infield Turf Emblem nestled cleanly between Apron & Pit Road */}
      <mesh position={[0, 0.025, 127]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[46, 10.5]} />
        <meshStandardMaterial
          map={textures.turfEmblem}
          roughness={0.84}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>

      {/* Curved Daytona Infield Pit Wall */}
      <group>
        {[
          { x: -58, z: 103.8, rot: -0.15, len: 58 },
          { x: 0, z: 108.0, rot: 0, len: 62 },
          { x: 58, z: 103.8, rot: 0.15, len: 58 },
        ].map((seg, idx) => (
          <group key={`pitwall-seg-${idx}`} position={[seg.x, 0, seg.z]} rotation={[0, seg.rot, 0]}>
            <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
              <boxGeometry args={[seg.len, 1.3, 0.62]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
            </mesh>
            <mesh position={[0, 1.35, 0]}>
              <boxGeometry args={[seg.len, 0.14, 0.68]} />
              <meshStandardMaterial color="#dc2626" roughness={0.45} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Downloaded CC0 Grandstands, Pit Garages, Scoring Tower, Floodlights & Florida Palms */}
      <ModelErrorBoundary fallback={null}>
        <Suspense
          fallback={
            <group>
              <instancedMesh ref={trunkMeshRef} args={[undefined, undefined, treeCount]}>
                <cylinderGeometry args={[0.18, 0.34, 3.6, 7]} />
                <meshStandardMaterial color="#5c4033" roughness={0.95} />
              </instancedMesh>
              <instancedMesh ref={crownMeshRef} args={[undefined, undefined, treeCount]}>
                <coneGeometry args={[2.5, 3.8, 7]} />
                <meshStandardMaterial color="#15803d" roughness={0.85} />
              </instancedMesh>
            </group>
          }
        >
          <CC0DaytonaSceneryProps />
        </Suspense>
      </ModelErrorBoundary>
    </group>
  );
};

export const CircuitScenery = ({
  totalRacers,
  lightsCount,
  isLightsOut,
  trackStyle = 'interlagos',
}: {
  totalRacers: number;
  lightsCount: number;
  isLightsOut: boolean;
  trackStyle?: RaceTrackStyle;
}) => {
  if (trackStyle === 'daytona') {
    return (
      <DaytonaCircuitScenery
        totalRacers={totalRacers}
        lightsCount={lightsCount}
        isLightsOut={isLightsOut}
      />
    );
  }
  return (
    <InterlagosCircuitScenery
      totalRacers={totalRacers}
      lightsCount={lightsCount}
      isLightsOut={isLightsOut}
    />
  );
};

export { createContactShadowTexture };
