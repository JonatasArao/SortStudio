import React, { useRef, useState, useMemo, useEffect } from 'react';
import {
  X,
  Trophy,
  Crown,
  Download,
  Copy,
  Check,
  Calendar,
  Users,
  Sparkles,
  Award,
  Palette,
  Eye,
  EyeOff,
  Columns
} from 'lucide-react';
import { toPng, toJpeg, toBlob } from 'html-to-image';
import { Season, Item, Result, SeasonTiebreaker } from '../../types';
import { getParticipantStats, compareParticipantsByWins, ParticipantStat } from '../../utils/statsUtils';
import { analyzeSeasonTie } from '../../utils/seasonUtils';
import { Button } from '../atoms/Button';

interface SeasonPosterModalProps {
  isOpen: boolean;
  onClose: () => void;
  season: Season | null;
  allSeasons: Season[];
  results: Result[];
  items: Item[];
  appTitle: string;
}

type PosterTheme = 'studio_dark' | 'gold_championship' | 'cyber_neon';
type DisplayFilter = 'top5' | 'top10' | 'top20' | 'top30' | 'top50' | 'only_winners' | 'all';
type ColumnLayout = 'auto' | '1' | '2';

interface ThemeConfig {
  containerBg: string;
  borderColor: string;
  accentColor: string;
  accentBg: string;
  accentBorder: string;
  headerGradient: string;
  badgeBg: string;
  leaderCard: string;
  badgeText: string;
}

interface PosterContentProps {
  appTitle: string;
  seasonName: string;
  isFinished: boolean;
  dateRangeText: string;
  themeConfig: ThemeConfig;
  totalWins: number;
  winnersStats: ParticipantStat[];
  stats: ParticipantStat[];
  first: ParticipantStat | null;
  second: ParticipantStat | null;
  third: ParticipantStat | null;
  displayedList: ParticipantStat[];
  useTwoColumns: boolean;
  tiebreaker?: SeasonTiebreaker;
  pendingTieCount?: number;
}

