import React from 'react';
import {
  Zap,
  Sparkles,
  Focus,
  Shield,
  Heart,
  SkipForward,
  Trophy,
  Award,
  X,
} from 'lucide-react';
import type { CardDuelState, TeachingCardDef } from '@/engine/types';
import { getCard } from '@/data';
import { CARD_CATEGORY_META, DUEL_TYPE_LABELS } from '@/ui/shared/formatters';

interface CardDuelModalProps {
  duel: CardDuelState | null;
  ownedCardLevels: Record<string, 1 | 2 | 3>;
  onPlayCard: (cardIndex: number) => void;
  onEndTurn: () => void;
  onCloseDuel: () => void;
}

const RESULT_BADGES: Record<
  NonNullable<CardDuelState['resultTier']>,
  { label: string; color: string; bg: string }
> = {
  legendary: { label: '全场沸腾 · 典范级', color: '#B52B2B', bg: '#FCE8E6' },
  excellent: { label: '满堂喝彩 · 卓越', color: '#8A5A00', bg: '#FDF0C7' },
  good: { label: '稳健出彩 · 良好', color: '#1E4D3B', bg: '#E3F0E9' },
  pass: { label: '顺利过关 · 合格', color: '#355070', bg: '#E6ECF2' },
  fail: { label: '略有遗憾 · 需复盘', color: '#6E6254', bg: '#F1E8D8' },
};

