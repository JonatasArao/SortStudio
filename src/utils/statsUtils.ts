import { Item, Result } from "../types";

export interface WinEvent {
  drawId: string;
  drawNumber: number; // 1-based chronological draw index in evaluated results
  timestamp: number | null;
  type: "winner" | "grand_winner";
  winOrdinal: number; // 1st win, 2nd win, etc.
  daysSincePreviousWin: number | null;
  drawsSincePreviousWin: number | null; // 0 means consecutive draws (back-to-back)
}

export interface DrawParticipationTick {
  drawNumber: number;
  drawId: string;
  timestamp: number | null;
  won: boolean;
  type: "winner" | "grand_winner";
}

export interface ParticipantStat {
  name: string;
  color?: string;
  winsCount: number;
  grandWinsCount: number;
  totalDraws: number;
  firstWinTimestamp: number | null;
  lastWinTimestamp: number | null;
  firstWinDrawNumber: number | null;
  lastWinDrawNumber: number | null;
  firstSeenTimestamp: number | null;
  daysWithoutWin: number;
  drawsWithoutWin: number;
  maxDaysWithoutWin: number;
  maxDrawsWithoutWin: number;
  avgDaysBetweenWins: number | null;
  avgDrawsBetweenWins: number | null;
  stdDevDaysBetweenWins: number | null;
  stdDevDrawsBetweenWins: number | null;
  winDayIntervals: number[];
  winDrawIntervals: number[];
  currentStreak: number;
  maxStreak: number;
  luckiestDayOfWeek: number | null;
  luckiestDays: number[];
  luckiestDayCount: number;
  winRate: number; // Percentage share of total draws won (0..100)
  hasWon: boolean;
  isOnWheel: boolean;
  winTimestamps: number[];
  winHistory: WinEvent[]; // Sorted newest-first
  participationTimeline: DrawParticipationTick[]; // Chronological (oldest -> newest)
}

export interface GroupWinIntervalStats {
  intervalCount: number;
  multiWinnerCount: number;
  avgDrawsBetweenWins: number | null;
  stdDevDrawsBetweenWins: number | null;
  avgDaysBetweenWins: number | null;
  stdDevDaysBetweenWins: number | null;
  avgDaysBetweenDraws: number | null;
  stdDevDaysBetweenDraws: number | null;
}

function computeMean(values: number[]): number | null {
  if (values.length === 0) return null;
  const sum = values.reduce((acc, v) => acc + v, 0);
  return Math.round((sum / values.length) * 10) / 10;
}

function computeStdDev(values: number[]): number | null {
  if (values.length < 2) return null;
  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
  const variance = values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length;
  return Math.round(Math.sqrt(variance) * 10) / 10;
}

const MS_PER_DAY = 86_400_000;

function toCalendarDayUtcMs(ts: number): number {
  const d = new Date(ts);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
}

export function diffCalendarDays(newerTs: number, olderTs: number): number {
  return Math.max(0, Math.round((toCalendarDayUtcMs(newerTs) - toCalendarDayUtcMs(olderTs)) / MS_PER_DAY));
}

/**
 * Compares two participants when classifying/ranking by victories.
 * Rule:
 * 1. If a season tiebreaker winner is specified, that participant takes 1st place.
 * 2. More victories is better ranked.
 * 3. Tiebreaker: Whoever has the oldest last win ("quem tem a última vitória mais antiga",
 *    meaning who reached that number of victories first) is better ranked.
 */
