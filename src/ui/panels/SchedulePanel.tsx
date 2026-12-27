import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckSquare,
  MessageCircleHeart,
  Home,
  FileText,
  Briefcase,
  GraduationCap,
  Coffee,
  Heart,
  Activity,
  Wallet,
  Plane,
  Wand2,
  Play,
  Minus,
  Plus,
  Sparkles,
  Trash2,
  RotateCcw,
  Crown,
  Swords,
  Trophy,
  Users,
  Shield,
  Award,
  Star,
  Flame,
  Eye,
  Mountain,
  Zap,
  HeartHandshake,
  Presentation,
  Stethoscope,
  Compass,
} from 'lucide-react';
import type {
  EngineCommand,
  HomeworkLevel,
  ScheduleActivityCategory,
  ScheduleActivityId,
  ScheduleEffectBadge,
  ScheduleSpecialDef,
  TeachingStance,
  WorldState,
} from '@/engine/types';
import { getActiveScheduleSpecials } from '@/engine';
import {
  SCHEDULE_ACTIVITIES,
  SCHEDULE_PRESETS,
  type ScheduleActivityDef,
} from '@/data';
import { isHolidayTerm, getCycleShortLabel } from '@/ui/shared/formatters';
import { LiveCommandPanel } from './LiveCommandPanel';
import { CycleSummaryPanel } from './CycleSummaryPanel';

interface SchedulePanelProps {
  world: WorldState;
  onDispatch: (cmd: EngineCommand) => void;
  onSelectStudent?: (guid: string | null) => void;
}

const ACTIVITY_ICON_MAP: Record<string, React.ReactNode> = {
  'book-open': <BookOpen className="h-3.5 w-3.5" />,
  'check-square': <CheckSquare className="h-3.5 w-3.5" />,
  'message-circle-heart': <MessageCircleHeart className="h-3.5 w-3.5" />,
  home: <Home className="h-3.5 w-3.5" />,
  'file-text': <FileText className="h-3.5 w-3.5" />,
  briefcase: <Briefcase className="h-3.5 w-3.5" />,
  'graduation-cap': <GraduationCap className="h-3.5 w-3.5" />,
  coffee: <Coffee className="h-3.5 w-3.5" />,
  heart: <Heart className="h-3.5 w-3.5" />,
  activity: <Activity className="h-3.5 w-3.5" />,
  wallet: <Wallet className="h-3.5 w-3.5" />,
  plane: <Plane className="h-3.5 w-3.5" />,
  trophy: <Trophy className="h-3.5 w-3.5" />,
  users: <Users className="h-3.5 w-3.5" />,
  shield: <Shield className="h-3.5 w-3.5" />,
  award: <Award className="h-3.5 w-3.5" />,
  star: <Star className="h-3.5 w-3.5" />,
  flame: <Flame className="h-3.5 w-3.5" />,
  eye: <Eye className="h-3.5 w-3.5" />,
  mountain: <Mountain className="h-3.5 w-3.5" />,
  zap: <Zap className="h-3.5 w-3.5" />,
  swords: <Swords className="h-3.5 w-3.5" />,
  'heart-handshake': <HeartHandshake className="h-3.5 w-3.5" />,
  presentation: <Presentation className="h-3.5 w-3.5" />,
  stethoscope: <Stethoscope className="h-3.5 w-3.5" />,
  sparkles: <Sparkles className="h-3.5 w-3.5" />,
  crown: <Crown className="h-3.5 w-3.5" />,
  compass: <Compass className="h-3.5 w-3.5" />,
};

const STANCES: Array<{ id: TeachingStance; label: string; desc: string }> = [
  { id: 'inspire', label: '启发探究', desc: '提灵感重思维，低压力' },
  { id: 'foundation', label: '扎实稳进', desc: '均衡打牢基础，稳妥' },
  { id: 'drill', label: '提分冲刺', desc: '涨分快但学生压力升' },
  { id: 'gentle', label: '温柔润心', desc: '涨信任减压力，慢热' },
];

