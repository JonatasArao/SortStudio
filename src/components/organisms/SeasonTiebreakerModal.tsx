import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Crown,
  RotateCw,
  UserCheck,
  Check,
  Trash2,
  Scale,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../../store/useAppStore';
import { analyzeSeasonTie } from '../../utils/seasonUtils';
import { Item, SeasonTiebreaker } from '../../types';
import { Button } from '../atoms/Button';
import { Input } from '../atoms/Input';

interface TieContender {
  name: string;
  color: string;
  winsCount: number;
  isTiedLeader: boolean;
}

const FALLBACK_COLORS = [
  '#2563eb',
  '#d97706',
  '#059669',
  '#dc2626',
  '#7c3aed',
  '#0891b2',
  '#db2777',
  '#65a30d',
];

export const SeasonTiebreakerModal: React.FC = () => {
  const { t } = useTranslation();
  const tiebreakerSeasonId = useAppStore((s) => s.tiebreakerSeasonId);
  const setTiebreakerSeasonId = useAppStore((s) => s.setTiebreakerSeasonId);
  const seasons = useAppStore((s) => s.seasons);
  const setSeasons = useAppStore((s) => s.setSeasons);
  const results = useAppStore((s) => s.results);
  const items = useAppStore((s) => s.items);
  const colors = useAppStore((s) => s.colors);
  const isResultsModalOpen = useAppStore((s) => s.isResultsModalOpen);
  const isSettingsOpen = useAppStore((s) => s.isSettingsOpen);
  const startSeasonTiebreakerRound = useAppStore((s) => s.startSeasonTiebreakerRound);

  const season = useMemo(
    () => seasons.find((s) => s.id === tiebreakerSeasonId) || null,
    [seasons, tiebreakerSeasonId],
  );

  const tieSummary = useMemo(() => {
    if (!season) return null;
    return analyzeSeasonTie(season, results, items);
  }, [season, results, items]);

  const contenders: TieContender[] = useMemo(() => {
    if (!tieSummary) return [];
    const palette = colors.length >= 2 ? colors : FALLBACK_COLORS;
    const baseList =
      tieSummary.tiedLeaders.length >= 2
        ? tieSummary.tiedLeaders
        : tieSummary.allParticipants.filter((p) => p.winsCount > 0).length >= 2
        ? tieSummary.allParticipants.filter((p) => p.winsCount > 0)
        : tieSummary.allParticipants;

    return baseList.map((p, idx) => ({
      name: p.name,
      color: p.color || palette[idx % palette.length],
      winsCount: p.winsCount,
      isTiedLeader: tieSummary.tiedLeaders.some(
        (l) => l.name.toLowerCase() === p.name.toLowerCase(),
      ),
    }));
  }, [tieSummary, colors]);

  const allSeasonContenders: TieContender[] = useMemo(() => {
    if (!tieSummary) return [];
    const palette = colors.length >= 2 ? colors : FALLBACK_COLORS;
    return tieSummary.allParticipants.map((p, idx) => ({
      name: p.name,
      color: p.color || palette[idx % palette.length],
      winsCount: p.winsCount,
      isTiedLeader: tieSummary.tiedLeaders.some(
        (l) => l.name.toLowerCase() === p.name.toLowerCase(),
      ),
    }));
  }, [tieSummary, colors]);

  const [mode, setMode] = useState<'wheel' | 'manual'>('wheel');
  const [manualWinnerName, setManualWinnerName] = useState<string>('');
  const [manualNote, setManualNote] = useState<string>('');
  const [showAllManual, setShowAllManual] = useState(false);

  useEffect(() => {
    if (!season) return;
    setShowAllManual(false);

    if (season.tiebreaker) {
      setMode(season.tiebreaker.method);
      setManualWinnerName(season.tiebreaker.winnerName);
      setManualNote(season.tiebreaker.note || '');
    } else {
      setMode('wheel');
      setManualWinnerName(contenders[0]?.name || '');
      setManualNote('');
    }
  }, [season?.id]);

  const handleClose = () => {
    setTiebreakerSeasonId(null);
  };

  useEffect(() => {
    if (!season) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [season]);

  if (!season || !tieSummary) return null;

  const canLaunchWheel = contenders.length >= 2;
  const manualOptions = showAllManual ? allSeasonContenders : contenders;
  const existingTiebreaker = season.tiebreaker;

  const handleLaunchMainWheelTiebreaker = () => {
    if (!canLaunchWheel) return;

    const contenderItems: Item[] = contenders.map((c) => {
      const existingItem = items.find(
        (i) => i.text.trim().toLowerCase() === c.name.trim().toLowerCase(),
      );
      return {
        id: existingItem?.id || `tiebreaker-${crypto.randomUUID()}`,
        text: c.name,
        weight: 1,
        enabled: true,
        color: c.color,
        image: existingItem?.image,
        sound: existingItem?.sound,
      };
    });

    const tiedNames =
      tieSummary.tiedLeaders.length >= 2
        ? tieSummary.tiedLeaders.map((l) => l.name)
        : contenders.map((c) => c.name);

    startSeasonTiebreakerRound({
      seasonId: season.id,
      seasonName: season.name,
      tiedParticipants: tiedNames,
      tiedWinsCount: tieSummary.topWinsCount,
      contenders: contenderItems,
      sourceModal: isResultsModalOpen ? 'results' : isSettingsOpen ? 'settings' : undefined,
    });
  };

  const handleConfirmManualWinner = () => {
    const trimmed = manualWinnerName.trim();
    if (!trimmed) return;
    const found = allSeasonContenders.find(
      (c) => c.name.toLowerCase() === trimmed.toLowerCase(),
    );
    const tiedNames =
      tieSummary.tiedLeaders.length >= 2
        ? tieSummary.tiedLeaders.map((l) => l.name)
        : contenders.map((c) => c.name);

    const payload: SeasonTiebreaker = {
      winnerName: found?.name || trimmed,
      winnerColor: found?.color,
      tiedParticipants: tiedNames,
      tiedWinsCount: tieSummary.topWinsCount,
      method: 'manual',
      resolvedAt: Date.now(),
      ...(manualNote.trim() ? { note: manualNote.trim() } : {}),
    };

    setSeasons((prev) =>
      prev.map((s) => (s.id === season.id ? { ...s, tiebreaker: payload } : s)),
    );
    setTiebreakerSeasonId(null);
  };

  const handleClearTiebreaker = () => {
    setSeasons((prev) =>
      prev.map((s) => {
        if (s.id !== season.id) return s;
        const { tiebreaker: _removed, ...rest } = s;
        return rest;
      }),
    );
    setTiebreakerSeasonId(null);
  };

  return (
    <div
      className="fixed inset-0 z-[250] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('tiebreaker.title', 'Desempate da Temporada')}
    >
      <div
        className="bg-[var(--studio-surface)] border border-[var(--studio-border-strong)] text-[var(--studio-text)] rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-[var(--studio-border)] bg-[var(--studio-surface-elevated)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
              <Scale size={20} />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[var(--studio-text)] truncate">
                {t('tiebreaker.title', 'Desempate da Temporada')}
              </h2>
              <p className="text-xs text-[var(--studio-text-muted)] truncate font-mono tabular-nums mt-0.5">
                {season.name}
                {tieSummary.isTied && (
                  <>
                    {' · '}
                    {t('tiebreaker.tiedSummary', {
                      count: tieSummary.tiedLeaders.length,
                      wins: tieSummary.topWinsCount,
                      defaultValue: `${tieSummary.tiedLeaders.length} empatados com ${tieSummary.topWinsCount} vitória(s)`,
                    })}
                  </>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="w-10 h-10 rounded-xl text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-card-hover)] flex items-center justify-center transition-colors shrink-0"
            aria-label={t('common.close', 'Fechar')}
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-6 overflow-y-auto custom-scrollbar flex-1 space-y-5">
          {/* Existing tiebreaker notice */}
          {existingTiebreaker && (
            <div className="bg-amber-500/[0.08] border border-amber-500/35 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                  <Crown size={14} className="shrink-0" />
                  <span>{t('tiebreaker.alreadyResolved', 'Desempate registrado nesta temporada')}</span>
                </div>
                <p className="text-xs text-[var(--studio-text-secondary)] mt-1">
                  {t('tiebreaker.championLabel', 'Vencedor oficial')}:{' '}
                  <strong className="text-[var(--studio-text)]">{existingTiebreaker.winnerName}</strong>
                  {' · '}
                  {existingTiebreaker.method === 'wheel'
                    ? t('tiebreaker.methodWheel', 'Rodada na Roleta')
                    : t('tiebreaker.methodManual', 'Desempate Manual')}
                  {existingTiebreaker.note ? ` · ${existingTiebreaker.note}` : ''}
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleClearTiebreaker}
                className="gap-1.5 shrink-0 hover:border-red-500/40 hover:text-red-600 dark:hover:text-red-300"
              >
                <Trash2 size={14} />
                <span>{t('tiebreaker.remove', 'Remover desempate')}</span>
              </Button>
            </div>
          )}

          {/* Mode Segmented Switcher */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--studio-input)] border border-[var(--studio-border)]">
            <button
              type="button"
              onClick={() => setMode('wheel')}
              className={`flex-1 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap ${
                mode === 'wheel'
                  ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-text)]'
                  : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
              }`}
            >
              <RotateCw size={15} className="shrink-0" />
              <span>{t('tiebreaker.tabWheel', 'Rodada de Desempate')}</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('manual')}
              className={`flex-1 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap ${
                mode === 'manual'
                  ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-text)]'
                  : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
              }`}
            >
              <UserCheck size={15} className="shrink-0" />
              <span>{t('tiebreaker.tabManual', 'Desempate Manual')}</span>
            </button>
          </div>

          {mode === 'wheel' ? (
            canLaunchWheel ? (
              <div className="space-y-4">
                <p className="text-xs sm:text-sm text-[var(--studio-text-secondary)] leading-relaxed">
                  {t(
                    'tiebreaker.mainWheelDesc',
                    'A rodada será executada na roleta principal apenas com os empatados, usando o formato selecionado no topo, sem alterar o placar da temporada.',
                  )}
                </p>

                {/* Contenders List */}
                <div className="bg-[var(--studio-card)] border border-[var(--studio-border)] rounded-xl p-3.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--studio-text-muted)] mb-2.5">
                    {t('tiebreaker.contendersTitle', 'Participantes na Disputa')}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto custom-scrollbar">
                    {contenders.map((c) => (
                      <div
                        key={c.name}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border bg-[var(--studio-surface-elevated)] border-[var(--studio-border)] text-xs text-[var(--studio-text)]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: c.color }}
                          />
                          <span className="font-medium truncate">{c.name}</span>
                        </div>
                        <span className="font-mono tabular-nums text-[11px] text-[var(--studio-text-muted)] shrink-0">
                          {c.winsCount} vit. · {(100 / contenders.length).toFixed(0)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <Button type="button" variant="secondary" onClick={handleClose}>
                    {t('settings.seasons.cancel', 'Cancelar')}
                  </Button>
                  <Button
                    type="button"
                    variant="amber"
                    onClick={handleLaunchMainWheelTiebreaker}
                    className="gap-2"
                  >
                    <span>{t('tiebreaker.launchMainWheel', 'Ir para a Roleta Principal')}</span>
                    <ArrowRight size={15} />
                  </Button>
                </div>
              </div>
            ) : (
              <div className="bg-[var(--studio-card)] border border-[var(--studio-border)] rounded-xl p-6 text-center space-y-2">
                <AlertCircle size={24} className="mx-auto text-amber-500" />
                <p className="text-sm font-medium text-[var(--studio-text)]">
                  {t(
                    'tiebreaker.notEnoughContenders',
                    'São necessários pelo menos 2 participantes para executar uma rodada na roleta.',
                  )}
                </p>
                <p className="text-xs text-[var(--studio-text-muted)]">
                  {t(
                    'tiebreaker.useManualFallback',
                    'Você pode usar a opção de Desempate Manual para definir o vencedor diretamente.',
                  )}
                </p>
              </div>
            )
          ) : (
            /* Manual Tiebreaker Option */
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs sm:text-sm text-[var(--studio-text-secondary)]">
                  {t(
                    'tiebreaker.manualDesc',
                    'Selecione quem venceu o desempate realizado por métodos externos fora da roleta.',
                  )}
                </p>
                {allSeasonContenders.length > contenders.length && (
                  <button
                    type="button"
                    onClick={() => setShowAllManual((prev) => !prev)}
                    className="text-xs font-medium text-[var(--studio-accent-fg)] hover:opacity-80 whitespace-nowrap shrink-0"
                  >
                    {showAllManual
                      ? t('tiebreaker.showOnlyTied', 'Mostrar só empatados')
                      : t('tiebreaker.showAllParticipants', 'Ver todos da temporada')}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto custom-scrollbar pr-0.5">
                {manualOptions.map((c) => {
                  const isSelected =
                    manualWinnerName.trim().toLowerCase() === c.name.toLowerCase();
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setManualWinnerName(c.name)}
                      className={`p-3 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-amber-500/15 border-amber-500/50 text-[var(--studio-text)]'
                          : 'bg-[var(--studio-card)] border-[var(--studio-border)] hover:bg-[var(--studio-card-hover)] text-[var(--studio-text-secondary)]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-white/20"
                          style={{ backgroundColor: c.color }}
                        />
                        <div className="min-w-0">
                          <span className="text-sm font-semibold block truncate">
                            {c.name}
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-[var(--studio-text-muted)]">
                            {c.winsCount} {c.winsCount === 1 ? 'vitória' : 'vitórias'}
                            {c.isTiedLeader ? ' · Empatado no 1º' : ''}
                          </span>
                        </div>
                      </div>
                      {isSelected && (
                        <Crown
                          size={16}
                          className="text-amber-600 dark:text-amber-400 shrink-0"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--studio-text-secondary)] block">
                  {t('tiebreaker.manualNoteLabel', 'Método ou observação (opcional)')}
                </label>
                <Input
                  type="text"
                  value={manualNote}
                  onChange={(e) => setManualNote(e.target.value)}
                  placeholder={t(
                    'tiebreaker.manualNotePlaceholder',
                    'Ex: Cara ou coroa, votação da equipe, sorteio externo...',
                  )}
                  maxLength={120}
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleClose}
                >
                  {t('settings.seasons.cancel', 'Cancelar')}
                </Button>
                <Button
                  type="button"
                  variant="amber"
                  onClick={handleConfirmManualWinner}
                  disabled={!manualWinnerName.trim()}
                  className="gap-2"
                >
                  <Check size={16} />
                  <span>{t('tiebreaker.confirmManual', 'Confirmar Vencedor Manual')}</span>
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
