import React from 'react';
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
  FastForward,
  Minus,
  Plus,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import type {
  EngineCommand,
  HomeworkLevel,
  ScheduleActivityId,
  TeachingStance,
  WorldState,
} from '@/engine/types';
import { SCHEDULE_ACTIVITIES } from '@/data';
import { isHolidayTerm, getCycleShortLabel } from '@/ui/shared/formatters';

interface SchedulePanelProps {
  world: WorldState;
  onDispatch: (cmd: EngineCommand) => void;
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

export const SchedulePanel: React.FC<SchedulePanelProps> = ({ world, onDispatch }) => {
  const { schedule, clock, player } = world;
  const isHoliday = isHolidayTerm(clock.termIndex);
  const apLeft = Math.max(0, schedule.apBudget - schedule.apUsed);
  const canEdit = clock.phase === 'planning';

  const visibleActivities = SCHEDULE_ACTIVITIES.filter((act) =>
    isHoliday ? act.isHoliday : act.isTeaching,
  );

  const allocOf = (id: ScheduleActivityId): number => schedule.allocations[id] ?? 0;

  return (
    <div className="flex h-full flex-col">
      {/* Scrollable schedule body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
        {/* Cycle Header & AP Pips */}
        <div className="paper-surface rounded-xl border border-[#C28A52] p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="rounded bg-[#1E4D3B] px-2 py-0.5 text-[10px] font-bold text-[#FAF6EE]">
                  {isHoliday ? '假期休整' : '教学周期'}
                </span>
                <span className="text-xs font-bold text-[#2B2620]">
                  {getCycleShortLabel(clock.termIndex)}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#6E6254]">
                {canEdit
                  ? '合理分配本周期精力点（AP），兼顾育人、成长与护嗓'
                  : clock.phase === 'live_campus'
                    ? '课堂与校园正在实时演绎中…'
                    : clock.phase === 'summary'
                      ? '本周期已结算，点击下方按钮进入下一周期'
                      : '请先处理当前弹出的事件或成绩单'}
              </p>
            </div>

            <button
              type="button"
              disabled={!canEdit}
              onClick={() => onDispatch({ type: 'AUTO_FILL_SCHEDULE' })}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#C28A52] bg-[#FDF0C7] px-2.5 py-1.5 text-[11px] font-bold text-[#7A5000] transition hover:bg-[#F5C451]/60 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Wand2 className="h-3.5 w-3.5" />
              智能排班
            </button>
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-[#E8DDCB] pt-2">
            <div className="flex flex-wrap items-center gap-1">
              {Array.from({ length: Math.max(1, schedule.apBudget) }).map((_, idx) => {
                const used = idx < schedule.apUsed;
                return (
                  <span
                    key={idx}
                    className={`h-2.5 w-5 rounded-full transition ${
                      used ? 'bg-[#1E4D3B]' : 'bg-[#E5DAC8]'
                    }`}
                  />
                );
              })}
            </div>
            <span className="text-[11px] font-bold text-[#1E4D3B] tabular-nums whitespace-nowrap">
              已用 {schedule.apUsed}/{schedule.apBudget} AP
            </span>
          </div>
        </div>

        {/* Active Moodlets Strip */}
        {player.moodlets.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold tracking-wide text-[#8C5E32]">当前心境状态</div>
            <div className="flex flex-wrap gap-1.5">
              {player.moodlets.map((m) => (
                <div
                  key={m.id}
                  title={`${m.description}（剩余 ${m.remainingCycles} 周期）`}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                    m.kind === 'positive'
                      ? 'border-[#A7CBB7] bg-[#E5F4EE] text-[#1E4D3B]'
                      : m.kind === 'negative'
                        ? 'border-[#E7B5B0] bg-[#FCE8E6] text-[#B52B2B]'
                        : 'border-[#DFD1B8] bg-[#F1E8D8] text-[#5C4E3E]'
                  }`}
                >
                  <span>{m.icon}</span>
                  <span>{m.label}</span>
                  <span className="text-[10px] opacity-75 tabular-nums">
                    {m.remainingCycles}期
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Activities List */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-bold tracking-wide text-[#8C5E32]">
            {isHoliday ? '假期安排选项' : '本周期行动安排'}
          </div>
          <div className="space-y-1.5">
            {visibleActivities.map((act) => {
              const count = allocOf(act.id);
              const canAdd = canEdit && apLeft >= act.apCost;
              const canSub = canEdit && count > 0;
              return (
                <div
                  key={act.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition ${
                    count > 0
                      ? 'border-[#1E4D3B]/60 bg-[#F3F8F5]'
                      : 'border-[#DFD1B8] bg-[#FFFDF8]'
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-2">
                    <div
                      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white"
                      style={{ backgroundColor: act.accentColor }}
                    >
                      {ACTIVITY_ICON_MAP[act.icon] ?? <Sparkles className="h-3.5 w-3.5" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-[#2B2620]">{act.label}</span>
                        <span className="rounded bg-[#F1E8D8] px-1.5 py-0.2 text-[9px] font-bold text-[#8C5E32] tabular-nums">
                          {act.apCost} AP
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10px] leading-snug text-[#6E6254]">{act.desc}</p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={!canSub}
                      onClick={() =>
                        onDispatch({ type: 'UPDATE_SCHEDULE_ALLOC', activityId: act.id, delta: -1 })
                      }
                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-[#DFD1B8] bg-[#FAF6EE] text-[#5C4E3E] transition hover:bg-[#F1E8D8] disabled:cursor-not-allowed disabled:opacity-35"
                      aria-label={`减少${act.label}`}
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-5 text-center text-xs font-bold text-[#1E4D3B] tabular-nums">
                      {count}
                    </span>
                    <button
                      type="button"
                      disabled={!canAdd}
                      onClick={() =>
                        onDispatch({ type: 'UPDATE_SCHEDULE_ALLOC', activityId: act.id, delta: 1 })
                      }
                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-[#1E4D3B] bg-[#1E4D3B] text-[#FAF6EE] transition hover:bg-[#2B674F] disabled:cursor-not-allowed disabled:opacity-35"
                      aria-label={`增加${act.label}`}
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Teaching Stance & Homework (only during teaching cycles) */}
        {!isHoliday && (
          <div className="grid grid-cols-1 gap-3">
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
          <button
            type="button"
            onClick={() => onDispatch({ type: 'START_LIVE_CYCLE' })}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1E4D3B] py-2.5 text-sm font-bold text-[#FAF6EE] shadow-sm transition hover:bg-[#2B674F] active:scale-[0.99]"
          >
            <Play className="h-4 w-4 fill-current" />
            开始本周期演绎
          </button>
        )}

        {clock.phase === 'live_campus' && (
          <button
            type="button"
            onClick={() => onDispatch({ type: 'SKIP_LIVE_CYCLE' })}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-[#C28A52] bg-[#FDF0C7] py-2.5 text-sm font-bold text-[#6E4900] transition hover:bg-[#F5C451]/70"
          >
            <FastForward className="h-4 w-4" />
            跳过演绎 · 进入结算
          </button>
        )}

        {clock.phase === 'summary' && (
          <button
            type="button"
            onClick={() => onDispatch({ type: 'FINISH_SUMMARY_NEXT_CYCLE' })}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D64545] py-2.5 text-sm font-bold text-[#FAF6EE] shadow-sm transition hover:bg-[#BD3737]"
          >
            结算并开启下一周期
            <ArrowRight className="h-4 w-4" />
          </button>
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
