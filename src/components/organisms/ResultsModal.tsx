import React, { useState, useMemo, useEffect } from 'react';
import { X, Check, ListOrdered, Trophy, Download, AlertCircle, Trash2, Crown, ChevronDown, ChevronUp, ArrowDown, ArrowUp, Flame, Clock, Search, Sparkles, SortDesc, SortAsc, Users, Zap, History, Scale, Activity } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../../store/useAppStore';
import { ResultItem } from '../molecules/ResultItem';
import { Button } from '../atoms/Button';
import { Input } from '../atoms/Input';
import { Toggle } from '../atoms/Toggle';
import { getParticipantStats, getGroupWinIntervalStats, ParticipantStat, compareParticipantsByWins, DrawParticipationTick } from '../../utils/statsUtils';
import { analyzeSeasonTie } from '../../utils/seasonUtils';
import { SeasonPosterModal } from './SeasonPosterModal';

const WEEKDAYS_PT = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const WEEKDAYS_SHORT_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAYS_SHORT_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const formatDateTimeParts = (ts: number | null, lang: string) => {
  if (ts === null) return { date: 'Data desconhecida', time: '' };
  const d = new Date(ts);
  const date = d.toLocaleDateString(lang, { day: '2-digit', month: '2-digit', year: 'numeric' });
  const hasTime = d.getHours() !== 0 || d.getMinutes() !== 0 || d.getSeconds() !== 0;
  const time = hasTime ? d.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' }) : '';
  return { date, time };
};

const formatIntervalSummary = (drawsGap: number | null, daysGap: number | null) => {
  if (drawsGap === null) return '';
  const drawPart =
    drawsGap === 0
      ? 'Sorteio seguinte'
      : drawsGap === 1
      ? '1 sorteio depois'
      : `${drawsGap} sorteios depois`;
  if (daysGap === null) return drawPart;
  const dayPart = daysGap === 0 ? 'mesmo dia' : daysGap === 1 ? '1 dia' : `${daysGap} dias`;
  return `${drawPart} · ${dayPart}`;
};