export function compareParticipantsByWins(
  a: ParticipantStat,
  b: ParticipantStat,
  tiebreakerWinnerName?: string | null,
): number {
  if (tiebreakerWinnerName) {
    const normalizedWinner = tiebreakerWinnerName.trim().toLowerCase();
    const aIsTieWinner = a.name.trim().toLowerCase() === normalizedWinner;
    const bIsTieWinner = b.name.trim().toLowerCase() === normalizedWinner;
    if (aIsTieWinner !== bIsTieWinner) {
      return aIsTieWinner ? -1 : 1;
    }
  }

  // 1. More wins is better
  if (b.winsCount !== a.winsCount) {
    return b.winsCount - a.winsCount;
  }

  // 2. Tiebreaker: who reached that number of victories first (oldest last win)
  if (a.winsCount > 0 && b.winsCount > 0) {
    if (a.lastWinDrawNumber !== null && b.lastWinDrawNumber !== null && a.lastWinDrawNumber !== b.lastWinDrawNumber) {
      return a.lastWinDrawNumber - b.lastWinDrawNumber;
    }
    if (a.lastWinTimestamp !== null && b.lastWinTimestamp !== null && a.lastWinTimestamp !== b.lastWinTimestamp) {
      return a.lastWinTimestamp - b.lastWinTimestamp;
    }
  }

  // 3. If neither has won: active on wheel before inactive, then earliest seen
  if (a.isOnWheel !== b.isOnWheel) {
    return a.isOnWheel ? -1 : 1;
  }
  if (a.firstSeenTimestamp !== null && b.firstSeenTimestamp !== null && a.firstSeenTimestamp !== b.firstSeenTimestamp) {
    return a.firstSeenTimestamp - b.firstSeenTimestamp;
  }

  // 4. Alphabetical fallback
  return a.name.localeCompare(b.name);
}

