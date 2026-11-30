import * as THREE from 'three';
import type { RaceTrackStyle } from '../../../types';

export const TOTAL_LAPS = 3;
export const TRACK_WIDTH = 20;
export const TRACK_HALF_WIDTH = TRACK_WIDTH / 2;
export const TRACK_SAMPLES = 840;

export const DAYTONA_TRACK_WIDTH = 15;
export const DAYTONA_HALF_WIDTH = DAYTONA_TRACK_WIDTH / 2;

export const CAR_VISUAL_SCALE = 1.45;
export const GRID_FIRST_DIST = -5.0;
export const GRID_STEP_DIST = 4.6;
export const GRID_LANE_MAG = 0.38;

// Start/Finish anchor on Reta dos Boxes (Subida dos Boxes climb)
const INTERLAGOS_START_ANCHOR: [number, number] = [25, 154];
// Start/Finish anchor on Daytona Tri-Oval Frontstretch
const DAYTONA_START_ANCHOR: [number, number] = [0, 148];

// Lake basin center inside the infield near Descida do Lago (T4)
export const LAKE_CENTER = { x: -88, z: -112, y: -1.15, radiusX: 35, radiusZ: 23 };
// Lake Lloyd center inside Daytona Tri-Oval infield
export const DAYTONA_LAKE_CENTER = { x: 0, z: -22, y: -1.05, radiusX: 72, radiusZ: 32 };

export interface TrackSample {
  s: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  nx: number;
  nz: number;
  angle: number;
  pitchAngle: number;
  bankAngle: number;
  curvature: number;
  signedCurvature: number;
  idealLane: number;
  drsZone: 0 | 1 | 2;
  sector: 1 | 2 | 3;
}

export interface TrackPose {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  nx: number;
  nz: number;
  angle: number;
  pitchAngle: number;
  bankAngle: number;
  curvature: number;
  signedCurvature: number;
  idealLane: number;
  drsZone: 0 | 1 | 2;
  sector: 1 | 2 | 3;
  totalDistance: number;
}

export interface CircuitConfig {
  style: RaceTrackStyle;
  totalLaps: number;
  trackWidth: number;
  trackHalfWidth: number;
  usableHalfWidth: number;
  perimeter: number;
  ds: number;
  samples: TrackSample[];
}

/**
 * Autódromo José Carlos Pace (Interlagos) — Counter-Clockwise 3D Control Points [x, y, z].
 * Re-proportioned infield sector spacing guarantees >= 34m centerline clearance between all
 * adjacent corners (Ferradura / Laranjinha / Pinheirinho / Bico de Pato / Mergulho) and
 * clean separation from the Pit Complex & Main Grandstand.
 */
const INTERLAGOS_CONTROL_POINTS: [number, number, number][] = [
  [-100, 6.2, 154],  // Junção exit onto Subida dos Boxes
  [-38, 9.8, 154],   // Mid Subida dos Boxes
  [25, 13.4, 154],   // Start/Finish Line (uphill climb)
  [90, 15.8, 154],   // Crest before S do Senna
  [144, 15.6, 150],  // T1 braking zone

  // S do Senna (T1 Left -> steep downhill -> T2 Right)
  [174, 13.0, 128],
  [172, 10.0, 94],
  [196, 8.0, 74],
  [224, 6.6, 52],

  // Curva do Sol (T3 Sweeping Left onto Reta Oposta)
  [232, 5.2, 14],
  [208, 4.2, -26],
  [168, 3.6, -54],

  // Reta Oposta (Long high-speed back straight, DRS Zone 2)
  [102, 2.7, -92],
  [30, 1.8, -132],
  [-46, 1.0, -166],

  // Descida do Lago (T4-T5 Sweeping Left — lowest elevation point beside Lago de Interlagos)
  [-118, 0.3, -178],
  [-162, 0.0, -142],
  [-148, 1.0, -90],

  // Subida para Ferradura (T6-T7 fast climb)
  [-108, 3.0, -66],
  [-44, 5.2, -56],

  // Ferradura (T8 Sweeping Right horseshoe)
  [24, 6.8, -56],
  [58, 7.6, -22],
  [20, 8.4, -2],

  // Laranjinha (T9 Left)
  [-46, 9.2, -12],
  [-104, 9.9, 2],

  // Pinheirinho (T10 Tight Left — clean separation from Laranjinha & Mergulho)
  [-124, 10.1, 34],
  [-78, 9.5, 44],
  [-22, 8.4, 34],

  // Bico de Pato (T11-T12 Slow Right Hairpin)
  [32, 7.6, 38],
  [46, 6.6, 72],
  [-20, 5.6, 82],

  // Mergulho (T13 Fast dipping Left)
  [-88, 4.2, 84],
  [-146, 3.0, 98],

  // Junção (T14 Heavy-traction Left launching uphill)
  [-176, 2.3, 124],
  [-166, 3.2, 146],
  [-132, 4.6, 154],
];

/**
 * Daytona International Speedway Tri-Oval — Counter-Clockwise 3D Control Points [x, y, z].
 * Features signature Tri-Oval frontstretch dogleg (18°), Turns 1-2 (31°), Backstretch (3°), Turns 3-4 (31°).
 */
const DAYTONA_CONTROL_POINTS: [number, number, number][] = [
  [0, 0, 148],       // Tri-Oval Start/Finish Apex (18° banking)
  [76, 0, 134],      // Tri-Oval exit toward T1
  [146, 0, 114],     // Chute into Turn 1
  [218, 0, 84],      // Turn 1 entry (progressive banking up to 31°)
  [264, 0, 32],      // Turn 1 center
  [264, 0, -40],     // Turn 2 center
  [216, 0, -96],     // Turn 2 exit onto Backstretch
  [136, 0, -124],    // Backstretch east
  [0, 0, -126],      // Backstretch mid (3° flat)
  [-136, 0, -124],   // Backstretch west
  [-216, 0, -96],    // Turn 3 entry
  [-264, 0, -40],    // Turn 3 center
  [-264, 0, 32],     // Turn 4 center
  [-218, 0, 84],     // Turn 4 exit onto Frontstretch
  [-146, 0, 114],    // Chute into Tri-Oval
  [-76, 0, 134],     // Tri-Oval entry
];

// Normalized DRS zone bounds (Zone 2 computed dynamically on Reta Oposta)
export const DRS_ZONE_1_START = 0.905;
export const DRS_ZONE_1_END = 0.088;
export let DRS_ZONE_2_START = 0.255;
export let DRS_ZONE_2_END = 0.405;

