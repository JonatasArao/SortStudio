import { filterResultsByScope } from "../utils/seasonUtils";
import { calculateWeights } from "../utils/weightUtils";
import { useCallback } from 'react';
import { useAppStore } from '../store/useAppStore';
import { Result } from '../types';
import { getSecureRandom, secureShuffle } from '../utils/cryptoRandom';
import { getSpinTimeRanges } from '../utils/spinUtils';
import { getAudioCtx, playTickSound, playWinSound, playFailureSound, stopWinSound, stopRaceAudio } from '../utils/audioEngine';
import { useWheelData } from './useWheelData';
import { generateAuthenticRaceSimulation } from '../components/organisms/race/raceSimulation';
import {
  FULL_CIRCLE_DEG,
  WHEEL_TOP_OFFSET_DEG,
  SLICE_RANDOM_OFFSET_MULTIPLIER,
  SLICE_RANDOM_OFFSET_SUBTRACTOR,
  MIN_EXTRA_SPINS,
  TICK_BASE_DELAY_MS,
  TICK_DELAY_MULTIPLIER,
  SPIN_COMPLETION_SOUND_THRESHOLD_MS,
  RACE_START_DELAY_MS
} from '../constants';

export const playRaceDefinedAudio = () => {
  const state = useAppStore.getState();
  if (!state.soundEnabled || state.masterVolume <= 0) return;

  const actualVolume = state.masterVolume / 100;
  const selectedCustomTick = state.customTickAudios.find((a) => a.id === state.tickSoundType);

  if (selectedCustomTick && selectedCustomTick.audioObj) {
    const audioObj = selectedCustomTick.audioObj;
    const customVol = selectedCustomTick.volume !== undefined ? selectedCustomTick.volume / 100 : 1;
    audioObj.volume = actualVolume * customVol;
    audioObj.loop = true;
    if (typeof selectedCustomTick.startTime === 'number') {
      audioObj.startTime = selectedCustomTick.startTime;
    }
    if (typeof selectedCustomTick.endTime === 'number') {
      audioObj.endTime = selectedCustomTick.endTime;
    }
    if (audioObj instanceof HTMLAudioElement) {
      audioObj.currentTime = selectedCustomTick.startTime || 0;
    }
    const playResult = audioObj.play();
    if (playResult && typeof playResult.catch === 'function') {
      playResult.catch(() => {});
    }
    state.setContinuousAudioRef(audioObj);
  } else {
    let delay = TICK_BASE_DELAY_MS;
    let currentTime = 0;
    let actualSpinTime = state.spinTime;
    const isTiebreakerRound = Boolean(state.activeSeasonTiebreaker);
    const isFinalRound = !isTiebreakerRound && state.eliminationMode && state.items.filter(i => i.enabled && !i.isEliminated).length === 2;
    const isElimFast = !isTiebreakerRound && !isFinalRound && state.eliminationMode;
    const spinRangeAudio = getSpinTimeRanges(state.wheelType, isElimFast);
    actualSpinTime = isElimFast 
      ? (state.autoEliminationSpeed === 'turbo' 
          ? Math.max(1, state.eliminationSpinTime * 0.6) 
          : state.eliminationSpinTime) 
      : state.spinTime;
    actualSpinTime = Math.max(spinRangeAudio.min, Math.min(spinRangeAudio.max, actualSpinTime));
    const spinDurationMs = actualSpinTime * 1000;

    const playNextTickTimer = () => {
      const liveState = useAppStore.getState();
      if (!liveState.isSpinning) return;
      const liveVolume = liveState.soundEnabled ? liveState.masterVolume / 100 : 0;
      if (liveVolume > 0) {
        playTickSound(0.5, liveState.tickSoundType, selectedCustomTick?.audioObj || null, liveVolume);
      }

      const progress = currentTime / spinDurationMs;
      delay = TICK_BASE_DELAY_MS + Math.pow(progress, 3) * TICK_DELAY_MULTIPLIER;
      currentTime += delay;
      const timeout = setTimeout(playNextTickTimer, delay);
      useAppStore.getState().setTickTimeoutsRef(prev => [...prev, timeout]);
    };
    playNextTickTimer();
  }
};

