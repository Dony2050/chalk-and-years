import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  Target,
  TrendingUp,
} from 'lucide-react';
import type { CyclePhase, WorldState } from '@/engine/types';
import type { DrawerTab } from '@/store/gameStore';
import type { PromotionCheckResult } from '@/ui/panels/CareerTransferPanel';
import { isHolidayTerm } from '@/ui/shared/formatters';

interface PhaseGuideStripProps {
  world: WorldState;
  promoCheck: PromotionCheckResult | null;
  onJumpTab: (tab: DrawerTab) => void;
}

const STEP_ITEMS: Array<{ phase: CyclePhase; num: number; label: string }> = [
  { phase: 'planning', num: 1, label: '排班' },
  { phase: 'live_campus', num: 2, label: '演绎' },
  { phase: 'events', num: 3, label: '事件' },
  { phase: 'summary', num: 4, label: '结算' },
];

function getStepIndex(phase: CyclePhase): number {
  switch (phase) {
    case 'planning':
      return 0;
    case 'live_campus':
      return 1;
    case 'events':
      return 2;
    case 'summary':
      return 3;
    case 'ending':
      return 4;
  }
}

function getGuideText(phase: CyclePhase, isHoliday: boolean): string {
  switch (phase) {
    case 'planning':
      return isHoliday
        ? '【步骤 1/4 · 寒暑排班】自由点击「+」安排休养、进修或出游（或点预设）→ 点「开始本周期演绎」！'
        : '【步骤 1/4 · 排班规划】在右侧自由点击「+」分配本周期精力（或选预设），选好教学风格 → 点「开始本周期演绎」！';
    case 'live_campus':
      return isHoliday
        ? '【步骤 2/4 · 假期演绎】可切到「家 / 操场」点家具放松、回复微信，或点「4x / 跳过演绎」直达结算。'
        : '【步骤 2/4 · 实时演绎】点击教室冒 💤/❓/📱/💬 的学生，或点下方战术技能提分控场（想省事可点「4x」或「跳过演绎」）。';
    case 'events':
      return '【步骤 3/4 · 抉择处理】请处理屏幕中央的突发剧情、公开课对决或考试成绩单。';
    case 'summary':
      return '【步骤 4/4 · 周期结算】查看右侧本期教学与生活总结单，点击红色「开启下一周期」推进师途！';
    case 'ending':
      return '【师途圆满】可在中央回顾教坛回忆录，或随时开启新一轮执教人生。';
  }
}

function getExamTargetByTier(tier: WorldState['career']['schoolTier']): number {
  switch (tier) {
    case 'rural':
      return 68;
    case 'public_normal':
      return 74;
    case 'key_elite':
      return 84;
    case 'private_super':
      return 82;
  }
}

function getExamCountdownText(world: WorldState): { text: string; urgent: boolean } {
  const { termIndex } = world.clock;
  const students = world.cohort.students;
  const avg = students.length
    ? Math.round(students.reduce((sum, st) => sum + st.mastery, 0) / students.length)
    : 0;
  const target = getExamTargetByTier(world.career.schoolTier);

  if (termIndex === 4) return { text: '寒假休整 · 备战春学期', urgent: false };
  if (termIndex === 9) return { text: '暑假充电 · 迎接新学年', urgent: false };
  if (termIndex === 3) return { text: `本期期末大考 · 均分 ${avg}/${target}`, urgent: true };
  if (termIndex === 8) return { text: `本期期末毕业考 · 均分 ${avg}/${target}`, urgent: true };
  if (termIndex === 2 || termIndex === 7) {
    return { text: `距期末考 1 期 · 目标均分 ${target}`, urgent: avg < target - 8 };
  }
  if (termIndex === 1 || termIndex === 6) {
    return { text: `本期期中考 · 均分 ${avg}/${target}`, urgent: false };
  }
  return { text: `距期中考 1 期 · 目标均分 ${target}`, urgent: false };
}