const RankingItem = ({
  st,
  rank,
  t,
  i18n,
  isSeasonActive,
  isLeader,
  isTiebreakerWinner = false,
  isTiedFirstUnresolved = false,
  sortMode = 'wins',
}: {
  st: ParticipantStat;
  rank: number;
  t: any;
  i18n: any;
  isSeasonActive: boolean;
  isLeader: boolean;
  isTiebreakerWinner?: boolean;
  isTiedFirstUnresolved?: boolean;
  sortMode?: 'wins' | 'current_spell' | 'record_spell' | 'avg_interval' | 'interval_stddev' | 'name';
}) => {
  const [expanded, setExpanded] = useState(false);
  const [historyOrder, setHistoryOrder] = useState<'desc' | 'asc'>('desc');
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [hoveredTick, setHoveredTick] = useState<DrawParticipationTick | null>(null);

  const isEn = i18n.language?.startsWith('en');
  const weekdaysFull = isEn ? WEEKDAYS_EN : WEEKDAYS_PT;
  const weekdaysShort = isEn ? WEEKDAYS_SHORT_EN : WEEKDAYS_SHORT_PT;

  const isWonLatest = st.hasWon && st.drawsWithoutWin === 0;
  const isLongSpell = st.hasWon && (st.drawsWithoutWin >= 8 || st.daysWithoutWin >= 10);

  const orderedHistory = useMemo(() => {
    return historyOrder === 'desc' ? st.winHistory : [...st.winHistory].reverse();
  }, [st.winHistory, historyOrder]);

  const visibleHistory = showAllHistory ? orderedHistory : orderedHistory.slice(0, 6);
  const hasMoreHistory = orderedHistory.length > 6;

  // Compute weekday readout cleanly
  const weekdayLabel = useMemo(() => {
    if (!st.hasWon || st.luckiestDays.length === 0) {
      return { main: '—', sub: 'Sem vitórias' };
    }
    if (st.winsCount === 1) {
      return {
        main: weekdaysFull[st.luckiestDays[0]],
        sub: '1 vitória neste dia',
      };
    }
    if (st.luckiestDayCount === 1) {
      return {
        main: 'Distribuído',
        sub: `${st.winsCount} vitórias em dias distintos`,
      };
    }
    if (st.luckiestDays.length > 1) {
      const names = st.luckiestDays.map((d) => weekdaysShort[d]).join(' / ');
      return {
        main: names,
        sub: `${st.luckiestDayCount} vitórias em cada`,
      };
    }
    return {
      main: weekdaysFull[st.luckiestDays[0]],
      sub: `${st.luckiestDayCount} de ${st.winsCount} vitórias`,
    };
  }, [st.hasWon, st.luckiestDays, st.luckiestDayCount, st.winsCount, weekdaysFull, weekdaysShort]);

  return (
    <div
      className={`bg-[var(--studio-card)] transition-colors rounded-xl border flex flex-col overflow-hidden ${
        isLeader
          ? 'border-amber-500/45 bg-amber-500/[0.05]'
          : 'border-[var(--studio-border)]'
      }`}
    >
      <button
        type="button"
        className="w-full py-3 px-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--studio-card-hover)]/45 transition-colors"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-mono tabular-nums font-bold shrink-0 border ${
              isLeader
                ? 'bg-amber-500/20 border-amber-500/45 text-amber-800 dark:text-amber-300'
                : isWonLatest && isSeasonActive
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                : !st.hasWon
                ? 'bg-[var(--studio-input)] border-[var(--studio-border)] text-[var(--studio-text-muted)]'
                : isLongSpell && isSeasonActive
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
                : 'bg-[var(--studio-accent-soft)] border-[var(--studio-accent)]/30 text-[var(--studio-accent-fg)]'
            }`}
          >
            {rank}º
          </div>

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`font-semibold text-sm leading-tight truncate ${
                  isLeader ? 'text-amber-800 dark:text-amber-200' : 'text-[var(--studio-text)]'
                }`}
              >
                {st.name}
              </span>
              {isLeader && <Crown size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />}
              {st.grandWinsCount > 0 && (
                <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400 shrink-0 hidden sm:inline">
                  · {st.grandWinsCount}x Campeão
                </span>
              )}
            </div>

            <p className="text-xs text-[var(--studio-text-muted)] mt-0.5 truncate">
              {isSeasonActive && (
                <>
                  <span
                    className={
                      st.isOnWheel
                        ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                        : 'text-[var(--studio-text-muted)]'
                    }
                  >
                    {st.isOnWheel ? t('resultsModal.drySpell.activeOnWheel') : t('resultsModal.drySpell.inactive')}
                  </span>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                </>
              )}
              <span className="font-mono tabular-nums">
                {st.hasWon && st.lastWinTimestamp
                  ? `${t('resultsModal.drySpell.lastWinDate', {
                      date: new Date(st.lastWinTimestamp).toLocaleDateString(i18n.language),
                    })}${st.lastWinDrawNumber ? ` (#${st.lastWinDrawNumber})` : ''}`
                  : st.hasWon && st.lastWinDrawNumber
                  ? `Última vitória no sorteio #${st.lastWinDrawNumber}`
                  : st.totalDraws > 0
                  ? `${t('resultsModal.drySpell.neverWon')} (${st.totalDraws} sort.)`
                  : t('resultsModal.drySpell.neverWon')}
              </span>
            </p>
          </div>
        </div>

        {/* Right: Wins, Share & Dry Spell / Streak Readout */}
        <div className="shrink-0 flex items-center gap-3">
          <div className="text-right min-w-[72px]">
            <div className="flex items-baseline justify-end gap-1.5">
              <span
                className={`text-xs sm:text-sm font-semibold font-mono tabular-nums ${
                  isLeader ? 'text-amber-700 dark:text-amber-300' : 'text-[var(--studio-text)]'
                }`}
              >
                {st.winsCount} {st.winsCount === 1 ? t('resultsModal.ranking.win') : t('resultsModal.ranking.wins')}
              </span>
            </div>
            <div className="flex items-center justify-end gap-1.5 mt-0.5">
              {st.totalDraws > 0 && (
                <span className="text-[11px] font-mono tabular-nums text-[var(--studio-text-muted)]">
                  {st.winRate.toFixed(1)}%
                </span>
              )}
              {isLeader && (
                <span className="text-[10px] uppercase tracking-wider text-amber-700 dark:text-amber-400 font-semibold hidden sm:inline">
                  · {!isSeasonActive ? (isTiebreakerWinner ? 'Campeão · Desempate' : 'Campeão') : 'Líder'}
                </span>
              )}
              {isTiedFirstUnresolved && (
                <span className="text-[10px] uppercase tracking-wider text-amber-700 dark:text-amber-400 font-semibold hidden sm:inline">
                  · Empate 1º
                </span>
              )}
            </div>
          </div>

          {(sortMode === 'avg_interval' || sortMode === 'interval_stddev') ? (
            <div
              className="hidden xs:flex sm:flex px-2.5 py-1 rounded-md border text-[11px] items-center gap-1 font-mono tabular-nums whitespace-nowrap bg-[var(--studio-input)] text-[var(--studio-text-secondary)] border-[var(--studio-border)]"
              title={
                sortMode === 'avg_interval'
                  ? st.avgDrawsBetweenWins !== null
                    ? `Média de ${st.avgDrawsBetweenWins} sorteios entre vitórias`
                    : 'Requer 2+ vitórias'
                  : st.stdDevDrawsBetweenWins !== null
                  ? `Desvio padrão de ±${st.stdDevDrawsBetweenWins} sorteios entre vitórias`
                  : 'Requer 3+ vitórias'
              }
            >
              <Activity size={11} />
              {sortMode === 'avg_interval' ? (
                <span>
                  {st.avgDrawsBetweenWins !== null
                    ? `~${st.avgDrawsBetweenWins} sort.${st.avgDaysBetweenWins !== null ? ` · ${st.avgDaysBetweenWins}d` : ''}`
                    : st.hasWon
                    ? '1 vit.'
                    : '0 vit.'}
                </span>
              ) : (
                <span>
                  {st.stdDevDrawsBetweenWins !== null
                    ? `±${st.stdDevDrawsBetweenWins} sort.${st.stdDevDaysBetweenWins !== null ? ` · ±${st.stdDevDaysBetweenWins}d` : ''}`
                    : st.winsCount === 2
                    ? '1 interv.'
                    : st.hasWon
                    ? '1 vit.'
                    : '0 vit.'}
                </span>
              )}
            </div>
          ) : isSeasonActive && (
            <div
              className={`hidden xs:flex sm:flex px-2.5 py-1 rounded-md border text-[11px] items-center gap-1 font-mono tabular-nums whitespace-nowrap ${
                st.currentStreak >= 2
                  ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/40 font-semibold'
                  : isWonLatest
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35 font-semibold'
                  : !st.hasWon
                  ? 'bg-[var(--studio-input)] text-[var(--studio-text-muted)] border-[var(--studio-border)]'
                  : isLongSpell
                  ? 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30 font-semibold'
                  : 'bg-[var(--studio-input)] text-[var(--studio-text-secondary)] border-[var(--studio-border)]'
              }`}
              title={
                st.hasWon
                  ? isWonLatest
                    ? 'Venceu o sorteio mais recente'
                    : `${st.drawsWithoutWin} sorteio(s) e ${st.daysWithoutWin} dia(s) sem vencer`
                  : 'Sem vitórias neste período'
              }
            >
              {st.currentStreak >= 2 ? (
                <>
                  <Zap size={11} />
                  <span>{st.currentStreak} seguidas</span>
                </>
              ) : isWonLatest ? (
                <span>Último sorteio</span>
              ) : st.hasWon ? (
                <>
                  <Clock size={11} />
                  <span>
                    {st.drawsWithoutWin} sort. · {st.daysWithoutWin}d
                  </span>
                </>
              ) : (
                <span>0 vit.</span>
              )}
            </div>
          )}

          <span className="text-[var(--studio-text-muted)]">
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </span>
        </div>
      </button>

      {expanded && (
        <div className="px-3.5 pb-4 pt-3.5 border-t border-[var(--studio-border)] bg-[var(--studio-surface-elevated)] flex flex-col gap-4">
          {/* 6-cell hairline metrics grid (no nested card-in-card borders) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-px bg-[var(--studio-border)] rounded-xl overflow-hidden border border-[var(--studio-border)]">
            {/* 1. Share / Participação */}
            <div className="bg-[var(--studio-card)] p-3 flex flex-col justify-between">
              <span className="text-[11px] text-[var(--studio-text-muted)] font-medium">
                Participação nas Vitórias
              </span>
              <span className="text-base font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 mt-1">
                {st.winRate.toFixed(1)}%
              </span>
              <span className="text-[11px] text-[var(--studio-text-muted)] font-mono tabular-nums mt-0.5">
                {st.winsCount} de {st.totalDraws} {st.totalDraws === 1 ? 'sorteio' : 'sorteios'}
              </span>
            </div>

            {/* 2. Jejum Atual */}
            <div className="bg-[var(--studio-card)] p-3 flex flex-col justify-between">
              <span className="text-[11px] text-[var(--studio-text-muted)] font-medium">
                {isSeasonActive ? 'Jejum Atual' : 'Final da Temporada'}
              </span>
              <span className="text-base font-mono tabular-nums font-semibold text-[var(--studio-text)] mt-1">
                {!st.hasWon
                  ? `${st.totalDraws} sort.`
                  : st.drawsWithoutWin === 0
                  ? 'Em dia'
                  : `${st.drawsWithoutWin} sort.`}
              </span>
              <span className="text-[11px] text-[var(--studio-text-muted)] font-mono tabular-nums mt-0.5">
                {!st.hasWon
                  ? 'Nenhuma vitória ainda'
                  : st.drawsWithoutWin === 0
                  ? st.daysWithoutWin === 0
                    ? 'Venceu o último sorteio'
                    : `Último sorteio (${st.daysWithoutWin}d)`
                  : `${st.daysWithoutWin} ${st.daysWithoutWin === 1 ? 'dia' : 'dias'} desde a última`}
              </span>
            </div>

            {/* 3. Jejum Recorde */}
            <div className="bg-[var(--studio-card)] p-3 flex flex-col justify-between">
              <span className="text-[11px] text-[var(--studio-text-muted)] font-medium">
                Maior Jejum (Recorde)
              </span>
              <span className="text-base font-mono tabular-nums font-semibold text-[var(--studio-text)] mt-1">
                {st.hasWon ? `${st.maxDrawsWithoutWin} sort.` : '—'}
              </span>
              <span className="text-[11px] text-[var(--studio-text-muted)] font-mono tabular-nums mt-0.5">
                {st.hasWon
                  ? `Máximo de ${st.maxDaysWithoutWin} ${st.maxDaysWithoutWin === 1 ? 'dia' : 'dias'}`
                  : 'Sem histórico'}
              </span>
            </div>

            {/* 4. Desvio Entre Vitórias */}
            <div className="bg-[var(--studio-card)] p-3 flex flex-col justify-between">
              <span className="text-[11px] text-[var(--studio-text-muted)] font-medium">
                Desvio Entre Vitórias
              </span>
              <span className="text-base font-mono tabular-nums font-semibold text-[var(--studio-text)] mt-1">
                {st.stdDevDrawsBetweenWins !== null
                  ? `± ${st.stdDevDrawsBetweenWins} sort.`
                  : st.winsCount === 2
                  ? '1 intervalo'
                  : '—'}
              </span>
              <span className="text-[11px] text-[var(--studio-text-muted)] font-mono tabular-nums mt-0.5">
                {st.stdDevDrawsBetweenWins !== null
                  ? st.stdDevDaysBetweenWins !== null
                    ? `Desvio de ± ${st.stdDevDaysBetweenWins}d${st.maxStreak >= 2 ? ` · Seq. máx: ${st.maxStreak}` : ''}`
                    : `Variação entre vitórias${st.maxStreak >= 2 ? ` · Seq. máx: ${st.maxStreak}` : ''}`
                  : st.winsCount === 2
                  ? st.maxStreak >= 2
                    ? `Seq. de ${st.maxStreak} seguidas · 3+ p/ desvio`
                    : 'Requer 3+ vitórias p/ desvio'
                  : st.hasWon
                  ? 'Requer 2+ vitórias'
                  : 'Sem vitórias'}
              </span>
            </div>

            {/* 5. Ritmo / Frequência Média */}
            <div className="bg-[var(--studio-card)] p-3 flex flex-col justify-between">
              <span className="text-[11px] text-[var(--studio-text-muted)] font-medium">
                Ritmo Entre Vitórias
              </span>
              <span className="text-base font-mono tabular-nums font-semibold text-[var(--studio-text)] mt-1">
                {st.avgDrawsBetweenWins !== null
                  ? `A cada ${st.avgDrawsBetweenWins} sort.`
                  : st.hasWon && st.firstWinDrawNumber
                  ? `Sorteio #${st.firstWinDrawNumber}`
                  : '—'}
              </span>
              <span className="text-[11px] text-[var(--studio-text-muted)] font-mono tabular-nums mt-0.5">
                {st.avgDrawsBetweenWins !== null
                  ? st.avgDaysBetweenWins !== null
                    ? `Média de ${st.avgDaysBetweenWins} ${st.avgDaysBetweenWins === 1 ? 'dia' : 'dias'}`
                    : 'Média entre vitórias'
                  : st.hasWon
                  ? '1 vitória registrada'
                  : 'Requer 1ª vitória'}
              </span>
            </div>

            {/* 6. Dia + Forte */}
            <div className="bg-[var(--studio-card)] p-3 flex flex-col justify-between">
              <span className="text-[11px] text-[var(--studio-text-muted)] font-medium">
                Dia Mais Forte
              </span>
              <span className="text-base font-semibold text-[var(--studio-text)] mt-1 truncate">
                {weekdayLabel.main}
              </span>
              <span className="text-[11px] text-[var(--studio-text-muted)] mt-0.5 truncate">
                {weekdayLabel.sub}
              </span>
            </div>
          </div>

          {/* Season Draw Participation Strip */}
          {st.participationTimeline.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--studio-text-muted)]">
                <span className="font-medium text-[var(--studio-text-secondary)]">
                  Presença nos {st.totalDraws} sorteios do período
                </span>
                <span className="font-mono tabular-nums truncate">
                  {hoveredTick ? (
                    <span className={hoveredTick.won ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : ''}>
                      #{hoveredTick.drawNumber}
                      {hoveredTick.timestamp
                        ? ` · ${new Date(hoveredTick.timestamp).toLocaleDateString(i18n.language, {
                            day: '2-digit',
                            month: '2-digit',
                          })}`
                        : ''}
                      {hoveredTick.won ? ' · Venceu' : ' · Não sorteado'}
                    </span>
                  ) : (
                    `#1 → #${st.totalDraws}`
                  )}
                </span>
              </div>

              <div
                className="flex items-end gap-[2px] h-5 w-full overflow-x-auto no-scrollbar py-0.5"
                onMouseLeave={() => setHoveredTick(null)}
              >
                {st.participationTimeline.map((tick) => {
                  const dateTip = tick.timestamp
                    ? ` · ${new Date(tick.timestamp).toLocaleDateString(i18n.language)}`
                    : '';
                  const statusTip = tick.won
                    ? tick.type === 'grand_winner'
                      ? 'Grande Campeão!'
                      : 'Venceu!'
                    : 'Não sorteado';
                  return (
                    <div
                      key={tick.drawId + '-' + tick.drawNumber}
                      onMouseEnter={() => setHoveredTick(tick)}
                      title={`Sorteio #${tick.drawNumber}${dateTip} · ${statusTip}`}
                      className={`flex-1 min-w-[4px] max-w-[16px] rounded-[2px] transition-transform cursor-default ${
                        tick.won
                          ? tick.type === 'grand_winner'
                            ? 'h-4 bg-amber-500 dark:bg-amber-400'
                            : 'h-4 bg-emerald-500 dark:bg-emerald-400'
                          : 'h-1.5 bg-[var(--studio-border-strong)]/60 hover:bg-[var(--studio-text-muted)]'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Structured Victory History Timeline */}
          <div className="pt-1 border-t border-[var(--studio-border)]">
            <div className="flex items-center justify-between gap-2 mb-3 pt-2">
              <div className="flex items-center gap-2">
                <History size={14} className="text-[var(--studio-text-muted)]" />
                <p className="text-xs font-semibold text-[var(--studio-text)]">
                  Histórico de vitórias
                  <span className="ml-1.5 font-mono tabular-nums text-[var(--studio-text-muted)] font-normal">
                    ({st.winsCount})
                  </span>
                </p>
              </div>

              {st.winHistory.length > 1 && (
                <button
                  type="button"
                  onClick={() => setHistoryOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                  className="text-[11px] font-medium text-[var(--studio-text-secondary)] hover:text-[var(--studio-text)] flex items-center gap-1 px-2 py-1 rounded-md bg-[var(--studio-card)] border border-[var(--studio-border)] transition-colors whitespace-nowrap"
                >
                  {historyOrder === 'desc' ? <ArrowDown size={12} /> : <ArrowUp size={12} />}
                  <span>{historyOrder === 'desc' ? 'Mais recentes' : 'Mais antigas'}</span>
                </button>
              )}
            </div>

            {st.winHistory.length > 0 ? (
              <div className="flex flex-col">
                <div className="relative pl-5 space-y-2.5">
                  {/* Continuous vertical timeline rail */}
                  <div
                    className="absolute left-[6px] top-2 bottom-2 w-px bg-[var(--studio-border-strong)]"
                    aria-hidden="true"
                  />

                  {visibleHistory.map((ev, idx) => {
                    const { date, time } = formatDateTimeParts(ev.timestamp, i18n.language);
                    const isLatest = ev.winOrdinal === st.winsCount;
                    const isFirst = ev.winOrdinal === 1 && st.winsCount > 1;
                    const isGrand = ev.type === 'grand_winner';
                    const isConsecutive = ev.drawsSincePreviousWin === 0;

                    // Interval annotation shown below this item in desc, or above in asc
                    const intervalText =
                      ev.drawsSincePreviousWin !== null
                        ? formatIntervalSummary(ev.drawsSincePreviousWin, ev.daysSincePreviousWin)
                        : null;

                    return (
                      <div key={ev.drawId + '-' + ev.drawNumber} className="relative">
                        {/* Timeline node */}
                        <span
                          className={`absolute -left-[18px] top-1.5 w-2.5 h-2.5 rounded-full ring-2 ring-[var(--studio-surface-elevated)] ${
                            isGrand
                              ? 'bg-amber-500'
                              : isLatest
                              ? 'bg-emerald-500'
                              : 'bg-[var(--studio-accent-fg)]'
                          }`}
                          aria-hidden="true"
                        />

                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs">
                          <div className="flex items-center flex-wrap gap-1.5 min-w-0">
                            <span className="font-mono tabular-nums font-semibold text-[var(--studio-text)]">
                              {ev.winOrdinal}ª vitória
                            </span>
                            <span className="text-[var(--studio-text-muted)]" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-mono tabular-nums text-[var(--studio-text-secondary)]">
                              Sorteio #{ev.drawNumber}
                            </span>

                            {isGrand && (
                              <>
                                <span className="text-[var(--studio-text-muted)]" aria-hidden="true">
                                  ·
                                </span>
                                <span className="text-amber-700 dark:text-amber-400 font-semibold">
                                  Grande Campeão
                                </span>
                              </>
                            )}
                            {isLatest && (
                              <>
                                <span className="text-[var(--studio-text-muted)]" aria-hidden="true">
                                  ·
                                </span>
                                <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                                  Última
                                </span>
                              </>
                            )}
                            {isFirst && (
                              <>
                                <span className="text-[var(--studio-text-muted)]" aria-hidden="true">
                                  ·
                                </span>
                                <span className="text-[var(--studio-text-muted)]">Estreia</span>
                              </>
                            )}
                          </div>

                          <span className="font-mono tabular-nums text-[11px] text-[var(--studio-text-muted)] shrink-0">
                            {date}
                            {time ? ` · ${time}` : ''}
                          </span>
                        </div>

                        {intervalText && idx < visibleHistory.length - 1 && historyOrder === 'desc' && (
                          <p
                            className={`text-[11px] font-mono tabular-nums mt-1 ${
                              isConsecutive
                                ? 'text-amber-700 dark:text-amber-400 font-medium'
                                : 'text-[var(--studio-text-muted)]'
                            }`}
                          >
                            ↳ {intervalText}
                          </p>
                        )}
                        {intervalText && historyOrder === 'asc' && (
                          <p
                            className={`text-[11px] font-mono tabular-nums mt-0.5 ${
                              isConsecutive
                                ? 'text-amber-700 dark:text-amber-400 font-medium'
                                : 'text-[var(--studio-text-muted)]'
                            }`}
                          >
                            ↑ {intervalText}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {hasMoreHistory && (
                  <button
                    type="button"
                    onClick={() => setShowAllHistory((prev) => !prev)}
                    className="mt-3 self-start text-xs font-medium text-[var(--studio-accent-fg)] hover:opacity-80 transition-opacity"
                  >
                    {showAllHistory
                      ? 'Mostrar menos'
                      : `Ver todas as ${orderedHistory.length} vitórias (+${orderedHistory.length - 6})`}
                  </button>
                )}
              </div>
            ) : (
              <p className="text-xs text-[var(--studio-text-muted)]">
                Nenhuma vitória registrada neste período.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const ResultsModal = () => {
  const { t, i18n } = useTranslation();
  const isResultsModalOpen = useAppStore(s => s.isResultsModalOpen);
  const setIsResultsModalOpen = useAppStore(s => s.setIsResultsModalOpen);
  const results = useAppStore(s => s.results);
  const seasons = useAppStore(s => s.seasons);
  const tiebreakerSeasonId = useAppStore(s => s.tiebreakerSeasonId);
  const setTiebreakerSeasonId = useAppStore(s => s.setTiebreakerSeasonId);
  const resultsTargetSeasonId = useAppStore(s => s.resultsTargetSeasonId);
  const setResultsTargetSeasonId = useAppStore(s => s.setResultsTargetSeasonId);
  const resultsTargetTab = useAppStore(s => s.resultsTargetTab);
  const setResultsTargetTab = useAppStore(s => s.setResultsTargetTab);
  const [selectedSeasonId, setSelectedSeasonId] = useState<string>('all');

  const setResults = useAppStore(s => s.setResults);
  const items = useAppStore(s => s.items);
  const appTitle = useAppStore(s => s.title);

  const [activeTab, setActiveTab] = useState<'historico' | 'ranking' | 'importar'>('historico');
  const [isPosterModalOpen, setIsPosterModalOpen] = useState(false);

  useEffect(() => {
    if (isResultsModalOpen) {
      if (resultsTargetSeasonId) {
        setSelectedSeasonId(resultsTargetSeasonId);
        setResultsTargetSeasonId(null);
      } else {
        const activeSeason = seasons.find(s => !s.endDate);
        setSelectedSeasonId(activeSeason ? activeSeason.id : 'all');
      }
      if (resultsTargetTab) {
        setActiveTab(resultsTargetTab);
        setResultsTargetTab(null);
      }
    }
  }, [isResultsModalOpen, resultsTargetSeasonId, resultsTargetTab, seasons, setResultsTargetSeasonId, setResultsTargetTab]);

  useEffect(() => {
    if (!isResultsModalOpen || isPosterModalOpen || tiebreakerSeasonId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsResultsModalOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isResultsModalOpen, isPosterModalOpen, tiebreakerSeasonId, setIsResultsModalOpen]);

  const filteredBySeason = useMemo(() => {
    if (selectedSeasonId === "all") return results;
    const season = seasons.find(s => s.id === selectedSeasonId);
    if (!season) return results;
    const end = season.endDate || Infinity;
    return results.filter(r => (r.timestamp || 0) >= season.startDate && (r.timestamp || 0) <= end);
  }, [results, seasons, selectedSeasonId]);

  const currentSeason = useMemo(() => {
    if (selectedSeasonId === 'all') return null;
    return seasons.find(s => s.id === selectedSeasonId) || null;
  }, [selectedSeasonId, seasons]);

  const isSeasonActive = useMemo(() => {
    if (selectedSeasonId === 'all') return true;
    return currentSeason ? !currentSeason.endDate : true;
  }, [currentSeason, selectedSeasonId]);

  const isSeasonFinished = useMemo(() => {
    return selectedSeasonId !== 'all' && !isSeasonActive;
  }, [selectedSeasonId, isSeasonActive]);

  const [filterMode, setFilterMode] = useState<'draw' | 'date'>('draw');
  const [customStartDraw, setCustomStartDraw] = useState('');
  const [customEndDraw, setCustomEndDraw] = useState('');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [customInterval, setCustomInterval] = useState('10');
  const [intervalOrder, setIntervalOrder] = useState<'asc' | 'desc'>('desc');
  const [importText, setImportText] = useState('');
  const [isConfirmingClearAll, setIsConfirmingClearAll] = useState(false);
  const [isFilterCollapsed, setIsFilterCollapsed] = useState(true);

  const [drySpellSearch, setDrySpellSearch] = useState('');
  const [drySpellSort, setDrySpellSort] = useState<'wins' | 'current_spell' | 'record_spell' | 'avg_interval' | 'interval_stddev' | 'name'>('wins');
  const [drySpellOrder, setDrySpellOrder] = useState<'asc' | 'desc'>('desc');
  const [drySpellOnlyOnWheel, setDrySpellOnlyOnWheel] = useState(false);

  useEffect(() => {
    if (isSeasonFinished && drySpellSort === 'current_spell') {
      setDrySpellSort('wins');
    }
  }, [isSeasonFinished, drySpellSort]);

  const filteredResults = useMemo(() => {
    return filteredBySeason.filter((r, i) => {
      const originalIndex = filteredBySeason.length - i;

      if (filterMode === 'draw') {
        const start = parseInt(customStartDraw, 10);
        const end = parseInt(customEndDraw, 10);
        const min = Math.min(start, end);
        const max = Math.max(start, end);

        if (!isNaN(min) && originalIndex < min) return false;
        if (!isNaN(max) && originalIndex > max) return false;
      }

      if (filterMode === 'date') {
        if (customStartDate && r.timestamp) {
          const itemDate = new Date(r.timestamp);
          itemDate.setHours(0, 0, 0, 0);
          const startDate = new Date(customStartDate);
          startDate.setHours(0, 0, 0, 0);

          const localStartDate = new Date(startDate.getTime() + startDate.getTimezoneOffset() * 60000);
          if (itemDate < localStartDate) return false;
        }

        if (customEndDate && r.timestamp) {
          const itemDate = new Date(r.timestamp);
          itemDate.setHours(0, 0, 0, 0);
          const endDate = new Date(customEndDate);
          endDate.setHours(0, 0, 0, 0);

          const localEndDate = new Date(endDate.getTime() + endDate.getTimezoneOffset() * 60000);
          if (itemDate > localEndDate) return false;
        }
      }

      return true;
    });
  }, [filteredBySeason, customStartDraw, customEndDraw, customStartDate, customEndDate, filterMode]);

  const allParticipantStats = useMemo(() => {
    let refTimestamp: number | undefined = undefined;
    if (selectedSeasonId !== 'all') {
      const s = seasons.find(s => s.id === selectedSeasonId);
      if (s && s.endDate) {
        refTimestamp = s.endDate;
      }
    }
    if (filterMode === 'date' && customEndDate) {
      const parts = customEndDate.split('-').map(Number);
      if (parts.length === 3) {
        const endOfCustom = new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59, 999).getTime();
        refTimestamp = refTimestamp !== undefined ? Math.min(refTimestamp, endOfCustom) : endOfCustom;
      }
    } else if (filterMode === 'draw' && customEndDraw && filteredResults.length > 0) {
      const endNum = parseInt(customEndDraw, 10);
      if (!isNaN(endNum) && endNum < filteredBySeason.length) {
        const timestamps = filteredResults.map(r => r.timestamp).filter((t): t is number => !!t && t > 0);
        if (timestamps.length > 0) {
          const maxFilteredTs = Math.max(...timestamps);
          refTimestamp = refTimestamp !== undefined ? Math.min(refTimestamp, maxFilteredTs) : maxFilteredTs;
        }
      }
    }
    const tiebreakerWinnerName = isSeasonFinished ? currentSeason?.tiebreaker?.winnerName : undefined;
    return getParticipantStats(items, filteredResults, refTimestamp, isSeasonFinished)
      .sort((a, b) => compareParticipantsByWins(a, b, tiebreakerWinnerName));
  }, [items, filteredResults, filteredBySeason.length, selectedSeasonId, seasons, currentSeason, isSeasonFinished, filterMode, customEndDate, customEndDraw]);

  const currentSeasonTieSummary = useMemo(() => {
    if (!isSeasonFinished || !currentSeason) return null;
    return analyzeSeasonTie(currentSeason, results, items);
  }, [isSeasonFinished, currentSeason, results, items]);

  // True classification rank map (1-based) independent of search or alternative sort orders
  const classificationRankMap = useMemo(() => {
    const map = new Map<string, number>();
    allParticipantStats.forEach((p, idx) => {
      map.set(p.name.toLowerCase(), idx + 1);
    });
    return map;
  }, [allParticipantStats]);

  const scopedRankingStats = useMemo(() => {
    if (!isSeasonFinished && drySpellOnlyOnWheel) {
      return allParticipantStats.filter(p => p.isOnWheel);
    }
    return allParticipantStats;
  }, [allParticipantStats, drySpellOnlyOnWheel, isSeasonFinished]);

  const leaderParticipant = useMemo(() => {
    const top = scopedRankingStats.find(p => p.winsCount > 0);
    return top || null;
  }, [scopedRankingStats]);

  const longestDrySpellParticipant = useMemo(() => {
    const list = scopedRankingStats.filter(p => p.hasWon && p.winsCount > 0);
    if (list.length === 0) return null;
    return [...list].sort((a, b) => {
      if (b.drawsWithoutWin !== a.drawsWithoutWin) {
        return b.drawsWithoutWin - a.drawsWithoutWin;
      }
      return b.daysWithoutWin - a.daysWithoutWin;
    })[0];
  }, [scopedRankingStats]);

  const groupIntervalStats = useMemo(() => {
    return getGroupWinIntervalStats(scopedRankingStats, filteredResults);
  }, [scopedRankingStats, filteredResults]);

  const recordDrySpellParticipant = useMemo(() => {
    const list = scopedRankingStats.filter(p => p.hasWon);
    if (list.length === 0) return null;
    return [...list].sort((a, b) => {
      if (b.maxDrawsWithoutWin !== a.maxDrawsWithoutWin) {
        return b.maxDrawsWithoutWin - a.maxDrawsWithoutWin;
      }
      return b.maxDaysWithoutWin - a.maxDaysWithoutWin;
    })[0];
  }, [scopedRankingStats]);

  const winnersCountInScope = useMemo(() => {
    return scopedRankingStats.filter(s => s.hasWon).length;
  }, [scopedRankingStats]);

  const neverWonCount = useMemo(() => {
    return scopedRankingStats.filter(s => !s.hasWon).length;
  }, [scopedRankingStats]);

  const totalValidDraws = useMemo(() => {
    return allParticipantStats[0]?.totalDraws ?? filteredResults.filter(r => r.type === 'winner' || r.type === 'grand_winner' || !r.type).length;
  }, [allParticipantStats, filteredResults]);

  const filteredDrySpellList = useMemo(() => {
    let list = [...scopedRankingStats];

    if (drySpellSearch.trim()) {
      const q = drySpellSearch.toLowerCase().trim();
      list = list.filter(p => p.name.toLowerCase().includes(q));
    }

    const tiebreakerWinnerName = isSeasonFinished ? currentSeason?.tiebreaker?.winnerName : undefined;
    list.sort((a, b) => {
      if (drySpellSort === 'wins') {
        const res = compareParticipantsByWins(a, b, tiebreakerWinnerName);
        return drySpellOrder === 'desc' ? res : -res;
      }

      if (drySpellSort === 'current_spell' || drySpellSort === 'record_spell') {
        if (a.hasWon !== b.hasWon) {
          return a.hasWon ? -1 : 1;
        }
        if (!a.hasWon && !b.hasWon) {
          return a.name.localeCompare(b.name);
        }
      }

      if (drySpellSort === 'avg_interval') {
        const aValid = a.avgDrawsBetweenWins !== null;
        const bValid = b.avgDrawsBetweenWins !== null;
        if (aValid !== bValid) return aValid ? -1 : 1;
        if (!aValid && !bValid) {
          if (b.winsCount !== a.winsCount) return b.winsCount - a.winsCount;
          return a.name.localeCompare(b.name);
        }
      }

      if (drySpellSort === 'interval_stddev') {
        const aValid = a.stdDevDrawsBetweenWins !== null;
        const bValid = b.stdDevDrawsBetweenWins !== null;
        if (aValid !== bValid) return aValid ? -1 : 1;
        if (!aValid && !bValid) {
          if (b.winsCount !== a.winsCount) return b.winsCount - a.winsCount;
          return a.name.localeCompare(b.name);
        }
      }

      let comp = 0;
      if (drySpellSort === 'current_spell') {
        comp = a.drawsWithoutWin - b.drawsWithoutWin;
        if (comp === 0) comp = a.daysWithoutWin - b.daysWithoutWin;
      } else if (drySpellSort === 'record_spell') {
        comp = a.maxDrawsWithoutWin - b.maxDrawsWithoutWin;
        if (comp === 0) comp = a.maxDaysWithoutWin - b.maxDaysWithoutWin;
      } else if (drySpellSort === 'avg_interval') {
        comp = (a.avgDrawsBetweenWins ?? 0) - (b.avgDrawsBetweenWins ?? 0);
        if (comp === 0) comp = (a.avgDaysBetweenWins ?? 0) - (b.avgDaysBetweenWins ?? 0);
        if (comp === 0) comp = b.winsCount - a.winsCount;
      } else if (drySpellSort === 'interval_stddev') {
        comp = (a.stdDevDrawsBetweenWins ?? 0) - (b.stdDevDrawsBetweenWins ?? 0);
        if (comp === 0) comp = (a.stdDevDaysBetweenWins ?? 0) - (b.stdDevDaysBetweenWins ?? 0);
        if (comp === 0) comp = b.winsCount - a.winsCount;
      } else if (drySpellSort === 'name') {
        comp = a.name.localeCompare(b.name);
      }

      return drySpellOrder === 'desc' ? -comp : comp;
    });

    return list;
  }, [scopedRankingStats, drySpellSearch, drySpellSort, drySpellOrder, isSeasonFinished, currentSeason]);

  const exportResults = () => {
    if (filteredBySeason.length === 0) return;
    const csvContent = "data:text/csv;charset=utf-8,"
      + "Posição,Nome,Status,ID_do_Sorteio,Data\n"
      + filteredBySeason.map((r, i) => {
        const dateStr = r.timestamp ? new Date(r.timestamp).toLocaleDateString('pt-BR') : '';
        return `${filteredBySeason.length - i},"${r.text.replace(/"/g, '""')}","${r.type || 'winner'}","${r.drawId}","${dateStr}"`;
      }).join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "historico_roleta.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImport = () => {
    const lines = importText.split('\n').map(l => l.trim()).filter(l => l);
    if (!lines.length) return;

    const parseCSVLine = (str: string) => {
      const result = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < str.length; i++) {
        const char = str[i];
        if (char === '"' && str[i + 1] === '"' && inQuotes) {
          current += '"';
          i++;
        } else if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          result.push(current);
          current = '';
        } else {
          current += char;
        }
      }
      result.push(current);
      return result;
    };

    const isCSV = lines[0].includes('Posição,Nome,Status') || lines[0].includes('Posição,Text,Status');
    const startIndex = isCSV ? 1 : 0;

    const newResults = [];
    for (let i = startIndex; i < lines.length; i++) {
      const line = lines[i];
      if (isCSV) {
        const cols = parseCSVLine(line);
        if (cols.length >= 2) {
          const text = cols[1];
          const type = cols[2] === 'loser' ? 'loser' : 'winner';
          const drawId = cols[3] || `imported-${crypto.randomUUID()}`;
          const dateStr = cols[4];

          let timestamp = Date.now();
          if (dateStr) {
            const parts = dateStr.match(/(\d{2})\/(\d{2})\/(\d{4})(?:[ ,]+(\d{2}):(\d{2}):(\d{2}))?/);
            if (parts) {
              const [_, d, m, y, h, min, s] = parts;
              timestamp = new Date(parseInt(y), parseInt(m) - 1, parseInt(d), parseInt(h || '0'), parseInt(min || '0'), parseInt(s || '0')).getTime();
            } else {
              const parsed = Date.parse(dateStr);
              if (!isNaN(parsed)) timestamp = parsed;
            }
          }

          newResults.push({
            id: crypto.randomUUID(),
            text,
            weight: 1,
            enabled: true,
            drawId,
            type,
            timestamp,
          });
        }
      } else {
        let text = line;
        let timestamp = Date.now();

        const dateMatch = line.match(/(.*?)(?:,?\s*)(\d{2}\/\d{2}\/\d{4}(?:[ ,]+\d{2}:\d{2}:\d{2})?)$/);

        if (dateMatch) {
          text = dateMatch[1].trim();
          const dateStr = dateMatch[2];
          const parts = dateStr.match(/(\d{2})\/(\d{2})\/(\d{4})(?:[ ,]+(\d{2}):(\d{2}):(\d{2}))?/);
          if (parts) {
            const [_, d, m, y, h, min, s] = parts;
            timestamp = new Date(parseInt(y), parseInt(m) - 1, parseInt(d), parseInt(h || '0'), parseInt(min || '0'), parseInt(s || '0')).getTime();
          }
        }

        newResults.push({
          id: crypto.randomUUID(),
          text,
          weight: 1,
          enabled: true,
          drawId: `imported-${crypto.randomUUID()}`,
          type: 'winner' as const,
          timestamp,
        });
      }
    }

    setResults(prev => [...newResults, ...prev]);
    setImportText('');
    setActiveTab('historico');
  };

  const handleClearResults = () => {
    if (filteredResults.length === 0) return;
    setIsConfirmingClearAll(true);
  };

  const confirmClearAll = () => {
    const idsToRemove = new Set(filteredResults.map(r => r.drawId));
    setResults(prev => prev.filter(r => !idsToRemove.has(r.drawId)));
    setIsConfirmingClearAll(false);
  };

  const isBoxSelectedByDate = (res: any) => {
    if (!customStartDate && !customEndDate) return true;
    if (!res.timestamp) return false;

    const itemDate = new Date(res.timestamp);
    itemDate.setHours(0, 0, 0, 0);

    if (customStartDate) {
      const startDate = new Date(customStartDate);
      startDate.setHours(0, 0, 0, 0);
      const localStartDate = new Date(startDate.getTime() + startDate.getTimezoneOffset() * 60000);
      if (itemDate < localStartDate) return false;
    }

    if (customEndDate) {
      const endDate = new Date(customEndDate);
      endDate.setHours(0, 0, 0, 0);
      const localEndDate = new Date(endDate.getTime() + endDate.getTimezoneOffset() * 60000);
      if (itemDate > localEndDate) return false;
    }

    return true;
  };

  const isBoxSelected = (index: number) => {
    const start = parseInt(customStartDraw, 10);
    const end = parseInt(customEndDraw, 10);
    if (isNaN(start) && isNaN(end)) {
      return true;
    }
    if (!isNaN(start) && !isNaN(end)) {
      const min = Math.min(start, end);
      const max = Math.max(start, end);
      return index >= min && index <= max;
    }
    if (!isNaN(start)) return index === start;
    if (!isNaN(end)) return index === end;
    return false;
  };

  const handleBoxClick = (index: number) => {
    const start = parseInt(customStartDraw, 10);
    const end = parseInt(customEndDraw, 10);

    if (isNaN(start) || isNaN(end)) {
      setCustomStartDraw(index.toString());
      setCustomEndDraw(index.toString());
    } else {
      if (start === end) {
        if (index > start) {
          setCustomEndDraw(index.toString());
        } else {
          setCustomStartDraw(index.toString());
        }
      } else {
        setCustomStartDraw(index.toString());
        setCustomEndDraw(index.toString());
      }
    }
  };

  const quickSelects = useMemo(() => {
    if (filteredBySeason.length === 0) return [];
    const options = [];

    options.push({
      label: 'Todos',
      start: 1,
      end: filteredBySeason.length
    });

    const intervalSize = Math.max(1, parseInt(customInterval, 10) || 10);

    const chunks = Math.ceil(filteredBySeason.length / intervalSize);
    if (intervalOrder === 'asc') {
      for (let i = 0; i < chunks; i++) {
        const start = i * intervalSize + 1;
        const end = Math.min((i + 1) * intervalSize, filteredBySeason.length);
        options.push({
          label: `${start}-${end}`,
          start,
          end
        });
      }
    } else {
      for (let i = 0; i < chunks; i++) {
        const end = filteredBySeason.length - i * intervalSize;
        const start = Math.max(1, end - intervalSize + 1);
        options.push({
          label: `${end}-${start}`,
          start,
          end
        });
      }
    }
    return options;
  }, [filteredBySeason.length, customInterval, intervalOrder]);

  if (!isResultsModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={() => setIsResultsModalOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label={t('resultsModal.title')}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] sm:max-h-[86vh] bg-[var(--studio-surface)] border border-[var(--studio-border-strong)] text-[var(--studio-text)] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-[var(--studio-border)] bg-[var(--studio-surface-elevated)] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[var(--studio-card)] border border-[var(--studio-border)] flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
              <Trophy size={18} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-[var(--studio-text)] leading-tight">{t('resultsModal.title')}</h2>
              <p className="text-xs text-[var(--studio-text-muted)] mt-0.5">{t('resultsModal.subtitle')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsResultsModalOpen(false)}
            className="p-2 text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-card-hover)] rounded-lg transition-colors"
            aria-label="Fechar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Season Toolbar */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-[var(--studio-border)] flex flex-wrap gap-2.5 justify-between items-center bg-[var(--studio-input)]/70 shrink-0">
          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <span className="text-xs font-medium text-[var(--studio-text-muted)] shrink-0">Temporada:</span>
            <select
              value={selectedSeasonId}
              onChange={(e) => setSelectedSeasonId(e.target.value)}
              className="bg-[var(--studio-card)] border border-[var(--studio-border-strong)] rounded-lg px-3 py-1.5 text-xs sm:text-sm text-[var(--studio-text)] focus:outline-none focus:border-[var(--studio-accent)] w-full sm:max-w-[250px]"
            >
              <option value="all">Resultados Gerais (Tudo)</option>
              {seasons.map(s => (
                <option key={s.id} value={s.id}>{s.name} {!s.endDate ? '(Ativa)' : ''}</option>
              )).reverse()}
            </select>
          </div>

          <Button
            type="button"
            size="sm"
            variant="success"
            onClick={() => setIsPosterModalOpen(true)}
            className="gap-1.5 shrink-0"
            title="Escolha as opções e baixe a imagem oficial de resultados"
          >
            <Sparkles size={14} />
            <span>Exportar Pôster</span>
          </Button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex w-full bg-[var(--studio-surface-elevated)] border-b border-[var(--studio-border)] shrink-0 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab('historico')}
            className={`flex-1 min-w-[110px] text-xs sm:text-sm font-semibold py-3 px-3 transition-colors border-b-2 whitespace-nowrap ${
              activeTab === 'historico'
                ? 'text-[var(--studio-text)] border-[var(--studio-accent)] bg-[var(--studio-accent-soft)]'
                : 'text-[var(--studio-text-muted)] border-transparent hover:text-[var(--studio-text)] hover:bg-[var(--studio-card-hover)]/40'
            }`}
          >
            {t('resultsModal.tabs.history')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ranking')}
            className={`flex-1 min-w-[130px] text-xs sm:text-sm font-semibold py-3 px-3 transition-colors border-b-2 flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === 'ranking'
                ? 'text-amber-700 dark:text-amber-300 border-amber-500 bg-amber-500/[0.08]'
                : 'text-[var(--studio-text-muted)] border-transparent hover:text-[var(--studio-text)] hover:bg-[var(--studio-card-hover)]/40'
            }`}
          >
            <Trophy size={14} className={activeTab === 'ranking' ? "text-amber-600 dark:text-amber-400 shrink-0" : "text-[var(--studio-text-muted)] shrink-0"} />
            {t('resultsModal.tabs.ranking')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('importar')}
            className={`flex-1 min-w-[110px] text-xs sm:text-sm font-semibold py-3 px-3 transition-colors border-b-2 whitespace-nowrap ${
              activeTab === 'importar'
                ? 'text-[var(--studio-text)] border-[var(--studio-accent)] bg-[var(--studio-accent-soft)]'
                : 'text-[var(--studio-text-muted)] border-transparent hover:text-[var(--studio-text)] hover:bg-[var(--studio-card-hover)]/40'
            }`}
          >
            {t('resultsModal.tabs.import')}
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 flex-1 overflow-y-auto custom-scrollbar flex flex-col gap-4">

          {!isSeasonActive && currentSeason && (
            <div className="flex items-center gap-2 px-3 py-2 bg-amber-500/[0.08] border border-amber-500/25 rounded-lg shrink-0">
              <Clock size={13} className="text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="text-xs font-medium text-amber-800 dark:text-amber-300 font-mono tabular-nums">
                Temporada encerrada em {new Date(currentSeason.endDate!).toLocaleDateString(i18n.language)}
              </span>
            </div>
          )}

          {(activeTab === 'historico' || activeTab === 'ranking') && (
            <div className="flex flex-col pb-2 border-b border-[var(--studio-border)] shrink-0">
              <button
                type="button"
                onClick={() => setIsFilterCollapsed(!isFilterCollapsed)}
                className="flex items-center justify-between w-full py-1.5 text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] transition-colors"
              >
                <div className="flex items-center gap-2">
                  <ListOrdered size={16} />
                  <span className="text-xs sm:text-sm font-medium">{t('resultsModal.filter.title')}</span>
                </div>
                {isFilterCollapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
              </button>

              {!isFilterCollapsed && (
                <div className="flex flex-col gap-3 bg-[var(--studio-surface-elevated)] p-4 rounded-xl border border-[var(--studio-border)] mt-2">
                  <div className="flex flex-col sm:flex-row gap-5">
                    <div className="flex flex-col gap-3 sm:w-64 shrink-0">
                      <div className="flex bg-[var(--studio-input)] p-1 rounded-lg border border-[var(--studio-border)]">
                        <button
                          type="button"
                          onClick={() => setFilterMode('draw')}
                          className={`flex-1 text-xs font-semibold py-1.5 px-2 rounded-md transition-colors ${filterMode === 'draw' ? 'bg-[var(--studio-card)] text-[var(--studio-accent-fg)] border border-[var(--studio-border-strong)]' : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'}`}
                        >
                          {t('resultsModal.filter.typeDraw')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setFilterMode('date')}
                          className={`flex-1 text-xs font-semibold py-1.5 px-2 rounded-md transition-colors ${filterMode === 'date' ? 'bg-[var(--studio-card)] text-[var(--studio-accent-fg)] border border-[var(--studio-border-strong)]' : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'}`}
                        >
                          {t('resultsModal.filter.typeDate')}
                        </button>
                      </div>

                      {filterMode === 'draw' && (
                        <div className="flex flex-col gap-2.5">
                          <div className="flex items-center gap-2 w-full">
                            <label className="text-xs font-medium text-[var(--studio-text-muted)] flex-1">{t('resultsModal.filter.groupBy')}</label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min="1"
                                value={customInterval}
                                onChange={(e) => setCustomInterval(e.target.value)}
                                className="bg-[var(--studio-input)] border border-[var(--studio-border-strong)] rounded-lg px-2.5 py-1 w-16 text-xs text-[var(--studio-text)] font-mono tabular-nums focus:outline-none focus:border-[var(--studio-accent)]"
                              />
                              <button
                                type="button"
                                onClick={() => setIntervalOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
                                className="p-1.5 bg-[var(--studio-input)] border border-[var(--studio-border-strong)] rounded-lg text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] transition-colors"
                                aria-label="Inverter ordem"
                              >
                                {intervalOrder === 'asc' ? <ArrowDown size={14} /> : <ArrowUp size={14} />}
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 w-full">
                            <label className="text-xs font-medium text-[var(--studio-text-muted)] flex-1">{t('resultsModal.filter.start')}</label>
                            <input
                              type="number"
                              min="1"
                              placeholder="20"
                              value={customStartDraw}
                              onChange={(e) => setCustomStartDraw(e.target.value)}
                              className="bg-[var(--studio-input)] border border-[var(--studio-border-strong)] rounded-lg px-2.5 py-1 w-24 text-xs text-[var(--studio-text)] font-mono tabular-nums focus:outline-none focus:border-[var(--studio-accent)]"
                            />
                          </div>

                          <div className="flex items-center gap-2 w-full">
                            <label className="text-xs font-medium text-[var(--studio-text-muted)] flex-1">{t('resultsModal.filter.end')}</label>
                            <input
                              type="number"
                              min="1"
                              placeholder="30"
                              value={customEndDraw}
                              onChange={(e) => setCustomEndDraw(e.target.value)}
                              className="bg-[var(--studio-input)] border border-[var(--studio-border-strong)] rounded-lg px-2.5 py-1 w-24 text-xs text-[var(--studio-text)] font-mono tabular-nums focus:outline-none focus:border-[var(--studio-accent)]"
                            />
                          </div>
                        </div>
                      )}

                      {filterMode === 'date' && (
                        <div className="flex flex-col gap-2.5">
                          <div className="flex items-center gap-2 w-full">
                            <label className="text-xs font-medium text-[var(--studio-text-muted)] flex-1">{t('resultsModal.filter.startDate')}</label>
                            <input
                              type="date"
                              value={customStartDate}
                              onChange={(e) => setCustomStartDate(e.target.value)}
                              className="bg-[var(--studio-input)] border border-[var(--studio-border-strong)] rounded-lg px-2 py-1 w-32 text-xs text-[var(--studio-text)] font-mono focus:outline-none focus:border-[var(--studio-accent)]"
                            />
                          </div>

                          <div className="flex items-center gap-2 w-full">
                            <label className="text-xs font-medium text-[var(--studio-text-muted)] flex-1">{t('resultsModal.filter.endDate')}</label>
                            <input
                              type="date"
                              value={customEndDate}
                              onChange={(e) => setCustomEndDate(e.target.value)}
                              className="bg-[var(--studio-input)] border border-[var(--studio-border-strong)] rounded-lg px-2 py-1 w-32 text-xs text-[var(--studio-text)] font-mono focus:outline-none focus:border-[var(--studio-accent)]"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col gap-3 flex-1">
                      {filterMode === 'draw' && quickSelects.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {quickSelects.map((opt, idx) => (
                            <button
                              type="button"
                              key={idx}
                              onClick={() => {
                                setCustomStartDraw(opt.start.toString());
                                setCustomEndDraw(opt.end.toString());
                              }}
                              className="px-2.5 py-1 text-[11px] font-mono tabular-nums font-semibold bg-[var(--studio-input)] text-[var(--studio-text-secondary)] rounded-md hover:bg-[var(--studio-card)] hover:text-[var(--studio-text)] transition-colors border border-[var(--studio-border)]"
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {filteredBySeason.length > 0 && (
                        <div className="flex flex-col">
                          {filterMode === 'date' && (
                            <div className="text-[11px] font-medium text-[var(--studio-text-muted)] mb-2">
                              {t('resultsModal.filter.selected')}{' '}
                              <strong className="text-[var(--studio-text)] font-mono tabular-nums ml-1">
                                {filteredBySeason.filter(r => isBoxSelectedByDate(r)).length}
                              </strong>
                            </div>
                          )}
                          <div className="flex flex-wrap gap-1 p-0.5">
                            {Array.from({ length: filteredBySeason.length }).map((_, i) => {
                              const index = i + 1;
                              const res = filteredBySeason[filteredBySeason.length - index];
                              const selected = filterMode === 'draw' ? isBoxSelected(index) : isBoxSelectedByDate(res);
                              return (
                                <button
                                  type="button"
                                  key={index}
                                  onClick={() => {
                                    if (filterMode === 'date') setFilterMode('draw');
                                    handleBoxClick(index);
                                  }}
                                  className={`w-4 h-4 rounded-[3px] transition-all duration-150 ${
                                    selected
                                      ? 'ring-1 ring-[var(--studio-text)]/80 ring-offset-1 ring-offset-[var(--studio-surface-elevated)] opacity-100 z-10'
                                      : 'opacity-35 hover:opacity-90'
                                  }`}
                                  style={{
                                    backgroundColor: res.color || '#3b82f6'
                                  }}
                                  title={`${t("resultsModal.draw")} ${index}: ${res.text}`}
                                />
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'historico' && (
            <div className="flex flex-col">
              <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
                <span className="text-xs sm:text-sm font-medium text-[var(--studio-text-muted)] font-mono tabular-nums">
                  {t('resultsModal.history.showing')} <strong className="text-[var(--studio-text)]">{filteredResults.length}</strong> {t('resultsModal.history.results')}
                </span>
                <div className="flex items-center gap-3">
                  {filteredBySeason.length > 0 && (
                    <button
                      type="button"
                      onClick={exportResults}
                      className="text-xs sm:text-sm text-[var(--studio-accent-fg)] hover:opacity-80 transition-opacity font-semibold flex items-center gap-1.5"
                    >
                      <Download size={15} /> {t('resultsModal.history.export')}
                    </button>
                  )}
                  {filteredBySeason.length > 0 && (
                    isConfirmingClearAll ? (
                      <div className="flex items-center gap-1.5 bg-red-500/10 border border-red-500/30 rounded-lg px-2 py-1">
                        <span className="text-xs text-red-700 dark:text-red-300 font-medium">Limpar tudo?</span>
                        <button
                          type="button"
                          onClick={confirmClearAll}
                          className="p-1 text-red-600 dark:text-red-400 hover:text-white hover:bg-red-600 rounded transition-colors"
                          title="Sim"
                        >
                          <Check size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsConfirmingClearAll(false)}
                          className="p-1 text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-card-hover)] rounded transition-colors"
                          title="Não"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={handleClearResults}
                        className="text-xs sm:text-sm text-red-600 dark:text-red-400 hover:opacity-80 transition-opacity font-semibold flex items-center gap-1.5"
                      >
                        <Trash2 size={15} /> {t('resultsModal.history.clearAll')}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="space-y-2 pb-2 flex flex-col">
                {filteredResults.length === 0 ? (
                  <div className="flex flex-col items-center justify-center text-[var(--studio-text-muted)] gap-3 py-10">
                    <div className="p-3.5 bg-[var(--studio-card)] rounded-xl border border-[var(--studio-border)]">
                      <ListOrdered size={32} />
                    </div>
                    <p className="text-sm font-medium">{t('resultsModal.history.empty')}</p>
                  </div>
                ) : (
                  filteredResults.map((result) => {
                    const originalIndex = filteredBySeason.length - filteredBySeason.findIndex(r => r.drawId === result.drawId);
                    const dateLabel = result.timestamp ? new Date(result.timestamp).toLocaleDateString(i18n.language) : t('resultsModal.history.unknownDate');
                    return (
                      <ResultItem
                        key={result.drawId}
                        result={result}
                        index={originalIndex}
                        dateLabel={dateLabel}
                        onRemove={(resultToRemove) => {
                          setResults(prev => prev.filter(r => r.drawId !== resultToRemove.drawId));
                        }}
                      />
                    );
                  })
                )}
              </div>
            </div>
          )}

          {activeTab === 'ranking' && (
            <div className="flex flex-col gap-3">
              {/* Season Tiebreaker Banner (Resolved or Pending) */}
              {isSeasonFinished && currentSeason && currentSeason.tiebreaker && (
                <div className="bg-amber-500/[0.08] border border-amber-500/40 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="p-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                      <Scale size={15} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-[var(--studio-text)]">
                        Desempate realizado · Campeão: {currentSeason.tiebreaker.winnerName}
                      </p>
                      <p className="text-xs text-[var(--studio-text-secondary)] mt-0.5">
                        {currentSeason.tiebreaker.method === 'wheel'
                          ? 'Definido por rodada de desempate na roleta'
                          : 'Definido por desempate manual (fora da roleta)'}
                        {currentSeason.tiebreaker.tiedParticipants.length > 0 && (
                          <>
                            {' · '}Empate com {currentSeason.tiebreaker.tiedWinsCount}{' '}
                            {currentSeason.tiebreaker.tiedWinsCount === 1 ? 'vitória' : 'vitórias'} (
                            {currentSeason.tiebreaker.tiedParticipants.join(', ')})
                          </>
                        )}
                        {currentSeason.tiebreaker.note ? ` · ${currentSeason.tiebreaker.note}` : ''}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setTiebreakerSeasonId(currentSeason.id)}
                    className="gap-1.5 shrink-0 whitespace-nowrap"
                  >
                    <Scale size={14} />
                    <span>Alterar desempate</span>
                  </Button>
                </div>
              )}

              {isSeasonFinished && currentSeason && !currentSeason.tiebreaker && currentSeasonTieSummary?.isTied && (
                <div className="bg-amber-500/[0.08] border border-amber-500/45 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="p-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                      <AlertCircle size={15} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-amber-800 dark:text-amber-200">
                        Temporada encerrada empatada em 1º lugar
                      </p>
                      <p className="text-xs text-[var(--studio-text-secondary)] mt-0.5">
                        {currentSeasonTieSummary.tiedLeaders.map((l) => l.name).join(', ')} terminaram com{' '}
                        <span className="font-mono tabular-nums font-semibold">
                          {currentSeasonTieSummary.topWinsCount}
                        </span>{' '}
                        {currentSeasonTieSummary.topWinsCount === 1 ? 'vitória' : 'vitórias'}. Execute uma rodada de desempate ou escolha manualmente.
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="amber"
                    onClick={() => setTiebreakerSeasonId(currentSeason.id)}
                    className="gap-1.5 shrink-0 whitespace-nowrap"
                  >
                    <Scale size={14} />
                    <span>Resolver desempate</span>
                  </Button>
                </div>
              )}

              {/* Summary Header Strip (4 clean KPIs) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
                {/* 1. Leader / Champion */}
                <div className="bg-amber-500/[0.08] border border-amber-500/35 rounded-xl px-3 py-2.5 flex items-center gap-2.5">
                  <div className="p-1.5 bg-amber-500/15 rounded-lg border border-amber-500/30 text-amber-600 dark:text-amber-400 shrink-0">
                    <Crown size={15} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] text-amber-800 dark:text-amber-300/90 font-medium truncate">
                      {isSeasonFinished
                        ? currentSeason?.tiebreaker
                          ? 'Campeão · Desempate'
                          : currentSeasonTieSummary?.isTied
                          ? 'Empate na Liderança'
                          : 'Campeão'
                        : 'Líder Atual'}
                    </p>
                    <p className="text-sm font-semibold text-[var(--studio-text)] truncate">
                      {isSeasonFinished && !currentSeason?.tiebreaker && currentSeasonTieSummary?.isTied
                        ? `${currentSeasonTieSummary.tiedLeaders.length} empatados`
                        : leaderParticipant
                        ? leaderParticipant.name
                        : '-'}
                    </p>
                    <p className="text-[11px] text-amber-800/90 dark:text-amber-300/80 font-mono tabular-nums truncate">
                      {isSeasonFinished && !currentSeason?.tiebreaker && currentSeasonTieSummary?.isTied
                        ? `${currentSeasonTieSummary.topWinsCount} vit. cada`
                        : leaderParticipant
                        ? `${leaderParticipant.winsCount} vit. · ${leaderParticipant.winRate.toFixed(1)}%`
                        : 'Sem vitórias'}
                    </p>
                  </div>
                </div>

                {/* 2. Total Draws & Coverage */}
                <div className="bg-[var(--studio-card)] border border-[var(--studio-border)] rounded-xl px-3 py-2.5 flex items-center gap-2.5">
                  <div className="p-1.5 bg-[var(--studio-accent-soft)] rounded-lg border border-[var(--studio-accent)]/25 text-[var(--studio-accent-fg)] shrink-0">
                    <Trophy size={15} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] text-[var(--studio-text-muted)] font-medium truncate">
                      Sorteios Realizados
                    </p>
                    <p className="text-sm font-semibold text-[var(--studio-text)] font-mono tabular-nums truncate">
                      {totalValidDraws} {totalValidDraws === 1 ? 'sorteio' : 'sorteios'}
                    </p>
                    <p className="text-[11px] text-[var(--studio-text-muted)] font-mono tabular-nums truncate">
                      {winnersCountInScope} de {scopedRankingStats.length} venceram
                    </p>
                  </div>
                </div>

                {/* 3. Longest Current Dry Spell (Active) or Win Interval Mean & StdDev (Finished) */}
                {isSeasonFinished ? (
                  <div
                    className="bg-[var(--studio-card)] border border-[var(--studio-border)] rounded-xl px-3 py-2.5 flex items-center gap-2.5"
                    title={
                      groupIntervalStats.avgDrawsBetweenWins !== null
                        ? `Média de ${groupIntervalStats.avgDrawsBetweenWins} sorteios${
                            groupIntervalStats.stdDevDrawsBetweenWins !== null
                              ? ` (±${groupIntervalStats.stdDevDrawsBetweenWins})`
                              : ''
                          }${
                            groupIntervalStats.avgDaysBetweenWins !== null
                              ? ` · ${groupIntervalStats.avgDaysBetweenWins} dias${
                                  groupIntervalStats.stdDevDaysBetweenWins !== null
                                    ? ` (±${groupIntervalStats.stdDevDaysBetweenWins}d)`
                                    : ''
                                }`
                              : ''
                          } entre vitórias`
                        : undefined
                    }
                  >
                    <div className="p-1.5 bg-emerald-500/12 rounded-lg border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 shrink-0">
                      <Activity size={15} />
                    </div>
                    <div className="min-w-0 flex-1">
                      {groupIntervalStats.avgDrawsBetweenWins !== null ? (
                        groupIntervalStats.avgDaysBetweenWins !== null &&
                        (groupIntervalStats.avgDaysBetweenWins > 0 ||
                          (groupIntervalStats.stdDevDaysBetweenWins ?? 0) > 0) ? (
                          <>
                            <p className="text-[11px] text-[var(--studio-text-muted)] font-medium truncate">
                              Intervalo de Vitórias
                            </p>
                            <p className="text-sm font-semibold text-[var(--studio-text)] font-mono tabular-nums truncate">
                              {groupIntervalStats.avgDaysBetweenWins}d
                              {groupIntervalStats.stdDevDaysBetweenWins !== null
                                ? ` (±${groupIntervalStats.stdDevDaysBetweenWins}d)`
                                : ''}
                            </p>
                            <p className="text-[11px] text-[var(--studio-text-muted)] font-mono tabular-nums truncate">
                              {groupIntervalStats.avgDrawsBetweenWins} sort.
                              {groupIntervalStats.stdDevDrawsBetweenWins !== null
                                ? ` (±${groupIntervalStats.stdDevDrawsBetweenWins})`
                                : ''}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="text-[11px] text-[var(--studio-text-muted)] font-medium truncate">
                              Intervalo de Vitórias
                            </p>
                            <p className="text-sm font-semibold text-[var(--studio-text)] font-mono tabular-nums truncate">
                              {groupIntervalStats.avgDrawsBetweenWins} sort.
                            </p>
                            <p className="text-[11px] text-[var(--studio-text-muted)] font-mono tabular-nums truncate">
                              {groupIntervalStats.stdDevDrawsBetweenWins !== null
                                ? `Desvio ±${groupIntervalStats.stdDevDrawsBetweenWins} sort.`
                                : `${groupIntervalStats.intervalCount} intervalo`}
                            </p>
                          </>
                        )
                      ) : groupIntervalStats.avgDaysBetweenDraws !== null ? (
                        <>
                          <p className="text-[11px] text-[var(--studio-text-muted)] font-medium truncate">
                            Intervalo de Sorteios
                          </p>
                          <p className="text-sm font-semibold text-[var(--studio-text)] font-mono tabular-nums truncate">
                            {groupIntervalStats.avgDaysBetweenDraws}d
                          </p>
                          <p className="text-[11px] text-[var(--studio-text-muted)] font-mono tabular-nums truncate">
                            {groupIntervalStats.stdDevDaysBetweenDraws !== null
                              ? `Desvio ±${groupIntervalStats.stdDevDaysBetweenDraws}d`
                              : '1 vit. por vencedor'}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="text-[11px] text-[var(--studio-text-muted)] font-medium truncate">
                            Intervalo de Vitórias
                          </p>
                          <p className="text-sm font-semibold text-[var(--studio-text)] font-mono tabular-nums truncate">
                            —
                          </p>
                          <p className="text-[11px] text-[var(--studio-text-muted)] font-mono tabular-nums truncate">
                            Sem intervalos
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="bg-[var(--studio-card)] border border-[var(--studio-border)] rounded-xl px-3 py-2.5 flex items-center gap-2.5">
                    <div className="p-1.5 bg-amber-500/12 rounded-lg border border-amber-500/25 text-amber-600 dark:text-amber-400 shrink-0">
                      <Flame size={15} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] text-[var(--studio-text-muted)] font-medium truncate">
                        {t('resultsModal.drySpell.longestSpell')}
                      </p>
                      <p className="text-sm font-semibold text-[var(--studio-text)] truncate">
                        {longestDrySpellParticipant ? longestDrySpellParticipant.name : '-'}
                      </p>
                      <p className="text-[11px] text-[var(--studio-text-muted)] font-mono tabular-nums truncate">
                        {longestDrySpellParticipant
                          ? `${longestDrySpellParticipant.drawsWithoutWin} sort. · ${longestDrySpellParticipant.daysWithoutWin}d`
                          : 'Nenhum jejum'}
                      </p>
                    </div>
                  </div>
                )}

                {/* 4. Never Won (Active) or Record Dry Spell (Finished) */}
                {isSeasonFinished ? (
                  <div className="bg-[var(--studio-card)] border border-[var(--studio-border)] rounded-xl px-3 py-2.5 flex items-center gap-2.5">
                    <div className="p-1.5 bg-[var(--studio-input)] rounded-lg border border-[var(--studio-border)] text-[var(--studio-text-muted)] shrink-0">
                      <Clock size={15} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] text-[var(--studio-text-muted)] font-medium truncate">
                        Jejum Recorde
                      </p>
                      <p className="text-sm font-semibold text-[var(--studio-text)] truncate">
                        {recordDrySpellParticipant ? recordDrySpellParticipant.name : '-'}
                      </p>
                      <p className="text-[11px] text-[var(--studio-text-muted)] font-mono tabular-nums truncate">
                        {recordDrySpellParticipant
                          ? `${recordDrySpellParticipant.maxDrawsWithoutWin} sort. · ${recordDrySpellParticipant.maxDaysWithoutWin}d`
                          : '—'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="bg-[var(--studio-card)] border border-[var(--studio-border)] rounded-xl px-3 py-2.5 flex items-center gap-2.5">
                    <div className="p-1.5 bg-[var(--studio-input)] rounded-lg border border-[var(--studio-border)] text-[var(--studio-text-muted)] shrink-0">
                      <Users size={15} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] text-[var(--studio-text-muted)] font-medium truncate">
                        {t('resultsModal.drySpell.neverWonCount')}
                      </p>
                      <p className="text-sm font-semibold text-[var(--studio-text)] font-mono tabular-nums truncate">
                        {neverWonCount} {neverWonCount === 1 ? 'participante' : 'participantes'}
                      </p>
                      <p className="text-[11px] text-[var(--studio-text-muted)] font-mono tabular-nums truncate">
                        {scopedRankingStats.length > 0
                          ? `${Math.round((neverWonCount / scopedRankingStats.length) * 100)}% do grupo`
                          : '—'}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Search & Sort Controls */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shrink-0 bg-[var(--studio-surface-elevated)] p-2.5 rounded-xl border border-[var(--studio-border)]">
                <div className="relative flex-1">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--studio-text-muted)]" />
                  <Input
                    type="text"
                    value={drySpellSearch}
                    onChange={(e) => setDrySpellSearch(e.target.value)}
                    placeholder={t('resultsModal.drySpell.searchPlaceholder')}
                    className="pl-8 py-1.5 text-xs min-h-[36px]"
                  />
                </div>

                <div className="flex items-center flex-wrap gap-3 shrink-0">
                  {!isSeasonFinished && (
                    <>
                      <div className="flex items-center gap-2">
                        <Toggle
                          enabled={drySpellOnlyOnWheel}
                          onChange={setDrySpellOnlyOnWheel}
                          aria-label={t('resultsModal.drySpell.onlyOnWheel')}
                        />
                        <span
                          onClick={() => setDrySpellOnlyOnWheel(!drySpellOnlyOnWheel)}
                          className="text-xs text-[var(--studio-text-secondary)] font-medium cursor-pointer select-none whitespace-nowrap"
                        >
                          {t('resultsModal.drySpell.onlyOnWheel')}
                        </span>
                      </div>

                      <div className="w-px h-4 bg-[var(--studio-border)] hidden sm:block" />
                    </>
                  )}

                  <div className="flex items-center gap-1.5 shrink-0">
                    <label className="text-xs text-[var(--studio-text-muted)] font-medium whitespace-nowrap hidden sm:block">
                      {t('resultsModal.drySpell.sortBy')}
                    </label>
                    <div className="flex items-center gap-1">
                      <select
                        value={drySpellSort}
                        onChange={(e: any) => setDrySpellSort(e.target.value)}
                        className="bg-[var(--studio-input)] border border-[var(--studio-border-strong)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--studio-text)] focus:outline-none focus:border-amber-500"
                      >
                        <option value="wins">{t('resultsModal.drySpell.sortWins')}</option>
                        {!isSeasonFinished && (
                          <option value="current_spell">{t('resultsModal.drySpell.sortCurrentSpell')}</option>
                        )}
                        <option value="record_spell">{t('resultsModal.drySpell.sortRecordSpell')}</option>
                        <option value="avg_interval">Média Entre Vitórias</option>
                        <option value="interval_stddev">Desvio Entre Vitórias</option>
                        <option value="name">{t('resultsModal.drySpell.sortName')}</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => setDrySpellOrder(drySpellOrder === 'asc' ? 'desc' : 'asc')}
                        className={`p-1.5 rounded-lg border transition-colors bg-[var(--studio-input)] border-[var(--studio-border-strong)] hover:bg-[var(--studio-card)] ${
                          drySpellOrder === 'desc' ? 'text-amber-600 dark:text-amber-400' : 'text-[var(--studio-accent-fg)]'
                        }`}
                        title={drySpellOrder === 'asc' ? t('resultsModal.drySpell.ascending') : t('resultsModal.drySpell.descending')}
                        aria-label={drySpellOrder === 'asc' ? t('resultsModal.drySpell.ascending') : t('resultsModal.drySpell.descending')}
                      >
                        {drySpellOrder === 'asc' ? <SortAsc size={15} /> : <SortDesc size={15} />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* List of participants */}
              <div className="space-y-2 pb-1 flex flex-col">
                {filteredDrySpellList.length === 0 ? (
                  <div className="flex flex-col items-center justify-center text-[var(--studio-text-muted)] gap-3 py-10">
                    <Clock size={32} />
                    <p className="text-sm">{t('resultsModal.drySpell.noParticipants')}</p>
                  </div>
                ) : (
                  filteredDrySpellList.map((st) => {
                    const trueRank = classificationRankMap.get(st.name.toLowerCase()) ?? 1;
                    const isTiebreakerWinner =
                      isSeasonFinished &&
                      Boolean(currentSeason?.tiebreaker) &&
                      st.name.trim().toLowerCase() ===
                        currentSeason!.tiebreaker!.winnerName.trim().toLowerCase();
                    const isTiedFirstUnresolved =
                      isSeasonFinished &&
                      !currentSeason?.tiebreaker &&
                      Boolean(currentSeasonTieSummary?.isTied) &&
                      st.winsCount > 0 &&
                      st.winsCount === currentSeasonTieSummary!.topWinsCount;
                    const isLeader =
                      !isTiedFirstUnresolved &&
                      leaderParticipant !== null &&
                      st.winsCount > 0 &&
                      st.name.toLowerCase() === leaderParticipant.name.toLowerCase();

                    return (
                      <RankingItem
                        key={st.name}
                        st={st}
                        rank={trueRank}
                        t={t}
                        i18n={i18n}
                        isSeasonActive={isSeasonActive}
                        isLeader={isLeader}
                        isTiebreakerWinner={isTiebreakerWinner}
                        isTiedFirstUnresolved={isTiedFirstUnresolved}
                        sortMode={drySpellSort}
                      />
                    );
                  })
                )}
              </div>
            </div>
          )}

          {activeTab === 'importar' && (
            <div className="flex flex-col gap-5 text-[var(--studio-text-secondary)] pb-2">
              <div className="flex flex-col min-h-[240px]">
                <label className="text-sm font-medium text-[var(--studio-text)] mb-2 block">
                  {t('resultsModal.import.title')}
                </label>
                <div className="flex-1 bg-[var(--studio-input)] p-1 rounded-xl border border-[var(--studio-border-strong)] focus-within:border-[var(--studio-accent)] transition-colors">
                  <textarea
                    className="w-full h-full min-h-[220px] bg-transparent p-3 text-sm text-[var(--studio-text)] resize-none focus:outline-none placeholder-[var(--studio-text-muted)] custom-scrollbar font-mono"
                    placeholder={t('resultsModal.import.placeholder')}
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                  />
                </div>
              </div>

              <div className="shrink-0 space-y-4">
                <div className="bg-[var(--studio-accent-soft)] border border-[var(--studio-accent)]/30 p-3.5 rounded-xl flex items-start gap-3">
                  <AlertCircle size={18} className="text-[var(--studio-accent-fg)] shrink-0 mt-0.5" />
                  <p className="text-xs sm:text-sm text-[var(--studio-text-secondary)] leading-relaxed">
                    {t('resultsModal.import.info1')}<strong className="text-[var(--studio-text)]">{t('sidebar.tabs.results')}</strong>{t('resultsModal.import.info2')}<strong className="text-[var(--studio-text)]">{t('resultsModal.tabs.ranking')}</strong>. <br />{t('resultsModal.import.info3')}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {filteredBySeason.length > 0 ? (
                    isConfirmingClearAll ? (
                      <div className="flex gap-2 w-full">
                        <Button variant="danger" onClick={confirmClearAll} className="flex-1 gap-1.5 text-xs">
                          <Check size={15} /> Sim
                        </Button>
                        <Button variant="secondary" onClick={() => setIsConfirmingClearAll(false)} className="flex-1 gap-1.5 text-xs">
                          <X size={15} /> Não
                        </Button>
                      </div>
                    ) : (
                      <Button variant="danger" onClick={handleClearResults} className="w-full gap-2">
                        <Trash2 size={16} /> {t('resultsModal.history.clearAll')}
                      </Button>
                    )
                  ) : <div />}
                  <Button onClick={handleImport} disabled={!importText.trim()} className="w-full gap-2">
                    <Download size={16} /> {t('resultsModal.import.btn')}
                  </Button>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>

      <SeasonPosterModal
        isOpen={isPosterModalOpen}
        onClose={() => setIsPosterModalOpen(false)}
        season={currentSeason}
        allSeasons={seasons}
        results={filteredBySeason}
        items={items}
        appTitle={appTitle}
      />
    </div>
  );
};