const PosterContent: React.FC<PosterContentProps> = ({
  appTitle,
  seasonName,
  isFinished,
  dateRangeText,
  themeConfig,
  totalWins,
  winnersStats,
  stats,
  first,
  second,
  third,
  displayedList,
  useTwoColumns,
  tiebreaker,
  pendingTieCount = 0,
}) => {
  const mid = Math.ceil(displayedList.length / 2);
  const col1 = useTwoColumns ? displayedList.slice(0, mid) : displayedList;
  const col2 = useTwoColumns ? displayedList.slice(mid) : [];

  const renderRankingTable = (list: ParticipantStat[], startIndex: number) => {
    return (
      <div className="bg-[#0B0D13]/85 border border-white/[0.08] rounded-xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between bg-[#10131C] py-2.5 px-4 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-white/[0.08]">
          <div className="w-12">Pos</div>
          <div className="flex-1 px-2">Participante</div>
          <div className="text-right w-16">Sorteios</div>
        </div>

        <div className="divide-y divide-white/[0.05]">
          {list.length === 0 ? (
            <div className="py-4 text-center text-xs text-slate-500">Sem participantes nesta coluna</div>
          ) : (
            list.map((st, i) => {
              const globalIndex = startIndex + i;
              const isWinner = st.winsCount > 0;
              const isFirst = globalIndex === 0 && isWinner;
              const isSecond = globalIndex === 1 && isWinner;
              const isThird = globalIndex === 2 && isWinner;

              return (
                <div
                  key={st.name}
                  className={`flex items-center justify-between py-2.5 px-4 text-xs ${
                    isFirst ? 'bg-amber-500/[0.08] font-semibold' : ''
                  }`}
                >
                  <div className="w-12 flex items-center shrink-0">
                    <span className={`w-6 h-5 rounded-md flex items-center justify-center text-[10px] font-bold font-mono tabular-nums shrink-0 ${
                      isFirst ? 'bg-amber-400 text-slate-950' :
                      isSecond ? 'bg-slate-300 text-slate-950' :
                      isThird ? 'bg-amber-700 text-amber-100' :
                      'bg-[#161A26] text-slate-400'
                    }`}>
                      {globalIndex + 1}
                    </span>
                  </div>

                  <div className="flex-1 px-2 truncate min-w-0">
                    <span className={`truncate block ${isFirst ? 'text-amber-200 font-bold' : isWinner ? 'text-white font-medium' : 'text-slate-400'}`}>
                      {st.name}
                    </span>
                  </div>

                  <div className="w-16 text-right font-mono tabular-nums font-bold shrink-0">
                    <span className={isWinner ? 'text-amber-400 text-sm' : 'text-slate-600'}>
                      {st.winsCount}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className={`w-full ${themeConfig.containerBg} border ${themeConfig.borderColor} rounded-2xl p-7 text-white relative shadow-2xl font-sans select-none box-border`}
    >
      {/* Top Header Ribbon */}
      <div className="flex items-center justify-between border-b border-white/[0.08] pb-4 mb-6 relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg border border-amber-300/40 shrink-0">
            <Trophy size={20} className="text-slate-950" />
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 block leading-tight">
              {appTitle.toUpperCase()}
            </span>
            <span className="text-xs font-semibold text-amber-400 flex items-center gap-1">
              <Sparkles size={11} /> RESULTADOS OFICIAIS
            </span>
          </div>
        </div>

        <div className="text-right">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider border bg-[#10131C] border-white/[0.1] text-slate-200">
            <Calendar size={12} className="text-amber-400" />
            <span>{seasonName}</span>
            {isFinished && <span className="text-red-400 ml-1">· Finalizada</span>}
          </div>
          <p className="text-[10px] text-slate-400 mt-1 font-mono tabular-nums">{dateRangeText}</p>
        </div>
      </div>

      {/* Poster Main Banner & Title */}
      <div className="text-center mb-6 relative z-10">
        <h1 className={`text-3xl sm:text-4xl font-extrabold uppercase tracking-tight bg-gradient-to-r ${themeConfig.headerGradient} bg-clip-text text-transparent`}>
          RESULTADO DA TEMPORADA
        </h1>
        <p className="text-xs font-medium text-slate-400 mt-1 uppercase tracking-widest">
          Quadro de Honra e Ranking de Participantes
        </p>
      </div>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-3 gap-3 mb-6 relative z-10">
        <div className="bg-[#0B0D13]/80 border border-white/[0.08] rounded-xl p-3.5 text-center">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Sorteios Realizados</span>
          <span className="text-2xl font-bold text-white font-mono tabular-nums mt-0.5 block">{totalWins}</span>
        </div>
        <div className="bg-[#0B0D13]/80 border border-white/[0.08] rounded-xl p-3.5 text-center">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Contemplados</span>
          <span className="text-2xl font-bold text-amber-400 font-mono tabular-nums mt-0.5 block">{winnersStats.length}</span>
        </div>
        <div className="bg-[#0B0D13]/80 border border-white/[0.08] rounded-xl p-3.5 text-center">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Participantes</span>
          <span className="text-2xl font-bold text-slate-200 font-mono tabular-nums mt-0.5 block">{stats.length}</span>
        </div>
      </div>

      {/* Podium Highlights (1st, 2nd, 3rd) */}
      {first && first.winsCount > 0 ? (
        <div className="mb-6 relative z-10">
          {/* 1st Place - Champion Banner */}
          <div className={`${themeConfig.leaderCard} rounded-xl p-4 sm:p-5 border relative overflow-hidden mb-3`}>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="relative shrink-0">
                  <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center text-slate-950 font-black text-2xl border border-amber-300 font-mono tabular-nums">
                    1º
                  </div>
                  <Crown size={20} className="text-amber-300 fill-amber-300 absolute -top-3 -right-2" />
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    <Trophy size={12} />
                    <span>
                      {isFinished
                        ? tiebreaker
                          ? `Campeão · Desempate (${tiebreaker.method === 'wheel' ? 'Roleta' : 'Manual'})`
                          : pendingTieCount >= 2
                          ? `Empate na Liderança (${pendingTieCount} empatados)`
                          : 'Mais Sorteado da Temporada'
                        : 'Líder de Sorteios'}
                    </span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight mt-0.5 truncate">
                    {first.name}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                    {tiebreaker
                      ? `Desempate com ${tiebreaker.tiedWinsCount} vit. (${tiebreaker.tiedParticipants.join(' × ')})${tiebreaker.note ? ` · ${tiebreaker.note}` : ''}`
                      : first.lastWinTimestamp
                      ? `Último sorteio: ${new Date(first.lastWinTimestamp).toLocaleDateString('pt-BR')}`
                      : 'Contemplado na temporada'}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="text-3xl font-bold text-amber-300 font-mono tabular-nums block leading-none">
                  {first.winsCount}
                </span>
                <span className="text-[10px] uppercase font-bold tracking-widest text-amber-400/80">
                  {first.winsCount === 1 ? 'Sorteio' : 'Sorteios'}
                </span>
              </div>
            </div>
          </div>

          {/* 2nd and 3rd Place Mini-Cards */}
          {(second || third) && (
            <div className="grid grid-cols-2 gap-3">
              {second && (
                <div className="bg-[#10131C] border border-white/[0.08] rounded-xl p-3 flex items-center justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-[#161A26] border border-white/[0.1] flex items-center justify-center font-bold text-slate-200 text-xs font-mono tabular-nums shrink-0">
                      2º
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase text-slate-400 block leading-tight">2º Lugar</span>
                      <span className="text-sm font-semibold text-white truncate block">{second.name}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-lg font-bold text-slate-200 font-mono tabular-nums leading-none block">{second.winsCount}</span>
                    <span className="text-[10px] uppercase font-medium text-slate-400">sorteios</span>
                  </div>
                </div>
              )}

              {third && (
                <div className="bg-[#10131C] border border-white/[0.08] rounded-xl p-3 flex items-center justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-amber-950/50 border border-amber-700/40 flex items-center justify-center font-bold text-amber-300 text-xs font-mono tabular-nums shrink-0">
                      3º
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase text-amber-400/80 block leading-tight">3º Lugar</span>
                      <span className="text-sm font-semibold text-white truncate block">{third.name}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-lg font-bold text-amber-300 font-mono tabular-nums leading-none block">{third.winsCount}</span>
                    <span className="text-[10px] uppercase font-medium text-amber-400/70">sorteios</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="bg-[#0B0D13]/70 border border-white/[0.08] rounded-xl p-7 text-center mb-6 relative z-10">
          <Trophy size={28} className="text-slate-600 mx-auto mb-2" />
          <p className="text-sm text-slate-300 font-medium">Nenhum resultado registrado nesta temporada ainda.</p>
          <span className="text-xs text-slate-500">Gire a roleta de sorteios para registrar os primeiros participantes.</span>
        </div>
      )}

      {/* Full Classification Table */}
      <div className="relative z-10 mb-6">
        <div className="flex items-center justify-between mb-2.5 px-1">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Award size={13} className="text-amber-400" /> Ranking de Participantes
          </span>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            Exibindo {displayedList.length} de {stats.length}
          </span>
        </div>

        {useTwoColumns ? (
          <div className="grid grid-cols-2 gap-3 items-start">
            <div>{renderRankingTable(col1, 0)}</div>
            <div>{renderRankingTable(col2, mid)}</div>
          </div>
        ) : (
          renderRankingTable(col1, 0)
        )}
      </div>

      {/* Official Bottom Footer */}
      <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between text-[11px] text-slate-400 relative z-10">
        <span>Documento Oficial · SortStudio</span>
        <div className="font-mono tabular-nums text-slate-500">
          Gerado em {new Date().toLocaleDateString('pt-BR')} às {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>
    </div>
  );
};

export const SeasonPosterModal: React.FC<SeasonPosterModalProps> = ({
  isOpen,
  onClose,
  season,
  results,
  items,
  appTitle
}) => {
  const exportRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [posterTheme, setPosterTheme] = useState<PosterTheme>('studio_dark');
  const [displayFilter, setDisplayFilter] = useState<DisplayFilter>('top10');
  const [columnsMode, setColumnsMode] = useState<ColumnLayout>('auto');
  const [format, setFormat] = useState<'png' | 'jpeg'>('png');
  const [showPreview, setShowPreview] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const isFinished = season ? !!season.endDate && season.endDate <= Date.now() : false;
  const activeTiebreaker = isFinished ? season?.tiebreaker : undefined;

  const stats = useMemo(() => {
    return getParticipantStats(items, results, season?.endDate, isFinished)
      .sort((a, b) => compareParticipantsByWins(a, b, activeTiebreaker?.winnerName));
  }, [items, results, season, isFinished, activeTiebreaker]);

  const pendingTieCount = useMemo(() => {
    if (!season || !isFinished || season.tiebreaker) return 0;
    const summary = analyzeSeasonTie(season, results, items);
    return summary.isTied ? summary.tiedLeaders.length : 0;
  }, [season, isFinished, results, items]);

  const winnersStats = useMemo(() => stats.filter(s => s.winsCount > 0), [stats]);
  const first = winnersStats[0] || null;
  const second = winnersStats[1] || null;
  const third = winnersStats[2] || null;

  const totalWins = useMemo(() => {
    return results.filter(r => r.type === 'winner' || r.type === 'grand_winner' || !r.type).length;
  }, [results]);

  const displayedList = useMemo(() => {
    switch (displayFilter) {
      case 'top5':
        return stats.slice(0, 5);
      case 'top10':
        return stats.slice(0, 10);
      case 'top20':
        return stats.slice(0, 20);
      case 'top30':
        return stats.slice(0, 30);
      case 'top50':
        return stats.slice(0, 50);
      case 'only_winners':
        return stats.filter(s => s.winsCount > 0);
      case 'all':
      default:
        return stats;
    }
  }, [stats, displayFilter]);

  const useTwoColumns = useMemo(() => {
    if (columnsMode === '1') return false;
    if (columnsMode === '2') return true;
    return displayedList.length > 12;
  }, [columnsMode, displayedList.length]);

  const seasonName = season ? season.name : 'Resultados Gerais';

  const dateRangeText = useMemo(() => {
    if (!season) return 'Histórico Consolidado';
    const startStr = new Date(season.startDate).toLocaleDateString('pt-BR');
    if (season.endDate) {
      const endStr = new Date(season.endDate).toLocaleDateString('pt-BR');
      return `${startStr} até ${endStr}`;
    }
    return `Início em ${startStr} · Em andamento`;
  }, [season]);

  const prepareCapture = async (): Promise<{ target: HTMLDivElement; width: number; height: number; options: any } | null> => {
    const target = exportRef.current;
    if (!target) return null;

    if (document.fonts) {
      await document.fonts.ready;
    }
    await new Promise(r => setTimeout(r, 120));

    const targetWidth = 760;
    const computedHeight = Math.ceil(Math.max(
      target.scrollHeight,
      target.offsetHeight,
      target.getBoundingClientRect().height,
      820
    ));

    const captureOptions = {
      quality: 0.98,
      pixelRatio: 2,
      cacheBust: true,
      width: targetWidth,
      height: computedHeight,
      style: {
        transform: 'none',
        margin: '0',
        top: '0',
        left: '0',
        position: 'static',
        width: `${targetWidth}px`,
        height: `${computedHeight}px`,
        maxHeight: 'none',
        overflow: 'visible',
      }
    };

    return { target, width: targetWidth, height: computedHeight, options: captureOptions };
  };

  const handleDownload = async () => {
    setIsExporting(true);
    try {
      const prep = await prepareCapture();
      if (!prep) return;

      const fn = format === 'png' ? toPng : toJpeg;
      const dataUrl = await fn(prep.target, prep.options);

      const link = document.createElement('a');
      const cleanName = seasonName.toLowerCase().replace(/[^a-z0-9]/gi, '_');
      link.download = `poster_${cleanName}_${Date.now()}.${format}`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Erro ao exportar pôster:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopy = async () => {
    setIsExporting(true);
    try {
      const prep = await prepareCapture();
      if (!prep) return;

      const blob = await toBlob(prep.target, prep.options);
      if (blob && navigator.clipboard && navigator.clipboard.write) {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob })
        ]);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch (err) {
      console.error('Erro ao copiar imagem:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const themeConfig: ThemeConfig = useMemo(() => {
    switch (posterTheme) {
      case 'gold_championship':
        return {
          containerBg: 'bg-gradient-to-b from-[#17130B] via-[#0B0D13] to-[#141008]',
          borderColor: 'border-amber-500/40',
          accentColor: 'text-amber-400',
          accentBg: 'bg-amber-500/15',
          accentBorder: 'border-amber-500/30',
          headerGradient: 'from-amber-200 via-amber-400 to-yellow-500',
          badgeBg: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
          leaderCard: 'bg-gradient-to-br from-amber-950/35 via-[#12151F] to-amber-900/15 border-amber-500/45',
          badgeText: 'text-amber-400'
        };
      case 'cyber_neon':
        return {
          containerBg: 'bg-gradient-to-b from-[#090D18] via-[#070910] to-[#0E0817]',
          borderColor: 'border-cyan-500/40',
          accentColor: 'text-cyan-400',
          accentBg: 'bg-cyan-500/15',
          accentBorder: 'border-cyan-500/30',
          headerGradient: 'from-cyan-300 via-teal-300 to-indigo-400',
          badgeBg: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
          leaderCard: 'bg-gradient-to-br from-cyan-950/35 via-[#12151F] to-indigo-950/25 border-cyan-500/45',
          badgeText: 'text-cyan-400'
        };
      case 'studio_dark':
      default:
        return {
          containerBg: 'bg-gradient-to-b from-[#12151F] via-[#0B0D13] to-[#10131C]',
          borderColor: 'border-white/[0.12]',
          accentColor: 'text-amber-400',
          accentBg: 'bg-amber-500/15',
          accentBorder: 'border-amber-500/30',
          headerGradient: 'from-amber-200 via-amber-400 to-orange-400',
          badgeBg: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
          leaderCard: 'bg-gradient-to-br from-[#161A26] via-amber-950/20 to-[#161A26] border-amber-500/40',
          badgeText: 'text-amber-400'
        };
    }
  }, [posterTheme]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[220] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Exportar Pôster da Temporada"
    >
      <div
        className="bg-[var(--studio-surface)] border border-[var(--studio-border-strong)] text-[var(--studio-text)] rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-[var(--studio-border)] flex items-center justify-between shrink-0 bg-[var(--studio-surface-elevated)]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <Download size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-semibold text-[var(--studio-text)]">
                  Exportar Pôster da Temporada
                </h2>
                <span className="text-xs text-[var(--studio-text-muted)]">· {seasonName}</span>
              </div>
              <p className="text-xs text-[var(--studio-text-muted)] mt-0.5 truncate">
                Gere a imagem oficial completa em alta resolução.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-card-hover)] rounded-lg transition-colors shrink-0"
            title="Fechar"
            aria-label="Fechar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar flex-1 flex flex-col gap-5">
          {/* Options Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-[var(--studio-surface-elevated)] p-3.5 rounded-xl border border-[var(--studio-border)]">
            {/* Theme Selector */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--studio-text-muted)] flex items-center gap-1.5">
                <Palette size={13} className="text-amber-600 dark:text-amber-400" /> Estilo Visual
              </label>
              <select
                value={posterTheme}
                onChange={(e) => setPosterTheme(e.target.value as PosterTheme)}
                className="bg-[var(--studio-input)] border border-[var(--studio-border-strong)] rounded-lg px-3 py-2 text-xs font-semibold text-[var(--studio-text)] focus:outline-none focus:border-[var(--studio-accent)]"
              >
                <option value="studio_dark">Studio Broadcast</option>
                <option value="gold_championship">Gala Dourada</option>
                <option value="cyber_neon">Cyber Neon</option>
              </select>
            </div>

            {/* Classification Scope */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--studio-text-muted)] flex items-center gap-1.5">
                <Users size={13} className="text-emerald-600 dark:text-emerald-400" /> Participantes
              </label>
              <select
                value={displayFilter}
                onChange={(e) => setDisplayFilter(e.target.value as DisplayFilter)}
                className="bg-[var(--studio-input)] border border-[var(--studio-border-strong)] rounded-lg px-3 py-2 text-xs font-semibold text-[var(--studio-text)] focus:outline-none focus:border-[var(--studio-accent)]"
              >
                <option value="top5">Top 5 Melhores</option>
                <option value="top10">Top 10 Melhores</option>
                <option value="top20">Top 20 Melhores</option>
                <option value="top30">Top 30 Melhores</option>
                <option value="top50">Top 50 Melhores</option>
                <option value="only_winners">Apenas Sorteados ({winnersStats.length})</option>
                <option value="all">Todos ({stats.length})</option>
              </select>
            </div>

            {/* Column Layout */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--studio-text-muted)] flex items-center gap-1.5">
                <Columns size={13} className="text-[var(--studio-accent-fg)]" /> Organização
              </label>
              <select
                value={columnsMode}
                onChange={(e) => setColumnsMode(e.target.value as ColumnLayout)}
                className="bg-[var(--studio-input)] border border-[var(--studio-border-strong)] rounded-lg px-3 py-2 text-xs font-semibold text-[var(--studio-text)] focus:outline-none focus:border-[var(--studio-accent)]"
              >
                <option value="auto">Automático ({displayedList.length > 12 ? '2 Colunas' : '1 Coluna'})</option>
                <option value="1">1 Coluna</option>
                <option value="2">2 Colunas (Lado a lado)</option>
              </select>
            </div>

            {/* Format Selection */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--studio-text-muted)] flex items-center gap-1.5">
                <Sparkles size={13} className="text-cyan-600 dark:text-cyan-400" /> Formato
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setFormat('png')}
                  className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                    format === 'png'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/45'
                      : 'bg-[var(--studio-card)] text-[var(--studio-text-muted)] border-[var(--studio-border)] hover:text-[var(--studio-text)]'
                  }`}
                >
                  PNG (2x)
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('jpeg')}
                  className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                    format === 'jpeg'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/45'
                      : 'bg-[var(--studio-card)] text-[var(--studio-text-muted)] border-[var(--studio-border)] hover:text-[var(--studio-text)]'
                  }`}
                >
                  JPG
                </button>
              </div>
            </div>
          </div>

          {/* Toggle Preview Button */}
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--studio-text-muted)] flex items-center gap-2">
              <Eye size={14} className="text-amber-600 dark:text-amber-400" /> Pré-visualização do Pôster
            </span>
            <button
              type="button"
              onClick={() => setShowPreview(!showPreview)}
              className="text-xs text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] flex items-center gap-1.5 transition-colors"
            >
              {showPreview ? <EyeOff size={13} /> : <Eye size={13} />}
              <span>{showPreview ? 'Ocultar Prévia' : 'Mostrar Prévia'}</span>
            </button>
          </div>

          {/* INTERACTIVE PREVIEW IN MODAL */}
          {showPreview && (
            <div className="w-full flex justify-center py-1 overflow-x-auto">
              <div className="w-full max-w-[760px] shrink-0">
                <PosterContent
                  appTitle={appTitle}
                  seasonName={seasonName}
                  isFinished={isFinished}
                  dateRangeText={dateRangeText}
                  themeConfig={themeConfig}
                  totalWins={totalWins}
                  winnersStats={winnersStats}
                  stats={stats}
                  first={first}
                  second={second}
                  third={third}
                  displayedList={displayedList}
                  useTwoColumns={useTwoColumns}
                  tiebreaker={activeTiebreaker}
                  pendingTieCount={pendingTieCount}
                />
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Actions */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-[var(--studio-border)] bg-[var(--studio-surface-elevated)] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Fechar
          </Button>

          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleCopy}
              disabled={isExporting}
              className="gap-1.5"
            >
              {copied ? <Check size={14} className="text-emerald-600 dark:text-emerald-400" /> : <Copy size={14} />}
              <span>{copied ? 'Copiado!' : 'Copiar Imagem'}</span>
            </Button>

            <Button
              type="button"
              variant="success"
              size="sm"
              onClick={handleDownload}
              disabled={isExporting}
              className="gap-2"
            >
              <Download size={15} />
              <span>{isExporting ? 'Gerando Imagem...' : `Baixar Pôster (${format.toUpperCase()})`}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* DEDICATED OFFSCREEN CAPTURE ELEMENT */}
      <div
        style={{
          position: 'fixed',
          left: '-9999px',
          top: 0,
          width: '760px',
          zIndex: -9999,
          pointerEvents: 'none',
          opacity: 1,
          overflow: 'visible',
        }}
        aria-hidden="true"
      >
        <div
          ref={exportRef}
          style={{
            width: '760px',
            minHeight: '820px',
            height: 'auto',
            overflow: 'visible',
          }}
        >
          <PosterContent
            appTitle={appTitle}
            seasonName={seasonName}
            isFinished={isFinished}
            dateRangeText={dateRangeText}
            themeConfig={themeConfig}
            totalWins={totalWins}
            winnersStats={winnersStats}
            stats={stats}
            first={first}
            second={second}
            third={third}
            displayedList={displayedList}
            useTwoColumns={useTwoColumns}
            tiebreaker={activeTiebreaker}
            pendingTieCount={pendingTieCount}
          />
        </div>
      </div>
    </div>
  );
};
