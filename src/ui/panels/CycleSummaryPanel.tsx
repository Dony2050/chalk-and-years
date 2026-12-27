import React from 'react';
import {
  ArrowRight,
  Award,
  Compass,
  Sparkles,
  Wallet,
} from 'lucide-react';
import type { EngineCommand, Motives, WorldState } from '@/engine/types';
import {
  SKILL_LABELS,
  SKILL_ORDER,
  formatDelta,
  formatMoney,
} from '@/ui/shared/formatters';

interface CycleSummaryPanelProps {
  world: WorldState;
  onDispatch: (cmd: EngineCommand) => void;
}

const MOTIVE_ORDER: Array<{ key: keyof Motives; label: string; invertGood?: boolean }> = [
  { key: 'energy', label: '精力' },
  { key: 'health', label: '嗓音' },
  { key: 'mood', label: '心态' },
  { key: 'stress', label: '压力', invertGood: true },
  { key: 'social', label: '社交' },
];

const RATING_STYLE: Record<'S' | 'A' | 'B' | 'C', { bg: string; border: string; text: string; caption: string }> = {
  S: { bg: '#FDF0C7', border: '#C99415', text: '#8A5A00', caption: '炉火纯青' },
  A: { bg: '#E3F0E9', border: '#1E4D3B', text: '#1E4D3B', caption: '扎实出彩' },
  B: { bg: '#FAF1E2', border: '#C28A52', text: '#7A5000', caption: '稳步推进' },
  C: { bg: '#F2ECE3', border: '#9B8E7C', text: '#5C4E3E', caption: '需多调适' },
};