function findClosestFraction(samples: { x: number; z: number }[], tx: number, tz: number): number {
  let bestIdx = 0;
  let bestD = Infinity;
  for (let i = 0; i < samples.length; i++) {
    const dx = samples[i].x - tx;
    const dz = samples[i].z - tz;
    const d = dx * dx + dz * dz;
    if (d < bestD) {
      bestD = d;
      bestIdx = i;
    }
  }
  return bestIdx / samples.length;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function buildInterlagosData() {
  const vectors = INTERLAGOS_CONTROL_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const rawCurve = new THREE.CatmullRomCurve3(vectors, true, 'catmullrom', 0.45);
  const totalLength = rawCurve.getLength();

  let bestT = 0;
  let bestDistSq = Infinity;
  const probeCount = 3000;
  const tmp = new THREE.Vector3();
  for (let i = 0; i < probeCount; i++) {
    const t = i / probeCount;
    rawCurve.getPointAt(t, tmp);
    const dx = tmp.x - INTERLAGOS_START_ANCHOR[0];
    const dz = tmp.z - INTERLAGOS_START_ANCHOR[1];
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestT = t;
    }
  }

  const rawPos: THREE.Vector3[] = [];
  const rawTan: THREE.Vector3[] = [];
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const u = ((i / TRACK_SAMPLES) + bestT) % 1;
    rawPos.push(rawCurve.getPointAt(u));
    rawTan.push(rawCurve.getTangentAt(u).normalize());
  }

  DRS_ZONE_2_START = findClosestFraction(rawPos, 138, -62);
  DRS_ZONE_2_END = findClosestFraction(rawPos, -32, -154);

  const samples: TrackSample[] = [];
  const rawAngles: number[] = [];

  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const p = rawPos[i];
    const tan = rawTan[i];
    const horizLen = Math.max(0.0001, Math.hypot(tan.x, tan.z));
    const htx = tan.x / horizLen;
    const htz = tan.z / horizLen;
    const nx = -htz;
    const nz = htx;
    const angle = Math.atan2(-htz, htx);
    rawAngles.push(angle);
    const pitchAngle = Math.atan2(tan.y, horizLen);
    const s = (i / TRACK_SAMPLES) * totalLength;
    const progressFrac = i / TRACK_SAMPLES;
    const sector: 1 | 2 | 3 = progressFrac < 0.30 ? 1 : progressFrac < 0.72 ? 2 : 3;

    let drsZone: 0 | 1 | 2 = 0;
    if (progressFrac >= DRS_ZONE_1_START || progressFrac <= DRS_ZONE_1_END) {
      drsZone = 1;
    } else if (progressFrac >= DRS_ZONE_2_START && progressFrac <= DRS_ZONE_2_END) {
      drsZone = 2;
    }

    samples.push({
      s,
      x: p.x,
      y: p.y,
      z: p.z,
      tx: tan.x,
      ty: tan.y,
      tz: tan.z,
      nx,
      nz,
      angle,
      pitchAngle,
      bankAngle: 0,
      curvature: 0,
      signedCurvature: 0,
      idealLane: 0,
      drsZone,
      sector,
    });
  }

  const ds = totalLength / TRACK_SAMPLES;
  const windowHalf = 5;
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const prevIdx = (i - windowHalf + TRACK_SAMPLES) % TRACK_SAMPLES;
    const nextIdx = (i + windowHalf) % TRACK_SAMPLES;
    let dAngle = rawAngles[nextIdx] - rawAngles[prevIdx];
    while (dAngle > Math.PI) dAngle -= Math.PI * 2;
    while (dAngle < -Math.PI) dAngle += Math.PI * 2;

    const spanDist = windowHalf * 2 * ds;
    const signedK = dAngle / spanDist;
    samples[i].signedCurvature = signedK;
    samples[i].curvature = Math.abs(signedK);
  }

  const rawIdeal = new Float64Array(TRACK_SAMPLES);
  const entryStep = Math.round(28 / ds);
  const midAheadStep = Math.round(12 / ds);
  const exitStep = Math.round(20 / ds);

  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const kHere = samples[i].signedCurvature;
    const kAheadFar = samples[(i + entryStep) % TRACK_SAMPLES].signedCurvature;
    const kAheadMid = samples[(i + midAheadStep) % TRACK_SAMPLES].signedCurvature;
    const kBehind = samples[(i - exitStep + TRACK_SAMPLES) % TRACK_SAMPLES].signedCurvature;

    const apexPull = -kHere * 32;
    const entrySwing = Math.abs(kHere) < 0.009 ? kAheadFar * 19 : 0;
    const midBlend = -kAheadMid * 8.5;
    const exitSwing = Math.abs(kHere) < 0.011 ? kBehind * 15 : 0;

    rawIdeal[i] = Math.max(-0.88, Math.min(0.88, apexPull + entrySwing + midBlend + exitSwing));
  }

  let currIdeal = rawIdeal;
  for (let pass = 0; pass < 4; pass++) {
    const nextIdeal = new Float64Array(TRACK_SAMPLES);
    for (let i = 0; i < TRACK_SAMPLES; i++) {
      let sum = 0;
      for (let k = -6; k <= 6; k++) {
        sum += currIdeal[(i + k + TRACK_SAMPLES) % TRACK_SAMPLES];
      }
      nextIdeal[i] = sum / 13;
    }
    currIdeal = nextIdeal;
  }

  for (let i = 0; i < TRACK_SAMPLES; i++) {
    samples[i].idealLane = Math.max(-0.84, Math.min(0.84, currIdeal[i]));
  }

  return { samples, totalLength, ds };
}