export const CardDuelModal: React.FC<CardDuelModalProps> = ({
  duel,
  ownedCardLevels,
  onPlayCard,
  onEndTurn,
  onCloseDuel,
}) => {
  if (!duel) return null;

  const progressPct = Math.max(
    0,
    Math.min(100, duel.targetScore > 0 ? (duel.score / duel.targetScore) * 100 : 0),
  );

  const resultMeta = duel.resultTier ? RESULT_BADGES[duel.resultTier] : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2620]/60 p-3 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={duel.title}
    >
      <div className="paper-surface animate-fade-in-up flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border-[2.5px] border-[#1E4D3B] shadow-2xl">
        {/* Top Chalkboard Stage Header */}
        <div className="chalkboard-panel relative rounded-none border-x-0 border-t-0 border-b-[4px] border-b-[#B67D47] px-5 py-3.5 text-[#FAF6EE]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded bg-[#F5C451] px-2 py-0.5 text-[11px] font-bold text-[#3E2C06]">
                  {DUEL_TYPE_LABELS[duel.type]}
                </span>
                <span className="text-xs text-[#E4EDE7]">
                  第 {duel.turn} / {duel.maxTurns} 回合
                </span>
                {duel.lastTag && !duel.finished && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#F5C451]/70 bg-[#F5C451]/20 px-2 py-0.5 text-[10px] font-bold text-[#F5C451]">
                    <Sparkles className="h-3 w-3" />
                    连携标签：{duel.lastTag}
                  </span>
                )}
              </div>
              <h2 className="font-chalk mt-1 text-xl font-bold tracking-wide text-[#FFFDF8]">
                {duel.title}
              </h2>
              <p className="text-xs text-[#CFE0D6]">{duel.subtitle}</p>
            </div>

            {/* Score meter */}
            <div className="min-w-[200px] rounded-xl border border-white/15 bg-black/20 px-3.5 py-2">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="text-[#CFE0D6]">评委 / 现场认可度</span>
                <span className="text-base font-black text-[#F5C451] tabular-nums">
                  {Math.round(duel.score)}
                  <span className="text-xs font-normal text-[#CFE0D6]">
                    {' '}
                    / {Math.round(duel.targetScore)}
                  </span>
                </span>
              </div>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#F5C451] to-[#6EE7B7] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* 3 duel gauges */}
          <div className="mt-3 grid grid-cols-3 gap-3 text-xs">
            <div className="flex items-center gap-2 rounded-lg bg-black/15 px-2.5 py-1.5">
              <Focus className="h-3.5 w-3.5 text-[#F5C451]" />
              <span className="text-[#CFE0D6]">专注</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-[#F5C451] transition-all"
                  style={{ width: `${Math.max(0, Math.min(100, duel.focus))}%` }}
                />
              </div>
              <span className="w-7 text-right font-bold tabular-nums">{Math.round(duel.focus)}</span>
            </div>

            <div className="flex items-center gap-2 rounded-lg bg-black/15 px-2.5 py-1.5">
              <Shield className="h-3.5 w-3.5 text-[#7DD3FC]" />
              <span className="text-[#CFE0D6]">控场</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-[#7DD3FC] transition-all"
                  style={{ width: `${Math.max(0, Math.min(100, duel.control))}%` }}
                />
              </div>
              <span className="w-7 text-right font-bold tabular-nums">
                {Math.round(duel.control)}
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-lg bg-black/15 px-2.5 py-1.5">
              <Heart className="h-3.5 w-3.5 text-[#FDA4AF]" />
              <span className="text-[#CFE0D6]">共情</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-[#FDA4AF] transition-all"
                  style={{ width: `${Math.max(0, Math.min(100, duel.empathy))}%` }}
                />
              </div>
              <span className="w-7 text-right font-bold tabular-nums">
                {Math.round(duel.empathy)}
              </span>
            </div>
          </div>
        </div>

        {/* Finished result view */}
        {duel.finished ? (
          <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#FDF0C7] text-[#B4690E]">
              {duel.resultTier === 'legendary' || duel.resultTier === 'excellent' ? (
                <Trophy className="h-8 w-8" />
              ) : (
                <Award className="h-8 w-8" />
              )}
            </div>

            {resultMeta && (
              <span
                className="mt-3 rounded-full px-4 py-1 text-sm font-bold"
                style={{ backgroundColor: resultMeta.bg, color: resultMeta.color }}
              >
                {resultMeta.label}
              </span>
            )}

            <p className="mt-3 max-w-md text-sm leading-relaxed text-[#2B2620]">
              {duel.rewardSummary || `本场最终认可度 ${Math.round(duel.score)} / ${Math.round(duel.targetScore)}。`}
            </p>

            <div className="mt-4 max-h-28 w-full max-w-lg overflow-y-auto rounded-xl border border-[#DFD1B8] bg-[#FFFDF8] p-3 text-left text-xs text-[#6E6254] space-y-1">
              {duel.log.slice(-6).map((line, i) => (
                <div key={i}>• {line}</div>
              ))}
            </div>

            <button
              type="button"
              onClick={onCloseDuel}
              className="mt-5 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#1E4D3B] px-6 py-2.5 text-sm font-bold text-[#FAF6EE] transition hover:bg-[#2B674F]"
            >
              <X className="h-4 w-4" />
              结束本场并领取收获
            </button>
          </div>
        ) : (
          /* Active play area */
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Compact log ticker */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#DFD1B8] bg-[#F1E8D8]/65 px-5 py-2 text-xs text-[#5C4E3E]">
              <div className="truncate">
                {duel.log[duel.log.length - 1] ?? '请从手牌中选择本回合要施展的教学策略卡。'}
              </div>
              <div className="shrink-0 text-[11px] text-[#8C5E32] tabular-nums">
                牌库 {duel.drawPile.length} · 弃牌 {duel.discardPile.length}
              </div>
            </div>

            {/* Energy bar + End turn */}
            <div className="flex shrink-0 items-center justify-between px-5 pt-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1E4D3B]">
                  <Zap className="h-4 w-4 text-[#D99100]" />
                  讲台能量
                </span>
                <div className="flex items-center gap-1.5">
                  {Array.from({ length: duel.maxEnergy }).map((_, idx) => {
                    const filled = idx < duel.energy;
                    return (
                      <span
                        key={idx}
                        className={`flex h-6 w-6 items-center justify-center rounded-full border-2 text-[11px] font-black transition ${
                          filled
                            ? 'border-[#C99415] bg-[#F5C451] text-[#3E2C06] shadow-xs'
                            : 'border-[#DFD1B8] bg-[#F1E8D8] text-[#B3A48E]'
                        }`}
                      >
                        {filled ? '⚡' : ''}
                      </span>
                    );
                  })}
                </div>
                <span className="text-xs font-semibold text-[#6E6254] tabular-nums">
                  {duel.energy}/{duel.maxEnergy}
                </span>
              </div>

              <button
                type="button"
                onClick={onEndTurn}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#C28A52] bg-[#FFFDF8] px-4 py-1.5 text-xs font-bold text-[#8C5E32] shadow-xs transition hover:bg-[#FDF0C7] active:scale-[0.98]"
              >
                <SkipForward className="h-3.5 w-3.5" />
                {duel.turn >= duel.maxTurns ? '结算本场' : '结束回合'}
              </button>
            </div>

            {/* Fanned strategy cards hand */}
            <div className="flex-1 overflow-x-auto overflow-y-auto px-5 py-4">
              <div className="flex min-w-max items-stretch justify-center gap-3 pb-2">
                {duel.hand.map((cardId, idx) => {
                  const def: TeachingCardDef | undefined = getCard(cardId);
                  if (!def) return null;
                  const level = ownedCardLevels[cardId] ?? 1;
                  const cat = CARD_CATEGORY_META[def.category];
                  const affordable = duel.energy >= def.cost;
                  const hasSynergy =
                    Boolean(def.synergyTag) &&
                    duel.lastTag !== null &&
                    duel.lastTag === def.synergyTag;
                  const tilt = (idx - (duel.hand.length - 1) / 2) * 1.4;

                  return (
                    <button
                      key={`${cardId}-${idx}`}
                      type="button"
                      disabled={!affordable}
                      onClick={() => onPlayCard(idx)}
                      style={{
                        transform: `rotate(${tilt}deg)`,
                      }}
                      className={`group flex w-[178px] shrink-0 cursor-pointer flex-col rounded-2xl border-2 p-3 text-left transition duration-200 ${
                        hasSynergy
                          ? 'border-[#D99100] bg-[#FFFDF4] ring-2 ring-[#F5C451]/70 hover:-translate-y-2.5'
                          : affordable
                            ? 'border-[#C28A52] bg-[#FFFDF8] hover:-translate-y-2.5 hover:border-[#1E4D3B] hover:shadow-lg'
                            : 'cursor-not-allowed border-[#DFD1B8] bg-[#F1E8D8]/70 opacity-60'
                      }`}
                    >
                      {/* Top cost & category */}
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-black tabular-nums"
                          style={{
                            backgroundColor: affordable ? '#1E4D3B' : '#BDB3A4',
                            color: '#FAF6EE',
                          }}
                        >
                          {def.cost}
                        </span>
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                          style={{ backgroundColor: cat.softBg, color: cat.color }}
                        >
                          {cat.label}
                          {level > 1 ? ` · Lv.${level}` : ''}
                        </span>
                      </div>

                      {/* Card Name */}
                      <h3 className="font-serif-title mt-2.5 text-sm font-bold leading-snug text-[#1E4D3B]">
                        {def.name}
                      </h3>

                      {hasSynergy && (
                        <div className="mt-1 inline-flex w-fit items-center gap-0.5 rounded bg-[#FDF0C7] px-1.5 py-0.5 text-[10px] font-bold text-[#8A5A00]">
                          <Sparkles className="h-2.5 w-2.5" />
                          连携加成 +{def.synergyBonus ?? 0}
                        </div>
                      )}

                      <p className="mt-2 flex-1 text-[11px] leading-relaxed text-[#4E4438]">
                        {def.description}
                      </p>

                      {/* Stat chips */}
                      <div className="mt-2.5 flex flex-wrap gap-1 border-t border-[#E8DDCB] pt-2 text-[10px] font-semibold tabular-nums">
                        {def.scoreGain > 0 && (
                          <span className="rounded bg-[#E3F0E9] px-1.5 py-0.5 text-[#1E4D3B]">
                            分+{def.scoreGain}
                          </span>
                        )}
                        {def.focusGain > 0 && (
                          <span className="rounded bg-[#FEF3D7] px-1.5 py-0.5 text-[#8A5A00]">
                            专注+{def.focusGain}
                          </span>
                        )}
                        {def.controlGain > 0 && (
                          <span className="rounded bg-[#E6ECF2] px-1.5 py-0.5 text-[#355070]">
                            控场+{def.controlGain}
                          </span>
                        )}
                        {def.empathyGain > 0 && (
                          <span className="rounded bg-[#FAE9ED] px-1.5 py-0.5 text-[#A3485A]">
                            共情+{def.empathyGain}
                          </span>
                        )}
                        {def.drawCards && def.drawCards > 0 && (
                          <span className="rounded bg-[#F1E8D8] px-1.5 py-0.5 text-[#5C4E3E]">
                            抽{def.drawCards}
                          </span>
                        )}
                        {def.voiceCost && def.voiceCost > 0 && (
                          <span className="rounded bg-[#FCE8E6] px-1.5 py-0.5 text-[#B52B2B]">
                            嗓音-{def.voiceCost}
                          </span>
                        )}
                      </div>

                      <p className="mt-1.5 text-[10px] italic text-[#8C7B65]">{def.flavor}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
