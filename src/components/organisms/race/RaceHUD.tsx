import React from 'react';
import {
  Flag,
  Video,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  RotateCcw,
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
  { id: 'packchase', labelKey: 'race.cam_nascar_packchase', fallback: 'Perseguição Ampla' },
  { id: 'wallcam', labelKey: 'race.cam_nascar_wallcam', fallback: 'Curva / Muro' },
  { id: 'blimp', labelKey: 'race.cam_nascar_blimp', fallback: 'Dirigível Aéreo' },
  { id: 'roof', labelKey: 'race.cam_nascar_roof', fallback: 'Câmera Teto' },
  { id: 'bumperpack', labelKey: 'race.cam_nascar_bumperpack', fallback: 'Para-choque Diant.' },
  { id: 'rearbumper', labelKey: 'race.cam_nascar_rearbumper', fallback: 'Para-choque Tras.' },
];

const STOCK_REPLAY_CAMERAS: CameraOption[] = [
  { id: 'auto', labelKey: 'race.cam_photofinish', fallback: 'Foto-Finish' },
  { id: 'packchase', labelKey: 'race.cam_nascar_packchase', fallback: 'Perseguição Ampla' },
  { id: 'wallcam', labelKey: 'race.cam_nascar_wallcam', fallback: 'Curva / Muro' },
  { id: 'blimp', labelKey: 'race.cam_nascar_blimp', fallback: 'Dirigível Aéreo' },
  { id: 'roof', labelKey: 'race.cam_nascar_roof', fallback: 'Câmera Teto' },
  { id: 'bumperpack', labelKey: 'race.cam_nascar_bumperpack', fallback: 'Para-choque Diant.' },
  { id: 'rearbumper', labelKey: 'race.cam_nascar_rearbumper', fallback: 'Para-choque Tras.' },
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
  packchase: { key: 'race.cam_nascar_packchase', fallback: 'Perseguição Ampla' },
  roof: { key: 'race.cam_nascar_roof', fallback: 'Câmera Teto' },
  bumperpack: { key: 'race.cam_nascar_bumperpack', fallback: 'Para-choque Diant.' },
  rearbumper: { key: 'race.cam_nascar_rearbumper', fallback: 'Para-choque Tras.' },
  wallcam: { key: 'race.cam_nascar_wallcam', fallback: 'Curva / Muro' },
  blimp: { key: 'race.cam_nascar_blimp', fallback: 'Dirigível Aéreo' },
};

/**
 * Flattened single-row Bottom-Center Telemetry Strip shared across both categories.
 * Animated at 20Hz via DOM IDs (transform: scaleX) without React re-renders.
 */