function getCompactExamLabel(world: WorldState): { text: string; urgent: boolean } {
  const { termIndex } = world.clock;
  const students = world.cohort.students;
  const avg = students.length
    ? Math.round(students.reduce((sum, st) => sum + st.mastery, 0) / students.length)
    : 0;
  const target = getExamTargetByTier(world.career.schoolTier);

  if (termIndex === 4) return { text: '寒假休整', urgent: false };
  if (termIndex === 9) return { text: '暑假充电', urgent: false };
  if (termIndex === 3) return { text: `期末考 ${avg}/${target}`, urgent: true };
  if (termIndex === 8) return { text: `毕业考 ${avg}/${target}`, urgent: true };
  if (termIndex === 2 || termIndex === 7) {
    return { text: `备战期末`, urgent: avg < target - 8 };
  }
  if (termIndex === 1 || termIndex === 6) {
    return { text: `期中考 ${avg}/${target}`, urgent: false };
  }
  return { text: '备战期中', urgent: false };
}

function getMobileBadgeAndHint(
  phase: CyclePhase,
  isHoliday: boolean,
): { badge: string; hint: string; badgeCls: string } {
  switch (phase) {
    case 'planning':
      return {
        badge: '1/4 排班',
        hint: isHoliday ? '休养进修→开课' : '分配AP→开课',
        badgeCls: 'border-[#1E4D3B] bg-[#1E4D3B] text-[#FAF6EE]',
      };
    case 'live_campus':
      return {
        badge: '2/4 演绎',
        hint: isHoliday ? '逛校园或点4x' : '点异常学生/技能',
        badgeCls: 'border-[#1E4D3B] bg-[#1E4D3B] text-[#FAF6EE]',
      };
    case 'events':
      return {
        badge: '3/4 事件',
        hint: '处理中央弹窗',
        badgeCls: 'border-[#C99415] bg-[#FDF0C7] text-[#8A5A00]',
      };
    case 'summary':
      return {
        badge: '4/4 结算',
        hint: '看总结→下期',
        badgeCls: 'border-[#D64545] bg-[#D64545] text-[#FAF6EE]',
      };
    case 'ending':
      return {
        badge: '师途圆满',
        hint: '回顾教坛回忆录',
        badgeCls: 'border-[#8C5E32] bg-[#8C5E32] text-[#FAF6EE]',
      };
  }
}

interface ObjectivePill {
  id: string;
  label: string;
  compactLabel: string;
  tab: DrawerTab;
  icon: React.ReactNode;
  cls: string;
}