const HOMEWORK_LEVELS: Array<{ id: HomeworkLevel; label: string; desc: string }> = [
  { id: 'light', label: '轻松', desc: '护心减压' },
  { id: 'moderate', label: '适中', desc: '稳步巩固' },
  { id: 'heavy', label: '加量', desc: '高掌握高压力' },
];

type FilterTab = 'all' | ScheduleActivityCategory;

const PERMANENT_CATEGORIES: Array<{ id: Exclude<ScheduleActivityCategory, 'special'>; label: string }> = [
  { id: 'teaching', label: '教学育人' },
  { id: 'research', label: '进阶教研' },
  { id: 'wellness', label: '休养生活' },
];

const FALLBACK_CATEGORY_MAP: Partial<Record<ScheduleActivityId, Exclude<ScheduleActivityCategory, 'special'>>> = {
  prep_lesson: 'teaching',
  grade_homework: 'teaching',
  student_talk: 'teaching',
  home_visit: 'teaching',
  research_paper: 'research',
  admin_work: 'research',
  self_study: 'research',
  side_hustle: 'research',
  rest_voice: 'wellness',
  family_time: 'wellness',
  exercise: 'wellness',
  travel_vacation: 'wellness',
};

function getActCategory(act: ScheduleActivityDef): Exclude<ScheduleActivityCategory, 'special'> {
  if (act.category && act.category !== 'special') return act.category;
  return FALLBACK_CATEGORY_MAP[act.id] ?? 'teaching';
}

function getBadgeStyle(tone: ScheduleEffectBadge['tone']): string {
  switch (tone) {
    case 'good':
      return 'border-[#B6DAC9] bg-[#E5F4EE] text-[#1E4D3B]';
    case 'cost':
      return 'border-[#DFD1B8] bg-[#F1E8D8] text-[#6E6254]';
    case 'warn':
      return 'border-[#EABAB5] bg-[#FCE8E6] text-[#B52B2B]';
    case 'special':
      return 'border-[#E4C263] bg-[#FDF0C7] text-[#8A5A00]';
  }
}