export function getParticipantStats(
  items: Item[],
  results: Result[],
  referenceTimestamp?: number,
  isSeasonFinished?: boolean,
): ParticipantStat[] {
  const now = Date.now();
  const refTime = referenceTimestamp !== undefined ? referenceTimestamp : now;

  // Normalize all valid winning draws chronologically (oldest -> newest)
  // results is stored newest-first by convention, so larger index = older when timestamps tie
  const sortedDraws = results
    .map((r, idx) => ({
      result: r,
      ts: r.timestamp && r.timestamp > 0 ? r.timestamp : null,
      seqOrder: results.length - 1 - idx,
    }))
    .filter((d) => d.result.type === "winner" || d.result.type === "grand_winner" || !d.result.type)
    .sort((a, b) => {
      const tsA = a.ts ?? 0;
      const tsB = b.ts ?? 0;
      if (tsA !== tsB) return tsA - tsB;
      return a.seqOrder - b.seqOrder;
    });

  const totalDraws = sortedDraws.length;

  interface MutableParticipant {
    displayName: string;
    color?: string;
    winsCount: number;
    grandWinsCount: number;
    firstSeenTimestamp: number | null;
    isOnWheel: boolean;
    winEntries: {
      drawIndex: number; // 0-based index in sortedDraws
      drawNumber: number; // 1-based
      drawId: string;
      timestamp: number | null;
      type: "winner" | "grand_winner";
    }[];
  }

  const map = new Map<string, MutableParticipant>();

  // 1. Collect from items currently on wheel (skip if season is finished)
  if (!isSeasonFinished) {
    items.forEach((item) => {
      const name = item.text.trim();
      const key = name.toLowerCase();
      if (!key) return;
      const isOnWheel = item.enabled !== false;
      if (!map.has(key)) {
        map.set(key, {
          displayName: name,
          color: item.color,
          winsCount: 0,
          grandWinsCount: 0,
          firstSeenTimestamp: null,
          isOnWheel,
          winEntries: [],
        });
      } else {
        const existing = map.get(key)!;
        if (isOnWheel) existing.isOnWheel = true;
        if (!existing.color && item.color) existing.color = item.color;
      }
    });
  }

  // 2. Process chronologically sorted draws
  sortedDraws.forEach((draw, drawIdx) => {
    const res = draw.result;
    const name = res.text.trim();
    const key = name.toLowerCase();
    if (!key) return;

    if (!map.has(key)) {
      map.set(key, {
        displayName: name,
        color: res.color,
        winsCount: 0,
        grandWinsCount: 0,
        firstSeenTimestamp: null,
        isOnWheel: false,
        winEntries: [],
      });
    }

    const stat = map.get(key)!;
    if (!stat.color && res.color) stat.color = res.color;

    if (draw.ts !== null && (stat.firstSeenTimestamp === null || draw.ts < stat.firstSeenTimestamp)) {
      stat.firstSeenTimestamp = draw.ts;
    }

    const winType: "winner" | "grand_winner" = res.type === "grand_winner" ? "grand_winner" : "winner";
    stat.winsCount++;
    if (winType === "grand_winner") stat.grandWinsCount++;

    stat.winEntries.push({
      drawIndex: drawIdx,
      drawNumber: drawIdx + 1,
      drawId: res.drawId,
      timestamp: draw.ts,
      type: winType,
    });
  });

  // Also inspect non-winning results only for firstSeenTimestamp / color fallback
  results.forEach((res) => {
    const key = res.text.trim().toLowerCase();
    if (!key) return;
    const stat = map.get(key);
    if (!stat) return;
    if (!stat.color && res.color) stat.color = res.color;
    if (res.timestamp && res.timestamp > 0) {
      if (stat.firstSeenTimestamp === null || res.timestamp < stat.firstSeenTimestamp) {
        stat.firstSeenTimestamp = res.timestamp;
      }
    }
  });

  const rawStats = isSeasonFinished
    ? Array.from(map.values()).filter((stat) => stat.winsCount > 0)
    : Array.from(map.values());

  return rawStats.map((stat) => {
    const hasWon = stat.winsCount > 0;
    const chronologicalWins = stat.winEntries; // Already sorted oldest -> newest by drawIndex

    const firstWin = hasWon ? chronologicalWins[0] : null;
    const lastWin = hasWon ? chronologicalWins[chronologicalWins.length - 1] : null;

    const firstWinTimestamp = firstWin?.timestamp ?? null;
    const lastWinTimestamp = lastWin?.timestamp ?? null;
    const firstWinDrawNumber = firstWin?.drawNumber ?? null;
    const lastWinDrawNumber = lastWin?.drawNumber ?? null;

    // Dry spell since last win
    const drawsWithoutWin = hasWon && lastWin ? Math.max(0, totalDraws - 1 - lastWin.drawIndex) : 0;
    const daysWithoutWin =
      hasWon && lastWinTimestamp !== null ? diffCalendarDays(refTime, lastWinTimestamp) : 0;

    // Build WinEvents and inter-win gaps
    let maxDaysWithoutWin = hasWon ? daysWithoutWin : 0;
    let maxDrawsWithoutWin = hasWon ? drawsWithoutWin : 0;
    let maxStreak = hasWon ? 1 : 0;
    let currentRunStreak = 0;
    const winDrawIntervals: number[] = [];
    const winDayIntervals: number[] = [];

    const chronologicalEvents: WinEvent[] = chronologicalWins.map((entry, i) => {
      const prev = i > 0 ? chronologicalWins[i - 1] : null;
      const drawsSincePreviousWin = prev ? entry.drawIndex - prev.drawIndex - 1 : null;
      const drawStep = prev ? entry.drawIndex - prev.drawIndex : null;
      const daysSincePreviousWin =
        prev && entry.timestamp !== null && prev.timestamp !== null
          ? diffCalendarDays(entry.timestamp, prev.timestamp)
          : null;

      if (drawStep !== null) {
        winDrawIntervals.push(drawStep);
      }

      if (drawsSincePreviousWin !== null) {
        if (drawsSincePreviousWin > maxDrawsWithoutWin) {
          maxDrawsWithoutWin = drawsSincePreviousWin;
        }
        if (drawsSincePreviousWin === 0) {
          currentRunStreak = currentRunStreak === 0 ? 2 : currentRunStreak + 1;
        } else {
          currentRunStreak = 1;
        }
      } else {
        currentRunStreak = 1;
      }

      if (currentRunStreak > maxStreak) {
        maxStreak = currentRunStreak;
      }

      if (daysSincePreviousWin !== null) {
        if (daysSincePreviousWin > maxDaysWithoutWin) {
          maxDaysWithoutWin = daysSincePreviousWin;
        }
        winDayIntervals.push(daysSincePreviousWin);
      }

      return {
        drawId: entry.drawId,
        drawNumber: entry.drawNumber,
        timestamp: entry.timestamp,
        type: entry.type,
        winOrdinal: i + 1,
        daysSincePreviousWin,
        drawsSincePreviousWin,
      };
    });

    // Current active streak (only > 0 if participant won the very last draw)
    let currentStreak = 0;
    if (hasWon && lastWin && lastWin.drawIndex === totalDraws - 1) {
      currentStreak = 1;
      for (let i = chronologicalWins.length - 2; i >= 0; i--) {
        if (chronologicalWins[i + 1].drawIndex - chronologicalWins[i].drawIndex === 1) {
          currentStreak++;
        } else {
          break;
        }
      }
    }

    const avgDaysBetweenWins = computeMean(winDayIntervals);
    const stdDevDaysBetweenWins = computeStdDev(winDayIntervals);
    const avgDrawsBetweenWins = computeMean(winDrawIntervals);
    const stdDevDrawsBetweenWins = computeStdDev(winDrawIntervals);

    // Luckiest weekday(s)
    const dayCounts = new Array(7).fill(0);
    chronologicalWins.forEach((entry) => {
      if (entry.timestamp !== null) {
        const day = new Date(entry.timestamp).getDay();
        dayCounts[day]++;
      }
    });
    const maxDayCount = Math.max(...dayCounts);
    const luckiestDays: number[] = [];
    if (maxDayCount > 0) {
      dayCounts.forEach((cnt, dayIdx) => {
        if (cnt === maxDayCount) luckiestDays.push(dayIdx);
      });
    }
    const luckiestDayOfWeek = luckiestDays.length > 0 ? luckiestDays[0] : null;

    // True win share across all draws in the evaluated period
    const winRate = totalDraws > 0 ? Math.round((stat.winsCount / totalDraws) * 1000) / 10 : 0;

    // Chronological participation strip across all draws
    const winDrawSet = new Map<number, "winner" | "grand_winner">();
    chronologicalWins.forEach((w) => winDrawSet.set(w.drawIndex, w.type));

    const participationTimeline: DrawParticipationTick[] = sortedDraws.map((d, idx) => ({
      drawNumber: idx + 1,
      drawId: d.result.drawId,
      timestamp: d.ts,
      won: winDrawSet.has(idx),
      type: winDrawSet.get(idx) ?? "winner",
    }));

    // Newest-first winTimestamps & winHistory for display
    const winHistory = [...chronologicalEvents].reverse();
    const winTimestamps = winHistory
      .map((e) => e.timestamp)
      .filter((t): t is number => t !== null);

    return {
      name: stat.displayName,
      color: stat.color,
      winsCount: stat.winsCount,
      grandWinsCount: stat.grandWinsCount,
      totalDraws,
      firstWinTimestamp,
      lastWinTimestamp,
      firstWinDrawNumber,
      lastWinDrawNumber,
      firstSeenTimestamp: stat.firstSeenTimestamp,
      daysWithoutWin,
      drawsWithoutWin,
      maxDaysWithoutWin,
      maxDrawsWithoutWin,
      avgDaysBetweenWins,
      avgDrawsBetweenWins,
      stdDevDaysBetweenWins,
      stdDevDrawsBetweenWins,
      winDayIntervals,
      winDrawIntervals,
      currentStreak,
      maxStreak,
      luckiestDayOfWeek,
      luckiestDays,
      luckiestDayCount: maxDayCount,
      winRate,
      hasWon,
      isOnWheel: stat.isOnWheel,
      winTimestamps,
      winHistory,
      participationTimeline,
    };
  });
}