function buildDaytonaData() {
  const vectors = DAYTONA_CONTROL_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const rawCurve = new THREE.CatmullRomCurve3(vectors, true, 'centripetal', 0.5);
  const totalLength = rawCurve.getLength();
  const ds = totalLength / TRACK_SAMPLES;

  let bestT = 0;
  let bestDistSq = Infinity;
  const probeCount = 3000;
  const tmp = new THREE.Vector3();
  for (let i = 0; i < probeCount; i++) {
    const t = i / probeCount;
    rawCurve.getPointAt(t, tmp);
    const dx = tmp.x - DAYTONA_START_ANCHOR[0];
    const dz = tmp.z - DAYTONA_START_ANCHOR[1];
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestT = t;
    }
  }

  const rawPos: THREE.Vector3[] = [];
  const rawTan: THREE.Vector3[] = [];
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const u = ((i / TRACK_SAMPLES) + bestT) % 1;
    rawPos.push(rawCurve.getPointAt(u));
    rawTan.push(rawCurve.getTangentAt(u).normalize());
  }

  // Smooth progressive banking profile around Daytona Tri-Oval:
  // 31 deg in Turns 1-2 & 3-4, 18 deg on Tri-Oval frontstretch, 3 deg on Backstretch
  const rawBank = new Float64Array(TRACK_SAMPLES);
  const RAD_31 = (31 * Math.PI) / 180;
  const RAD_18 = (18 * Math.PI) / 180;
  const RAD_3 = (3 * Math.PI) / 180;

  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const p = rawPos[i];
    const turnWeight = smoothstep(125, 195, Math.abs(p.x));
    const straightBank = p.z >= 0 ? RAD_18 : RAD_3;
    rawBank[i] = straightBank * (1 - turnWeight) + RAD_31 * turnWeight;
  }

  let currBank = rawBank;
  for (let pass = 0; pass < 5; pass++) {
    const nextBank = new Float64Array(TRACK_SAMPLES);
    for (let i = 0; i < TRACK_SAMPLES; i++) {
      let sum = 0;
      for (let k = -8; k <= 8; k++) {
        sum += currBank[(i + k + TRACK_SAMPLES) % TRACK_SAMPLES];
      }
      nextBank[i] = sum / 17;
    }
    currBank = nextBank;
  }

  // Anchor inner edge (-DAYTONA_HALF_WIDTH) flush at y = 0, lifting centerline & outer edge smoothly
  const centerY = new Float64Array(TRACK_SAMPLES);
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    centerY[i] = DAYTONA_HALF_WIDTH * Math.sin(currBank[i]);
  }

  const samples: TrackSample[] = [];
  const rawAngles: number[] = [];

  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const p = rawPos[i];
    const tan = rawTan[i];
    const horizLen = Math.max(0.0001, Math.hypot(tan.x, tan.z));
    const htx = tan.x / horizLen;
    const htz = tan.z / horizLen;
    const nx = -htz;
    const nz = htx;
    const angle = Math.atan2(-htz, htx);
    rawAngles.push(angle);

    const prevY = centerY[(i - 2 + TRACK_SAMPLES) % TRACK_SAMPLES];
    const nextY = centerY[(i + 2) % TRACK_SAMPLES];
    const dy = nextY - prevY;
    const span = 4 * ds;
    const pitchAngle = Math.atan2(dy, span);
    const ty = Math.sin(pitchAngle);
    const horizScale = Math.cos(pitchAngle);

    const s = (i / TRACK_SAMPLES) * totalLength;
    const progressFrac = i / TRACK_SAMPLES;
    const sector: 1 | 2 | 3 = progressFrac < 0.34 ? 1 : progressFrac < 0.67 ? 2 : 3;

    const grooveBias = -0.18 * smoothstep(135, 220, Math.abs(p.x));

    samples.push({
      s,
      x: p.x,
      y: centerY[i],
      z: p.z,
      tx: htx * horizScale,
      ty,
      tz: htz * horizScale,
      nx,
      nz,
      angle,
      pitchAngle,
      bankAngle: currBank[i],
      curvature: 0,
      signedCurvature: 0,
      idealLane: grooveBias,
      drsZone: 0,
      sector,
    });
  }

  const windowHalf = 6;
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const prevIdx = (i - windowHalf + TRACK_SAMPLES) % TRACK_SAMPLES;
    const nextIdx = (i + windowHalf) % TRACK_SAMPLES;
    let dAngle = rawAngles[nextIdx] - rawAngles[prevIdx];
    while (dAngle > Math.PI) dAngle -= Math.PI * 2;
    while (dAngle < -Math.PI) dAngle += Math.PI * 2;

    const spanDist = windowHalf * 2 * ds;
    const signedK = dAngle / spanDist;
    samples[i].signedCurvature = signedK;
    samples[i].curvature = Math.abs(signedK);
  }

  return { samples, totalLength, ds };
}

const INTERLAGOS_CIRCUIT = buildInterlagosData();
const DAYTONA_CIRCUIT = buildDaytonaData();

const CIRCUIT_REGISTRY: Record<RaceTrackStyle, CircuitConfig> = {
  interlagos: {
    style: 'interlagos',
    totalLaps: TOTAL_LAPS,
    trackWidth: TRACK_WIDTH,
    trackHalfWidth: TRACK_HALF_WIDTH,
    usableHalfWidth: TRACK_HALF_WIDTH - 1.8,
    perimeter: INTERLAGOS_CIRCUIT.totalLength,
    ds: INTERLAGOS_CIRCUIT.ds,
    samples: INTERLAGOS_CIRCUIT.samples,
  },
  daytona: {
    style: 'daytona',
    totalLaps: TOTAL_LAPS,
    trackWidth: DAYTONA_TRACK_WIDTH,
    trackHalfWidth: DAYTONA_HALF_WIDTH,
    usableHalfWidth: DAYTONA_HALF_WIDTH - 1.5,
    perimeter: DAYTONA_CIRCUIT.totalLength,
    ds: DAYTONA_CIRCUIT.ds,
    samples: DAYTONA_CIRCUIT.samples,
  },
};

export function getCircuitConfig(trackStyle: RaceTrackStyle = 'interlagos'): CircuitConfig {
  return CIRCUIT_REGISTRY[trackStyle] || CIRCUIT_REGISTRY.interlagos;
}

// Legacy default Interlagos exports kept intact
export const TRACK_P = INTERLAGOS_CIRCUIT.totalLength;
export const CIRCUIT_SAMPLES = INTERLAGOS_CIRCUIT.samples;

// ============================================================================
// Uniform 2D Spatial Grid Accelerator for O(1) Nearest-Track & Clearance Queries
// ============================================================================
const GRID_CELL_SIZE = 26;

interface TrackSpatialGrid {
  cells: Map<number, number[]>;
  samples: TrackSample[];
}

function hashCell(cx: number, cz: number): number {
  return ((cx + 512) << 12) ^ (cz + 512);
}

function buildSpatialGrid(samples: TrackSample[]): TrackSpatialGrid {
  const cells = new Map<number, number[]>();
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const cx = Math.floor(s.x / GRID_CELL_SIZE);
    const cz = Math.floor(s.z / GRID_CELL_SIZE);
    const key = hashCell(cx, cz);
    let list = cells.get(key);
    if (!list) {
      list = [];
      cells.set(key, list);
    }
    list.push(i);
  }
  return { cells, samples };
}