export const CycleSummaryPanel: React.FC<CycleSummaryPanelProps> = ({ world, onDispatch }) => {
  const summary = world.lastCycleSummary;
  const rating = summary?.classRating ?? 'A';
  const rStyle = RATING_STYLE[rating];
  const avgFocus = Math.round(summary?.avgFocus ?? world.liveClass.avgFocus);
  const comprehension = Math.round(summary?.comprehension ?? world.liveClass.comprehension);
  const discipline = Math.round(summary?.discipline ?? world.liveClass.discipline);

  const nonZeroMotives = MOTIVE_ORDER.map((m) => ({
    ...m,
    delta: Math.round(summary?.motiveChanges[m.key] ?? 0),
  })).filter((m) => m.delta !== 0);

  const nonZeroSkills = SKILL_ORDER.map((sk) => ({
    key: sk,
    label: SKILL_LABELS[sk],
    delta: Math.round(summary?.skillChanges[sk] ?? 0),
  })).filter((s) => s.delta !== 0);

  const slip = summary?.salarySlip ?? world.lastSalarySlip;

  return (
    <div className="flex h-full min-h-0 min-w-0 max-w-full flex-col overflow-x-hidden">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden p-3.5 pb-6 lg:pb-3.5">
        {/* Hero Rating Card */}
        <div
          className="rounded-2xl border-2 p-3.5 shadow-xs"
          style={{ backgroundColor: rStyle.bg, borderColor: rStyle.border }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10px] font-bold tracking-wider uppercase opacity-80" style={{ color: rStyle.text }}>
                本周期教学与生活总结单
              </div>
              <h3 className="font-serif-title mt-0.5 text-base font-bold text-[#2B2620]">
                {summary ? `${summary.year}年 · ${summary.cycleLabel}` : `${world.clock.year}年 · 周期完成`}
              </h3>
              <div className="mt-1 text-[11px] font-semibold" style={{ color: rStyle.text }}>
                课堂综合评价：{rStyle.caption}
              </div>
            </div>

            <div
              className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border-2 bg-[#FFFDF8] shadow-sm"
              style={{ borderColor: rStyle.border, color: rStyle.text }}
            >
              <span className="font-serif-title text-2xl font-black leading-none">{rating}</span>
              <span className="mt-0.5 text-[9px] font-bold">评级</span>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1.5 text-center text-[11px] tabular-nums">
            <div className="rounded-xl bg-[#FFFDF8]/90 py-1.5 border border-[#DFD1B8]/70">
              <div className="text-[10px] text-[#6E6254]">专注</div>
              <div className="text-sm font-bold text-[#355070]">{avgFocus}</div>
            </div>
            <div className="rounded-xl bg-[#FFFDF8]/90 py-1.5 border border-[#DFD1B8]/70">
              <div className="text-[10px] text-[#6E6254]">听懂</div>
              <div className="text-sm font-bold text-[#1E4D3B]">{comprehension}</div>
            </div>
            <div className="rounded-xl bg-[#FFFDF8]/90 py-1.5 border border-[#DFD1B8]/70">
              <div className="text-[10px] text-[#6E6254]">纪律</div>
              <div className="text-sm font-bold text-[#8C5E32]">{discipline}</div>
            </div>
          </div>
        </div>

        {/* Motives & Skills Deltas */}
        <div className="soft-card rounded-xl p-3 space-y-2.5">
          <div className="text-[11px] font-bold text-[#1E4D3B]">教师状态与六维能力变化</div>

          {nonZeroMotives.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {nonZeroMotives.map((m) => {
                // Stress UP is bad (red); Stress DOWN is good (green)
                const isGood = m.invertGood ? m.delta < 0 : m.delta > 0;
                const cls = isGood
                  ? 'border-[#A7CBB7] bg-[#E5F4EE] text-[#1E4D3B]'
                  : 'border-[#E7B5B0] bg-[#FCE8E6] text-[#D64545]';
                return (
                  <span
                    key={m.key}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${cls}`}
                  >
                    <span>{m.label}</span>
                    <span>{formatDelta(m.delta)}</span>
                  </span>
                );
              })}
            </div>
          ) : (
            <div className="text-[11px] text-[#8C7B65]">本周期状态平稳无显著波动。</div>
          )}

          {nonZeroSkills.length > 0 && (
            <div className="border-t border-[#E8DDCB] pt-2">
              <div className="mb-1.5 text-[10px] font-semibold text-[#8C5E32]">专业成长</div>
              <div className="flex flex-wrap gap-1.5">
                {nonZeroSkills.map((sk) => (
                  <span
                    key={sk.key}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10.5px] font-bold tabular-nums ${
                      sk.delta > 0
                        ? 'border-[#B6DAC9] bg-[#F2F8F4] text-[#1E4D3B]'
                        : 'border-[#E7B5B0] bg-[#FCE8E6] text-[#B52B2B]'
                    }`}
                  >
                    <span>{sk.label}</span>
                    <span>{formatDelta(sk.delta)}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Money & Reputation Card */}
        <div className="soft-card rounded-xl p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#1E4D3B]">
            <Wallet className="h-3.5 w-3.5 text-[#C28A52]" />
            <span>收支与声望结算</span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-center tabular-nums">
            <div className="min-w-0 rounded-lg bg-[#FAF6EE] px-1 py-2">
              <div className="text-[9.5px] text-[#6E6254]">个人收支</div>
              <div
                className={`mt-0.5 truncate text-[11px] font-bold sm:text-xs ${
                  (summary?.moneyDelta ?? 0) >= 0 ? 'text-[#1E4D3B]' : 'text-[#D64545]'
                }`}
              >
                {(summary?.moneyDelta ?? 0) >= 0 ? '+' : ''}
                {formatMoney(summary?.moneyDelta ?? 0)}
              </div>
            </div>
            <div className="min-w-0 rounded-lg bg-[#FAF6EE] px-1 py-2">
              <div className="text-[9.5px] text-[#6E6254]">声望变化</div>
              <div
                className={`mt-0.5 truncate text-[11px] font-bold sm:text-xs ${
                  (summary?.reputationDelta ?? 0) >= 0 ? 'text-[#8A5A00]' : 'text-[#D64545]'
                }`}
              >
                {formatDelta(summary?.reputationDelta ?? 0)}
              </div>
            </div>
            <div className="min-w-0 rounded-lg bg-[#FAF6EE] px-1 py-2">
              <div className="text-[9.5px] text-[#6E6254]">当前班费</div>
              <div className="mt-0.5 truncate text-[11px] font-bold text-[#5C4E3E] sm:text-xs">
                {formatMoney(world.career.classFund)}
              </div>
            </div>
          </div>

          {slip && (
            <div className="flex flex-wrap items-center justify-between gap-1 rounded-lg border border-[#E8DDCB] bg-[#FFFDF8] px-2.5 py-1.5 text-[10.5px] text-[#5C4E3E] tabular-nums">
              <span className="min-w-0 break-words">
                工资条：收入 {formatMoney(slip.grossIncome)} · 开支{' '}
                {formatMoney(slip.livingExpense + slip.housingCost + slip.familyExpense + slip.medicalOrCare + slip.taxAndInsurance)}
              </span>
              <span
                className={`shrink-0 font-bold ${slip.netChange >= 0 ? 'text-[#1E4D3B]' : 'text-[#D64545]'}`}
              >
                净{slip.netChange >= 0 ? '+' : ''}
                {formatMoney(slip.netChange)}
              </span>
            </div>
          )}
        </div>

        {/* Highlights */}
        {summary && summary.studentHighlights.length > 0 && (
          <div className="soft-card rounded-xl p-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-[#8C5E32]">
              <Sparkles className="h-3.5 w-3.5 text-[#D99100]" />
              <span>本周期亮点</span>
            </div>
            <ul className="space-y-1 text-[11px] leading-snug text-[#3B332A]">
              {summary.studentHighlights.map((hl, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <Award className="mt-0.5 h-3 w-3 shrink-0 text-[#C28A52]" />
                  <span>{hl}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Next Cycle Hint */}
        {summary?.nextHint && (
          <div className="flex items-start gap-2 rounded-xl border border-[#C99415]/45 bg-[#FFF9E8] px-3 py-2.5 text-[11px] leading-relaxed text-[#6E4900]">
            <Compass className="mt-0.5 h-4 w-4 shrink-0 text-[#C99415]" />
            <div>
              <span className="font-bold">下期建议：</span>
              <span>{summary.nextHint}</span>
            </div>
          </div>
        )}
      </div>

      {/* Pinned Bold Red Next Cycle Button */}
      <div className="shrink-0 border-t border-[#DFD1B8] bg-[#FFFDF8] p-3">
        <button
          type="button"
          onClick={() => onDispatch({ type: 'FINISH_SUMMARY_NEXT_CYCLE' })}
          className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D64545] py-3 text-sm font-bold text-[#FAF6EE] shadow-md transition hover:bg-[#BD3737] active:scale-[0.99]"
        >
          <span>开启下一周期</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