export function getGroupWinIntervalStats(
  stats: ParticipantStat[],
  results: Result[],
): GroupWinIntervalStats {
  const pooledDrawIntervals = stats.flatMap((s) => s.winDrawIntervals);
  const pooledDayIntervals = stats.flatMap((s) => s.winDayIntervals);
  const multiWinnerCount = stats.filter((s) => s.winsCount >= 2).length;

  const validTimestamps = results
    .filter((r) => (r.type === "winner" || r.type === "grand_winner" || !r.type) && r.timestamp && r.timestamp > 0)
    .map((r) => r.timestamp as number)
    .sort((a, b) => a - b);

  const drawDayGaps: number[] = [];
  for (let i = 1; i < validTimestamps.length; i++) {
    drawDayGaps.push(diffCalendarDays(validTimestamps[i], validTimestamps[i - 1]));
  }

  return {
    intervalCount: pooledDrawIntervals.length,
    multiWinnerCount,
    avgDrawsBetweenWins: computeMean(pooledDrawIntervals),
    stdDevDrawsBetweenWins: computeStdDev(pooledDrawIntervals),
    avgDaysBetweenWins: computeMean(pooledDayIntervals),
    stdDevDaysBetweenWins: computeStdDev(pooledDayIntervals),
    avgDaysBetweenDraws: computeMean(drawDayGaps),
    stdDevDaysBetweenDraws: computeStdDev(drawDayGaps),
  };
}
