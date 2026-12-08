import { Result, Item } from '../types';

export const calculateWeights = (
  items: Item[],
  scopedResults: Result[],
  pitySystemEnabled: boolean,
  balanceWeightsByWins: boolean,
  balanceWeightsMode: 'linear' | 'quadratic' | 'cubic' | 'relative',
  ignoreNewItemWeight: boolean,
  newItemWeightMode: 'boosted' | 'max' | 'median' | 'average' | 'min' | 'base',
  antiRepetitionEnabled: boolean,
  antiRepetitionCount: number,
  eliminationMode: boolean,
  wheelType: string,
  applyPityAndBalance: boolean,
  balanceDirection: 'favor_losers' | 'favor_winners' = 'favor_losers'
): (Item & { weight: number })[] => {
  if (eliminationMode || wheelType === 'horizon' || !applyPityAndBalance) {
    return items.map(i => ({ ...i, weight: wheelType === 'horizon' ? 1 : (i.weight !== undefined ? i.weight : 1) }));
  }

  const isFavorWinners = balanceDirection === 'favor_winners';

  // 1. Identify participants excluded by the anti-repetition system (Two-Stage hard constraint)
  let recentWinnersSlice: Result[] = [];
  if (antiRepetitionEnabled && !eliminationMode && items.length > 2) {
    const numRecentToCheck = Math.min(antiRepetitionCount, Math.max(1, items.length - 2));
    recentWinnersSlice = scopedResults.slice(0, numRecentToCheck);
  }

  const isAntiRepetitionExcluded = (item: Item) => {
    if (recentWinnersSlice.length === 0) return false;
    const itemText = item.text.trim().toLowerCase();
    return recentWinnersSlice.some(
      (r) => r.id === item.id || r.text.trim().toLowerCase() === itemText
    );
  };

  // Precompute win counts for all items when needed
  const itemWinCounts = new Map<string, number>();
  if (balanceWeightsByWins || (pitySystemEnabled && isFavorWinners)) {
    items.forEach(item => {
      const itemText = item.text.trim().toLowerCase();
      const count = scopedResults.filter(r => r.id === item.id || r.text.trim().toLowerCase() === itemText).length;
      itemWinCounts.set(item.id, count);
    });
  }

  const totalDraws = scopedResults.length;

  // If using relative mode, calculate minimum wins (or minimum losses in favor_winners) among non-excluded active participants
  let minWinCount = 0;
  let minLossCount = 0;
  if (balanceWeightsByWins && balanceWeightsMode === 'relative') {
    const nonExcludedWins: number[] = [];
    const nonExcludedLosses: number[] = [];
    items.forEach(item => {
      if (!isAntiRepetitionExcluded(item)) {
        const wins = itemWinCounts.get(item.id) || 0;
        nonExcludedWins.push(wins);
        nonExcludedLosses.push(Math.max(0, totalDraws - wins));
      }
    });
    if (nonExcludedWins.length > 0) {
      minWinCount = Math.min(...nonExcludedWins);
    }
    if (nonExcludedLosses.length > 0) {
      minLossCount = Math.min(...nonExcludedLosses);
    }
  }

  // 2. Separate items into valid drawn vs new, computing weights for valid drawn items only.
  const validDrawnWeights: number[] = [];

  const intermediateItems = items.map(item => {
    const isExcluded = isAntiRepetitionExcluded(item);
    if (isExcluded) {
      return {
        item,
        isExcluded: true,
        hasBeenDrawn: false,
        finalWeight: 0
      };
    }

    let finalWeight = item.weight !== undefined ? item.weight : 1;
    const itemText = item.text.trim().toLowerCase();
    const idx = scopedResults.findIndex((r) => 
      r.id === item.id || r.text.trim().toLowerCase() === itemText
    );

    const hasBeenDrawn = idx !== -1;

    if (pitySystemEnabled) {
      if (hasBeenDrawn) {
        if (isFavorWinners) {
          const winCount = itemWinCounts.get(item.id) || 0;
          finalWeight += winCount;
        } else {
          finalWeight += idx;
        }
      }
    }

    if (balanceWeightsByWins) {
      const winCount = itemWinCounts.get(item.id) || 0;
      if (isFavorWinners) {
        const lossCount = Math.max(0, totalDraws - winCount);
        if (balanceWeightsMode === 'relative') {
          const factor = Math.pow((minLossCount + 1) / (lossCount + 1), 3);
          finalWeight = finalWeight * factor;
        } else if (lossCount > 0) {
          if (balanceWeightsMode === 'linear') {
            finalWeight = finalWeight / (lossCount + 1);
          } else if (balanceWeightsMode === 'cubic') {
            finalWeight = finalWeight / Math.pow(lossCount + 1, 3);
          } else {
            finalWeight = finalWeight / Math.pow(lossCount + 1, 2);
          }
        }
      } else {
        if (balanceWeightsMode === 'relative') {
          const factor = Math.pow((minWinCount + 1) / (winCount + 1), 3);
          finalWeight = finalWeight * factor;
        } else if (winCount > 0) {
          if (balanceWeightsMode === 'linear') {
            finalWeight = finalWeight / (winCount + 1);
          } else if (balanceWeightsMode === 'cubic') {
            finalWeight = finalWeight / Math.pow(winCount + 1, 3);
          } else {
            finalWeight = finalWeight / Math.pow(winCount + 1, 2);
          }
        }
      }
    }

    if (finalWeight > 0) {
      finalWeight = Math.max(0.000001, Number(finalWeight.toFixed(6)));
    } else {
      finalWeight = 0;
    }

    // Only active, valid (non-excluded) participants are considered in drawn weights
    if (hasBeenDrawn && finalWeight > 0) {
      validDrawnWeights.push(finalWeight);
    }

    return {
      item,
      isExcluded: false,
      hasBeenDrawn,
      finalWeight
    };
  });

  // 3. Calculate matched weight using ONLY valid drawn items (excluding anti-repetition hidden participants)
  let matchedWeight = 0;
  const hasValidDrawnItems = validDrawnWeights.length > 0;

  if (hasValidDrawnItems) {
    validDrawnWeights.sort((a, b) => a - b);
    const minDrawnWeight = validDrawnWeights[0];
    const maxDrawnWeight = validDrawnWeights[validDrawnWeights.length - 1];
    
    let medianDrawnWeight = 0;
    const mid = Math.floor(validDrawnWeights.length / 2);
    if (validDrawnWeights.length % 2 === 0) {
      medianDrawnWeight = (validDrawnWeights[mid - 1] + validDrawnWeights[mid]) / 2;
    } else {
      medianDrawnWeight = validDrawnWeights[mid];
    }
    
    const sumDrawnWeight = validDrawnWeights.reduce((acc, w) => acc + w, 0);
    const averageDrawnWeight = sumDrawnWeight / validDrawnWeights.length;

    switch (newItemWeightMode) {
      case 'boosted':
        // Boost: +20% over the highest valid drawn participant (no flat +1)
        matchedWeight = Math.max(0.000001, Number((maxDrawnWeight * 1.20).toFixed(6)));
        break;
      case 'median':
        matchedWeight = Math.max(0.000001, Number(medianDrawnWeight.toFixed(6)));
        break;
      case 'average':
        matchedWeight = Math.max(0.000001, Number(averageDrawnWeight.toFixed(6)));
        break;
      case 'min':
        matchedWeight = Math.max(0.000001, Number(minDrawnWeight.toFixed(6)));
        break;
      case 'base':
        matchedWeight = 1;
        break;
      case 'max':
      default:
        matchedWeight = Math.max(0.000001, Number(maxDrawnWeight.toFixed(6)));
        break;
    }
  }

  // 4. Assign tentative weights to new participants
  const intermediateWithWeights = intermediateItems.map(entry => {
    if (entry.isExcluded) {
      return { ...entry, tentativeWeight: 0 };
    }

    if (!entry.hasBeenDrawn) {
      const baseWeight = entry.item.weight !== undefined ? entry.item.weight : 1;
      let weightToApply = isFavorWinners ? entry.finalWeight : baseWeight;

      if (isFavorWinners) {
        if ((pitySystemEnabled || balanceWeightsByWins) && ignoreNewItemWeight) {
          if (newItemWeightMode === 'base') {
            weightToApply = baseWeight;
          } else {
            weightToApply = hasValidDrawnItems ? matchedWeight : baseWeight;
          }
        }
      } else if (pitySystemEnabled) {
        if (ignoreNewItemWeight) {
          if (newItemWeightMode === 'base') {
            weightToApply = baseWeight;
          } else {
            weightToApply = hasValidDrawnItems ? matchedWeight : baseWeight;
          }
        } else {
          weightToApply = baseWeight + scopedResults.length;
        }
      }
      return {
        ...entry,
        tentativeWeight: weightToApply > 0 ? Math.max(0.000001, Number(weightToApply.toFixed(6))) : 0,
      };
    }

    return { ...entry, tentativeWeight: entry.finalWeight };
  });

  // 5. Enforce that newly equalized participants cannot exceed 50% of the total chances
  // compared to all valid active participants (excluding anti-repetition hidden participants).
  return intermediateWithWeights.map((curr, idx, all) => {
    if (curr.isExcluded) {
      return {
        ...curr.item,
        weight: 0
      };
    }

    let finalWeight = curr.tentativeWeight;

    // Apply the 50% maximum chance cap on new participants equalized by pity/balancing
    if (!curr.hasBeenDrawn && (pitySystemEnabled || (isFavorWinners && balanceWeightsByWins && ignoreNewItemWeight))) {
      const otherValidWeightsSum = all.reduce((sum, other, j) => {
        if (idx === j || other.isExcluded) return sum;
        return sum + other.tentativeWeight;
      }, 0);

      // If weight exceeds the sum of all other valid participants, chance would exceed 50%.
      // We cap the weight at otherValidWeightsSum so chance is at most 50%.
      if (otherValidWeightsSum > 0 && finalWeight > otherValidWeightsSum) {
        finalWeight = Math.max(0.000001, Number(otherValidWeightsSum.toFixed(6)));
      }
    }

    return {
      ...curr.item,
      weight: finalWeight
    };
  });
};