export const PhaseGuideStrip: React.FC<PhaseGuideStripProps> = ({
  world,
  promoCheck,
  onJumpTab,
}) => {
  const [expanded, setExpanded] = useState(false);

  const { phase, termIndex } = world.clock;
  const { energy, stress, health } = world.player.motives;
  const activeIdx = getStepIndex(phase);
  const isHoliday = isHolidayTerm(termIndex);
  const guideText = getGuideText(phase, isHoliday);
  const mobileMeta = getMobileBadgeAndHint(phase, isHoliday);

  const pills: ObjectivePill[] = [];

  // 1. Urgent health / energy / stress alert
  if (energy < 25 || stress > 75 || health < 30) {
    const reasons: string[] = [];
    if (energy < 25) reasons.push(`精力${Math.round(energy)}`);
    if (health < 30) reasons.push(`嗓音${Math.round(health)}`);
    if (stress > 75) reasons.push(`压力${Math.round(stress)}`);
    pills.push({
      id: 'crisis',
      label: `注意休养 · ${reasons.join('/')}`,
      compactLabel: '注意休养',
      tab: 'schedule',
      icon: <AlertTriangle className="h-3 w-3 shrink-0" />,
      cls: 'border-[#D64545] bg-[#FCE8E6] text-[#B52B2B] hover:bg-[#F9D8D4] animate-pulse',
    });
  }

  // 2. Unread WeChat messages
  if (world.unreadWeChatCount > 0) {
    pills.push({
      id: 'wechat',
      label: `${world.unreadWeChatCount} 条未读微信`,
      compactLabel: `${world.unreadWeChatCount}未读微信`,
      tab: 'wechat',
      icon: <MessageCircle className="h-3 w-3 shrink-0" />,
      cls: 'border-[#E7B5B0] bg-[#FFF2F0] text-[#B52B2B] hover:bg-[#FCE8E6]',
    });
  }

  // 3. Promotion readiness
  if (promoCheck && promoCheck.nextRank) {
    if (promoCheck.eligible) {
      pills.push({
        id: 'promo',
        label: `可申报${promoCheck.nextRankName}！`,
        compactLabel: '可评职称',
        tab: 'career',
        icon: <Award className="h-3 w-3 shrink-0" />,
        cls: 'border-[#C99415] bg-[#FDF0C7] text-[#8A5A00] hover:bg-[#F8E29D]',
      });
    } else {
      pills.push({
        id: 'promo',
        label: `距${promoCheck.nextRankName} · 差${promoCheck.missingReasons.length}项`,
        compactLabel: `晋升差${promoCheck.missingReasons.length}项`,
        tab: 'career',
        icon: <TrendingUp className="h-3 w-3 shrink-0" />,
        cls: 'border-[#B6DAC9] bg-[#E5F4EE] text-[#1E4D3B] hover:bg-[#D5ECDF]',
      });
    }
  }

  // 4. Exam countdown
  const examInfo = getExamCountdownText(world);
  const compactExam = getCompactExamLabel(world);
  pills.push({
    id: 'exam',
    label: examInfo.text,
    compactLabel: compactExam.text,
    tab: 'class',
    icon: <Target className="h-3 w-3 shrink-0" />,
    cls: examInfo.urgent
      ? 'border-[#C28A52] bg-[#FDF0C7]/85 text-[#7A5000] hover:bg-[#F5E0A3]'
      : 'border-[#DFD1B8] bg-[#FAF6EE] text-[#5C4E3E] hover:bg-[#F1E8D8]',
  });

  const shownPills = pills.slice(0, 3);
  const mobilePills: ObjectivePill[] =
    phase === 'summary'
      ? [
          {
            id: 'summary-jump',
            label: '查看本期结算单 →',
            compactLabel: '查看结算 →',
            tab: 'schedule',
            icon: <Check className="h-3 w-3 shrink-0" />,
            cls: 'border-[#D64545] bg-[#FCE8E6] text-[#B52B2B] hover:bg-[#F9D8D4]',
          },
          ...pills,
        ]
      : pills;
  const mobilePrimaryPill = mobilePills[0];
  const mobileSecondaryPill = mobilePills[1];

  return (
    <div
      className="paper-surface min-w-0 w-full shrink-0 rounded-xl border border-[#DFD1B8] px-2 py-1 shadow-xs md:px-3 md:py-2 [@media(max-height:500px)]:hidden"
      role="status"
      aria-label="当前步骤引导"
    >
      {/* Mobile (< md): Compact Single-Line Collapsible Strip */}
      <div className="md:hidden">
        <div className="flex min-h-[30px] w-full min-w-0 items-center justify-between gap-1.5">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <span
              className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${mobileMeta.badgeCls}`}
            >
              {mobileMeta.badge}
            </span>
            <span className="min-w-0 truncate text-[11px] font-medium text-[#3B332A]">
              {mobileMeta.hint}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {mobilePrimaryPill && (
              <button
                type="button"
                onClick={() => onJumpTab(mobilePrimaryPill.tab)}
                className={`inline-flex max-w-[116px] shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold transition whitespace-nowrap tabular-nums ${mobilePrimaryPill.cls}`}
              >
                {mobilePrimaryPill.icon}
                <span className="truncate">{mobilePrimaryPill.compactLabel}</span>
              </button>
            )}
            {mobileSecondaryPill && (
              <button
                type="button"
                onClick={() => onJumpTab(mobileSecondaryPill.tab)}
                className={`hidden max-w-[116px] shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold transition whitespace-nowrap tabular-nums sm:inline-flex ${mobileSecondaryPill.cls}`}
              >
                {mobileSecondaryPill.icon}
                <span className="truncate">{mobileSecondaryPill.compactLabel}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#6E6254] transition active:bg-[#F1E8D8]"
              aria-expanded={expanded}
              aria-label={expanded ? '收起步骤引导' : '展开步骤引导'}
            >
              {expanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {expanded && (
          <div className="mt-2 space-y-2 border-t border-[#EFE6D6] pt-2 animate-fade-in-up">
            <div className="flex flex-wrap items-center gap-1">
              {STEP_ITEMS.map((step, idx) => {
                const isCurrent = activeIdx === idx;
                const isDone = activeIdx > idx;
                const currentBg =
                  step.phase === 'summary'
                    ? 'border-[#D64545] bg-[#D64545] text-[#FAF6EE] shadow-xs'
                    : 'border-[#1E4D3B] bg-[#1E4D3B] text-[#FAF6EE] shadow-xs';
                return (
                  <React.Fragment key={step.phase}>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${
                        isCurrent
                          ? currentBg
                          : isDone
                            ? 'border-[#A7CBB7] bg-[#E3F0E9] text-[#1E4D3B]'
                            : 'border-[#DFD1B8] bg-[#F1E8D8]/70 text-[#8C7B65]'
                      }`}
                    >
                      {isDone ? (
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      ) : (
                        <span className="tabular-nums">{step.num}</span>
                      )}
                      {step.label}
                    </span>
                    {idx < STEP_ITEMS.length - 1 && (
                      <span className="text-[10px] text-[#C2B299]" aria-hidden="true">
                        →
                      </span>
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            <div
              className={`rounded-lg px-2.5 py-1.5 text-[11px] leading-relaxed font-medium ${
                phase === 'summary'
                  ? 'bg-[#FCE8E6]/80 text-[#9E2A2B]'
                  : phase === 'live_campus'
                    ? 'bg-[#E5F4EE] text-[#1E4D3B]'
                    : phase === 'events'
                      ? 'bg-[#FDF0C7]/85 text-[#7A5000]'
                      : 'bg-[#FAF6EE] text-[#3B332A]'
              }`}
            >
              {guideText}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pb-0.5">
              {mobilePills.map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => {
                    onJumpTab(pill.tab);
                    setExpanded(false);
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition tabular-nums ${pill.cls}`}
                >
                  {pill.icon}
                  <span>{pill.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Tablet / Desktop (md+): Full 4-Step Strip */}
      <div className="hidden md:block">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Stepper 1 -> 2 -> 3 -> 4 */}
          <div className="flex shrink-0 items-center gap-1">
            {STEP_ITEMS.map((step, idx) => {
              const isCurrent = activeIdx === idx;
              const isDone = activeIdx > idx;
              const currentBg =
                step.phase === 'summary'
                  ? 'border-[#D64545] bg-[#D64545] text-[#FAF6EE] shadow-xs'
                  : 'border-[#1E4D3B] bg-[#1E4D3B] text-[#FAF6EE] shadow-xs';
              return (
                <React.Fragment key={step.phase}>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-bold transition whitespace-nowrap ${
                      isCurrent
                        ? currentBg
                        : isDone
                          ? 'border-[#A7CBB7] bg-[#E3F0E9] text-[#1E4D3B]'
                          : 'border-[#DFD1B8] bg-[#F1E8D8]/70 text-[#8C7B65]'
                    }`}
                  >
                    {isDone ? (
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    ) : (
                      <span className="tabular-nums">{step.num}</span>
                    )}
                    {step.label}
                  </span>
                  {idx < STEP_ITEMS.length - 1 && (
                    <span className="text-[10px] text-[#C2B299]" aria-hidden="true">
                      →
                    </span>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* Max 3 clickable objective pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {shownPills.map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => onJumpTab(pill.tab)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold transition whitespace-nowrap tabular-nums ${pill.cls}`}
              >
                {pill.icon}
                <span>{pill.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Single-line dynamic guide instruction */}
        <div
          className={`mt-1.5 truncate rounded-lg px-2.5 py-1 text-[11.5px] font-medium ${
            phase === 'summary'
              ? 'bg-[#FCE8E6]/80 text-[#9E2A2B]'
              : phase === 'live_campus'
                ? 'bg-[#E5F4EE] text-[#1E4D3B]'
                : phase === 'events'
                  ? 'bg-[#FDF0C7]/85 text-[#7A5000]'
                  : 'bg-[#FAF6EE] text-[#3B332A]'
          }`}
          title={guideText}
        >
          {guideText}
        </div>
      </div>
    </div>
  );
};