const CompactTelemetryCard = ({
  isSuperOval,
  driverPlaceholder,
  throttleLabel,
  brakeLabel,
}: {
  isSuperOval: boolean;
  driverPlaceholder: string;
  throttleLabel: string;
  brakeLabel: string;
}) => {
  return (
    <section
      aria-label="Telemetria"
      className="pointer-events-none select-none w-fit max-w-[calc(100vw-1.5rem)] rounded-lg bg-[#0d0f17]/88 backdrop-blur-md border border-white/12 shadow-[0_10px_28px_rgba(0,0,0,0.68)] overflow-hidden"
    >
      <div className="px-3 py-1.5 flex items-center gap-2.5 sm:gap-3">
        {/* Driver identity */}
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            id="onboard-driver-pos"
            className={`text-[11px] font-race font-black tabular-nums shrink-0 ${
              isSuperOval ? 'text-[#FACC15]' : 'text-[#ff4d4d]'
            }`}
          >
            P1
          </span>
          <span
            id="onboard-driver-color"
            className={`w-2 h-2 rounded-xs shrink-0 ${isSuperOval ? 'bg-[#FACC15]' : 'bg-[#E10600]'}`}
            aria-hidden="true"
          />
          <span
            id="onboard-driver-name"
            className="text-xs font-semibold text-white tracking-wide uppercase truncate max-w-[84px] sm:max-w-[130px]"
          >
            {driverPlaceholder}
          </span>
        </div>

        <div className="w-px h-5 bg-white/10 shrink-0" aria-hidden="true" />

        {/* Speed + Unit */}
        <div className="flex items-baseline gap-1 shrink-0 leading-none">
          <span
            id="onboard-driver-speed"
            className="text-xl sm:text-[23px] font-race italic font-black tabular-nums text-white tracking-tight min-w-[3ch] text-right"
          >
            0
          </span>
          <span className="text-[9px] font-mono font-semibold text-slate-400 uppercase">
            {isSuperOval ? 'MPH' : 'KM/H'}
          </span>
        </div>

        <div className="w-px h-5 bg-white/10 shrink-0" aria-hidden="true" />

        {/* Gear */}
        <div className="flex items-baseline gap-0.5 tabular-nums shrink-0 leading-none">
          <span className="text-[9px] font-mono font-bold text-slate-400 uppercase">M</span>
          <span
            id="onboard-driver-gear"
            className={`text-lg sm:text-xl font-race font-black ${
              isSuperOval ? 'text-[#FACC15]' : 'text-[#FF3B30]'
            }`}
          >
            1
          </span>
        </div>

        {/* Stacked mini horizontal Throttle / Brake bars beside gear */}
        <div className="flex flex-col gap-1 w-[74px] sm:w-[88px] shrink-0" aria-hidden="true">
          <div className="flex items-center gap-1.5">
            <span className="w-6 text-[8px] font-mono font-semibold text-slate-400 uppercase leading-none shrink-0">
              {throttleLabel}
            </span>
            <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden">
              <div
                id="telemetry-throttle-bar"
                className="w-full h-full rounded-full bg-emerald-400 origin-left"
                style={{ transform: 'scaleX(0)', transition: 'transform 60ms linear' }}
              />
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-6 text-[8px] font-mono font-semibold text-slate-400 uppercase leading-none shrink-0">
              {brakeLabel}
            </span>
            <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden">
              <div
                id="telemetry-brake-bar"
                className="w-full h-full rounded-full bg-red-500 origin-left"
                style={{ transform: 'scaleX(0)', transition: 'transform 60ms linear' }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Full-width RPM bar along the base */}
      <div className="w-full h-[3px] bg-white/10 overflow-hidden" aria-hidden="true">
        <div
          id="telemetry-rpm-bar"
          className="w-full h-full bg-emerald-400 origin-left"
          style={{
            transform: 'scaleX(0)',
            transition: 'transform 60ms linear, background-color 100ms linear',
          }}
        />
      </div>
    </section>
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
      {/* ================= SIMPLIFIED AUTO-SIZING TIMING TOWER ================= */}
      <aside
        aria-label={t('race.pos', 'POS')}
        className="absolute top-3 left-3 sm:top-4 sm:left-4 z-20 w-48 sm:w-56 max-h-[calc(100%-8.5rem)] xl:max-h-[calc(100%-3rem)] flex flex-col rounded-lg bg-[#0d0f17]/88 backdrop-blur-md border border-white/12 shadow-[0_12px_32px_rgba(0,0,0,0.68)] overflow-hidden"
      >
        <div
          className={`w-full h-[2px] shrink-0 ${isSuperOval ? 'bg-[#FACC15]' : 'bg-[#E10600]'}`}
          aria-hidden="true"
        />

        {/* Compact Header: Category + Lap */}
        <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] font-race font-extrabold tracking-wider uppercase text-white truncate">
            {isSuperOval
              ? t('race.class_stock', 'STOCK CAR')
              : t('race.class_monoposto', 'MONOPOSTO')}
          </span>
          <span
            id="gp-lap-display"
            className={`text-[11px] font-mono tabular-nums font-bold whitespace-nowrap shrink-0 ${
              isSuperOval ? 'text-[#FACC15]' : 'text-slate-200'
            }`}
          >
            {t('race.lap', 'VOLTA')} 1/{TOTAL_LAPS}
          </span>
        </div>

        {/* Auto-Sized Leaderboard List */}
        <div className="overflow-y-auto no-scrollbar">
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
                  className={`absolute left-0 right-0 flex items-center gap-2 px-2.5 border-b border-white/6 last:border-b-0 text-left transition-transform duration-300 ease-out cursor-pointer ${
                    isSelected
                      ? isSuperOval
                        ? 'bg-[#FACC15]/18'
                        : 'bg-[#E10600]/22'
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
                    className={`w-4 text-center text-[11px] font-mono tabular-nums font-bold shrink-0 ${
                      i === 0
                        ? isSuperOval
                          ? 'text-[#FACC15]'
                          : 'text-white'
                        : 'text-slate-400'
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span
                    className="w-1.5 h-3.5 rounded-xs shrink-0"
                    style={{ backgroundColor: slice.color }}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-semibold text-slate-100 uppercase truncate flex-1">
                    {slice.item.text}
                  </span>
                  <span
                    id={`leaderboard-gap-${slice.item.id}`}
                    className="text-[10px] font-mono tabular-nums text-slate-400 shrink-0 text-right whitespace-nowrap"
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Contextual Manual-Focus Reset (only shown when user clicks a driver) */}
        {focusedDriverId && (
          <div className="px-3 py-1.5 border-t border-white/10 flex items-center justify-between gap-2 shrink-0 bg-white/4">
            <span className="text-[10px] font-semibold text-amber-400 truncate">
              {t('race.focus_locked', 'Foco manual ativo')}
            </span>
            <button
              type="button"
              onClick={() => onSelectDriver(null)}
              className="text-[10px] font-semibold text-slate-200 hover:text-white flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>{t('race.unlock_director', 'Auto')}</span>
            </button>
          </div>
        )}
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

      {/* ================= LAYER 1: FLATTENED BOTTOM-CENTER TELEMETRY STRIP ================= */}
      {showBroadcastLayer && (
        <div className="absolute bottom-2.5 sm:bottom-3.5 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <CompactTelemetryCard
            isSuperOval={isSuperOval}
            driverPlaceholder={t('race.driver_placeholder', 'PILOTO')}
            throttleLabel={t('race.throttle_short', 'ACEL')}
            brakeLabel={t('race.brake_short', 'FREIO')}
          />
        </div>
      )}

      {/* ================= LAYER 2: COLLAPSIBLE TOP-RIGHT BROADCAST & REPLAY PANEL ================= */}
      {showBroadcastLayer && (
        <div
          className={`absolute top-3 right-3 sm:top-4 sm:right-4 z-30 flex flex-col rounded-lg bg-[#0d0f17]/88 backdrop-blur-md border border-white/12 shadow-[0_12px_32px_rgba(0,0,0,0.68)] overflow-hidden transition-[width] duration-200 ${
            isHudCollapsed ? 'w-fit min-w-[136px] max-w-[190px]' : 'w-60 sm:w-64 max-h-[calc(100%-8.5rem)]'
          }`}
        >
          <div
            className={`w-full h-[2px] shrink-0 ${isSuperOval ? 'bg-[#FACC15]' : 'bg-[#E10600]'}`}
            aria-hidden="true"
          />

          {/* Always-visible 2-line Broadcast Status & Camera Trigger */}
          <button
            type="button"
            onClick={onToggleHudCollapsed}
            aria-expanded={!isHudCollapsed}
            title={isHudCollapsed ? t('race.show_hud', 'Expandir transmissão') : t('race.hide_hud', 'Retrair transmissão')}
            className="w-full px-3 py-2 flex items-center justify-between gap-3 text-left hover:bg-white/6 transition-colors cursor-pointer shrink-0"
          >
            <div className="flex flex-col leading-tight min-w-0">
              <span
                className={`flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider ${
                  isReplayActive
                    ? 'text-sky-400'
                    : isSuperOval
                      ? 'text-[#FACC15]'
                      : 'text-[#ff4d4d]'
                }`}
              >
                <Video className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{isReplayActive ? t('race.replay_label', 'Replay') : t('race.live_label', 'Ao Vivo')}</span>
              </span>
              <span className="text-xs font-semibold text-white truncate mt-0.5">{activeAngleLabel}</span>
            </div>
            {isHudCollapsed ? (
              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
            )}
          </button>

          {/* Expanded Vertical Controls */}
          {!isHudCollapsed && (
            <div className="border-t border-white/10 overflow-y-auto no-scrollbar">
              {/* Driver Cycling & Auto Focus */}
              <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between gap-2">
                {focusedDriverId ? (
                  <button
                    type="button"
                    onClick={() => onSelectDriver(null)}
                    className={`text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap truncate cursor-pointer ${
                      isSuperOval ? 'text-[#FACC15] hover:text-white' : 'text-amber-400 hover:text-white'
                    }`}
                    title={t('race.unlock_director', 'Liderança Auto')}
                  >
                    <RotateCcw className="w-3 h-3 shrink-0" />
                    <span className="truncate">{t('race.unlock_director', 'Liderança Auto')}</span>
                  </button>
                ) : (
                  <span className="text-[10px] font-mono font-semibold text-emerald-400 uppercase tracking-wider truncate">
                    {t('race.director_battle', 'Disputa P1·P2')}
                  </span>
                )}

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onCycleDriver(-1)}
                    className="w-7 h-7 rounded-md bg-white/6 hover:bg-white/14 border border-white/10 flex items-center justify-center text-slate-200 cursor-pointer"
                    title={t('race.prev_driver', 'Piloto anterior')}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onCycleDriver(1)}
                    className="w-7 h-7 rounded-md bg-white/6 hover:bg-white/14 border border-white/10 flex items-center justify-center text-slate-200 cursor-pointer"
                    title={t('race.next_driver', 'Próximo piloto')}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Camera Selector Grid */}
              <div className="p-2.5 grid grid-cols-2 gap-1.5">
                {cameraOptions.map((cam) => {
                  const isActive = manualCamera === cam.id;
                  return (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => onSelectCamera(cam.id)}
                      className={`px-2 py-1.5 rounded-md text-[11px] font-semibold transition-colors truncate text-left cursor-pointer ${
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

              {/* Replay Playback Controls */}
              {isReplayActive && (
                <div className="px-3 py-2.5 border-t border-white/10 bg-[#121726]/75 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={onTogglePause}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                        isPaused
                          ? 'bg-amber-500/20 text-amber-300 border-amber-400/50'
                          : 'bg-white/6 hover:bg-white/12 text-slate-200 border-white/12'
                      }`}
                      title={isPaused ? t('race.resume', 'Continuar') : t('race.pause', 'Pausar')}
                    >
                      {isPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                      <span>{isPaused ? t('race.resume', 'Play') : t('race.pause', 'Pausar')}</span>
                    </button>

                    <div className="flex items-center gap-0.5 bg-[#0b0e16] p-0.5 rounded-md border border-white/10">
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

                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.005}
                      value={replayProgress}
                      onChange={(e) => onSeekReplay(parseFloat(e.target.value))}
                      aria-label={t('race.replay_timeline', 'Linha do tempo do replay')}
                      className={`flex-1 h-1.5 rounded-lg appearance-none cursor-pointer bg-slate-700 ${
                        isSuperOval ? 'accent-[#FACC15]' : 'accent-[#E10600]'
                      }`}
                    />
                    <span className="text-[10px] font-mono tabular-nums text-slate-300 whitespace-nowrap shrink-0">
                      {replayTimeSeconds.toFixed(1)}s/{replayDurationSeconds.toFixed(1)}s
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={onRestartReplay}
                      className="px-2 py-1 rounded-md bg-white/8 hover:bg-white/15 border border-white/12 text-[10px] font-semibold text-slate-100 flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3 shrink-0" />
                      <span>{t('race.replay_restart', 'Rever')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onRejectFromReplay}
                      className="px-2 py-1 rounded-md bg-white/5 hover:bg-red-500/20 border border-white/12 hover:border-red-400/40 text-[10px] font-semibold text-slate-300 hover:text-red-200 flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
                      title={t('horizonDisplay.reject', 'Rejeitar')}
                    >
                      <X className="w-3 h-3 shrink-0" />
                      <span>{t('horizonDisplay.reject', 'Rejeitar')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onExitReplay}
                      className={`px-2 py-1 rounded-md text-[10px] font-bold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer shadow-sm ${
                        isSuperOval
                          ? 'bg-[#FACC15] hover:bg-[#fde047] text-slate-950'
                          : 'bg-[#E10600] hover:bg-[#ff1e17] text-white'
                      }`}
                    >
                      <Trophy className="w-3 h-3 shrink-0" />
                      <span>{t('race.go_podium', 'Pódio')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
};
