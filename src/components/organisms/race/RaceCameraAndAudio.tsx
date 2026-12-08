import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { RaceTrackStyle } from '../../../types';
import { useAppStore } from '../../../store/useAppStore';
import {
  updateRaceEngineAudio,
  updateTireSquealAudio,
  playKerbImpactSound,
  stopRaceAudio,
} from '../../../utils/audioEngine';
import {
  TOTAL_LAPS,
  getCircuitConfig,
  getCircuitPosition,
  getCelebrationArenaPose,
} from './trackCircuit';
import { LiveRacerTelemetry } from './raceSimulation';
import { updateFrameVisibility } from './raceVisibility';

export type F1CameraMode = 'tcam' | 'rearwing' | 'tvpod' | 'trackside' | 'helicopter';
export type NascarCameraMode = 'packchase' | 'roof' | 'bumperpack' | 'rearbumper' | 'wallcam' | 'blimp';

export type ManualCameraMode = 'auto' | 'photofinish' | F1CameraMode | NascarCameraMode;

export type ActiveBroadcastAngle =
  | 'idle'
  | 'grid'
  | 'photofinish'
  | 'finish'
  | F1CameraMode
  | NascarCameraMode;

// Pre-allocated vectors & quaternions at module scope to prevent GC churn in 60fps loop
const _desiredCamPos = new THREE.Vector3();
const _desiredLookAt = new THREE.Vector3();
const _carWorldPos = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _toCar = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _yawQuat = new THREE.Quaternion();
const _bankPitchEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _bankPitchQuat = new THREE.Quaternion();
const _carQuat = new THREE.Quaternion();
const _carBasePos = new THREE.Vector3();

function isForwardOnboardAngle(angle: ActiveBroadcastAngle): boolean {
  return angle === 'tcam' || angle === 'roof' || angle === 'bumperpack';
}

function isRearOnboardAngle(angle: ActiveBroadcastAngle): boolean {
  return angle === 'rearwing' || angle === 'rearbumper';
}

function isChassisOnboardAngle(angle: ActiveBroadcastAngle): boolean {
  return (
    angle === 'tcam' ||
    angle === 'rearwing' ||
    angle === 'roof' ||
    angle === 'bumperpack' ||
    angle === 'rearbumper'
  );
}

function setCarLocalPoint(out: THREE.Vector3, lx: number, ly: number, lz: number) {
  out.set(lx, ly, lz).applyQuaternion(_carQuat).add(_carBasePos);
}