const SPATIAL_GRIDS: Record<RaceTrackStyle, TrackSpatialGrid> = {
  interlagos: buildSpatialGrid(INTERLAGOS_CIRCUIT.samples),
  daytona: buildSpatialGrid(DAYTONA_CIRCUIT.samples),
};

const TERRAIN_SAMPLE_STEP = 4;

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export function getCircuitPosition(
  progressDistance: number,
  laneOffsetMeters = 0,
  trackStyle: RaceTrackStyle = 'interlagos'
): TrackPose {
  const cfg = getCircuitConfig(trackStyle);
  const perimeter = cfg.perimeter;
  const samples = cfg.samples;

  let lapDist = progressDistance % perimeter;
  if (lapDist < 0) lapDist += perimeter;

  const exactIdx = (lapDist / perimeter) * TRACK_SAMPLES;
  const idx0 = Math.floor(exactIdx) % TRACK_SAMPLES;
  const idx1 = (idx0 + 1) % TRACK_SAMPLES;
  const f = exactIdx - Math.floor(exactIdx);

  const s0 = samples[idx0];
  const s1 = samples[idx1];

  const tx = s0.tx + (s1.tx - s0.tx) * f;
  const ty = s0.ty + (s1.ty - s0.ty) * f;
  const tz = s0.tz + (s1.tz - s0.tz) * f;
  const nx = s0.nx + (s1.nx - s0.nx) * f;
  const nz = s0.nz + (s1.nz - s0.nz) * f;

  const cx = s0.x + (s1.x - s0.x) * f;
  const cy = s0.y + (s1.y - s0.y) * f;
  const cz = s0.z + (s1.z - s0.z) * f;
  const bankAngle = s0.bankAngle + (s1.bankAngle - s0.bankAngle) * f;
  const cosB = Math.cos(bankAngle);
  const sinB = Math.sin(bankAngle);

  return {
    x: cx + nx * (laneOffsetMeters * cosB),
    y: cy + laneOffsetMeters * sinB,
    z: cz + nz * (laneOffsetMeters * cosB),
    tx,
    ty,
    tz,
    nx,
    nz,
    angle: lerpAngle(s0.angle, s1.angle, f),
    pitchAngle: s0.pitchAngle + (s1.pitchAngle - s0.pitchAngle) * f,
    bankAngle,
    curvature: s0.curvature + (s1.curvature - s0.curvature) * f,
    signedCurvature: s0.signedCurvature + (s1.signedCurvature - s0.signedCurvature) * f,
    idealLane: s0.idealLane + (s1.idealLane - s0.idealLane) * f,
    drsZone: s0.drsZone,
    sector: s0.sector,
    totalDistance: progressDistance,
  };
}

export function getLookaheadCurvature(
  progressDistance: number,
  lookaheadMeters: number,
  trackStyle: RaceTrackStyle = 'interlagos'
): number {
  const step = 6;
  let maxK = 0;
  for (let d = 0; d <= lookaheadMeters; d += step) {
    const pose = getCircuitPosition(progressDistance + d, 0, trackStyle);
    if (pose.curvature > maxK) maxK = pose.curvature;
  }
  return maxK;
}

export function getUpcomingCornerInfo(
  progressDistance: number,
  lookaheadMeters: number,
  trackStyle: RaceTrackStyle = 'interlagos'
): { distance: number; curvature: number; signedCurvature: number } {
  const step = 5;
  let bestDist = lookaheadMeters;
  let maxK = 0;
  let maxSignedK = 0;
  for (let d = 4; d <= lookaheadMeters; d += step) {
    const pose = getCircuitPosition(progressDistance + d, 0, trackStyle);
    if (pose.curvature > maxK) {
      maxK = pose.curvature;
      maxSignedK = pose.signedCurvature;
      bestDist = d;
    }
  }
  return { distance: bestDist, curvature: maxK, signedCurvature: maxSignedK };
}

export function getNearestTrackInfo(
  x: number,
  z: number,
  trackStyle: RaceTrackStyle = 'interlagos'
): { dist: number; trackY: number; sample: TrackSample; index: number } {
  const grid = SPATIAL_GRIDS[trackStyle] || SPATIAL_GRIDS.interlagos;
  const samples = grid.samples;
  const cx = Math.floor(x / GRID_CELL_SIZE);
  const cz = Math.floor(z / GRID_CELL_SIZE);

  let bestIdx = -1;
  let bestDistSq = Infinity;

  // Fast 3x3 cell neighborhood lookup (~20 samples max)
  for (let dxCell = -1; dxCell <= 1; dxCell++) {
    for (let dzCell = -1; dzCell <= 1; dzCell++) {
      const bucket = grid.cells.get(hashCell(cx + dxCell, cz + dzCell));
      if (!bucket) continue;
      for (let b = 0; b < bucket.length; b++) {
        const idx = bucket[b];
        const s = samples[idx];
        const dx = x - s.x;
        const dz = z - s.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
    }
  }

  // Fallback for far-out terrain vertices outside the 3x3 neighborhood
  if (bestIdx === -1) {
    bestIdx = 0;
    for (let i = 0; i < TRACK_SAMPLES; i += TERRAIN_SAMPLE_STEP) {
      const s = samples[i];
      const dx = x - s.x;
      const dz = z - s.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    let refinedIdx = bestIdx;
    for (let offset = -TERRAIN_SAMPLE_STEP; offset <= TERRAIN_SAMPLE_STEP; offset++) {
      const idx = (bestIdx + offset + TRACK_SAMPLES) % TRACK_SAMPLES;
      const s = samples[idx];
      const dx = x - s.x;
      const dz = z - s.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        refinedIdx = idx;
      }
    }
    bestIdx = refinedIdx;
  }

  const sample = samples[bestIdx];
  return {
    dist: Math.sqrt(bestDistSq),
    trackY: sample.y,
    sample,
    index: bestIdx,
  };
}

/**
 * Returns the minimum horizontal distance from (x, z) to any track sample outside
 * the local spline window [selfIdx - exclusionHalfSpan, selfIdx + exclusionHalfSpan].
 * Used to guarantee barriers, gravel beds, and runoffs never invade adjacent corners.
 */
export function getNearestNonLocalTrackDist(
  x: number,
  z: number,
  selfIdx: number,
  exclusionHalfSpan = 34,
  trackStyle: RaceTrackStyle = 'interlagos'
): number {
  const grid = SPATIAL_GRIDS[trackStyle] || SPATIAL_GRIDS.interlagos;
  const samples = grid.samples;
  const cx = Math.floor(x / GRID_CELL_SIZE);
  const cz = Math.floor(z / GRID_CELL_SIZE);

  let bestDistSq = Infinity;
  for (let dxCell = -2; dxCell <= 2; dxCell++) {
    for (let dzCell = -2; dzCell <= 2; dzCell++) {
      const bucket = grid.cells.get(hashCell(cx + dxCell, cz + dzCell));
      if (!bucket) continue;
      for (let b = 0; b < bucket.length; b++) {
        const idx = bucket[b];
        let diff = Math.abs(idx - selfIdx);
        if (diff > TRACK_SAMPLES / 2) diff = TRACK_SAMPLES - diff;
        if (diff <= exclusionHalfSpan) continue;

        const s = samples[idx];
        const dx = x - s.x;
        const dz = z - s.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
        }
      }
    }
  }
  return Math.sqrt(bestDistSq);
}