export const useWheelActions = () => {

  const { slices } = useWheelData();

  const clearTimeouts = () => {
    const state = useAppStore.getState();
    if (state.spinTimeoutRef) clearTimeout(state.spinTimeoutRef);
    state.tickTimeoutsRef.forEach(clearTimeout);
    state.setSpinTimeoutRef(null);
    state.setTickTimeoutsRef([]);
  };

  const stopContinuousAudio = () => {
    stopRaceAudio();
    const state = useAppStore.getState();
    const { continuousAudioRef } = state;
    if (continuousAudioRef) {
      continuousAudioRef.pause();
      continuousAudioRef.currentTime = 0;
      state.setContinuousAudioRef(null);
    }
  };

  const handleAddEmptyItem = () => {
    const { isSpinning, setItems } = useAppStore.getState();
    if (!isSpinning) {
      setItems((prev) => [
        ...prev,
        { id: crypto.randomUUID(), text: "", weight: 1, enabled: true },
      ]);
    }
  };

  const handleUpdateItem = (id: string, updates: any) => {
    useAppStore.getState().setItems((prev: any[]) =>
      prev.map((item) => (item.id === id ? { ...item, ...updates } : item))
    );
  };

  const handleRemoveItem = (id: string) => {
    const { isSpinning, setItems } = useAppStore.getState();
    if (!isSpinning) setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleMoveItem = (id: string, dir: "up" | "down") => {
    const { isSpinning, setItems } = useAppStore.getState();
    if (isSpinning) return;
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.id === id);
      if (idx < 0) return prev;
      if (dir === "up" && idx > 0) {
        const newItems = [...prev];
        [newItems[idx - 1], newItems[idx]] = [newItems[idx], newItems[idx - 1]];
        return newItems;
      }
      if (dir === "down" && idx < prev.length - 1) {
        const newItems = [...prev];
        [newItems[idx + 1], newItems[idx]] = [newItems[idx], newItems[idx + 1]];
        return newItems;
      }
      return prev;
    });
  };

  const handleShuffle = () => {
    const { isSpinning, setItems } = useAppStore.getState();
    if (!isSpinning) setItems((prev) => secureShuffle(prev));
  };

  const handleToggleSelectAll = () => {
    const { isSpinning, items, setItems } = useAppStore.getState();
    if (isSpinning || items.length === 0) return;
    const allSelected = items.every((i) => i.enabled !== false);
    setItems((prev) => prev.map((item) => ({ ...item, enabled: !allSelected })));
  };

  const handleAddColor = () => {
    const { newColor, setColors } = useAppStore.getState();
    setColors((prev) => [...prev, newColor]);
  };

  const handleRemoveColor = (indexToRemove: number) => {
    useAppStore.getState().setColors((prev) => {
      if (prev.length <= 2) return prev;
      return prev.filter((_, idx) => idx !== indexToRemove);
    });
  };

  const spinWheel = useCallback((fastSpin: boolean = false, ignoreWeights: boolean = false, forcedWinnerId?: string) => {
    const state = useAppStore.getState();
    const isTiebreakerRound = Boolean(state.activeSeasonTiebreaker && state.activeSeasonTiebreaker.contenders.length >= 2);
    const effectiveEliminationMode = isTiebreakerRound ? false : state.eliminationMode;
    const effectiveIgnoreWeights = isTiebreakerRound ? true : ignoreWeights;
    const currentItems = isTiebreakerRound ? state.activeSeasonTiebreaker!.contenders : state.items;
    const scopedResults = filterResultsByScope(state.results, state.seasons, state.balanceScope);
    const currentValidItems = currentItems.filter((i) => i.enabled && i.text.trim() !== "");
    
    if (state.isSpinning || currentValidItems.length < 2) return;
    const ctx = getAudioCtx();
    if (ctx && ctx.state === "suspended") ctx.resume();

    // Se estiver no início da batalha de eliminação, captura a seleção de participantes ativos do início
    if (effectiveEliminationMode && (state.eliminationRound === 1 || state.eliminatedHistory.length === 0 || state.initialEliminationParticipantIds.length < 2)) {
      state.setInitialEliminationParticipantIds(currentValidItems.map(i => i.id));
    }

    state.setWinSoundPlayedInRace(false);
    state.setIsRaceReplayActive(false);
    state.setPendingRaceDraw(null);
    state.setIsSpinning(true);
    if (!state.autoContinueElimination || !effectiveEliminationMode) {
      state.setWinner(null);
    }
    clearTimeouts();

    let itemsWithFinalWeights = currentValidItems.map(i => ({ ...i, weight: effectiveIgnoreWeights ? 1 : (i.weight !== undefined ? i.weight : 1) }));
    if (!effectiveIgnoreWeights) {
      itemsWithFinalWeights = calculateWeights(
        currentValidItems,
        scopedResults,
        state.pitySystemEnabled,
        state.balanceWeightsByWins,
        state.balanceWeightsMode,
        state.ignoreNewItemWeight,
        state.newItemWeightMode,
        state.antiRepetitionEnabled,
        state.antiRepetitionCount,
        effectiveEliminationMode,
        state.wheelType,
        true, // applyPityAndBalance is always true during actual spin
        state.balanceDirection
      );
    }

    let recentWinnersSlice: Result[] = [];
    if (!isTiebreakerRound && state.antiRepetitionEnabled && !effectiveEliminationMode && currentValidItems.length > 2) {
      const numRecentToCheck = Math.min(state.antiRepetitionCount, Math.max(1, currentValidItems.length - 2));
      recentWinnersSlice = scopedResults.slice(0, numRecentToCheck);
    }

    const isAntiRepetitionExcluded = (item: any) => {
      if (recentWinnersSlice.length === 0) return false;
      const itemText = (item.text || '').trim().toLowerCase();
      return recentWinnersSlice.some(
        (r) => r.id === item.id || r.text.trim().toLowerCase() === itemText
      );
    };

    const eligibleItems = itemsWithFinalWeights.filter(i => !isAntiRepetitionExcluded(i));
    const candidateItems = eligibleItems.length > 0 ? eligibleItems : itemsWithFinalWeights;

    let totalWeight = candidateItems.reduce(
      (acc, item) => acc + (item.weight > 0 ? item.weight : 0),
      0,
    );
    if (totalWeight <= 0) totalWeight = candidateItems.length;

    const pickWinnerIndex = () => {
      let randomWeight = getSecureRandom() * totalWeight;
      let currentWeight = 0;
      for (let i = 0; i < candidateItems.length; i++) {
        const w = candidateItems[i].weight > 0 ? candidateItems[i].weight : 1;
        currentWeight += w;
        if (randomWeight <= currentWeight && w > 0) {
          const originalIdx = currentValidItems.findIndex(item => item.id === candidateItems[i].id);
          return originalIdx !== -1 ? originalIdx : 0;
        }
      }
      const firstValidCandidate = candidateItems.find(i => i.weight > 0) || candidateItems[0];
      const fallbackIdx = currentValidItems.findIndex(i => i.id === firstValidCandidate?.id);
      return fallbackIdx !== -1 ? fallbackIdx : 0;
    };

    let winIndex = 0;
    if (forcedWinnerId) {
      const idx = currentValidItems.findIndex(i => i.id === forcedWinnerId);
      if (idx !== -1) {
        winIndex = idx;
      }
    } else {
      winIndex = pickWinnerIndex();

    }

    const winnerId = currentValidItems[winIndex].id;
    const winSlice = slices.find(s => s.item.id === winnerId);
    if (!winSlice) {
      state.setIsSpinning(false);
      state.setExpectedWinnerId(undefined);
      return;
    }

    state.setExpectedWinnerId(winnerId);

    const isFinalRound = effectiveEliminationMode && currentValidItems.length === 2;
    let actualSpinTime = isFinalRound 
      ? state.spinTime 
      : (effectiveEliminationMode 
          ? (state.autoEliminationSpeed === 'turbo' 
              ? Math.max(1, state.eliminationSpinTime * 0.6) 
              : state.eliminationSpinTime) 
          : state.spinTime);

    const spinRange = getSpinTimeRanges(state.wheelType, !isFinalRound && state.eliminationMode);
    actualSpinTime = Math.max(spinRange.min, Math.min(spinRange.max, actualSpinTime));

    const isMysteryBox = state.wheelType === 'mystery_box';
    const isInstantSpin = isMysteryBox && fastSpin;
    let spinDurationMs = isInstantSpin ? 50 : actualSpinTime * 1000;

    // If it's a 3D race, run a 100% forward solid-body physics race and let the simulation clock complete after the finish-line hold
    let pendingRaceMetadata: {
      winIndex: number;
      currentValidItems: typeof currentValidItems;
      winnerCrossTime: number;
      lastCrossTime: number;
    } | null = null;
    if (state.wheelType === 'race') {
      const simResult = generateAuthenticRaceSimulation(slices, actualSpinTime, winnerId, state.raceTrackStyle);
      state.setRacePodium(simResult.podium);
      state.setRaceSimulationCars(simResult.cars);
      if (!isInstantSpin) {
        spinDurationMs = RACE_START_DELAY_MS + Math.round(simResult.lastCrossTime * 1000) + 900;
        pendingRaceMetadata = {
          winIndex,
          currentValidItems,
          winnerCrossTime: simResult.winnerCrossTime,
          lastCrossTime: simResult.lastCrossTime,
        };
      }
    }

    let penaltyDurationMs = 5000;
    if (state.wheelType === 'penalty_shootout') {
      const expectedWinnerItem = currentValidItems[winIndex];

      const otherItems = currentValidItems.filter(item => item.id !== winnerId);
      const shuffledOthers = [...otherItems].sort(() => getSecureRandom() - 0.5);

      const sequence = [...shuffledOthers, expectedWinnerItem];

      state.setPenaltySequence(sequence);

      const KICK_DURATION = 1550;
      const activeKicksCount = sequence.length;
      penaltyDurationMs = activeKicksCount * KICK_DURATION;
    }

    const randomOffset = state.wheelType === 'horizon' 
      ? 0 
      : getSecureRandom() * (winSlice.angle * SLICE_RANDOM_OFFSET_MULTIPLIER) - winSlice.angle * SLICE_RANDOM_OFFSET_SUBTRACTOR;
    const sliceCenter = winSlice.startAngle + winSlice.angle / 2;
    const targetAngle = FULL_CIRCLE_DEG + WHEEL_TOP_OFFSET_DEG - sliceCenter + randomOffset;

    if (state.wheelType === 'penalty_shootout' && !isInstantSpin) {
      spinDurationMs = penaltyDurationMs;
    }
    // adding a highly random range of extra rotations to add more chaos to the wheel
    const randomExtraRotations = Math.floor(getSecureRandom() * 15) + 6;
    const extraSpins = isMysteryBox ? 0 : FULL_CIRCLE_DEG * (Math.max(MIN_EXTRA_SPINS, Math.floor(actualSpinTime)) + randomExtraRotations);
    
    // Add micro variations to the target angle to jitter the final resting place
    const finalTargetAngle = targetAngle + (getSecureRandom() * 4 - 2); 
    
    // make base current rotation entirely detached from any predictable cadence by picking current base safely
    const currentBase = state.rotation;
    const currentModulo = currentBase % FULL_CIRCLE_DEG;
    const newRotation = currentBase - currentModulo + extraSpins + finalTargetAngle;

    state.setRotation(newRotation);

    const actualVolume = state.soundEnabled ? state.masterVolume / 100 : 0;
    const selectedCustomTick = state.customTickAudios.find((a) => a.id === state.tickSoundType);

    if (!isInstantSpin && state.wheelType !== 'race') {
      if (selectedCustomTick && selectedCustomTick.audioObj) {
        if (actualVolume > 0) {
          selectedCustomTick.audioObj.volume = actualVolume;
          selectedCustomTick.audioObj.loop = true;
          if (typeof selectedCustomTick.startTime === 'number') {
            selectedCustomTick.audioObj.startTime = selectedCustomTick.startTime;
          }
          if (typeof selectedCustomTick.endTime === 'number') {
            selectedCustomTick.audioObj.endTime = selectedCustomTick.endTime;
          }
          
          if (state.continuousAudioRef !== selectedCustomTick.audioObj || selectedCustomTick.audioObj.paused) {
            if (selectedCustomTick.audioObj instanceof HTMLAudioElement) {
              selectedCustomTick.audioObj.currentTime = selectedCustomTick.startTime || 0;
            }
            selectedCustomTick.audioObj.play();
          }
          state.setContinuousAudioRef(selectedCustomTick.audioObj);
        }
      } else {
        let delay = TICK_BASE_DELAY_MS;
        let currentTime = 0;

        const playNextTickTimer = () => {
          if (currentTime >= spinDurationMs - SPIN_COMPLETION_SOUND_THRESHOLD_MS) return;
          const liveState = useAppStore.getState();
          const liveVolume = liveState.soundEnabled ? liveState.masterVolume / 100 : 0;
          if (liveVolume > 0) {
            playTickSound(0.5, liveState.tickSoundType, selectedCustomTick?.audioObj || null, liveVolume);
          }

          const progress = currentTime / spinDurationMs;
          delay = TICK_BASE_DELAY_MS + Math.pow(progress, 3) * TICK_DELAY_MULTIPLIER;
          currentTime += delay;
          const timeout = setTimeout(playNextTickTimer, delay);
          
          useAppStore.getState().setTickTimeoutsRef(prev => [...prev, timeout]);
        };
        playNextTickTimer();
      }
    }

    if (pendingRaceMetadata) {
      state.setPendingRaceDraw(pendingRaceMetadata);
      state.setSpinTimeoutRef(null);
      return;
    }

    const newSpinTimeout = setTimeout(() => {
      const currentState = useAppStore.getState();
      currentState.setIsSpinning(false);

      const winningItem = currentValidItems[winIndex];
      const isActiveTiebreaker = Boolean(currentState.activeSeasonTiebreaker);
      const isElimActive = !isActiveTiebreaker && currentState.eliminationMode;
      const isFinalRound = isElimActive && currentValidItems.length === 2;

      if (!isElimActive || isFinalRound) {
        stopContinuousAudio();
      }

      const drawId = crypto.randomUUID();
      const type = isActiveTiebreaker
        ? 'grand_winner'
        : isFinalRound
        ? 'grand_winner'
        : isElimActive
        ? 'eliminated'
        : 'winner';

      if (isActiveTiebreaker) {
        currentState.setWinner({ ...winningItem, isEliminated: false, type: 'grand_winner', drawId });
      } else if (isElimActive && !isFinalRound) {
        const round = currentState.eliminationRound;
        currentState.setWinner({ ...winningItem, isEliminated: true, type: 'eliminated' });
        const isAuto = currentState.isAutoEliminating || currentState.autoContinueElimination;
        if (!isAuto) {
          currentState.setEliminationOverlayItem({ ...winningItem, round });
        } else {
          currentState.setEliminationOverlayItem(null);
        }
        currentState.setEliminatedHistory(prev => [
          {
            id: crypto.randomUUID(),
            itemId: winningItem.id,
            text: winningItem.text,
            color: winningItem.color,
            round,
            eliminatedAt: Date.now(),
            rank: currentValidItems.length,
          },
          ...prev,
        ]);
        currentState.setEliminationRound(r => r + 1);
      } else if (isFinalRound) {
        const round = currentState.eliminationRound;
        currentState.setWinner({ ...winningItem, isEliminated: false, type: 'grand_winner', drawId });
        currentState.setEliminationOverlayItem(null);
        currentState.setIsAutoEliminating(false);
        const otherItem = currentValidItems.find(i => i.id !== winningItem.id);
        if (otherItem) {
           currentState.setItems(prev => prev.map(i => i.id === otherItem.id ? { ...i, enabled: false } : i));
           currentState.setEliminatedHistory(prev => [
             {
               id: crypto.randomUUID(),
               itemId: otherItem.id,
               text: otherItem.text,
               color: otherItem.color,
               round,
               eliminatedAt: Date.now(),
               rank: 2,
             },
             ...prev,
           ]);
        }
      } else {
        currentState.setWinner({ ...winningItem, type: 'winner', drawId });
      }
      
      if (!isActiveTiebreaker && type !== 'eliminated') {
        currentState.setResults((prev) => [
          { ...winningItem, drawId, type, timestamp: Date.now() },
          ...prev,
        ]);
      }

      const finalState = useAppStore.getState();
      const finalVolume = finalState.soundEnabled ? finalState.masterVolume / 100 : 0;
      if (finalVolume > 0) {
        if (finalState.wheelType === 'race' && finalState.winSoundPlayedInRace) {
          // Already played win sound when the first car crossed the finish line
        } else if (isElimActive && !isFinalRound) {
          const genericCustomFail = finalState.customWinAudios.find(a => a.id === finalState.eliminationSoundType) || null;
          playFailureSound(finalVolume, finalState.eliminationSoundType, genericCustomFail);
        } else {
          const customSound = winningItem.sound;
          if (customSound && customSound !== "") {
            const foundCustomAudio =
              finalState.customWinAudios.find((a) => a.id === customSound) || null;
            playWinSound(0.6, customSound, foundCustomAudio, finalVolume);
          } else {
            const genericCustomWin = finalState.customWinAudios.find(a => a.id === finalState.winSoundType) || null;
            playWinSound(0.6, finalState.winSoundType, genericCustomWin, finalVolume);
          }
        }
      }
    }, spinDurationMs);

    state.setSpinTimeoutRef(newSpinTimeout);
  }, [slices]);

  const completeRaceDraw = useCallback((enableAutoReplay: boolean = false) => {
    const currentState = useAppStore.getState();
    const pending = currentState.pendingRaceDraw;
    if (!pending) return;

    const { winIndex, currentValidItems } = pending;
    const winningItem = currentValidItems[winIndex];
    currentState.setPendingRaceDraw(null);
    currentState.setIsSpinning(false);

    if (!winningItem) return;

    const isActiveTiebreaker = Boolean(currentState.activeSeasonTiebreaker);
    const isElimActive = !isActiveTiebreaker && currentState.eliminationMode;
    const isFinalRound = isElimActive && currentValidItems.length === 2;
    if (!isElimActive || isFinalRound) {
      stopContinuousAudio();
    }

    const drawId = crypto.randomUUID();
    const type = isActiveTiebreaker
      ? 'grand_winner'
      : isFinalRound
      ? 'grand_winner'
      : isElimActive
      ? 'eliminated'
      : 'winner';

    if (isActiveTiebreaker) {
      currentState.setWinner({ ...winningItem, isEliminated: false, type: 'grand_winner', drawId });
    } else if (isElimActive && !isFinalRound) {
      const round = currentState.eliminationRound;
      currentState.setWinner({ ...winningItem, isEliminated: true, type: 'eliminated' });
      const isAuto = currentState.isAutoEliminating || currentState.autoContinueElimination;
      if (!isAuto) {
        currentState.setEliminationOverlayItem({ ...winningItem, round });
      } else {
        currentState.setEliminationOverlayItem(null);
      }
      currentState.setEliminatedHistory(prev => [
        {
          id: crypto.randomUUID(),
          itemId: winningItem.id,
          text: winningItem.text,
          color: winningItem.color,
          round,
          eliminatedAt: Date.now(),
          rank: currentValidItems.length,
        },
        ...prev,
      ]);
      currentState.setEliminationRound(r => r + 1);
    } else if (isFinalRound) {
      const round = currentState.eliminationRound;
      currentState.setWinner({ ...winningItem, isEliminated: false, type: 'grand_winner', drawId });
      currentState.setEliminationOverlayItem(null);
      currentState.setIsAutoEliminating(false);
      const otherItem = currentValidItems.find(i => i.id !== winningItem.id);
      if (otherItem) {
        currentState.setItems(prev => prev.map(i => i.id === otherItem.id ? { ...i, enabled: false } : i));
        currentState.setEliminatedHistory(prev => [
          {
            id: crypto.randomUUID(),
            itemId: otherItem.id,
            text: otherItem.text,
            color: otherItem.color,
            round,
            eliminatedAt: Date.now(),
            rank: 2,
          },
          ...prev,
        ]);
      }
    } else {
      currentState.setWinner({ ...winningItem, type: 'winner', drawId });
    }

    if (!isActiveTiebreaker && type !== 'eliminated') {
      currentState.setResults((prev) => [
        { ...winningItem, drawId, type, timestamp: Date.now() },
        ...prev,
      ]);
      if (enableAutoReplay && currentState.raceSimulationCars.length > 0) {
        currentState.setIsRaceReplayActive(true);
      }
    }

    const finalState = useAppStore.getState();
    const finalVolume = finalState.soundEnabled ? finalState.masterVolume / 100 : 0;
    if (finalVolume > 0) {
      if (finalState.winSoundPlayedInRace) {
        // Already played when winner crossed finish line
      } else if (isElimActive && !isFinalRound) {
        const genericCustomFail = finalState.customWinAudios.find(a => a.id === finalState.eliminationSoundType) || null;
        playFailureSound(finalVolume, finalState.eliminationSoundType, genericCustomFail);
      } else {
        const customSound = winningItem.sound;
        if (customSound && customSound !== "") {
          const foundCustomAudio =
            finalState.customWinAudios.find((a) => a.id === customSound) || null;
          playWinSound(0.6, customSound, foundCustomAudio, finalVolume);
        } else {
          const genericCustomWin = finalState.customWinAudios.find(a => a.id === finalState.winSoundType) || null;
          playWinSound(0.6, finalState.winSoundType, genericCustomWin, finalVolume);
        }
      }
    }
  }, []);

  return {
    handleAddEmptyItem,
    handleUpdateItem,
    handleRemoveItem,
    handleMoveItem,
    handleShuffle,
    handleToggleSelectAll,
    handleAddColor,
    handleRemoveColor,
    spinWheel,
    completeRaceDraw,
    clearTimeouts,
    stopContinuousAudio,
    stopWinSound
  };
};
