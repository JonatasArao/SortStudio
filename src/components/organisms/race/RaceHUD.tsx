import React, { useMemo } from 'react';
import {
  Flag,
  Video,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Eye,
  Trophy,
  Play,
  Pause,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { RaceTrackStyle } from '../../../types';
import { TOTAL_LAPS } from './trackCircuit';
import { ActiveBroadcastAngle, ManualCameraMode } from './RaceCameraAndAudio';

export interface PhotoFinishEntry {
  id: string;
  name: string;
  color: string;
  rank: number;
  finishTimeSeconds: number;
  gapSeconds: number;
}

export interface FinishBannerState {
  phase: 'hidden' | 'final_stretch' | 'crossed';
  driverId: string;
  driverName: string;
  color: string;
  marginSeconds?: number;
  topThree?: PhotoFinishEntry[];
}

export type RacePlaybackSpeed = 1 | 0.5 | 0.25;

export function getTimingRowHeight(racerCount: number): number {
  return racerCount > 18 ? 26 : 29;
}

interface RaceSlice {
  item: { id: string; text: string };
  color: string;
}

interface RaceHUDProps {
  slices: RaceSlice[];
  isSpinning: boolean;
  hasWinner: boolean;
  canSpin: boolean;
  startPhase: string;
  lightsCount: number;
  isLightsOut: boolean;
  manualCamera: ManualCameraMode;
  onSelectCamera: (mode: ManualCameraMode) => void;
  activeAngle: ActiveBroadcastAngle;
  focusedDriverId: string | null;
  activeBroadcastDriverId: string | null;
  onSelectDriver: (driverId: string | null) => void;
  onCycleDriver: (dir: -1 | 1) => void;
  isHudCollapsed: boolean;
  onToggleHudCollapsed: () => void;
  onStartRace: () => void;
  trackStyle?: RaceTrackStyle;
  finishBanner?: FinishBannerState;
  playbackSpeed: RacePlaybackSpeed;
  onChangePlaybackSpeed: (speed: RacePlaybackSpeed) => void;
  isPaused: boolean;
  onTogglePause: () => void;
  isReplayActive: boolean;
  replayProgress: number;
  replayTimeSeconds: number;
  replayDurationSeconds: number;
  onSeekReplay: (progress: number) => void;
  onRestartReplay: () => void;
  onExitReplay: () => void;
  onRejectFromReplay: () => void;
}

interface CameraOption {
  id: ManualCameraMode;
  labelKey: string;
  fallback: string;
}

const MONOPOSTO_LIVE_CAMERAS: CameraOption[] = [
  { id: 'auto', labelKey: 'race.auto_director', fallback: 'Diretor Auto' },
  { id: 'tcam', labelKey: 'race.cam_f1_tcam', fallback: 'T-Cam' },
  { id: 'rearwing', labelKey: 'race.cam_f1_rearwing', fallback: 'Asa Traseira' },
  { id: 'tvpod', labelKey: 'race.cam_f1_tvpod', fallback: 'Perseguição' },
  { id: 'trackside', labelKey: 'race.cam_f1_trackside', fallback: 'Pista Lateral' },
  { id: 'helicopter', labelKey: 'race.cam_f1_helicopter', fallback: 'Helicóptero' },
];

const MONOPOSTO_REPLAY_CAMERAS: CameraOption[] = [
  { id: 'auto', labelKey: 'race.cam_photofinish', fallback: 'Foto-Finish' },
  { id: 'tcam', labelKey: 'race.cam_f1_tcam', fallback: 'T-Cam' },
  { id: 'rearwing', labelKey: 'race.cam_f1_rearwing', fallback: 'Asa Traseira' },
  { id: 'tvpod', labelKey: 'race.cam_f1_tvpod', fallback: 'Perseguição' },
  { id: 'trackside', labelKey: 'race.cam_f1_trackside', fallback: 'Pista Lateral' },
  { id: 'helicopter', labelKey: 'race.cam_f1_helicopter', fallback: 'Helicóptero' },
];

const STOCK_LIVE_CAMERAS: CameraOption[] = [
  { id: 'auto', labelKey: 'race.auto_director', fallback: 'Diretor Auto' },
  { id: 'roof', labelKey: 'race.cam_nascar_roof', fallback: 'Câmera Teto' },
  { id: 'bumperpack', labelKey: 'race.cam_nascar_bumperpack', fallback: 'Para-choque Diant.' },
  { id: 'rearbumper', labelKey: 'race.cam_nascar_rearbumper', fallback: 'Para-choque Tras.' },
  { id: 'wallcam', labelKey: 'race.cam_nascar_wallcam', fallback: 'Curva / Muro' },
  { id: 'blimp', labelKey: 'race.cam_nascar_blimp', fallback: 'Dirigível Aéreo' },
];

const STOCK_REPLAY_CAMERAS: CameraOption[] = [
  { id: 'auto', labelKey: 'race.cam_photofinish', fallback: 'Foto-Finish' },
  { id: 'roof', labelKey: 'race.cam_nascar_roof', fallback: 'Câmera Teto' },
  { id: 'bumperpack', labelKey: 'race.cam_nascar_bumperpack', fallback: 'Para-choque Diant.' },
  { id: 'rearbumper', labelKey: 'race.cam_nascar_rearbumper', fallback: 'Para-choque Tras.' },
  { id: 'wallcam', labelKey: 'race.cam_nascar_wallcam', fallback: 'Curva / Muro' },
  { id: 'blimp', labelKey: 'race.cam_nascar_blimp', fallback: 'Dirigível Aéreo' },
];

const SPEED_OPTIONS: RacePlaybackSpeed[] = [1, 0.5, 0.25];

const ANGLE_LABEL_MAP: Record<ActiveBroadcastAngle, { key: string; fallback: string }> = {
  idle: { key: 'race.start_grid', fallback: 'GRID' },
  grid: { key: 'race.start_grid', fallback: 'GRID' },
  photofinish: { key: 'race.cam_photofinish', fallback: 'Foto-Finish' },
  finish: { key: 'race.cam_photofinish', fallback: 'Foto-Finish' },
  tcam: { key: 'race.cam_f1_tcam', fallback: 'T-Cam' },
  rearwing: { key: 'race.cam_f1_rearwing', fallback: 'Asa Traseira' },
  tvpod: { key: 'race.cam_f1_tvpod', fallback: 'Perseguição' },
  trackside: { key: 'race.cam_f1_trackside', fallback: 'Pista Lateral' },
  helicopter: { key: 'race.cam_f1_helicopter', fallback: 'Helicóptero' },
  roof: { key: 'race.cam_nascar_roof', fallback: 'Câmera Teto' },
  bumperpack: { key: 'race.cam_nascar_bumperpack', fallback: 'Para-choque Diant.' },
  rearbumper: { key: 'race.cam_nascar_rearbumper', fallback: 'Para-choque Tras.' },
  wallcam: { key: 'race.cam_nascar_wallcam', fallback: 'Curva / Muro' },
  blimp: { key: 'race.cam_nascar_blimp', fallback: 'Dirigível Aéreo' },
};

/**
 * Unified Halo + Analog-Digital RPM Telemetry Panel shared across both
 * Circuito Misto (Monoposto) and Super Oval (Stock Car).
 * Animated at 20Hz via DOM IDs without React re-renders.
 */
const UnifiedHaloRpmTelemetryOverlay = ({
  isSuperOval,
  driverPlaceholder,
  throttleLabel,
  brakeLabel,
  drsOffLabel,
}: {
  isSuperOval: boolean;
  driverPlaceholder: string;
  throttleLabel: string;
  brakeLabel: string;
  drsOffLabel: string;
}) => {
  const accentHex = isSuperOval ? '#FACC15' : '#E10600';
  const ticks = useMemo(() => {
    const items: { x1: number; y1: number; x2: number; y2: number; red: boolean }[] = [];
    for (let i = 0; i <= 9; i++) {
      const deg = -130 + (i / 9) * 260;
      const rad = ((deg - 90) * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      items.push({
        x1: 232 + cos * 22,
        y1: 81 + sin * 22,
        x2: 232 + cos * 26.5,
        y2: 81 + sin * 26.5,
        red: i >= 7,
      });
    }
    return items;
  }, []);

  return (
    <div
      className="pointer-events-none select-none w-[354px] sm:w-[476px] relative flex flex-col items-center"
      aria-hidden="true"
    >
      <div className="relative w-full h-[126px] sm:h-[148px]">
        <svg
          viewBox="0 0 476 148"
          className="w-full h-full drop-shadow-[0_14px_34px_rgba(0,0,0,0.82)]"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="unifiedHaloBody" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E202C" stopOpacity="0.97" />
              <stop offset="55%" stopColor="#141620" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#0C0D14" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id="unifiedHaloRim" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={accentHex} stopOpacity="0.38" />
              <stop offset="50%" stopColor={accentHex} stopOpacity="1" />
              <stop offset="100%" stopColor={accentHex} stopOpacity="0.38" />
            </linearGradient>
            <linearGradient id="unifiedChromeRim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#64748B" />
              <stop offset="40%" stopColor="#CBD5E1" />
              <stop offset="70%" stopColor="#334155" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
            <radialGradient id="unifiedDialWell" cx="50%" cy="45%" r="58%">
              <stop offset="0%" stopColor="#181D2B" />
              <stop offset="80%" stopColor="#0C0F18" />
              <stop offset="100%" stopColor="#07090F" />
            </radialGradient>
          </defs>

          {/* Main Aerodynamic Halo Silhouette */}
          <path
            d="M 10 118 C 28 54, 120 8, 238 8 C 356 8, 448 54, 466 118 L 444 124 L 32 124 Z"
            fill="url(#unifiedHaloBody)"
            stroke="rgba(255, 255, 255, 0.16)"
            strokeWidth="1.25"
          />

          {/* Top Category Accent Rim */}
          <path
            d="M 18 104 C 42 46, 126 8, 238 8 C 350 8, 434 46, 458 104"
            fill="none"
            stroke="url(#unifiedHaloRim)"
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {/* Outer Recessed Halo Shift-Light / RPM Track */}
          <path
            d="M 78 90 C 122 39, 178 21, 238 21 C 298 21, 354 39, 398 90"
            fill="none"
            stroke="rgba(255, 255, 255, 0.09)"
            strokeWidth="8.5"
            strokeLinecap="round"
          />

          {/* Live 20Hz Sweeping Halo RPM Arc */}
          <path
            id="unified-halo-rpm-arc"
            d="M 78 90 C 122 39, 178 21, 238 21 C 298 21, 354 39, 398 90"
            fill="none"
            stroke="#10B981"
            strokeWidth="6.5"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset="100"
            style={{ transition: 'stroke-dashoffset 55ms linear, stroke 90ms linear' }}
          />

          {/* 15-LED Segment Mask */}
          <path
            d="M 78 90 C 122 39, 178 21, 238 21 C 298 21, 354 39, 398 90"
            fill="none"
            stroke="#141620"
            strokeWidth="8.5"
            strokeDasharray="2 18"
            opacity="0.78"
          />

          {/* Left Wing Curved Throttle Channel */}
          <path
            d="M 28 108 C 48 70, 86 41, 128 30"
            fill="none"
            stroke="rgba(255, 255, 255, 0.08)"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            id="onboard-throttle-arc"
            d="M 28 108 C 48 70, 86 41, 128 30"
            fill="none"
            stroke="#10B981"
            strokeWidth="6"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset="100"
            style={{ transition: 'stroke-dashoffset 55ms linear' }}
          />

          {/* Right Wing Curved Brake Channel */}
          <path
            d="M 448 108 C 428 70, 390 41, 348 30"
            fill="none"
            stroke="rgba(255, 255, 255, 0.08)"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            id="onboard-brake-arc"
            d="M 448 108 C 428 70, 390 41, 348 30"
            fill="none"
            stroke="#E10600"
            strokeWidth="6"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset="100"
            style={{ transition: 'stroke-dashoffset 55ms linear' }}
          />

          {/* Integrated Center Analog-Digital RPM Tachometer Dial */}
          <g transform="translate(6, 0)">
            <circle
              cx="232"
              cy="81"
              r="30.5"
              fill="url(#unifiedDialWell)"
              stroke="url(#unifiedChromeRim)"
              strokeWidth="2.2"
            />
            <path
              d="M 213.6 96.4 A 24 24 0 1 1 250.4 96.4"
              fill="none"
              stroke="rgba(148,163,184,0.16)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <path
              d="M 252.4 68.1 A 24 24 0 0 1 250.4 96.4"
              fill="none"
              stroke="rgba(239,68,68,0.45)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <path
              id="unified-dial-rpm-arc"
              d="M 213.6 96.4 A 24 24 0 1 1 250.4 96.4"
              fill="none"
              stroke={accentHex}
              strokeWidth="3"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray="100"
              strokeDashoffset="100"
              style={{ transition: 'stroke-dashoffset 55ms linear, stroke 90ms linear' }}
            />
            {ticks.map((tk, idx) => (
              <line
                key={idx}
                x1={tk.x1}
                y1={tk.y1}
                x2={tk.x2}
                y2={tk.y2}
                stroke={tk.red ? '#EF4444' : '#CBD5E1'}
                strokeWidth={tk.red ? '1.5' : '1.1'}
              />
            ))}
            <g
              id="unified-rpm-needle"
              style={{
                transformOrigin: '232px 81px',
                transform: 'rotate(-130deg)',
                transition: 'transform 55ms linear',
              }}
            >
              <polygon points="230.5,82 233.5,82 232.6,59 231.4,59" fill="#EF4444" />
              <circle cx="232" cy="81" r="3.4" fill="#1E293B" stroke="#CBD5E1" strokeWidth="1" />
              <circle cx="232" cy="81" r="1.4" fill={accentHex} />
            </g>
          </g>
        </svg>

        {/* Left Wing Readout: Throttle Label + Active Aero/DRS Badge */}
        <div className="absolute left-9 sm:left-12 top-[60px] sm:top-[68px] flex flex-col items-start gap-1">
          <span className="text-[8px] sm:text-[9px] font-race font-bold tracking-[0.14em] uppercase text-emerald-400/90">
            {throttleLabel}
          </span>
          <span
            id="unified-halo-aero-badge"
            className="px-2 py-0.5 race-tag-skew text-[9px] sm:text-[10px] font-race font-black italic tracking-wider uppercase border bg-[#191924] text-slate-400 border-white/15"
          >
            {isSuperOval ? 'DRAFT' : drsOffLabel}
          </span>
        </div>

        {/* Center Digital Speed (Above Dial) + Gear Core (Lower Well) */}
        <div className="absolute inset-x-0 top-[25px] sm:top-[29px] flex flex-col items-center justify-center leading-none">
          <span
            id="onboard-driver-speed"
            className="text-[17px] sm:text-[21px] font-race italic font-black tabular-nums text-white tracking-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.92)]"
          >
            {isSuperOval ? '0 MPH' : '0 KM/H'}
          </span>
          <div className="mt-[46px] sm:mt-[54px] flex items-center justify-center gap-0.5 leading-none px-1.5 py-0.5 rounded-xs bg-[#0b0e16]/90 border border-white/12">
            <span className="text-[8px] font-race font-bold text-slate-400 uppercase mr-0.5">M</span>
            <span
              id="onboard-driver-gear"
              className={`text-xs sm:text-sm font-race font-black tabular-nums ${
                isSuperOval ? 'text-[#FACC15]' : 'text-[#FF3B30]'
              }`}
            >
              1
            </span>
          </div>
        </div>

        {/* Right Wing Readout: Brake Label + Dynamic Track State */}
        <div className="absolute right-9 sm:right-12 top-[60px] sm:top-[68px] flex flex-col items-end gap-1 max-w-[92px] sm:max-w-[116px]">
          <span className="text-[8px] sm:text-[9px] font-race font-bold tracking-[0.14em] uppercase text-red-400/90">
            {brakeLabel}
          </span>
          <span
            id="onboard-aero-state"
            className="text-[9px] sm:text-[10px] font-race font-extrabold italic tracking-wider uppercase text-slate-300 truncate max-w-full"
          />
        </div>

        {/* Docked Unified Driver Identity Plate */}
        <div className="absolute left-3 right-3 bottom-0 h-[28px] sm:h-[30px] race-carbon-surface race-chamfer-sm border border-white/14 shadow-[0_10px_24px_rgba(0,0,0,0.8)] flex items-center justify-between gap-2 px-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span
              id="onboard-driver-pos"
              className={`px-2 py-0.5 race-tag-skew font-race font-black italic tabular-nums text-[10px] sm:text-[11px] shrink-0 ${
                isSuperOval ? 'bg-[#FACC15] text-slate-950' : 'bg-[#E10600] text-white'
              }`}
            >
              P1
            </span>
            <span
              id="onboard-driver-color"
              className={`w-1.5 h-4 shrink-0 ${isSuperOval ? 'bg-amber-400' : 'bg-red-500'}`}
            />
            <span
              id="onboard-driver-name"
              className="text-xs sm:text-[13px] font-race font-extrabold italic text-white uppercase tracking-wider truncate max-w-[145px] sm:max-w-[215px]"
            >
              {driverPlaceholder}
            </span>
          </div>

          <span
            id="onboard-driver-gap"
            className="text-[10px] sm:text-[11px] font-mono tabular-nums font-bold text-emerald-400 shrink-0 whitespace-nowrap"
          >
            LÍDER
          </span>
        </div>
      </div>
    </div>
  );
};

export const RaceHUD: React.FC<RaceHUDProps> = ({
  slices,
  isSpinning,
  hasWinner,
  canSpin,
  startPhase,
  lightsCount,
  isLightsOut,
  manualCamera,
  onSelectCamera,
  activeAngle,
  focusedDriverId,
  activeBroadcastDriverId,
  onSelectDriver,
  onCycleDriver,
  isHudCollapsed,
  onToggleHudCollapsed,
  onStartRace,
  trackStyle = 'interlagos',
  finishBanner,
  playbackSpeed,
  onChangePlaybackSpeed,
  isPaused,
  onTogglePause,
  isReplayActive,
  replayProgress,
  replayTimeSeconds,
  replayDurationSeconds,
  onSeekReplay,
  onRestartReplay,
  onExitReplay,
  onRejectFromReplay,
}) => {
  const { t } = useTranslation();
  const isSuperOval = trackStyle === 'daytona';
  const rowHeight = getTimingRowHeight(slices.length);

  const currentFocusId = focusedDriverId || activeBroadcastDriverId;
  const showStartLightsBanner = isSpinning && startPhase !== 'idle' && startPhase !== 'racing';
  const showGoBanner = isSpinning && isLightsOut && startPhase === 'racing';
  const showFinishBanner =
    ((isSpinning && !hasWinner && startPhase === 'racing') || isReplayActive) &&
    finishBanner &&
    finishBanner.phase !== 'hidden';

  const showBroadcastLayer = (isSpinning && !hasWinner) || isReplayActive;
  const cameraOptions = isSuperOval
    ? isReplayActive
      ? STOCK_REPLAY_CAMERAS
      : STOCK_LIVE_CAMERAS
    : isReplayActive
      ? MONOPOSTO_REPLAY_CAMERAS
      : MONOPOSTO_LIVE_CAMERAS;

  const angleMeta = ANGLE_LABEL_MAP[activeAngle] || ANGLE_LABEL_MAP.idle;
  const activeAngleLabel = t(angleMeta.key, angleMeta.fallback);

  return (
    <>
      {/* ================= UNIFIED VERTICAL TIMING TOWER (BOTH CATEGORIES) ================= */}
      <aside
        aria-label={t('race.pos', 'POS')}
        className="absolute top-3 bottom-3 max-sm:bottom-48 sm:top-5 sm:bottom-5 left-3 sm:left-5 z-20 w-56 sm:w-64 flex flex-col overflow-hidden shadow-[0_16px_40px_rgba(0,0,0,0.72)] race-carbon-surface race-chamfer border border-white/14"
      >
        <div
          className={`w-full h-[3px] shrink-0 ${isSuperOval ? 'bg-[#FACC15]' : 'bg-[#E10600]'}`}
          aria-hidden="true"
        />

        {/* Neutral Championship Header */}
        <div className="px-2.5 py-2 border-b flex items-center justify-between gap-2 shrink-0 bg-[#1B1D28] border-white/10">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`inline-flex items-center px-1.5 py-0.5 font-race font-black italic text-[10px] tracking-tight uppercase race-tag-skew shrink-0 ${
                isSuperOval ? 'bg-[#FACC15] text-slate-950' : 'bg-[#E10600] text-white'
              }`}
            >
              {isSuperOval ? 'SC' : 'GP'}
            </span>
            <div className="flex flex-col leading-none min-w-0">
              <span className="text-[9px] font-race font-bold tracking-[0.14em] uppercase text-slate-400 truncate">
                {isSuperOval
                  ? t('race.class_stock', 'STOCK CAR')
                  : t('race.class_monoposto', 'MONOPOSTO')}
              </span>
              <span className="text-[11px] font-race font-extrabold italic tracking-wider uppercase text-white truncate">
                {isSuperOval
                  ? t('race.super_oval_upper', 'SUPER OVAL')
                  : t('race.circuit_misto_upper', 'CIRCUITO MISTO')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 text-[11px] font-race tabular-nums font-extrabold shrink-0 pr-1.5">
            <span
              id="gp-lap-display"
              className={`whitespace-nowrap ${isSuperOval ? 'text-[#FACC15]' : 'text-white'}`}
            >
              {t('race.lap', 'VOLTA')} 1/{TOTAL_LAPS}
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span id="gp-sector-display" className="text-slate-300 whitespace-nowrap">
              S1
            </span>
          </div>
        </div>

        {/* Track Flag Status Strip */}
        <div className="px-2.5 py-1 border-b flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider shrink-0 bg-[#101219] border-white/8">
          <div className="flex items-center gap-1.5 min-w-0">
            <span id="gp-flag-swatch" className="w-2.5 h-2 bg-slate-500 shrink-0" aria-hidden="true" />
            <span id="gp-flag-text" className="font-bold text-slate-300 truncate">
              {t('race.start_grid', 'GRID DE LARGADA')}
            </span>
          </div>
          <span className="text-[9px] font-race font-bold tracking-widest text-slate-400 whitespace-nowrap shrink-0">
            {isReplayActive ? 'REPLAY' : isSuperOval ? 'OVAL' : 'GP'}
          </span>
        </div>

        {/* Dynamic 20Hz Live Leaderboard Stack */}
        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar">
          <div
            className="relative w-full transition-all duration-300"
            style={{ height: `${slices.length * rowHeight}px` }}
          >
            {slices.map((slice, i) => {
              const isSelected = focusedDriverId === slice.item.id;
              const isTracked = currentFocusId === slice.item.id;
              return (
                <button
                  key={slice.item.id}
                  type="button"
                  id={`leaderboard-racer-${slice.item.id}`}
                  onClick={() => onSelectDriver(isSelected ? null : slice.item.id)}
                  title={t('race.click_focus', 'Clique para focar a câmera neste piloto')}
                  className={`absolute left-0 right-0 flex items-center gap-2 px-2 border-b border-white/6 text-left transition-transform duration-300 ease-out cursor-pointer ${
                    isSelected
                      ? isSuperOval
                        ? 'bg-[#FACC15]/20'
                        : 'bg-[#E10600]/24'
                      : isTracked && (isSpinning || isReplayActive)
                        ? 'bg-white/8'
                        : 'hover:bg-white/6'
                  }`}
                  style={{
                    top: 0,
                    height: `${rowHeight}px`,
                    transform: `translateY(${i * rowHeight}px)`,
                  }}
                >
                  <span
                    id={`leaderboard-rank-${slice.item.id}`}
                    className={`w-5 h-5 flex items-center justify-center text-[11px] font-race tabular-nums font-black shrink-0 ${
                      i === 0
                        ? isSuperOval
                          ? 'bg-[#FACC15] text-slate-950 race-tag-skew'
                          : 'bg-white text-slate-950 race-tag-skew'
                        : 'text-slate-300'
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span className="w-[3px] h-4 shrink-0" style={{ backgroundColor: slice.color }} />
                  <span className="text-[12px] sm:text-[13px] font-race font-bold text-slate-100 tracking-wide uppercase truncate flex-1">
                    {slice.item.text}
                  </span>
                  {isSelected && (
                    <Eye
                      className={`w-3 h-3 shrink-0 ${isSuperOval ? 'text-[#FACC15]' : 'text-[#ff4d4d]'}`}
                      aria-hidden="true"
                    />
                  )}
                  <span
                    id={`leaderboard-aero-${slice.item.id}`}
                    className="text-[9px] font-race font-extrabold tracking-wider uppercase shrink-0 whitespace-nowrap"
                  />
                  <span
                    id={`leaderboard-gap-${slice.item.id}`}
                    className="text-[10px] font-mono tabular-nums text-slate-300 shrink-0 min-w-[46px] text-right whitespace-nowrap"
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Tower Footer */}
        <div className="px-2.5 py-1.5 border-t flex items-center justify-between gap-2 shrink-0 bg-[#14151E] border-white/10">
          {focusedDriverId ? (
            <>
              <span className="text-[10px] font-race font-bold uppercase tracking-wider truncate text-amber-400">
                {t('race.focus_locked', 'Foco manual ativo')}
              </span>
              <button
                type="button"
                onClick={() => onSelectDriver(null)}
                className="text-[10px] font-race font-bold uppercase text-slate-300 hover:text-white flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>{t('race.unlock_director', 'Liderança Auto')}</span>
              </button>
            </>
          ) : (
            <div className="w-full flex items-center justify-between text-[10px] font-race font-bold tracking-wider uppercase tabular-nums text-slate-400">
              <span className="whitespace-nowrap">
                {slices.length} {t('race.drivers_count', 'PILOTOS')}
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="whitespace-nowrap">
                {TOTAL_LAPS} {t('race.laps_upper', 'VOLTAS')}
              </span>
            </div>
          )}
        </div>
      </aside>

      {/* Top-Center Unified Start Sequence Banner */}
      {showStartLightsBanner && (
        <div className="absolute top-3 sm:top-5 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div className="race-carbon-surface race-chamfer-sm border border-white/16 overflow-hidden shadow-2xl min-w-[240px]">
            <div
              className={`w-full h-[3px] ${isSuperOval ? 'bg-[#FACC15]' : 'bg-[#E10600]'}`}
              aria-hidden="true"
            />
            <div className="px-4 py-2.5 flex flex-col items-center gap-2">
              <div className="flex items-center gap-2.5">
                {[0, 1, 2, 3, 4].map((idx) => {
                  const lit = idx < lightsCount;
                  return (
                    <div
                      key={idx}
                      className={`w-4 h-4 rounded-full border transition-colors duration-100 ${
                        lit
                          ? isSuperOval
                            ? 'bg-[#FACC15] border-amber-200 shadow-[0_0_12px_rgba(250,204,21,0.85)]'
                            : 'bg-[#E10600] border-red-300 shadow-[0_0_14px_rgba(225,6,0,0.95)]'
                          : 'bg-slate-900 border-slate-700'
                      }`}
                    />
                  );
                })}
              </div>
              <span className="text-xs font-race font-black italic tracking-[0.15em] uppercase text-white whitespace-nowrap">
                {isSuperOval
                  ? lightsCount >= 5
                    ? t('race.nascar_ready', 'MOTORES LIGADOS · ATENÇÃO')
                    : t('race.nascar_pace', 'ALINHAMENTO EM PISTA')
                  : lightsCount >= 5
                    ? t('race.attention', 'ATENÇÃO PARA A LARGADA')
                    : t('race.start_grid', 'GRID DE LARGADA')}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Lights Out / Green Flag Flash */}
      {showGoBanner && !showFinishBanner && (
        <div
          id="gp-lights-out-banner"
          className="absolute top-3 sm:top-5 left-1/2 -translate-x-1/2 z-20 pointer-events-none transition-opacity duration-500"
        >
          <div className="race-carbon-surface race-chamfer-sm border border-emerald-400/45 overflow-hidden shadow-2xl">
            <div className="w-full h-[3px] bg-emerald-500" aria-hidden="true" />
            <div className="px-4 py-1.5 flex items-center gap-2">
              <Flag className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="text-xs sm:text-sm font-race font-black italic tracking-[0.16em] uppercase text-emerald-300 whitespace-nowrap">
                {isSuperOval
                  ? t('race.nascar_green', 'BANDEIRA VERDE · LARGADA!')
                  : t('race.away_we_go', 'LUZES APAGADAS · LARGADA!')}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Top-Center Official Photo-Finish Winner & Final Stretch Scoreboard */}
      {showFinishBanner && finishBanner && (
        <div
          id="gp-finish-winner-banner"
          className="absolute top-3 sm:top-5 left-1/2 -translate-x-1/2 z-30 pointer-events-none max-w-[calc(100vw-2rem)]"
        >
          {finishBanner.phase === 'crossed' ? (
            <div className="race-carbon-surface race-chamfer border border-amber-400/60 overflow-hidden shadow-[0_18px_46px_rgba(0,0,0,0.84)] min-w-[295px] sm:min-w-[375px]">
              <div
                className={`w-full h-[3px] bg-gradient-to-r ${
                  isSuperOval
                    ? 'from-[#FACC15] via-amber-200 to-[#FACC15]'
                    : 'from-[#E10600] via-amber-400 to-[#E10600]'
                }`}
                aria-hidden="true"
              />

              <div className="px-3.5 py-1.5 bg-[#121622] border-b border-white/10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="text-[11px] font-race font-extrabold italic tracking-[0.15em] uppercase text-amber-400 whitespace-nowrap">
                    {isReplayActive
                      ? t('race.replay_photofinish', 'REPLAY OFICIAL · FOTO-FINISH')
                      : t('race.champion_banner', 'CHEGADA OFICIAL · FOTO-FINISH')}
                  </span>
                </div>
                {typeof finishBanner.marginSeconds === 'number' && finishBanner.marginSeconds > 0 && (
                  <span className="text-[10px] font-mono tabular-nums font-bold text-emerald-400 whitespace-nowrap">
                    +{finishBanner.marginSeconds.toFixed(3)}s
                  </span>
                )}
              </div>

              <div className="px-3.5 py-2.5 flex items-center gap-2.5">
                <span
                  className={`w-7 h-7 flex items-center justify-center font-race font-extrabold italic tabular-nums text-xs shrink-0 race-tag-skew ${
                    isSuperOval ? 'bg-[#FACC15] text-slate-950' : 'bg-amber-400 text-slate-950'
                  }`}
                >
                  1º
                </span>
                <span className="w-1.5 h-7 shrink-0" style={{ backgroundColor: finishBanner.color }} />
                <div className="flex-1 min-w-0">
                  <span className="text-base sm:text-lg font-race font-extrabold italic text-white uppercase tracking-wide truncate block">
                    {finishBanner.driverName}
                  </span>
                </div>
                {finishBanner.topThree?.[0] && (
                  <span className="text-xs font-mono tabular-nums font-bold text-amber-300 whitespace-nowrap shrink-0">
                    {finishBanner.topThree[0].finishTimeSeconds.toFixed(3)}s
                  </span>
                )}
              </div>

              {finishBanner.topThree && finishBanner.topThree.length > 1 && (
                <div className="px-3.5 py-1.5 bg-[#080a0f] border-t border-white/10 flex flex-col gap-1">
                  {finishBanner.topThree.slice(1, 3).map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-3 text-[11px] font-mono tabular-nums"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-slate-400 font-bold w-5 shrink-0">{entry.rank}º</span>
                        <span className="w-1.5 h-3 shrink-0" style={{ backgroundColor: entry.color }} />
                        <span className="font-race text-xs font-bold text-slate-200 uppercase truncate max-w-[140px] sm:max-w-[185px]">
                          {entry.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-slate-300 font-semibold whitespace-nowrap">
                          {entry.finishTimeSeconds.toFixed(3)}s
                        </span>
                        <span className="text-emerald-400 font-bold whitespace-nowrap">
                          +{entry.gapSeconds.toFixed(3)}s
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="race-carbon-surface race-chamfer-sm border border-white/20 overflow-hidden shadow-xl">
              <div
                className={`w-full h-[2px] ${isSuperOval ? 'bg-[#FACC15]' : 'bg-[#E10600]'}`}
                aria-hidden="true"
              />
              <div className="px-3.5 py-1.5 flex items-center gap-2.5">
                <Flag className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="text-[11px] font-race font-extrabold italic tracking-[0.16em] uppercase text-amber-300 whitespace-nowrap">
                  {t('race.final_stretch', 'RETA FINAL')}
                </span>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span className="w-2 h-3.5 shrink-0" style={{ backgroundColor: finishBanner.color }} />
                <span className="text-sm font-race font-extrabold italic text-white uppercase tracking-wide truncate max-w-[160px] sm:max-w-[220px]">
                  {finishBanner.driverName}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Pre-Race Unified Launch Dock */}
      {!isSpinning && !hasWinner && !isReplayActive && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2.5 w-full max-w-sm px-4">
          <button
            type="button"
            onClick={onStartRace}
            disabled={!canSpin}
            className={`w-full py-3.5 px-6 font-race font-extrabold italic shadow-2xl border transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-45 disabled:cursor-not-allowed uppercase tracking-[0.14em] text-sm sm:text-base flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap race-chamfer-sm ${
              isSuperOval
                ? 'bg-[#FACC15] hover:bg-[#fde047] text-slate-950 border-amber-200/60'
                : 'bg-[#E10600] hover:bg-[#ff1e17] text-white border-red-400/40'
            }`}
          >
            <Flag className="w-5 h-5 shrink-0" />
            <span>{t('race.start', 'INICIAR CORRIDA')}</span>
          </button>
          <div className="race-carbon-surface race-chamfer-sm text-[11px] font-medium text-slate-200 px-3.5 py-1.5 border border-white/14 flex items-center gap-2 whitespace-nowrap">
            <span className="font-mono tabular-nums font-bold">
              {TOTAL_LAPS} {t('race.laps_label', 'Voltas')}
            </span>
            <span className="text-slate-500" aria-hidden="true">
              ·
            </span>
            <span>
              {isSuperOval
                ? t('race.daytona_circuit', 'Super Oval 3D')
                : t('race.interlagos_circuit', 'Circuito Misto 3D')}
            </span>
            <span className="text-slate-500" aria-hidden="true">
              ·
            </span>
            <span>
              {isSuperOval
                ? t('race.nascar_rules', 'Stock Car · Vácuo')
                : t('race.aero_rules', 'Monoposto · DRS')}
            </span>
          </div>
        </div>
      )}

      {/* ================= LAYER 1: UNIFIED HALO + RPM TELEMETRY PANEL (ALWAYS VISIBLE) ================= */}
      {showBroadcastLayer && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 z-20 pointer-events-none transition-transform duration-200 ${
            isHudCollapsed
              ? 'bottom-3 sm:bottom-4'
              : isReplayActive
                ? 'bottom-[104px] sm:bottom-[104px]'
                : 'bottom-[62px] sm:bottom-[66px]'
          }`}
        >
          <UnifiedHaloRpmTelemetryOverlay
            isSuperOval={isSuperOval}
            driverPlaceholder={t('race.driver_placeholder', 'PILOTO')}
            throttleLabel={t('race.throttle_short', 'ACEL')}
            brakeLabel={t('race.brake_short', 'FREIO')}
            drsOffLabel={t('race.drs_off', 'DRS')}
          />
        </div>
      )}

      {/* ================= LAYER 2: COLLAPSIBLE CAMERA & DIRECTOR CONTROL BAR ================= */}
      {showBroadcastLayer && isHudCollapsed && (
        <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 z-30">
          <button
            type="button"
            onClick={onToggleHudCollapsed}
            className={`px-3 py-2 border shadow-xl text-[11px] font-semibold flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer race-carbon-surface race-chamfer-sm text-slate-100 hover:brightness-110 ${
              isSuperOval ? 'border-[#FACC15]/45' : 'border-white/16'
            }`}
          >
            <Video className={`w-3.5 h-3.5 shrink-0 ${isSuperOval ? 'text-[#FACC15]' : 'text-[#E10600]'}`} />
            <span>{t('race.show_hud', 'Câmeras')}</span>
            <span className="text-slate-500" aria-hidden="true">
              ·
            </span>
            <span className="font-mono text-[10px] uppercase text-slate-300">{activeAngleLabel}</span>
            <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
          </button>
        </div>
      )}

      {showBroadcastLayer && !isHudCollapsed && (
        <div className="absolute bottom-2.5 sm:bottom-3 left-1/2 -translate-x-1/2 z-30 w-full max-w-4xl px-3">
          <div className="w-full shadow-[0_14px_38px_rgba(0,0,0,0.78)] overflow-hidden border race-carbon-surface race-chamfer-sm border-white/15">
            {/* Replay Playback Bar */}
            {isReplayActive && (
              <div className="px-3 py-1.5 bg-[#121726] border-b border-white/10 flex flex-wrap md:flex-nowrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2 py-0.5 text-[10px] font-race font-extrabold italic tracking-wider uppercase whitespace-nowrap race-tag-skew ${
                      isSuperOval ? 'bg-[#FACC15] text-slate-950' : 'bg-[#E10600] text-white'
                    }`}
                  >
                    REPLAY
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-300 whitespace-nowrap">
                    {replayTimeSeconds.toFixed(1)}s / {replayDurationSeconds.toFixed(1)}s
                  </span>
                  <button
                    type="button"
                    onClick={onTogglePause}
                    className={`px-2 py-1 rounded-sm text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                      isPaused
                        ? 'bg-amber-500/20 text-amber-300 border-amber-400/50'
                        : 'bg-white/6 hover:bg-white/12 text-slate-200 border-white/12'
                    }`}
                    title={isPaused ? t('race.resume', 'Continuar') : t('race.pause', 'Pausar')}
                  >
                    {isPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                    <span className="hidden sm:inline">
                      {isPaused ? t('race.resume', 'Play') : t('race.pause', 'Pausar')}
                    </span>
                  </button>

                  <div className="flex items-center gap-0.5 bg-[#0b0e16] p-0.5 rounded-sm border border-white/10">
                    {SPEED_OPTIONS.map((spd) => {
                      const active = playbackSpeed === spd;
                      return (
                        <button
                          key={spd}
                          type="button"
                          onClick={() => onChangePlaybackSpeed(spd)}
                          className={`px-1.5 py-0.5 rounded-xs text-[10px] font-mono tabular-nums font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? isSuperOval
                                ? 'bg-[#FACC15] text-slate-950'
                                : 'bg-[#E10600] text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {spd}x
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex-1 min-w-[110px] flex items-center">
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.005}
                    value={replayProgress}
                    onChange={(e) => onSeekReplay(parseFloat(e.target.value))}
                    aria-label={t('race.replay_timeline', 'Linha do tempo do replay')}
                    className={`w-full h-1.5 rounded-lg appearance-none cursor-pointer bg-slate-700 ${
                      isSuperOval ? 'accent-[#FACC15]' : 'accent-[#E10600]'
                    }`}
                  />
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={onRestartReplay}
                    className="px-2 py-1 rounded-sm bg-white/8 hover:bg-white/15 border border-white/12 text-[11px] font-semibold text-slate-100 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t('race.replay_restart', 'Rever')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onRejectFromReplay}
                    className="px-2 py-1 rounded-sm bg-white/5 hover:bg-red-500/20 border border-white/12 hover:border-red-400/40 text-[11px] font-semibold text-slate-300 hover:text-red-200 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    title={t('horizonDisplay.reject', 'Rejeitar')}
                  >
                    <X className="w-3 h-3" />
                    <span className="hidden sm:inline">{t('horizonDisplay.reject', 'Rejeitar')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExitReplay}
                    className={`px-2.5 py-1 rounded-sm text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer shadow-sm ${
                      isSuperOval
                        ? 'bg-[#FACC15] hover:bg-[#fde047] text-slate-950'
                        : 'bg-[#E10600] hover:bg-[#ff1e17] text-white'
                    }`}
                  >
                    <Trophy className="w-3 h-3" />
                    <span>{t('race.go_podium', 'Ver Pódio')}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Main Camera & Director Control Row */}
            <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onCycleDriver(-1)}
                    className="w-7 h-7 rounded-sm bg-white/6 hover:bg-white/14 border border-white/12 flex items-center justify-center text-slate-200 cursor-pointer"
                    title={t('race.prev_driver', 'Piloto anterior')}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onCycleDriver(1)}
                    className="w-7 h-7 rounded-sm bg-white/6 hover:bg-white/14 border border-white/12 flex items-center justify-center text-slate-200 cursor-pointer"
                    title={t('race.next_driver', 'Próximo piloto')}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="hidden md:flex items-center gap-1.5 text-[11px] text-slate-300 shrink-0">
                  <Video className={`w-3.5 h-3.5 shrink-0 ${isSuperOval ? 'text-[#FACC15]' : 'text-[#E10600]'}`} />
                  <span className="font-mono font-bold uppercase tracking-wider text-[10px] text-white whitespace-nowrap">
                    {activeAngleLabel}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  {focusedDriverId ? (
                    <button
                      type="button"
                      onClick={() => onSelectDriver(null)}
                      className={`text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                        isSuperOval ? 'text-[#FACC15] hover:text-white' : 'text-amber-400 hover:text-white'
                      }`}
                      title={t('race.unlock_director', 'Liderança Auto')}
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{t('race.unlock_director', 'Liderança Auto')}</span>
                    </button>
                  ) : (
                    <span className="text-[10px] font-mono font-semibold text-emerald-400 uppercase tracking-wider whitespace-nowrap">
                      {t('race.director_battle', 'Disputa P1·P2')}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                <div className="flex items-center gap-1 shrink-0">
                  {cameraOptions.map((cam) => {
                    const isActive = manualCamera === cam.id;
                    return (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => onSelectCamera(cam.id)}
                        className={`px-2.5 py-1.5 rounded-sm text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isActive
                            ? isSuperOval
                              ? 'bg-[#FACC15] text-slate-950 font-bold shadow-sm'
                              : 'bg-[#E10600] text-white font-bold shadow-sm'
                            : 'bg-white/5 text-slate-300 hover:bg-white/12 hover:text-white'
                        }`}
                      >
                        {t(cam.labelKey, cam.fallback)}
                      </button>
                    );
                  })}
                </div>

                <div className="w-px h-5 bg-white/12 mx-0.5 shrink-0" aria-hidden="true" />

                <button
                  type="button"
                  onClick={onToggleHudCollapsed}
                  className="px-2 py-1.5 rounded-sm bg-white/5 hover:bg-white/12 border border-white/10 text-[11px] font-semibold text-slate-300 hover:text-white flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  title={t('race.hide_hud', 'Ocultar Câmeras')}
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span className="hidden lg:inline">{t('race.hide_hud', 'Ocultar Câmeras')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