/**
 * Dynamic outer & inner barrier offsets around Interlagos so barriers widen cleanly
 * behind runoff/gravel corner traps (21.6m) and hug closely along straights/infield islands (12.6m).
 */
export function getInterlagosBarrierOffset(sampleIdx: number, side: 'outer' | 'inner'): number {
  const f = ((sampleIdx % TRACK_SAMPLES) + TRACK_SAMPLES) % TRACK_SAMPLES / TRACK_SAMPLES;
  if (side === 'outer') {
    // Wide runoff + gravel envelope at S do Senna, Curva do Sol, Descida do Lago, Junção
    const senna = smoothstep(0.045, 0.068, f) * (1 - smoothstep(0.135, 0.165, f));
    const sol = smoothstep(0.165, 0.185, f) * (1 - smoothstep(0.228, 0.252, f));
    const lago = smoothstep(0.382, 0.405, f) * (1 - smoothstep(0.478, 0.502, f));
    const juncao = smoothstep(0.818, 0.842, f) * (1 - smoothstep(0.902, 0.928, f));
    const widen = Math.max(senna, sol, lago, juncao);
    return 12.6 + widen * 9.0; // 12.6m on straights -> 21.6m around outer gravel traps
  }

  // Inner side: widen around Bico de Pato (outer side of right-hand hairpin is -offset)
  const bico = smoothstep(0.715, 0.738, f) * (1 - smoothstep(0.788, 0.812, f));
  return -12.6 - bico * 4.6; // -12.6m normally -> -17.2m behind Bico de Pato gravel
}

export function terrainHeightAt(
  x: number,
  z: number,
  trackStyle: RaceTrackStyle = 'interlagos'
): number {
  if (trackStyle === 'daytona') {
    const { dist, sample } = getNearestTrackInfo(x, z, 'daytona');
    const signedLat = (x - sample.x) * sample.nx + (z - sample.z) * sample.nz;
    const cosB = Math.max(0.5, Math.cos(sample.bankAngle));
    const outerWallLat = (DAYTONA_HALF_WIDTH + 0.85) * cosB;

    // Carved Lake Lloyd depression inside the Daytona infield
    const ldx = (x - DAYTONA_LAKE_CENTER.x) / DAYTONA_LAKE_CENTER.radiusX;
    const ldz = (z - DAYTONA_LAKE_CENTER.z) / DAYTONA_LAKE_CENTER.radiusZ;
    const lakeRadial = Math.sqrt(ldx * ldx + ldz * ldz);

    // Keep the entire infield, apron, pit road, track bed, and stadium apron strictly level (-0.06m)
    // so coarse terrain triangles can never poke through the 31° banked surface or inner apron.
    // The outer 31° grassy embankment is rendered via spline-aligned createDaytonaEmbankmentGeometry.
    let h = -0.06;

    // Gentle coastal treeline mounds well outside the stadium & outer berm perimeter
    if (signedLat > outerWallLat + 22 && dist > DAYTONA_HALF_WIDTH + 26) {
      const radialOut = Math.hypot(x * 0.72, z * 1.12);
      h += smoothstep(285, 400, radialOut) * 4.5;
    }

    if (lakeRadial < 1.32) {
      const basinFactor = 1 - smoothstep(0.68, 1.32, lakeRadial);
      const basinTargetY = DAYTONA_LAKE_CENTER.y - 1.35;
      h = h * (1 - basinFactor) + basinTargetY * basinFactor;
    }

    return h;
  }

  const { dist, trackY } = getNearestTrackInfo(x, z, 'interlagos');

  const rollingHills =
    Math.sin(x * 0.011 + 0.5) * Math.cos(z * 0.013 - 0.3) * 4.2 +
    Math.sin(x * 0.024 - z * 0.018) * 1.6;

  const radialOut = Math.hypot(x * 0.78, z * 0.92);
  const perimeterRise = smoothstep(195, 345, radialOut) * 18.0;

  const ldx = (x - LAKE_CENTER.x) / LAKE_CENTER.radiusX;
  const ldz = (z - LAKE_CENTER.z) / LAKE_CENTER.radiusZ;
  const lakeRadial = Math.sqrt(ldx * ldx + ldz * ldz);

  // Pit corridor flattening between Pit Entry (x=-114, z=151) and Pit Exit (x=154, z=146)
  const pitXBlend = smoothstep(-120, -90, x) * (1 - smoothstep(132, 160, x));
  const pitZBlend = smoothstep(112, 118, z) * (1 - smoothstep(147, 155, z));
  const pitBlend = pitXBlend * pitZBlend;

  const baseTrackBed = trackY - 0.38;
  const naturalTarget = Math.max(-2.2, trackY * 0.72 + 1.6 + rollingHills + perimeterRise);

  const roadBlend = smoothstep(TRACK_HALF_WIDTH + 4.2, 36, dist);
  let h = baseTrackBed * (1 - roadBlend) + naturalTarget * roadBlend;

  if (pitBlend > 0) {
    const pitTrackY =
      x <= 25
        ? 5.4 + Math.max(0, Math.min(1, (x + 114) / 139)) * 8.0
        : 13.4 + Math.max(0, Math.min(1, (x - 25) / 100)) * 2.4;
    h = h * (1 - pitBlend) + (pitTrackY - 0.42) * pitBlend;
  }

  if (lakeRadial < 1.38) {
    const basinFactor = 1 - smoothstep(0.68, 1.38, lakeRadial);
    const basinTargetY = LAKE_CENTER.y - 1.45;
    h = h * (1 - basinFactor) + basinTargetY * basinFactor;
  }

  // Strict bed clearance under asphalt, kerbs & immediate shoulders
  if (dist < TRACK_HALF_WIDTH + 4.8) {
    h = Math.min(h, trackY - 0.38);
  }

  return h;
}

