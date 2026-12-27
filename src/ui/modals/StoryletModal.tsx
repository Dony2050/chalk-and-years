import React from 'react';
import { Lock, Sparkles, CheckCircle2, ArrowRight } from 'lucide-react';
import type {
  ActiveStoryletPrompt,
  ProfessionalSkills,
  StoryletResolution,
} from '@/engine/types';
import { SKILL_LABELS, STORYLET_CATEGORY_LABELS, formatMoney } from '@/ui/shared/formatters';

interface StoryletModalProps {
  prompt: ActiveStoryletPrompt | null;
  resolution: StoryletResolution | null;
  skills: ProfessionalSkills;
  money: number;
  onChoose: (choiceId: string) => void;
  onDismissResolution: () => void;
}

export const StoryletModal: React.FC<StoryletModalProps> = ({
  prompt,
  resolution,
  skills,
  money,
  onChoose,
  onDismissResolution,
}) => {
  if (!prompt && !resolution) return null;

  if (resolution) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2620]/45 p-2.5 backdrop-blur-[2px] sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label="事件结果"
      >
        <div className="paper-surface animate-fade-in-up relative flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border-2 border-[#C28A52] p-4 shadow-2xl sm:p-6">
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E3F0E9] px-3 py-1 text-xs font-semibold text-[#1E4D3B]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                尘埃落定
              </span>
              <span className="stamp-badge rotate-[-4deg] rounded px-2 py-0.5 text-[11px]">
                已记入师途日志
              </span>
            </div>

            <h2 className="font-serif-title text-lg font-bold text-[#1E4D3B] sm:text-xl">
              {resolution.title}
            </h2>
            <p className="mt-1.5 break-words text-xs text-[#6E6254]">
              你的选择：{resolution.choiceText}
            </p>

            <div className="mt-4 rounded-xl border border-[#DFD1B8] bg-[#FFFDF8] p-3.5 text-[13.5px] leading-relaxed text-[#2B2620] sm:p-4 sm:text-[14px]">
              {resolution.resultText}
            </div>

            {resolution.summaryBadges.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5 sm:gap-2">
                {resolution.summaryBadges.map((badge, idx) => {
                  const isStressMetric = badge.includes('压力');
                  const hasMinus = badge.includes('-');
                  const hasPlus = badge.includes('+');
                  const isNeg = isStressMetric ? hasPlus : hasMinus;
                  const isPos = isStressMetric ? hasMinus : hasPlus;
                  const cls = isNeg
                    ? 'border-[#E7B5B0] bg-[#FCE8E6] text-[#B52B2B]'
                    : isPos
                      ? 'border-[#B8D8C6] bg-[#E5F4EE] text-[#1E4D3B]'
                      : 'border-[#DFD1B8] bg-[#F1E8D8] text-[#5C4E3E]';
                  return (
                    <span
                      key={`${badge}-${idx}`}
                      className={`rounded-md border px-2 py-1 text-[11px] font-semibold tabular-nums sm:px-2.5 sm:text-xs ${cls}`}
                    >
                      {badge}
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-4 flex shrink-0 justify-end sm:mt-6">
            <button
              type="button"
              onClick={onDismissResolution}
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#1E4D3B] px-5 py-2.5 text-sm font-semibold text-[#FAF6EE] shadow-sm transition hover:bg-[#2B674F] active:scale-[0.98] sm:min-h-0 sm:w-auto"
            >
              继续前行
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!prompt) return null;

  const catMeta = STORYLET_CATEGORY_LABELS[prompt.category] ?? {
    label: '校园见闻',
    color: '#1E4D3B',
  };
  const isEmergency = prompt.priority === 'emergency';
  const isMilestone = prompt.priority === 'milestone';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2620]/50 p-2.5 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={prompt.title}
    >
      <div
        className={`paper-surface animate-fade-in-up relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-2 shadow-2xl ${
          isEmergency ? 'border-[#D64545]' : 'border-[#C28A52]'
        }`}
      >
        {/* Top stationery ribbon */}
        <div
          className={`flex shrink-0 flex-wrap items-center justify-between gap-1.5 rounded-t-[14px] border-b px-3.5 py-2.5 sm:px-6 sm:py-3 ${
            isEmergency
              ? 'border-[#E7B5B0] bg-[#FCE8E6]/85'
              : isMilestone
                ? 'border-[#E8CE82] bg-[#FDF0C7]/75'
                : 'border-[#DFD1B8] bg-[#F1E8D8]/75'
          }`}
        >
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span
              className="rounded px-2 py-0.5 text-xs font-bold text-[#FFFDF8]"
              style={{ backgroundColor: catMeta.color }}
            >
              {catMeta.label}
            </span>
            {isEmergency && (
              <span className="stamp-badge rounded px-2 py-0.5 text-xs">突发急情</span>
            )}
            {isMilestone && (
              <span className="inline-flex items-center gap-1 rounded border border-[#C28A52] bg-[#FFFDF8] px-2 py-0.5 text-xs font-semibold text-[#8C5E32]">
                <Sparkles className="h-3 w-3 text-[#D49B1A]" />
                生涯里程碑
              </span>
            )}
          </div>
          <span className="hidden font-serif-title text-xs tracking-widest text-[#8C5E32] sm:inline">
            三尺讲台 · 纪事笺
          </span>
        </div>

        {/* Scrollable prose & choices */}
        <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-4 sm:px-6 sm:py-5">
          <h2 className="font-serif-title text-lg font-bold leading-snug text-[#1E4D3B] sm:text-2xl">
            {prompt.title}
          </h2>

          <div className="mt-3 rounded-xl border border-[#DFD1B8] bg-[#FFFDF8]/90 px-3.5 py-3 text-[13.5px] leading-[1.75] text-[#2B2620] shadow-inner sm:mt-4 sm:px-5 sm:py-4 sm:text-[14.5px] sm:leading-[1.85]">
            {prompt.body.split('\n').map((para, idx) => (
              <p key={idx} className={idx > 0 ? 'mt-2.5' : ''}>
                {para}
              </p>
            ))}
          </div>

          <div className="mt-4 space-y-2.5 sm:mt-5">
            {prompt.choices.map((choice, idx) => {
              const skillReq = choice.requireSkill;
              const skillLocked =
                skillReq !== undefined && (skills[skillReq.skill] ?? 0) < skillReq.min;
              const moneyLocked =
                choice.requireMoney !== undefined && money < choice.requireMoney;
              const locked = skillLocked || moneyLocked;

              const check = choice.skillCheck;
              const checkCur = check ? Math.round(skills[check.skill] ?? 0) : 0;
              const checkPct = check
                ? Math.max(15, Math.min(98, Math.round(50 + (checkCur - check.target) * 0.25)))
                : 0;

              return (
                <button
                  key={choice.id}
                  type="button"
                  disabled={locked}
                  onClick={() => onChoose(choice.id)}
                  className={`group flex w-full cursor-pointer flex-col items-start rounded-xl border px-3 py-2.5 text-left transition sm:px-4 sm:py-3 ${
                    locked
                      ? 'cursor-not-allowed border-[#DFD1B8] bg-[#F1E8D8]/60 opacity-65'
                      : 'border-[#D5C3A3] bg-[#FFFDF8] hover:border-[#1E4D3B] hover:bg-[#F3F8F5] hover:shadow-sm active:scale-[0.995]'
                  }`}
                >
                  <div className="flex w-full flex-wrap items-start justify-between gap-2 sm:flex-nowrap sm:gap-3">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          locked
                            ? 'bg-[#D8CDB9] text-[#6E6254]'
                            : 'bg-[#1E4D3B]/10 text-[#1E4D3B] group-hover:bg-[#1E4D3B] group-hover:text-[#FAF6EE]'
                        }`}
                      >
                        {locked ? <Lock className="h-3 w-3" /> : idx + 1}
                      </span>
                      <span className="min-w-0 break-words text-[13.5px] font-semibold leading-snug text-[#2B2620] sm:text-[14px]">
                        {choice.text}
                      </span>
                    </div>

                    {check && !locked && (
                      <span
                        className={`ml-7 shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums sm:ml-0 ${
                          checkPct >= 75
                            ? 'bg-[#E5F4EE] text-[#1E4D3B]'
                            : checkPct >= 50
                              ? 'bg-[#FDF0C7] text-[#8A5A00]'
                              : 'bg-[#FCE8E6] text-[#B52B2B]'
                        }`}
                      >
                        {SKILL_LABELS[check.skill]}检定 {checkCur}/{check.target}
                      </span>
                    )}
                  </div>

                  {(choice.hint || skillReq || choice.requireMoney) && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 pl-7 text-xs text-[#6E6254]">
                      {choice.hint && <span>{choice.hint}</span>}
                      {skillReq && (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                            skillLocked
                              ? 'bg-[#FCE8E6] text-[#B52B2B]'
                              : 'bg-[#E5F4EE] text-[#1E4D3B]'
                          }`}
                        >
                          需{SKILL_LABELS[skillReq.skill]}≥{skillReq.min}
                        </span>
                      )}
                      {choice.requireMoney !== undefined && (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                            moneyLocked
                              ? 'bg-[#FCE8E6] text-[#B52B2B]'
                              : 'bg-[#F1E8D8] text-[#5C4E3E]'
                          }`}
                        >
                          需资金 {formatMoney(choice.requireMoney)}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