export const RaceCameraAndAudio = ({
  isSpinning,
  isReplayActive = false,
  expectedWinnerId,
  positionsRef,
  leaderPosRef,
  winnerPosRef,
  startPhase,
  manualCamera,
  focusedDriverId,
  onBroadcastStateChange,
  trackStyle = 'interlagos',
  simTimeRef,
  timeScaleRef,
}: {
  isSpinning: boolean;
  isReplayActive?: boolean;
  expectedWinnerId?: string;
  positionsRef: React.MutableRefObject<LiveRacerTelemetry[]>;
  leaderPosRef: React.MutableRefObject<LiveRacerTelemetry | null>;
  winnerPosRef: React.MutableRefObject<LiveRacerTelemetry | null>;
  startPhase: string;
  manualCamera: ManualCameraMode;
  focusedDriverId: string | null;
  onBroadcastStateChange: (angle: ActiveBroadcastAngle, targetDriverId: string | null) => void;
  trackStyle?: RaceTrackStyle;
  simTimeRef?: React.MutableRefObject<number>;
  timeScaleRef?: React.MutableRefObject<number>;
}) => {
  const { camera } = useThree();
  const isDaytona = trackStyle === 'daytona';
  const cfg = getCircuitConfig(trackStyle);
  const perimeter = cfg.perimeter;
  const halfW = cfg.trackHalfWidth;
  const currentCamPos = useRef(new THREE.Vector3(-4, 24, 186));
  const currentLookAt = useRef(new THREE.Vector3(25, 14.5, 154));
  const targetFov = useRef(46);

  const activeAngleRef = useRef<ActiveBroadcastAngle>('idle');
  const activeDriverIdRef = useRef<string | null>(null);
  const lastAngleSwitchTimeRef = useRef(0);
  const nextAngleCutIntervalRef = useRef(3.2);
  const lastDriverSwitchTimeRef = useRef(0);
  const nextDriverCutIntervalRef = useRef(2.4);
  const raceLaunchTimeRef = useRef<number | null>(null);
  const hasInitializedLaunchCutRef = useRef(false);
  const tracksidePosRef = useRef(new THREE.Vector3(60, 18.5, 170));
  const recentAnglesRef = useRef<ActiveBroadcastAngle[]>([]);

  useEffect(() => {
    if (!isSpinning && !isReplayActive) {
      activeAngleRef.current = 'idle';
      targetFov.current = 45;
      raceLaunchTimeRef.current = null;
      hasInitializedLaunchCutRef.current = false;
      recentAnglesRef.current = [];
      onBroadcastStateChange('idle', focusedDriverId);
    }
  }, [isSpinning, isReplayActive, focusedDriverId, onBroadcastStateChange]);

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta);
    const persCam = camera as THREE.PerspectiveCamera;
    const wallElapsed = state.clock.elapsedTime;
    const timeScale = timeScaleRef?.current ?? 1;
    const simElapsed = simTimeRef?.current ?? wallElapsed;
    const isActiveBroadcast = isSpinning || isReplayActive;

    if (!isReplayActive && startPhase === 'racing' && raceLaunchTimeRef.current === null) {
      raceLaunchTimeRef.current = simElapsed;
    } else if (startPhase !== 'racing' && !isReplayActive) {
      raceLaunchTimeRef.current = null;
    }

    const launchElapsed =
      !isReplayActive && startPhase === 'racing' && raceLaunchTimeRef.current !== null
        ? Math.max(0, simElapsed - raceLaunchTimeRef.current)
        : 0;

    if (isActiveBroadcast) {
      const validCars = (positionsRef.current || []).filter((p) => p && p.id);
      const sortedCars = [...validCars].sort((a, b) => b.totalDistance - a.totalDistance);

      // Grid / launch camera during 5-light sequence & first 2.5s of launch (unless replay or manual angle)
      if (
        !isReplayActive &&
        manualCamera === 'auto' &&
        startPhase !== 'idle' &&
        (startPhase !== 'racing' || launchElapsed < 2.5)
      ) {
        hasInitializedLaunchCutRef.current = false;
        const startPose = getCircuitPosition(0, 0, trackStyle);
        const gridCamX = startPose.x + startPose.tx * 16 - startPose.nx * (isDaytona ? 13.5 : 10.5);
        const gridCamZ = startPose.z + startPose.tz * 16 - startPose.nz * (isDaytona ? 13.5 : 10.5);
        _desiredCamPos.set(gridCamX, startPose.y + 3.2, gridCamZ);

        const lookFwd = startPhase === 'racing' ? THREE.MathUtils.lerp(-4, 16, Math.min(1, launchElapsed / 2.5)) : -6;
        _desiredLookAt.set(
          startPose.x + startPose.tx * lookFwd,
          startPose.y + 1.35 + startPose.ty * lookFwd,
          startPose.z + startPose.tz * lookFwd
        );
        targetFov.current = 36;

        if (activeAngleRef.current !== 'grid') {
          activeAngleRef.current = 'grid';
          currentCamPos.current.copy(_desiredCamPos);
          currentLookAt.current.copy(_desiredLookAt);
          onBroadcastStateChange('grid', focusedDriverId || sortedCars[0]?.id || null);
        }

        currentCamPos.current.x = THREE.MathUtils.damp(currentCamPos.current.x, _desiredCamPos.x, 5, dt);
        currentCamPos.current.y = THREE.MathUtils.damp(currentCamPos.current.y, _desiredCamPos.y, 5, dt);
        currentCamPos.current.z = THREE.MathUtils.damp(currentCamPos.current.z, _desiredCamPos.z, 5, dt);
        currentLookAt.current.x = THREE.MathUtils.damp(currentLookAt.current.x, _desiredLookAt.x, 7, dt);
        currentLookAt.current.y = THREE.MathUtils.damp(currentLookAt.current.y, _desiredLookAt.y, 7, dt);
        currentLookAt.current.z = THREE.MathUtils.damp(currentLookAt.current.z, _desiredLookAt.z, 7, dt);

        camera.position.copy(currentCamPos.current);
        camera.lookAt(currentLookAt.current);
        stopRaceAudio();
      } else {
        // Active race director, finish-line photo-finish, replay, or manual camera override
        const totalRaceDist = TOTAL_LAPS * perimeter;
        const leaderDist = sortedCars[0]?.totalDistance || 0;
        const leaderProgress = leaderDist / totalRaceDist;
        const leaderDistToFinish = totalRaceDist - leaderDist;

        // Switch to elevated Finish/Photo-Finish camera once cars clear the final corner
        const photoFinishVisibleDist = isDaytona ? 195 : 158;
        const areCarsVisibleFromLine = leaderDistToFinish <= photoFinishVisibleDist;
        const isFinalApproach =
          !isReplayActive &&
          manualCamera === 'auto' &&
          !areCarsVisibleFromLine &&
          leaderDistToFinish <= (isDaytona ? 340 : 380);

        // Live race ALWAYS transitions to Photo-Finish when cars enter the final straight,
        // even if the user had a manual camera angle active!
        const isLiveFinishLineShot = !isReplayActive && startPhase === 'racing' && areCarsVisibleFromLine;

        const defaultCategoryAction: ActiveBroadcastAngle = isDaytona ? 'packchase' : 'tvpod';

        if (!hasInitializedLaunchCutRef.current && (startPhase === 'racing' || isReplayActive)) {
          hasInitializedLaunchCutRef.current = true;
          lastAngleSwitchTimeRef.current = simElapsed;
          nextAngleCutIntervalRef.current = isDaytona ? 3.8 : 3.0;
          lastDriverSwitchTimeRef.current = simElapsed;
          nextDriverCutIntervalRef.current = 2.2;
          if (!focusedDriverId) {
            activeDriverIdRef.current =
              (isReplayActive ? expectedWinnerId : undefined) || sortedCars[0]?.id || null;
          }
          if (manualCamera === 'auto') {
            const initAngle: ActiveBroadcastAngle =
              isReplayActive && areCarsVisibleFromLine ? 'photofinish' : defaultCategoryAction;
            recentAnglesRef.current = [initAngle];
            activeAngleRef.current = initAngle;
          }
        }

        // 1. Determine Camera Angle (Category-Exclusive + Live Auto Photo-Finish Override)
        let chosenAngle: ActiveBroadcastAngle =
          activeAngleRef.current === 'idle' || activeAngleRef.current === 'grid'
            ? defaultCategoryAction
            : activeAngleRef.current;

        if (isLiveFinishLineShot) {
          chosenAngle = 'finish';
        } else if (manualCamera !== 'auto') {
          chosenAngle = manualCamera as ActiveBroadcastAngle;
        } else if (isReplayActive) {
          chosenAngle = areCarsVisibleFromLine ? 'photofinish' : defaultCategoryAction;
        } else if (isFinalApproach) {
          chosenAngle = isDaytona ? 'packchase' : 'tvpod';
        } else if (simElapsed - lastAngleSwitchTimeRef.current > nextAngleCutIntervalRef.current) {
          lastAngleSwitchTimeRef.current = simElapsed;

          const currentFocusCar =
            sortedCars.find((c) => c.id === (focusedDriverId || activeDriverIdRef.current)) || sortedCars[0];
          const focusIdx = sortedCars.findIndex((c) => c.id === currentFocusCar?.id);
          const p1p2Close =
            sortedCars.length > 1 && sortedCars[0].totalDistance - sortedCars[1].totalDistance < 26;

          let candidates: ActiveBroadcastAngle[];
          if (isDaytona) {
            // Stock Car Auto Director: ~80%+ wide overview & trackside cameras for clear pack-leader readability
            candidates = ['packchase', 'wallcam', 'blimp', 'packchase', 'wallcam', 'blimp'];
            const wasOnboard = isChassisOnboardAngle(activeAngleRef.current);
            if (!wasOnboard) {
              // Rare single onboard slot (~15-20% cut chance, never two onboard cuts in a row)
              if (focusIdx === 0 && p1p2Close) {
                candidates.push('rearbumper');
              } else if (
                currentFocusCar?.inSlipstream ||
                currentFocusCar?.battleState === 'SIDE_BY_SIDE' ||
                currentFocusCar?.battleState === 'PULL_OUT'
              ) {
                candidates.push(Math.random() < 0.5 ? 'roof' : 'bumperpack');
              } else {
                candidates.push('roof');
              }
            }
          } else {
            candidates = ['tvpod', 'trackside', 'helicopter', 'tcam'];
            if (
              currentFocusCar?.drsActive ||
              currentFocusCar?.inSlipstream ||
              currentFocusCar?.battleState === 'SIDE_BY_SIDE' ||
              currentFocusCar?.battleState === 'PULL_OUT' ||
              focusIdx > 0
            ) {
              candidates.push('tcam', 'tvpod');
            }
            if (focusIdx === 0 && p1p2Close) {
              candidates.push('rearwing');
            }
          }

          const filtered = candidates.filter(
            (m) => m !== activeAngleRef.current && !recentAnglesRef.current.slice(-1).includes(m)
          );
          const pool = filtered.length > 0 ? filtered : candidates;
          chosenAngle = pool[Math.floor(Math.random() * pool.length)];

          recentAnglesRef.current.push(chosenAngle);
          if (recentAnglesRef.current.length > 3) recentAnglesRef.current.shift();

          const isChosenOnboard = isForwardOnboardAngle(chosenAngle) || isRearOnboardAngle(chosenAngle);
          if (isDaytona) {
            nextAngleCutIntervalRef.current = isChosenOnboard
              ? 1.8 + Math.random() * 0.7
              : 3.4 + Math.random() * 1.4;
          } else {
            nextAngleCutIntervalRef.current = isChosenOnboard
              ? 2.4 + Math.random() * 1.0
              : 2.9 + Math.random() * 1.3;
          }

          if ((chosenAngle === 'trackside' || chosenAngle === 'wallcam') && currentFocusCar) {
            const aheadPose = getCircuitPosition(currentFocusCar.totalDistance + 36, 0, trackStyle);
            const side = Math.random() > 0.5 ? 1 : -1;
            const lateralOff = isDaytona ? side * (halfW + 2.6) : side * 15.5;
            const tripodY = isDaytona
              ? side > 0
                ? aheadPose.y + halfW * Math.sin(aheadPose.bankAngle) + 3.4
                : 3.1
              : aheadPose.y + 3.8 + Math.random() * 1.2;
            tracksidePosRef.current.set(
              aheadPose.x + aheadPose.nx * lateralOff * Math.cos(aheadPose.bankAngle),
              tripodY,
              aheadPose.z + aheadPose.nz * lateralOff * Math.cos(aheadPose.bankAngle)
            );
          }
        }

        // 2. Persistent Lead-Battle Director (ALWAYS runs when no specific driver is manually locked,
        //    EVEN IF the user selected a manual camera angle like T-Cam, Roof Cam, Bumper Pack, etc.!)
        if (!focusedDriverId && sortedCars.length > 0) {
          if (isReplayActive) {
            const officialWinnerCar =
              (expectedWinnerId ? sortedCars.find((c) => c.id === expectedWinnerId) : undefined) || sortedCars[0];
            if (officialWinnerCar) {
              activeDriverIdRef.current = officialWinnerCar.id;
            }
          } else if (isLiveFinishLineShot) {
            const officialWinnerCar =
              (expectedWinnerId && leaderDistToFinish <= 105
                ? sortedCars.find((c) => c.id === expectedWinnerId)
                : undefined) || sortedCars[0];
            if (officialWinnerCar) {
              activeDriverIdRef.current = officialWinnerCar.id;
            }
          } else if (startPhase === 'racing') {
            const p1 = sortedCars[0];
            const p2 = sortedCars.length > 1 ? sortedCars[1] : null;
            const p3 = sortedCars.length > 2 ? sortedCars[2] : null;
            const p1p2Gap = p2 ? p1.totalDistance - p2.totalDistance : 999;
            const p2p3Gap = p3 ? p2!.totalDistance - p3.totalDistance : 999;
            const activeLeadAttacker = sortedCars.find(
              (c, idx) => idx <= 2 && (c.battleState === 'SIDE_BY_SIDE' || c.battleState === 'PULL_OUT')
            );

            const currentlyTrackedIdx = sortedCars.findIndex((c) => c.id === activeDriverIdRef.current);
            const trackedFellOutOfTop3 = currentlyTrackedIdx === -1 || currentlyTrackedIdx > 2;
            const directorTimerElapsed =
              simElapsed - lastDriverSwitchTimeRef.current > nextDriverCutIntervalRef.current;

            if (!activeDriverIdRef.current || trackedFellOutOfTop3 || directorTimerElapsed) {
              lastDriverSwitchTimeRef.current = simElapsed;
              nextDriverCutIntervalRef.current =
                p1p2Gap < 14 || activeLeadAttacker ? 1.9 + Math.random() * 0.7 : 2.5 + Math.random() * 1.0;

              if (isRearOnboardAngle(chosenAngle) && p2 && p1p2Gap < 28) {
                // Rear cameras look backward: lock onto P1 so P2 charging in slipstream fills the view
                activeDriverIdRef.current = p1.id;
              } else if (isForwardOnboardAngle(chosenAngle) && p2 && p1p2Gap < 26) {
                // Front onboard cameras look forward: favor P2 attacking P1 so the leader is visible right ahead
                if (activeLeadAttacker && activeLeadAttacker.id !== p1.id) {
                  activeDriverIdRef.current = activeLeadAttacker.id;
                } else {
                  activeDriverIdRef.current = Math.random() < 0.72 ? p2.id : p1.id;
                }
              } else if (leaderProgress > 0.65) {
                // Final-lap battle: focus on P1/P2 duel
                if (activeLeadAttacker) {
                  activeDriverIdRef.current = activeLeadAttacker.id;
                } else if (p1p2Gap < 22 && p2) {
                  activeDriverIdRef.current = Math.random() < 0.58 ? p2.id : p1.id;
                } else {
                  activeDriverIdRef.current = p1.id;
                }
              } else if (activeLeadAttacker) {
                activeDriverIdRef.current = activeLeadAttacker.id;
              } else if (p1p2Gap < 24 && p2) {
                activeDriverIdRef.current = Math.random() < 0.55 ? p2.id : p1.id;
              } else if (p2p3Gap < 16 && p3) {
                activeDriverIdRef.current = Math.random() < 0.5 ? p3.id : p2!.id;
              } else {
                activeDriverIdRef.current = p1.id;
              }
            }
          }
        }

        const resolvedDriverId = focusedDriverId || activeDriverIdRef.current || sortedCars[0]?.id || null;
        const targetCar: LiveRacerTelemetry =
          sortedCars.find((c) => c.id === resolvedDriverId) ||
          sortedCars[0] ||
          leaderPosRef.current || {
            id: '',
            x: isDaytona ? 0 : 25,
            y: isDaytona ? 3.7 : 13.4,
            z: isDaytona ? 148 : 154,
            angle: 0,
            trackAngle: 0,
            pitchAngle: isDaytona ? 0 : 0.05,
            bankAngle: isDaytona ? 0.31 : 0,
            yawAngle: 0,
            totalDistance: 0,
            lane: 0,
            speed: 0,
            displayKmh: 0,
            gear: 1,
            rpmRatio: 0.25,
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

        // True chassis heading & exact bank/pitch quaternion matching GrandPrixRacer hierarchy
        const chaseHeading = targetCar.trackAngle + targetCar.yawAngle * 0.45;
        const dx = Math.cos(targetCar.angle);
        const dz = -Math.sin(targetCar.angle);
        const cdx = Math.cos(chaseHeading);
        const cdz = -Math.sin(chaseHeading);

        _carBasePos.set(targetCar.x, targetCar.y + 0.012, targetCar.z);
        _yawQuat.setFromAxisAngle(_upAxis, targetCar.angle);
        _bankPitchEuler.set(-(targetCar.bankAngle || 0), 0, targetCar.pitchAngle || 0, 'XYZ');
        _bankPitchQuat.setFromEuler(_bankPitchEuler);
        _carQuat.multiplyQuaternions(_yawQuat, _bankPitchQuat);

        // Re-anchor trackside / wall tripod ahead if car passed far away
        if (chosenAngle === 'trackside' || chosenAngle === 'wallcam') {
          _carWorldPos.set(targetCar.x, targetCar.y + 1, targetCar.z);
          if (tracksidePosRef.current.distanceTo(_carWorldPos) > 78) {
            const aheadPose = getCircuitPosition(targetCar.totalDistance + 36, 0, trackStyle);
            const side = Math.floor(targetCar.totalDistance / 80) % 2 === 0 ? 1 : -1;
            const lateralOff = isDaytona ? side * (halfW + 2.6) : side * 15.5;
            const tripodY = isDaytona
              ? side > 0
                ? aheadPose.y + halfW * Math.sin(aheadPose.bankAngle) + 3.4
                : 3.1
              : aheadPose.y + 4.0;
            tracksidePosRef.current.set(
              aheadPose.x + aheadPose.nx * lateralOff * Math.cos(aheadPose.bankAngle),
              tripodY,
              aheadPose.z + aheadPose.nz * lateralOff * Math.cos(aheadPose.bankAngle)
            );
          }
        }

        const isAngleCut = chosenAngle !== activeAngleRef.current;
        if (isAngleCut || resolvedDriverId !== activeDriverIdRef.current) {
          activeAngleRef.current = chosenAngle;
          activeDriverIdRef.current = resolvedDriverId;
          onBroadcastStateChange(chosenAngle, resolvedDriverId);
        }

        let dampRate = 7.5;
        let lookDamp = 12;
        const speedNorm = Math.min(1, targetCar.displayKmh / 330);
        const slopeSin = Math.sin(targetCar.pitchAngle || 0);

        switch (chosenAngle) {
          case 'photofinish':
          case 'finish': {
            const fp = getCircuitPosition(0, 0, trackStyle);
            const isPhoto = chosenAngle === 'photofinish';
            const distToLine = totalRaceDist - targetCar.totalDistance;
            const pastLine = distToLine <= 0;
            const approachNorm = THREE.MathUtils.clamp(distToLine / (isDaytona ? 195 : 158), 0, 1);

            const aheadOffset = pastLine
              ? THREE.MathUtils.lerp(isDaytona ? 23.5 : 18.0, isDaytona ? 29.0 : 23.0, THREE.MathUtils.clamp(-distToLine / 45, 0, 1))
              : isDaytona
              ? 23.5
              : 18.0;
            const lateralOffset = isDaytona ? -2.2 : -4.8;
            const camHeight = isDaytona ? 6.1 : 6.15;

            _desiredCamPos.set(
              fp.x + fp.tx * aheadOffset + fp.nx * lateralOffset,
              fp.y + camHeight,
              fp.z + fp.tz * aheadOffset + fp.nz * lateralOffset
            );

            // Frame both P1 & P2 together when racing close up the final straight
            const secondCar = sortedCars[1];
            const packWeighted =
              secondCar && Math.abs(targetCar.totalDistance - secondCar.totalDistance) < 28 && targetCar.id === sortedCars[0]?.id;
            const focusX = packWeighted ? THREE.MathUtils.lerp(targetCar.x, secondCar.x, 0.28) : targetCar.x;
            const focusY = packWeighted ? THREE.MathUtils.lerp(targetCar.y, secondCar.y, 0.28) : targetCar.y;
            const focusZ = packWeighted ? THREE.MathUtils.lerp(targetCar.z, secondCar.z, 0.28) : targetCar.z;

            const lineBias = !pastLine && distToLine < 26 ? THREE.MathUtils.clamp(1 - distToLine / 26, 0, 1) * 0.28 : 0;
            _desiredLookAt.set(
              THREE.MathUtils.lerp(focusX + (pastLine ? dx * 1.8 : 0), fp.x, lineBias),
              THREE.MathUtils.lerp(focusY + 0.85, fp.y + 0.75, lineBias),
              THREE.MathUtils.lerp(focusZ + (pastLine ? dz * 1.8 : 0), fp.z, lineBias)
            );

            const baseNearFov = isPhoto ? 33 : 35;
            const teleFov = isPhoto ? 20.5 : 22.0;
            targetFov.current = pastLine
              ? baseNearFov + 1.5
              : THREE.MathUtils.lerp(baseNearFov, teleFov, Math.pow(approachNorm, 0.72));
            dampRate = 12;
            lookDamp = 18;
            break;
          }

          // =================== MONOPOSTO (CIRCUITO MISTO) CAMERAS ===================
          case 'tcam': {
            // Overhead roll-hoop T-Cam mounted cleanly above the 0.81m Monoposto airbox looking over Halo & nose
            setCarLocalPoint(_desiredCamPos, -0.14, 1.24, 0);
            setCarLocalPoint(_desiredLookAt, 26, 0.72, 0);
            targetFov.current = 62 + speedNorm * 7 + (targetCar.drsActive ? 2.5 : 0);
            break;
          }
          case 'rearwing': {
            // Rear Wing rearward camera cleared 0.39m behind the -1.86m Monoposto rear wing
            setCarLocalPoint(_desiredCamPos, -2.25, 1.08, 0);
            setCarLocalPoint(_desiredLookAt, -28, 0.85, 0);
            targetFov.current = 58 + speedNorm * 4;
            break;
          }
          case 'tvpod': {
            // Dynamic Broadcast Chase Pod with speed-linked FOV & slope compensation
            _desiredCamPos.set(
              targetCar.x - 9.2 * cdx + 2.3 * cdz,
              targetCar.y + 2.95 - slopeSin * 6.5,
              targetCar.z - 9.2 * cdz - 2.3 * cdx
            );
            _desiredLookAt.set(
              targetCar.x + 14 * cdx,
              targetCar.y + 1.0 + slopeSin * 14,
              targetCar.z + 14 * cdz
            );
            targetFov.current = 48 + speedNorm * 10 + (targetCar.drsActive ? 3 : 0);
            dampRate = 10;
            lookDamp = 15;
            break;
          }
          case 'trackside': {
            _desiredCamPos.copy(tracksidePosRef.current);
            _desiredLookAt.set(targetCar.x + dx * 4, targetCar.y + 0.9, targetCar.z + dz * 4);
            targetFov.current = 32;
            dampRate = 40;
            lookDamp = 16;
            break;
          }
          case 'helicopter': {
            const orbit = simElapsed * 0.38;
            _desiredCamPos.set(
              targetCar.x + Math.sin(orbit) * 24,
              targetCar.y + 22 + Math.sin(orbit * 0.6) * 2.5,
              targetCar.z + Math.cos(orbit) * 24
            );
            _desiredLookAt.set(targetCar.x + 5 * cdx, targetCar.y + 0.8, targetCar.z + 5 * cdz);
            targetFov.current = 37;
            dampRate = 5;
            break;
          }

          // =================== STOCK CAR (SUPER OVAL) CAMERAS ===================
          case 'packchase': {
            // Wide elevated external chase framing the lead battle & pack clearly
            const secondCar = sortedCars[1];
            const packWeighted =
              secondCar && Math.abs(targetCar.totalDistance - secondCar.totalDistance) < 30;
            const focusX = packWeighted ? THREE.MathUtils.lerp(targetCar.x, secondCar.x, 0.35) : targetCar.x;
            const focusY = packWeighted ? THREE.MathUtils.lerp(targetCar.y, secondCar.y, 0.35) : targetCar.y;
            const focusZ = packWeighted ? THREE.MathUtils.lerp(targetCar.z, secondCar.z, 0.35) : targetCar.z;

            _desiredCamPos.set(
              focusX - 12.5 * cdx + 2.8 * cdz,
              focusY + 4.7 - slopeSin * 6.5,
              focusZ - 12.5 * cdz - 2.8 * cdx
            );
            _desiredLookAt.set(
              focusX + 18 * cdx,
              focusY + 1.1 + slopeSin * 16,
              focusZ + 18 * cdz
            );
            targetFov.current = 46 + speedNorm * 7 + (targetCar.inSlipstream ? 2 : 0);
            dampRate = 8.5;
            lookDamp = 14;
            break;
          }
          case 'roof': {
            // Stock Car Roof Cam mounted cleanly above the 0.96m fastback roof on 31° banking
            setCarLocalPoint(_desiredCamPos, -0.12, 1.38, 0);
            setCarLocalPoint(_desiredLookAt, 28, 0.88, 0);
            targetFov.current = 61 + speedNorm * 7 + (targetCar.inSlipstream ? 2.5 : 0);
            break;
          }
          case 'bumperpack': {
            // Low Front Bumper Pack Cam cleared 0.31m ahead of the +1.91m Stock Car front splitter
            setCarLocalPoint(_desiredCamPos, 2.22, 0.54, 0);
            setCarLocalPoint(_desiredLookAt, 28, 0.58, 0);
            targetFov.current = 66 + speedNorm * 8 + (targetCar.inSlipstream ? 3 : 0);
            break;
          }
          case 'rearbumper': {
            // Low Rear Bumper Cam cleared 0.36m behind the -1.86m Stock Car rear spoiler
            setCarLocalPoint(_desiredCamPos, -2.22, 1.02, 0);
            setCarLocalPoint(_desiredLookAt, -28, 0.84, 0);
            targetFov.current = 59 + speedNorm * 4;
            break;
          }
          case 'wallcam': {
            // Turn / SAFER Wall broadcast cam with wider framing for multi-car oval passes
            _desiredCamPos.copy(tracksidePosRef.current);
            _desiredLookAt.set(targetCar.x + dx * 4.5, targetCar.y + 0.9, targetCar.z + dz * 4.5);
            targetFov.current = 35;
            dampRate = 40;
            lookDamp = 16;
            break;
          }
          case 'blimp':
          default: {
            // Panoramic Airship aerial view framing P1/P2 duel cleanly from above
            const secondCar = sortedCars[1];
            const packWeighted =
              secondCar && Math.abs(targetCar.totalDistance - secondCar.totalDistance) < 32;
            const focusX = packWeighted ? THREE.MathUtils.lerp(targetCar.x, secondCar.x, 0.35) : targetCar.x;
            const focusY = packWeighted ? THREE.MathUtils.lerp(targetCar.y, secondCar.y, 0.35) : targetCar.y;
            const focusZ = packWeighted ? THREE.MathUtils.lerp(targetCar.z, secondCar.z, 0.35) : targetCar.z;

            const orbit = simElapsed * 0.22;
            _desiredCamPos.set(
              focusX + Math.sin(orbit) * 34,
              focusY + 26 + Math.sin(orbit * 0.5) * 2.5,
              focusZ + Math.cos(orbit) * 34
            );
            _desiredLookAt.set(focusX + 8 * cdx, focusY + 0.9, focusZ + 8 * cdz);
            targetFov.current = 42;
            dampRate = 5;
            break;
          }
        }

        const rigidOnboard = isChassisOnboardAngle(chosenAngle);
        if (
          rigidOnboard ||
          isAngleCut ||
          currentCamPos.current.distanceTo(_desiredCamPos) > 45 ||
          (timeScale === 0 && currentCamPos.current.distanceTo(_desiredCamPos) > 0.6)
        ) {
          currentCamPos.current.copy(_desiredCamPos);
          currentLookAt.current.copy(_desiredLookAt);
          if (isAngleCut && persCam.fov !== undefined) {
            persCam.fov = targetFov.current;
            persCam.updateProjectionMatrix();
          }
        } else {
          currentCamPos.current.x = THREE.MathUtils.damp(currentCamPos.current.x, _desiredCamPos.x, dampRate, dt);
          currentCamPos.current.y = THREE.MathUtils.damp(currentCamPos.current.y, _desiredCamPos.y, dampRate, dt);
          currentCamPos.current.z = THREE.MathUtils.damp(currentCamPos.current.z, _desiredCamPos.z, dampRate, dt);

          currentLookAt.current.x = THREE.MathUtils.damp(currentLookAt.current.x, _desiredLookAt.x, lookDamp, dt);
          currentLookAt.current.y = THREE.MathUtils.damp(currentLookAt.current.y, _desiredLookAt.y, lookDamp, dt);
          currentLookAt.current.z = THREE.MathUtils.damp(currentLookAt.current.z, _desiredLookAt.z, lookDamp, dt);
        }

        camera.position.copy(currentCamPos.current);
        camera.lookAt(currentLookAt.current);

        // Real-time Monoposto/Stock Car audio telemetry scaled by slow-motion / pause
        const appState = useAppStore.getState();
        const masterVol = appState.soundEnabled ? appState.masterVolume / 100 : 0;
        if (masterVol > 0 && timeScale > 0 && (startPhase === 'racing' || isReplayActive)) {
          _carWorldPos.set(targetCar.x, targetCar.y + 1.0, targetCar.z);
          const distToCam = camera.position.distanceTo(_carWorldPos);
          const pitchScaledKmh = targetCar.displayKmh * (0.64 + 0.36 * timeScale);

          // Zero-GC Pack Roar ("pelotao") & 3D Stereo Pan calculation
          let packWeight = 0;
          for (let i = 0; i < validCars.length; i++) {
            const c = validCars[i];
            if (!c || c.id === targetCar.id) continue;
            const ddx = c.x - targetCar.x;
            const ddz = c.z - targetCar.z;
            const dSq = ddx * ddx + ddz * ddz;
            if (dSq < 1764) {
              packWeight += 1 - Math.sqrt(dSq) / 42;
            }
          }
          const packDensity = Math.min(1, packWeight / 2.4);

          _camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
          _toCar.subVectors(_carWorldPos, camera.position);
          const stereoPan = THREE.MathUtils.clamp(
            _toCar.dot(_camRight) / Math.max(9, distToCam),
            -0.85,
            0.85
          );

          updateRaceEngineAudio({
            speedKmh: pitchScaledKmh,
            distToCam,
            cameraMode: chosenAngle,
            deltaTime: dt,
            masterVolume: isReplayActive ? masterVol * 0.72 : masterVol,
            isRacing: true,
            trackStyle,
            gear: targetCar.gear,
            rpmRatio: targetCar.rpmRatio,
            isBraking: targetCar.braking,
            drsActive: targetCar.drsActive,
            inSlipstream: targetCar.inSlipstream,
            longAccel: targetCar.longAccel,
            packDensity,
            stereoPan,
            timeScale,
          });

          const corneringLoad = Math.min(
            1,
            Math.max(Math.abs(targetCar.latAccel) * 0.85, targetCar.brakeIntensity * 0.72)
          );
          updateTireSquealAudio(corneringLoad, pitchScaledKmh, isReplayActive ? masterVol * 0.65 : masterVol);

          if (targetCar.onKerb && targetCar.displayKmh > 80 && !isReplayActive) {
            playKerbImpactSound(masterVol);
          }
        } else {
          stopRaceAudio();
        }
      }
    } else {
      stopRaceAudio();
      // Idle orbit over Start Grid or Post-Race Winner celebration
      const celebrateTarget =
        winnerPosRef.current && winnerPosRef.current.totalDistance > 0
          ? winnerPosRef.current
          : leaderPosRef.current && leaderPosRef.current.totalDistance > 0
          ? leaderPosRef.current
          : null;

      if (expectedWinnerId && celebrateTarget) {
        const arena = getCelebrationArenaPose(trackStyle);
        const sweep = Math.sin(wallElapsed * 0.34) * 0.98;
        _desiredCamPos.set(
          arena.x + Math.sin(sweep) * 17.5,
          arena.y + 3.0 + Math.sin(wallElapsed * 0.48) * 0.35,
          arena.z - Math.cos(sweep) * 16.5
        );
        _desiredLookAt.set(arena.x, arena.y + 0.95, arena.z + 1.5);
        targetFov.current = 54;
      } else {
        const gridFocus = getCircuitPosition(-14, 0, trackStyle);
        const orbit = wallElapsed * 0.14;
        _desiredCamPos.set(
          gridFocus.x + Math.sin(orbit) * 38,
          gridFocus.y + 15 + Math.sin(orbit * 0.7) * 2.5,
          gridFocus.z + Math.cos(orbit) * 38
        );
        _desiredLookAt.set(gridFocus.x + 8, gridFocus.y + 1.5, gridFocus.z);
      }

      currentCamPos.current.x = THREE.MathUtils.damp(currentCamPos.current.x, _desiredCamPos.x, 3.5, dt);
      currentCamPos.current.y = THREE.MathUtils.damp(currentCamPos.current.y, _desiredCamPos.y, 3.5, dt);
      currentCamPos.current.z = THREE.MathUtils.damp(currentCamPos.current.z, _desiredCamPos.z, 3.5, dt);
      currentLookAt.current.x = THREE.MathUtils.damp(currentLookAt.current.x, _desiredLookAt.x, 4.5, dt);
      currentLookAt.current.y = THREE.MathUtils.damp(currentLookAt.current.y, _desiredLookAt.y, 4.5, dt);
      currentLookAt.current.z = THREE.MathUtils.damp(currentLookAt.current.z, _desiredLookAt.z, 4.5, dt);

      camera.position.copy(currentCamPos.current);
      camera.lookAt(currentLookAt.current);
    }

    if (persCam.fov !== undefined && Math.abs(persCam.fov - targetFov.current) > 0.08) {
      persCam.fov = THREE.MathUtils.damp(persCam.fov, targetFov.current, 6, dt);
      persCam.updateProjectionMatrix();
    }

    updateFrameVisibility(camera, currentLookAt.current);
  });

  return null;
};