export function createTerrainGeometry(trackStyle: RaceTrackStyle = 'interlagos'): THREE.BufferGeometry {
  const isDaytona = trackStyle === 'daytona';
  const width = isDaytona ? 920 : 800;
  const depth = isDaytona ? 660 : 700;
  const segX = isDaytona ? 160 : 152;
  const segZ = isDaytona ? 124 : 136;

  const geom = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geom.rotateX(-Math.PI / 2);

  const pos = geom.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = terrainHeightAt(x, z, trackStyle);
    pos.setY(i, y);

    if (isDaytona) {
      const { dist } = getNearestTrackInfo(x, z, 'daytona');
      const ldx = (x - DAYTONA_LAKE_CENTER.x) / DAYTONA_LAKE_CENTER.radiusX;
      const ldz = (z - DAYTONA_LAKE_CENTER.z) / DAYTONA_LAKE_CENTER.radiusZ;
      const lakeRadial = Math.sqrt(ldx * ldx + ldz * ldz);

      if (lakeRadial < 1.15) {
        const shoreMix = smoothstep(0.78, 1.15, lakeRadial);
        c.setRGB(
          0.54 * (1 - shoreMix) + 0.24 * shoreMix,
          0.48 * (1 - shoreMix) + 0.50 * shoreMix,
          0.34 * (1 - shoreMix) + 0.19 * shoreMix
        );
      } else if (dist < DAYTONA_HALF_WIDTH + 6.5) {
        c.setRGB(0.24, 0.47, 0.18);
      } else {
        const stripe = ((Math.floor((x + 400) / 14) % 2) === 0) ? 0.025 : -0.02;
        const n = Math.sin(x * 0.04) * Math.cos(z * 0.04) * 0.025;
        c.setRGB(0.22 + stripe + n, 0.51 + stripe + n, 0.18 + n * 0.5);
      }
    } else {
      const { dist } = getNearestTrackInfo(x, z, 'interlagos');
      const ldx = (x - LAKE_CENTER.x) / LAKE_CENTER.radiusX;
      const ldz = (z - LAKE_CENTER.z) / LAKE_CENTER.radiusZ;
      const lakeRadial = Math.sqrt(ldx * ldx + ldz * ldz);

      if (lakeRadial < 1.15) {
        const shoreMix = smoothstep(0.76, 1.15, lakeRadial);
        c.setRGB(
          0.42 * (1 - shoreMix) + 0.24 * shoreMix,
          0.38 * (1 - shoreMix) + 0.44 * shoreMix,
          0.26 * (1 - shoreMix) + 0.17 * shoreMix
        );
      } else if (dist < TRACK_HALF_WIDTH + 4.5) {
        c.setRGB(0.23, 0.43, 0.17);
      } else {
        const n = Math.sin(x * 0.045) * Math.cos(z * 0.045) * 0.04;
        const elevTint = Math.min(0.08, Math.max(-0.04, y * 0.003));
        c.setRGB(0.22 + elevTint + n, 0.49 + elevTint * 0.5 + n, 0.18 + n * 0.5);
      }
    }

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geom.computeVertexNormals();
  geom.computeBoundingSphere();
  return geom;
}

/**
 * Builds a 3D banked ribbon BufferGeometry along the circuit centerline between [leftOffset, rightOffset]
 * with correct counter-clockwise (+Y upward) triangle winding and optional non-local track clearance.
 */
