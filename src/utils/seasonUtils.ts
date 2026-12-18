import { Season, Result, Item } from '../types';
import { getParticipantStats, ParticipantStat, compareParticipantsByWins } from './statsUtils';

export const getCurrentSeason = (seasons: Season[]): Season | null => {
  const now = Date.now();
  // Encontra a temporada ativa mais recente (revertendo o array)
  const current = [...seasons].reverse().find(s => s.startDate <= now && (!s.endDate || s.endDate > now));
  return current || null;
};

export const isSeasonEnded = (season: Season | null | undefined, now: number = Date.now()): boolean => {
  if (!season) return false;
  return typeof season.endDate === 'number' && season.endDate <= now;
};

export const getSeasonResults = (results: Result[], season: Season): Result[] => {
  const start = season.startDate;
  const end = season.endDate ?? Infinity;
  return results.filter(r => {
    const timestamp = r.timestamp || 0;
    return timestamp >= start && timestamp <= end;
  });
};

export const filterResultsByScope = (
  results: Result[],
  seasons: Season[],
  scope: 'all' | 'current_season'
): Result[] => {
  if (scope === 'all') return results;
  
  if (seasons.length === 0) {
    return results; // Se não houver temporadas, não filtra nada
  }

  const currentSeason = getCurrentSeason(seasons);
  if (!currentSeason) {
    // If we filter by current season but there is no current season
    return [];
  }

  return getSeasonResults(results, currentSeason);
};

export interface SeasonTieSummary {
  isTied: boolean;
  topWinsCount: number;
  tiedLeaders: ParticipantStat[];
  allParticipants: ParticipantStat[];
}

export const analyzeSeasonTie = (
  season: Season,
  results: Result[],
  items: Item[],
): SeasonTieSummary => {
  const seasonResults = getSeasonResults(results, season);
  const finished = isSeasonEnded(season);
  const stats = getParticipantStats(
    items,
    seasonResults,
    season.endDate ?? Date.now(),
    finished,
  ).sort((a, b) => compareParticipantsByWins(a, b, season.tiebreaker?.winnerName));

  const topWinsCount = stats.reduce((max, st) => Math.max(max, st.winsCount), 0);
  if (topWinsCount <= 0) {
    return {
      isTied: false,
      topWinsCount: 0,
      tiedLeaders: [],
      allParticipants: stats,
    };
  }

  const tiedLeaders = stats.filter(st => st.winsCount === topWinsCount);
  return {
    isTied: tiedLeaders.length >= 2,
    topWinsCount,
    tiedLeaders,
    allParticipants: stats,
  };
};