export const SchedulePanel: React.FC<SchedulePanelProps> = ({
  world,
  onDispatch,
  onSelectStudent,
}) => {
  const [filterTab, setFilterTab] = useState<FilterTab>('all');

  const { schedule, clock, player } = world;

  const activeSpecials: ScheduleSpecialDef[] = useMemo(
    () => getActiveScheduleSpecials(world),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      clock.termIndex,
      clock.year,
      world.career.schoolTier,
      world.career.track,
      world.career.titleRank,
      world.career.yearsInCurrentTitle,
      player.motives.energy,
      player.motives.health,
      world.principal,
    ],
  );

  // Phase routing: live command panel / cycle summary / planning
  if (clock.phase === 'live_campus') {
    return (
      <LiveCommandPanel
        world={world}
        onDispatch={onDispatch}
        onSelectStudent={onSelectStudent}
      />
    );
  }
  if (clock.phase === 'summary') {
    return <CycleSummaryPanel world={world} onDispatch={onDispatch} />;
  }

  const isHoliday = isHolidayTerm(clock.termIndex);
  const apLeft = Math.max(0, schedule.apBudget - schedule.apUsed);
  const canEdit = clock.phase === 'planning';

  const hasLastAlloc =
    schedule.lastAllocations !== undefined &&
    Object.values(schedule.lastAllocations).some((v) => (v ?? 0) > 0);

  const visiblePermanent = SCHEDULE_ACTIVITIES.filter((act) =>
    isHoliday ? act.isHoliday : act.isTeaching,
  );

  const groupedPermanent = PERMANENT_CATEGORIES.map((cat) => ({
    ...cat,
    items: visiblePermanent.filter((act) => getActCategory(act) === cat.id),
  })).filter((grp) => grp.items.length > 0);

  const allocOf = (id: ScheduleActivityId): number => schedule.allocations[id] ?? 0;

  const showSpecials =
    activeSpecials.length > 0 && (filterTab === 'all' || filterTab === 'special');

  const renderActivityCard = (
    item: {
      id: ScheduleActivityId;
      label: string;
      desc: string;
      apCost: number;
      icon: string;
      accentColor: string;
      effectBadges?: ScheduleEffectBadge[];
      badgeText?: string;
      triggersDuel?: string;
    },
    isSpecialCard: boolean,
  ) => {
    const count = allocOf(item.id);
    const canAdd = canEdit && apLeft >= item.apCost;
    const canSub = canEdit && count > 0;
    const badges = item.effectBadges ?? [];

    return (
      <div
        key={item.id}
        className={`flex items-start justify-between gap-2 rounded-xl border px-2.5 py-2 transition ${
          isSpecialCard
            ? count > 0
              ? 'border-[#C99415] bg-[#FFF4CF] shadow-xs'
              : 'border-[#E0BE6B] bg-[#FFFDF5] hover:border-[#C99415]'
            : count > 0
              ? 'border-[#1E4D3B]/65 bg-[#F2F8F4] shadow-[0_1px_3px_rgba(30,77,59,0.08)]'
              : 'border-[#DFD1B8] bg-[#FFFDF8] hover:border-[#C28A52]/70'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <div
            className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white shadow-xs"
            style={{ backgroundColor: item.accentColor }}
          >
            {ACTIVITY_ICON_MAP[item.icon] ?? <Sparkles className="h-3.5 w-3.5" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-xs font-bold text-[#2B2620]">{item.label}</span>
              <span className="rounded bg-[#F1E8D8] px-1.5 py-0.2 text-[9px] font-bold text-[#8C5E32] tabular-nums">
                {item.apCost} AP
              </span>
              {isSpecialCard && item.badgeText && (
                <span className="inline-flex items-center gap-0.5 rounded bg-[#FDF0C7] border border-[#E4C263] px-1.5 py-0.2 text-[9px] font-bold text-[#8A5A00]">
                  {item.triggersDuel && <Swords className="h-2.5 w-2.5" />}
                  {item.badgeText}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[10px] leading-snug text-[#6E6254]">{item.desc}</p>
            {badges.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {badges.map((b, idx) => (
                  <span
                    key={`${b.label}-${idx}`}
                    className={`rounded border px-1.5 py-0.2 text-[9.5px] font-semibold leading-tight tabular-nums ${getBadgeStyle(b.tone)}`}
                  >
                    {b.label}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 pt-0.5">
          <button
            type="button"
            disabled={!canSub}
            onClick={() =>
              onDispatch({ type: 'UPDATE_SCHEDULE_ALLOC', activityId: item.id, delta: -1 })
            }
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-[#DFD1B8] bg-[#FAF6EE] text-[#5C4E3E] transition hover:bg-[#F1E8D8] disabled:cursor-not-allowed disabled:opacity-35 lg:h-6 lg:w-6"
            aria-label={`减少${item.label}`}
          >
            <Minus className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
          </button>
          <span className="w-5 text-center text-xs font-bold text-[#1E4D3B] tabular-nums">
            {count}
          </span>
          <button
            type="button"
            disabled={!canAdd}
            onClick={() =>
              onDispatch({ type: 'UPDATE_SCHEDULE_ALLOC', activityId: item.id, delta: 1 })
            }
            className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border text-[#FAF6EE] transition disabled:cursor-not-allowed disabled:opacity-35 lg:h-6 lg:w-6 ${
              isSpecialCard
                ? 'border-[#C99415] bg-[#C99415] hover:bg-[#B08010]'
                : 'border-[#1E4D3B] bg-[#1E4D3B] hover:bg-[#2B674F]'
            }`}
            aria-label={`增加${item.label}`}
          >
            <Plus className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-full min-h-0 min-w-0 max-w-full flex-col overflow-x-hidden">
      {/* Scrollable schedule body */}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden p-3.5 pb-6 lg:pb-3.5">
        {/* Top AP Card & 1-Click Toolbar */}
        <div className="paper-surface rounded-xl border border-[#C28A52] p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="rounded bg-[#1E4D3B] px-2 py-0.5 text-[10px] font-bold text-[#FAF6EE]">
                  {isHoliday ? '假期休整' : '教学周期'}
                </span>
                <span className="truncate text-xs font-bold text-[#2B2620]">
                  {getCycleShortLabel(clock.termIndex)}
                </span>
              </div>
              <p className="mt-1 text-[10.5px] text-[#6E6254]">
                {canEdit
                  ? schedule.apUsed === 0
                    ? `自由点击「+」或下方预设分配 ${schedule.apBudget} 点精力`
                    : apLeft > 0
                      ? `还可继续分配 ${apLeft} AP，或直接开课演绎`
                      : '精力已排满，可微调或直接开始本周期演绎'
                  : '请先处理屏幕中央的事件抉择或成绩单'}
              </p>
            </div>
            <span className="shrink-0 rounded-lg bg-[#E3F0E9] px-2 py-1 text-[11px] font-bold text-[#1E4D3B] tabular-nums">
              {schedule.apUsed}/{schedule.apBudget} AP
            </span>
          </div>

          {/* AP Pips */}
          <div className="mt-2 flex items-center gap-1">
            {Array.from({ length: Math.max(1, schedule.apBudget) }).map((_, idx) => {
              const used = idx < schedule.apUsed;
              return (
                <span
                  key={idx}
                  className={`h-2 flex-1 rounded-full transition ${
                    used ? 'bg-[#1E4D3B]' : 'bg-[#E5DAC8]'
                  }`}
                />
              );
            })}
          </div>

          {/* Crisp 1-Click Toolbar */}
          <div className="mt-2.5 grid grid-cols-3 gap-1.5 border-t border-[#E8DDCB] pt-2">
            <button
              type="button"
              disabled={!canEdit || schedule.apUsed === 0}
              onClick={() => onDispatch({ type: 'CLEAR_SCHEDULE' })}
              className="inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-[#DFD1B8] bg-[#FAF6EE] py-1 text-[10.5px] font-bold text-[#5C4E3E] transition hover:bg-[#F1E8D8] disabled:cursor-not-allowed disabled:opacity-40 lg:min-h-0"
            >
              <Trash2 className="h-3 w-3" />
              清空
            </button>
            <button
              type="button"
              disabled={!canEdit || !hasLastAlloc}
              onClick={() => onDispatch({ type: 'COPY_LAST_SCHEDULE' })}
              className="inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-[#DFD1B8] bg-[#FAF6EE] py-1 text-[10.5px] font-bold text-[#5C4E3E] transition hover:bg-[#F1E8D8] disabled:cursor-not-allowed disabled:opacity-40 lg:min-h-0"
            >
              <RotateCcw className="h-3 w-3" />
              沿用上期
            </button>
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => onDispatch({ type: 'AUTO_FILL_SCHEDULE' })}
              className="inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-[#C28A52] bg-[#FDF0C7] py-1 text-[10.5px] font-bold text-[#7A5000] transition hover:bg-[#F5C451]/65 disabled:cursor-not-allowed disabled:opacity-45 lg:min-h-0"
            >
              <Wand2 className="h-3 w-3" />
              智能排班
            </button>
          </div>
        </div>

        {/* 4 Strategy Preset Chips */}
        <div className="space-y-1">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[10px] font-bold tracking-wide text-[#8C5E32]">
              快捷策略预设（一键配好再微调）
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {SCHEDULE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={!canEdit}
                title={preset.shortDesc}
                onClick={() =>
                  onDispatch({ type: 'APPLY_SCHEDULE_PRESET', presetId: preset.id })
                }
                className="flex min-h-[40px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border border-[#DFD1B8] bg-[#FFFDF8] px-1 py-1.5 text-center transition hover:border-[#C28A52] hover:bg-[#FFF8E8] disabled:cursor-not-allowed disabled:opacity-45 lg:min-h-0"
              >
                <span
                  className="h-1.5 w-5 rounded-full"
                  style={{ backgroundColor: preset.accentColor }}
                />
                <span className="text-[10.5px] font-bold text-[#2B2620] whitespace-nowrap">
                  {preset.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Active Moodlets Strip */}
        {player.moodlets.length > 0 && (
          <div className="space-y-1">
            <div className="text-[10px] font-bold tracking-wide text-[#8C5E32]">当前心境状态</div>
            <div className="flex flex-wrap gap-1.5">
              {player.moodlets.map((m) => (
                <div
                  key={m.id}
                  title={`${m.description}（剩余 ${m.remainingCycles} 周期）`}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${
                    m.kind === 'positive'
                      ? 'border-[#A7CBB7] bg-[#E5F4EE] text-[#1E4D3B]'
                      : m.kind === 'negative'
                        ? 'border-[#E7B5B0] bg-[#FCE8E6] text-[#B52B2B]'
                        : 'border-[#DFD1B8] bg-[#F1E8D8] text-[#5C4E3E]'
                  }`}
                >
                  <span>{m.icon}</span>
                  <span>{m.label}</span>
                  <span className="text-[9.5px] opacity-75 tabular-nums">
                    {m.remainingCycles}期
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Category Filter Pills */}
        <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 lg:flex-wrap lg:gap-1 lg:overflow-visible lg:pb-0">
          {(
            [
              { id: 'all' as FilterTab, label: '全部' },
              { id: 'special' as FilterTab, label: '本期专属', count: activeSpecials.length },
              { id: 'teaching' as FilterTab, label: '教学育人' },
              { id: 'research' as FilterTab, label: '进阶教研' },
              { id: 'wellness' as FilterTab, label: '休养生活' },
            ]
          ).map((tab) => {
            const active = filterTab === tab.id;
            const isGold = tab.id === 'special';
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                className={`inline-flex min-h-[30px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold transition lg:min-h-0 ${
                  active
                    ? isGold
                      ? 'border-[#C99415] bg-[#C99415] text-[#FFFDF8]'
                      : 'border-[#1E4D3B] bg-[#1E4D3B] text-[#FAF6EE]'
                    : isGold && (tab.count ?? 0) > 0
                      ? 'border-[#E4C263] bg-[#FDF0C7] text-[#8A5A00] hover:bg-[#F8E29D]'
                      : 'border-[#DFD1B8] bg-[#FAF6EE] text-[#5C4E3E] hover:bg-[#F1E8D8]'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && tab.count > 0 && (
                  <span
                    className={`rounded-full px-1 text-[9px] font-black tabular-nums ${
                      active ? 'bg-white/25 text-white' : 'bg-[#C99415] text-white'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Gold Dynamic Cycle Specials Section (Pinned on Top) */}
        {showSpecials && (
          <div className="rounded-2xl border-2 border-[#C99415]/80 bg-gradient-to-b from-[#FFF6D6] to-[#FFFDF5] p-2.5 shadow-xs space-y-2">
            <div className="flex items-center justify-between px-0.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#8A5A00]">
                <Crown className="h-3.5 w-3.5 text-[#C99415]" />
                <span>本期专属 · 动态限定行动</span>
              </div>
              <span className="rounded-full bg-[#C99415] px-2 py-0.2 text-[9px] font-bold text-white">
                {activeSpecials.length} 项限定
              </span>
            </div>
            <div className="space-y-1.5">
              {activeSpecials.map((sp) => renderActivityCard(sp, true))}
            </div>
          </div>
        )}

        {filterTab === 'special' && activeSpecials.length === 0 && (
          <div className="rounded-xl border border-[#DFD1B8] bg-[#FAF6EE] px-3 py-4 text-center text-[11px] text-[#6E6254]">
            本周期暂无额外限定任务，可切换至其他分类分配常规行动。
          </div>
        )}

        {/* Permanent Actions Grouped by Category */}
        {filterTab !== 'special' &&
          groupedPermanent
            .filter((grp) => filterTab === 'all' || grp.id === filterTab)
            .map((grp) => (
              <div key={grp.id} className="space-y-1.5">
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-[10.5px] font-bold tracking-wide text-[#8C5E32]">
                    {grp.label}
                  </span>
                  <span className="h-px flex-1 ml-2 bg-[#E8DDCB]" />
                </div>
                <div className="space-y-1.5">
                  {grp.items.map((act) => renderActivityCard(act, false))}
                </div>
              </div>
            ))}

        {/* Teaching Stance & Homework (only during teaching cycles) */}
        {!isHoliday && (
          <div className="grid grid-cols-1 gap-2.5 pt-1">
            <div className="soft-card rounded-xl p-3">
              <div className="mb-2 text-[11px] font-bold text-[#1E4D3B]">教学风格</div>
              <div className="grid grid-cols-2 gap-1.5">
                {STANCES.map((st) => {
                  const active = schedule.stance === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => onDispatch({ type: 'SET_STANCE', stance: st.id })}
                      className={`cursor-pointer rounded-lg border px-2 py-1.5 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                        active
                          ? 'border-[#1E4D3B] bg-[#E3F0E9]'
                          : 'border-[#DFD1B8] bg-[#FAF6EE] hover:bg-[#FFFDF8]'
                      }`}
                    >
                      <div className="text-[11px] font-bold text-[#2B2620]">{st.label}</div>
                      <div className="text-[9.5px] text-[#6E6254]">{st.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="soft-card rounded-xl p-3">
              <div className="mb-2 text-[11px] font-bold text-[#1E4D3B]">作业强度</div>
              <div className="grid grid-cols-3 gap-1.5">
                {HOMEWORK_LEVELS.map((hw) => {
                  const active = schedule.homework === hw.id;
                  return (
                    <button
                      key={hw.id}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => onDispatch({ type: 'SET_HOMEWORK', level: hw.id })}
                      className={`cursor-pointer rounded-lg border px-2 py-1.5 text-center transition disabled:cursor-not-allowed disabled:opacity-60 ${
                        active
                          ? 'border-[#C28A52] bg-[#FDF0C7]'
                          : 'border-[#DFD1B8] bg-[#FAF6EE] hover:bg-[#FFFDF8]'
                      }`}
                    >
                      <div className="text-[11px] font-bold text-[#2B2620]">{hw.label}</div>
                      <div className="text-[9.5px] text-[#6E6254]">{hw.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Pinned primary cycle action footer */}
      <div className="shrink-0 border-t border-[#DFD1B8] bg-[#FFFDF8] p-3">
        {clock.phase === 'planning' && (
          <div>
            {schedule.apUsed === 0 && (
              <div className="mb-1.5 text-center text-[10px] text-[#8C5E32]">
                也可先点击上方「+」或预设方案自由分配 AP
              </div>
            )}
            <button
              type="button"
              onClick={() => onDispatch({ type: 'START_LIVE_CYCLE' })}
              title={
                schedule.apUsed === 0
                  ? '将按当前状态智能补齐 AP 并直接开启本周期实时演绎'
                  : '开启本周期实时校园与课堂演绎'
              }
              className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1E4D3B] py-2.5 text-sm font-bold text-[#FAF6EE] shadow-sm transition hover:bg-[#2B674F] active:scale-[0.99]"
            >
              {schedule.apUsed === 0 ? (
                <>
                  <Sparkles className="h-4 w-4 text-[#F5C451]" />
                  <span>智能排班并开启演绎</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  <span>开始本周期演绎</span>
                  {apLeft > 0 && (
                    <span className="rounded-full bg-white/20 px-2 py-0.2 text-[10.5px] font-semibold tabular-nums">
                      已排 {schedule.apUsed}/{schedule.apBudget} AP
                    </span>
                  )}
                </>
              )}
            </button>
          </div>
        )}

        {clock.phase === 'events' && (
          <div className="rounded-xl bg-[#FDF0C7]/70 py-2.5 text-center text-xs font-semibold text-[#8A5A00]">
            请先完成当前事件抉择或微信回复
          </div>
        )}
      </div>
    </div>
  );
};