export function createCircuitRibbonGeometry(
  leftOffset: number,
  rightOffset: number,
  yOffset = 0,
  uvRepeatLength = 18,
  startFraction = 0,
  endFraction = 1,
  trackStyle: RaceTrackStyle = 'interlagos',
  flatYOverride?: number,
  enforceClearance = false
): THREE.BufferGeometry {
  const cfg = getCircuitConfig(trackStyle);
  const samples = cfg.samples;
  const ds = cfg.ds;

  const closed = startFraction === 0 && endFraction === 1;
  const startIdx = Math.floor(startFraction * TRACK_SAMPLES);
  const endIdx = closed ? TRACK_SAMPLES : Math.floor(endFraction * TRACK_SAMPLES);
  const count = Math.max(2, endIdx - startIdx + 1);

  const positions = new Float32Array(count * 2 * 3);
  const uvs = new Float32Array(count * 2 * 2);
  const validAtStep = new Uint8Array(count);
  const indices: number[] = [];

  for (let k = 0; k < count; k++) {
    const sampleIdx = (startIdx + k) % TRACK_SAMPLES;
    const s = samples[sampleIdx];
    const dist = (startIdx + k) * ds;
    const vCoord = dist / uvRepeatLength;

    const cosB = Math.cos(s.bankAngle);
    const sinB = Math.sin(s.bankAngle);

    let lx: number;
    let lz: number;
    let ly: number;
    let rx: number;
    let rz: number;
    let ry: number;

    if (flatYOverride !== undefined) {
      const anchorEdge = rightOffset * cosB;
      const apronWidth = leftOffset - rightOffset;
      rx = s.x + s.nx * anchorEdge;
      rz = s.z + s.nz * anchorEdge;
      ry = flatYOverride + yOffset;
      lx = s.x + s.nx * (anchorEdge + apronWidth);
      lz = s.z + s.nz * (anchorEdge + apronWidth);
      ly = flatYOverride + yOffset;
    } else {
      lx = s.x + s.nx * (leftOffset * cosB);
      lz = s.z + s.nz * (leftOffset * cosB);
      ly = s.y + leftOffset * sinB + yOffset;

      rx = s.x + s.nx * (rightOffset * cosB);
      rz = s.z + s.nz * (rightOffset * cosB);
      ry = s.y + rightOffset * sinB + yOffset;
    }

    if (enforceClearance) {
      const midX = (lx + rx) * 0.5;
      const midZ = (lz + rz) * 0.5;
      const minOther = getNearestNonLocalTrackDist(midX, midZ, sampleIdx, 30, trackStyle);
      const halfSpan = Math.abs(rightOffset - leftOffset) * 0.5;
      validAtStep[k] = minOther >= cfg.trackHalfWidth + halfSpan + 1.2 ? 1 : 0;
    } else {
      validAtStep[k] = 1;
    }

    const baseVert = k * 2;
    positions[baseVert * 3] = lx;
    positions[baseVert * 3 + 1] = ly;
    positions[baseVert * 3 + 2] = lz;

    positions[(baseVert + 1) * 3] = rx;
    positions[(baseVert + 1) * 3 + 1] = ry;
    positions[(baseVert + 1) * 3 + 2] = rz;

    uvs[baseVert * 2] = 0;
    uvs[baseVert * 2 + 1] = vCoord;

    uvs[(baseVert + 1) * 2] = 1;
    uvs[(baseVert + 1) * 2 + 1] = vCoord;

    if (k < count - 1 && validAtStep[k] && (k === 0 || validAtStep[k - 1] || !enforceClearance)) {
      const a = baseVert;
      const b = baseVert + 1;
      const c = baseVert + 2;
      const d = baseVert + 3;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  // Filter triangles where next step is invalid
  if (enforceClearance) {
    const cleanIndices: number[] = [];
    for (let k = 0; k < count - 1; k++) {
      if (validAtStep[k] && validAtStep[k + 1]) {
        const a = k * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        cleanIndices.push(a, b, c, b, d, c);
      }
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geom.setIndex(cleanIndices);
    geom.computeVertexNormals();
    geom.computeBoundingSphere();
    return geom;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  geom.computeBoundingSphere();
  return geom;
}

/**
 * Builds a smooth spline-aligned 3D grass embankment outside Daytona's banked SAFER wall,
 * sloping cleanly from behind the outer barrier down to the coastal terrain level without
 * ever encroaching on the track, apron, or infield.
 */
export function createDaytonaEmbankmentGeometry(): THREE.BufferGeometry {
  const cfg = getCircuitConfig('daytona');
  const samples = cfg.samples;
  const ds = cfg.ds;
  const ringOffsets = [0, 5.5, 12.5, 21.0];
  const ringHeightFrac = [1.0, 0.68, 0.26, 0.0];
  const rings = ringOffsets.length;
  const count = TRACK_SAMPLES + 1;

  const positions = new Float32Array(count * rings * 3);
  const uvs = new Float32Array(count * rings * 2);
  const indices: number[] = [];

  for (let k = 0; k < count; k++) {
    const sampleIdx = k % TRACK_SAMPLES;
    const s = samples[sampleIdx];
    const cosB = Math.cos(s.bankAngle);
    const sinB = Math.sin(s.bankAngle);
    const wallBackLat = (DAYTONA_HALF_WIDTH + 0.95) * cosB;
    const topY = s.y + (DAYTONA_HALF_WIDTH + 0.72) * sinB + 0.28;
    const vCoord = (k * ds) / 16;

    for (let r = 0; r < rings; r++) {
      const lat = wallBackLat + ringOffsets[r];
      const wx = s.x + s.nx * lat;
      const wz = s.z + s.nz * lat;
      const wy = r === rings - 1 ? -0.10 : topY * ringHeightFrac[r] - 0.04;

      const idx = k * rings + r;
      positions[idx * 3] = wx;
      positions[idx * 3 + 1] = wy;
      positions[idx * 3 + 2] = wz;

      uvs[idx * 2] = ringOffsets[r] / 14;
      uvs[idx * 2 + 1] = vCoord;
    }

    if (k < count - 1) {
      for (let r = 0; r < rings - 1; r++) {
        const a = k * rings + r;
        const b = a + 1;
        const c = (k + 1) * rings + r;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  geom.computeBoundingSphere();
  return geom;
}

/**
 * Builds a continuous vertical ribbon (e.g. Daytona perimeter catch-fence mesh)
 * sitting cleanly atop the banked outer SAFER barrier.
 */
export function createVerticalWallRibbonGeometry(
  offset: number,
  yBottomOffset: number,
  height: number,
  uvRepeatLength = 12,
  trackStyle: RaceTrackStyle = 'daytona'
): THREE.BufferGeometry {
  const cfg = getCircuitConfig(trackStyle);
  const samples = cfg.samples;
  const ds = cfg.ds;
  const count = TRACK_SAMPLES + 1;

  const positions = new Float32Array(count * 2 * 3);
  const uvs = new Float32Array(count * 2 * 2);
  const indices: number[] = [];

  for (let k = 0; k < count; k++) {
    const sampleIdx = k % TRACK_SAMPLES;
    const s = samples[sampleIdx];
    const dist = k * ds;
    const uCoord = dist / uvRepeatLength;

    const cosB = Math.cos(s.bankAngle);
    const sinB = Math.sin(s.bankAngle);

    const wx = s.x + s.nx * (offset * cosB);
    const wz = s.z + s.nz * (offset * cosB);
    const wy = s.y + offset * sinB + yBottomOffset;

    const baseVert = k * 2;
    positions[baseVert * 3] = wx;
    positions[baseVert * 3 + 1] = wy;
    positions[baseVert * 3 + 2] = wz;

    positions[(baseVert + 1) * 3] = wx;
    positions[(baseVert + 1) * 3 + 1] = wy + height;
    positions[(baseVert + 1) * 3 + 2] = wz;

    uvs[baseVert * 2] = uCoord;
    uvs[baseVert * 2 + 1] = 0;
    uvs[(baseVert + 1) * 2] = uCoord;
    uvs[(baseVert + 1) * 2 + 1] = 1;

    if (k < count - 1) {
      const a = baseVert;
      const b = baseVert + 1;
      const c = baseVert + 2;
      const d = baseVert + 3;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  geom.computeBoundingSphere();
  return geom;
}

/**
 * Interlagos FIA Pit Lane smoothly branching off Junção exit (x = -114, z = 152),
 * running behind Muro dos Boxes (z = 135), and rejoining before S do Senna (x = 152, z = 146).
 */
export function createPitLaneRibbonGeometry(halfWidth = 3.2, yOffset = 0.015): THREE.BufferGeometry {
  const pitPoints = [
    new THREE.Vector3(-114, 5.4, 151),
    new THREE.Vector3(-88, 6.9, 144),
    new THREE.Vector3(-56, 8.8, 136),
    new THREE.Vector3(-20, 10.9, 135),
    new THREE.Vector3(25, 13.4, 135),
    new THREE.Vector3(68, 15.2, 135),
    new THREE.Vector3(106, 15.8, 136),
    new THREE.Vector3(132, 15.65, 141),
    new THREE.Vector3(154, 15.25, 146),
  ];

  return buildSplineRibbon(pitPoints, halfWidth, yOffset, 100, 14);
}

/**
 * Authentic Daytona Infield Pit Road curving smoothly off Turn 4's inner apron,
 * running inside the Tri-Oval infield grass median, and merging back onto Turn 1's inner apron.
 */
export function createDaytonaPitLaneGeometry(halfWidth = 3.8, yOffset = 0.018): THREE.BufferGeometry {
  const pitPoints = [
    new THREE.Vector3(-188, 0, 91),
    new THREE.Vector3(-148, 0, 97),
    new THREE.Vector3(-92, 0, 108),
    new THREE.Vector3(-36, 0, 113),
    new THREE.Vector3(0, 0, 114),
    new THREE.Vector3(36, 0, 113),
    new THREE.Vector3(92, 0, 108),
    new THREE.Vector3(148, 0, 97),
    new THREE.Vector3(188, 0, 91),
  ];

  return buildSplineRibbon(pitPoints, halfWidth, yOffset, 110, 14);
}

function buildSplineRibbon(
  points: THREE.Vector3[],
  halfWidth: number,
  yOffset: number,
  segs: number,
  uvRepeat: number
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.45);
  const length = curve.getLength();
  const count = segs + 1;

  const positions = new Float32Array(count * 2 * 3);
  const uvs = new Float32Array(count * 2 * 2);
  const indices: number[] = [];

  for (let k = 0; k < count; k++) {
    const t = k / segs;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const hLen = Math.max(0.0001, Math.hypot(tan.x, tan.z));
    const nx = -tan.z / hLen;
    const nz = tan.x / hLen;

    const baseVert = k * 2;
    positions[baseVert * 3] = p.x - nx * halfWidth;
    positions[baseVert * 3 + 1] = p.y + yOffset;
    positions[baseVert * 3 + 2] = p.z - nz * halfWidth;

    positions[(baseVert + 1) * 3] = p.x + nx * halfWidth;
    positions[(baseVert + 1) * 3 + 1] = p.y + yOffset;
    positions[(baseVert + 1) * 3 + 2] = p.z + nz * halfWidth;

    const vCoord = (t * length) / uvRepeat;
    uvs[baseVert * 2] = 0;
    uvs[baseVert * 2 + 1] = vCoord;
    uvs[(baseVert + 1) * 2] = 1;
    uvs[(baseVert + 1) * 2 + 1] = vCoord;

    if (k < count - 1) {
      const a = baseVert;
      const b = baseVert + 1;
      const c = baseVert + 2;
      const d = baseVert + 3;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  geom.computeBoundingSphere();
  return geom;
}

export function createCircuitBarrierGeometry(
  offset: number | ((sampleIdx: number) => number),
  height = 1.25,
  thickness = 0.65,
  yBaseOffset = -0.15,
  startFraction = 0,
  endFraction = 1,
  trackStyle: RaceTrackStyle = 'interlagos',
  flatBaseY?: number
): THREE.BufferGeometry {
  const cfg = getCircuitConfig(trackStyle);
  const samples = cfg.samples;

  const closed = startFraction === 0 && endFraction === 1;
  const startIdx = Math.floor(startFraction * TRACK_SAMPLES);
  const endIdx = closed ? TRACK_SAMPLES : Math.floor(endFraction * TRACK_SAMPLES);
  const count = Math.max(2, endIdx - startIdx + 1);

  const halfT = thickness / 2;
  const positions = new Float32Array(count * 4 * 3);
  const validAtStep = new Uint8Array(count);
  const indices: number[] = [];

  for (let k = 0; k < count; k++) {
    const sampleIdx = (startIdx + k) % TRACK_SAMPLES;
    const s = samples[sampleIdx];
    const resolvedOffset = typeof offset === 'function' ? offset(sampleIdx) : offset;
    const innerOff = resolvedOffset - halfT;
    const outerOff = resolvedOffset + halfT;

    const cosB = flatBaseY !== undefined ? 1 : Math.cos(s.bankAngle);
    const sinB = flatBaseY !== undefined ? 0 : Math.sin(s.bankAngle);

    const cx = s.x + s.nx * (resolvedOffset * cosB);
    const cz = s.z + s.nz * (resolvedOffset * cosB);
    const ix = s.x + s.nx * (innerOff * cosB);
    const iz = s.z + s.nz * (innerOff * cosB);
    const ox = s.x + s.nx * (outerOff * cosB);
    const oz = s.z + s.nz * (outerOff * cosB);

    const yIn = flatBaseY !== undefined ? flatBaseY + yBaseOffset : s.y + innerOff * sinB + yBaseOffset;
    const yOut = flatBaseY !== undefined ? flatBaseY + yBaseOffset : s.y + outerOff * sinB + yBaseOffset;

    if (trackStyle === 'interlagos') {
      const minNonLocal = getNearestNonLocalTrackDist(cx, cz, sampleIdx, 34, 'interlagos');
      validAtStep[k] = minNonLocal >= TRACK_HALF_WIDTH + 3.2 ? 1 : 0;
    } else {
      validAtStep[k] = 1;
    }

    const v = k * 4;
    positions[v * 3] = ix;
    positions[v * 3 + 1] = yIn;
    positions[v * 3 + 2] = iz;

    positions[(v + 1) * 3] = ix;
    positions[(v + 1) * 3 + 1] = yIn + height;
    positions[(v + 1) * 3 + 2] = iz;

    positions[(v + 2) * 3] = ox;
    positions[(v + 2) * 3 + 1] = yOut + height;
    positions[(v + 2) * 3 + 2] = oz;

    positions[(v + 3) * 3] = ox;
    positions[(v + 3) * 3 + 1] = yOut;
    positions[(v + 3) * 3 + 2] = oz;

    if (k > 0 && validAtStep[k] && validAtStep[k - 1]) {
      const prev = (k - 1) * 4;
      const curr = v;
      indices.push(prev, curr, prev + 1, prev + 1, curr, curr + 1);
      indices.push(prev + 1, curr + 1, prev + 2, prev + 2, curr + 1, curr + 2);
      indices.push(prev + 2, curr + 2, prev + 3, prev + 3, curr + 2, curr + 3);
      indices.push(prev + 3, curr + 3, prev, prev, curr + 3, curr);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  geom.computeBoundingSphere();
  return geom;
}

export function getCelebrationArenaPose(trackStyle: RaceTrackStyle = 'interlagos'): TrackPose {
  if (trackStyle === 'daytona') {
    const base = getCircuitPosition(4, 0, 'daytona');
    return {
      ...base,
      x: base.x,
      y: 0.01,
      z: 127,
      bankAngle: 0,
      pitchAngle: 0,
    };
  }
  return getCircuitPosition(6, 0, 'interlagos');
}
