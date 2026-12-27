import React from 'react';
import {
  CheckCircle2,
  Clock,
  FastForward,
  Home,
  Sparkles,
  Sun,
  TreePine,
} from 'lucide-react';
import type {
  EngineCommand,
  ScheduleActivityId,
  StudentLiveState,
  WorldState,
} from '@/engine/types';
import { DYNAMIC_SCHEDULE_SPECIALS, getScheduleActivity } from '@/data';
import {
  PHASE_SUB_LABELS,
  STUDENT_STATE_LABELS,
  clampPct,
  isHolidayTerm,
} from '@/ui/shared/formatters';

interface LiveCommandPanelProps {
  world: WorldState;
  onDispatch: (cmd: EngineCommand) => void;
  onSelectStudent?: (guid: string | null) => void;
}

type AbnormalState = Exclude<StudentLiveState, 'listening' | 'inspired'>;

const ABNORMAL_META: Record<
  AbnormalState,
  {
    emoji: string;
    action: 'wake' | 'coach' | 'calm';
    btnLabel: string;
    btnCls: string;
    priority: number;
  }
> = {
  phone: {
    emoji: '📱',
    action: 'wake',
    btnLabel: '唤醒提问',
    btnCls: 'border-[#D64545] bg-[#FCE8E6] text-[#B52B2B] hover:bg-[#F8D3CF]',
    priority: 1,
  },
  sleepy: {
    emoji: '💤',
    action: 'wake',
    btnLabel: '唤醒提问',
    btnCls: 'border-[#8C7B65] bg-[#F1ECE2] text-[#4E4438] hover:bg-[#E5DEC9]',
    priority: 2,
  },
  confused: {
    emoji: '❓',
    action: 'coach',
    btnLabel: '单独点拨',
    btnCls: 'border-[#3D7EA6] bg-[#E5EFF8] text-[#2F5C85] hover:bg-[#D2E4F4]',
    priority: 3,
  },
  chatting: {
    emoji: '💬',
    action: 'wake',
    btnLabel: '唤醒提问',
    btnCls: 'border-[#C28A52] bg-[#FCEBE2] text-[#A34822] hover:bg-[#F7DCCD]',
    priority: 4,
  },
  anxious: {
    emoji: '😰',
    action: 'calm',
    btnLabel: '轻声安抚',
    btnCls: 'border-[#A3485A] bg-[#F8E6EC] text-[#8C354C] hover:bg-[#F0D3DD]',
    priority: 5,
  },
};

function resolveActivityLabel(id: ScheduleActivityId): { label: string; apCost: number } {
  const sp = DYNAMIC_SCHEDULE_SPECIALS.find((s) => s.id === id);
  if (sp) return { label: sp.label, apCost: sp.apCost };
  const def = getScheduleActivity(id);
  return { label: def?.label ?? id, apCost: def?.apCost ?? 1 };
}

export const LiveCommandPanel: React.FC<LiveCommandPanelProps> = ({
  world,
  onDispatch,
  onSelectStudent,
}) => {
  const { liveClass, clock, schedule, cohort } = world;
  const isHoliday = isHolidayTerm(clock.termIndex);
  const progress = clampPct(liveClass.progressPct);

  const allocEntries = Object.entries(schedule.allocations).filter(
    ([, count]) => (count ?? 0) > 0,
  ) as Array<[ScheduleActivityId, number]>;

  const executedSet = new Set<ScheduleActivityId>(liveClass.executedActivityIds ?? []);
  const hasExplicitExecuted = (liveClass.executedActivityIds?.length ?? 0) > 0;

  const abnormalStudents = cohort.students
    .filter((st): st is typeof st & { liveState: AbnormalState } => st.liveState in ABNORMAL_META)
    .sort((a, b) => ABNORMAL_META[a.liveState].priority - ABNORMAL_META[b.liveState].priority);

  const logs = (liveClass.liveLogs ?? []).slice(-6).reverse();

  return (
    <div className="flex h-full min-h-0 min-w-0 max-w-full flex-col overflow-x-hidden">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden p-3.5 pb-6 lg:pb-3.5">
        {/* Progress Header */}
        <div className="paper-surface rounded-xl border border-[#C28A52] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="shrink-0 rounded bg-[#1E4D3B] px-2 py-0.5 text-[10px] font-bold text-[#FAF6EE]">
                {isHoliday ? '寒暑假期' : PHASE_SUB_LABELS[liveClass.phaseLabel]}
              </span>
              <span className="truncate text-xs font-bold text-[#2B2620]">
                {isHoliday ? '自由时光进行中' : '实时课堂指挥台'}
              </span>
            </div>
            <span className="shrink-0 text-xs font-black text-[#1E4D3B] tabular-nums">
              {Math.round(progress)}%
            </span>
          </div>

          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#E8DDCB]">
            <div
              className="h-full rounded-full bg-[#1E4D3B] transition-all duration-150"
              style={{ width: `${progress}%` }}
            />
          </div>

          {!isHoliday && (
            <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center text-[11px] tabular-nums">
              <div className="rounded-lg bg-[#EBF1F6] py-1">
                <div className="text-[10px] text-[#5C6D7E]">专注</div>
                <div className="font-bold text-[#355070]">{Math.round(liveClass.avgFocus)}</div>
              </div>
              <div className="rounded-lg bg-[#E5F4EE] py-1">
                <div className="text-[10px] text-[#45725F]">听懂</div>
                <div className="font-bold text-[#1E4D3B]">{Math.round(liveClass.comprehension)}</div>
              </div>
              <div className="rounded-lg bg-[#FAF1E2] py-1">
                <div className="text-[10px] text-[#8C6A42]">纪律</div>
                <div className="font-bold text-[#8C5E32]">{Math.round(liveClass.discipline)}</div>
              </div>
            </div>
          )}
        </div>

        {/* Holiday Free Time Card */}
        {isHoliday ? (
          <div className="rounded-xl border border-[#C99415]/60 bg-gradient-to-b from-[#FFF9E6] to-[#FFFDF8] p-3.5 shadow-xs">
            <div className="flex items-center gap-2 text-sm font-bold text-[#8A5A00]">
              <Sun className="h-4 w-4 text-[#D99100]" />
              <span>寒暑假自由时光</span>
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#5C4E3E]">
              本周期没有早读与课堂压力！你可以切换至「家 / 操场」点击家具互动放松、回复右侧微信消息，或者直接点击下方「跳过演绎 · 进入结算」。
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onDispatch({ type: 'SET_SCENE', scene: 'home' })}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#C28A52] bg-[#FFFDF8] py-1.5 text-xs font-bold text-[#6E4900] transition hover:bg-[#FDF0C7]"
              >
                <Home className="h-3.5 w-3.5" />
                回家休养
              </button>
              <button
                type="button"
                onClick={() => onDispatch({ type: 'SET_SCENE', scene: 'courtyard' })}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#1E4D3B]/40 bg-[#E5F4EE] py-1.5 text-xs font-bold text-[#1E4D3B] transition hover:bg-[#D5EBDF]"
              >
                <TreePine className="h-3.5 w-3.5" />
                去操场散步
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Quick Gameplay Explainer */}
            <div className="rounded-xl border border-[#B6DAC9] bg-[#F2F8F4] px-3 py-2 text-[11px] leading-relaxed text-[#2D5746]">
              <strong>玩法速览：</strong>
              课堂的专注 / 听懂 / 纪律会直接计入本周期掌握度与期末成绩。可直接点击下方异常学生一键干预，或使用画布底部战术技能；想省事可点顶部「4x」或「跳过演绎」。
            </div>

            {/* Abnormal Students One-Click Intervention */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#1E4D3B]">
                  当前异常学生 · 一键干预
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                    abnormalStudents.length > 0
                      ? 'bg-[#FCE8E6] text-[#B52B2B]'
                      : 'bg-[#E5F4EE] text-[#1E4D3B]'
                  }`}
                >
                  {abnormalStudents.length > 0 ? `${abnormalStudents.length} 人需关注` : '全班在线'}
                </span>
              </div>

              {abnormalStudents.length === 0 ? (
                <div className="flex items-center gap-2 rounded-xl border border-[#A7CBB7] bg-[#E5F4EE] px-3 py-3 text-xs font-semibold text-[#1E4D3B]">
                  <Sparkles className="h-4 w-4 shrink-0 text-[#D99100]" />
                  <span>✨ 全班状态在线，趁热打铁继续讲授！</span>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {abnormalStudents.slice(0, 6).map((st) => {
                    const meta = ABNORMAL_META[st.liveState];
                    const stateStyle = STUDENT_STATE_LABELS[st.liveState];
                    return (
                      <div
                        key={st.guid}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#DFD1B8] bg-[#FFFDF8] px-2.5 py-2 transition hover:border-[#C28A52]"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="text-base leading-none" aria-hidden="true">
                            {meta.emoji}
                          </span>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onSelectStudent?.(st.guid)}
                              className="block max-w-full cursor-pointer truncate text-left text-xs font-bold text-[#2B2620] hover:text-[#1E4D3B] hover:underline"
                            >
                              {st.name}
                            </button>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className="rounded px-1.5 py-0.2 text-[9.5px] font-bold"
                                style={{ backgroundColor: stateStyle.bg, color: stateStyle.color }}
                              >
                                {stateStyle.label}
                              </span>
                              <span className="text-[10px] text-[#8C7B65] tabular-nums">
                                专注{Math.round(st.focus)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            onSelectStudent?.(st.guid);
                            onDispatch({
                              type: 'INTERVENE_STUDENT',
                              studentGuid: st.guid,
                              action: meta.action,
                            });
                          }}
                          className={`min-h-[34px] shrink-0 cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-bold transition lg:min-h-0 ${meta.btnCls}`}
                        >
                          {meta.btnLabel}
                        </button>
                      </div>
                    );
                  })}
                  {abnormalStudents.length > 6 && (
                    <div className="text-center text-[10px] text-[#8C7B65]">
                      另有 {abnormalStudents.length - 6} 名学生待干预，干预后将自动递补
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* Scheduled Activities Execution Progress */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold text-[#8C5E32]">本周期日程执行进度</div>
          {allocEntries.length === 0 ? (
            <div className="rounded-xl border border-[#DFD1B8] bg-[#FAF6EE] px-3 py-2 text-[11px] text-[#6E6254]">
              本周期未手动排定额外项目，将按常规教学推进。
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-1">
              {allocEntries.map(([id, count], idx) => {
                const { label } = resolveActivityLabel(id);
                const threshold = ((idx + 1) / (allocEntries.length + 0.5)) * 100;
                const done = hasExplicitExecuted ? executedSet.has(id) : progress >= threshold;
                return (
                  <div
                    key={id}
                    className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] transition ${
                      done
                        ? 'border-[#A7CBB7] bg-[#E5F4EE] text-[#1E4D3B]'
                        : 'border-[#DFD1B8] bg-[#FFFDF8] text-[#5C4E3E]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      {done ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1E4D3B]" />
                      ) : (
                        <Clock className="h-3.5 w-3.5 shrink-0 text-[#C28A52]" />
                      )}
                      <span className="truncate font-semibold">{label}</span>
                      {count > 1 && (
                        <span className="rounded bg-[#FAF6EE] px-1 text-[9.5px] font-bold text-[#8C5E32] tabular-nums">
                          ×{count}
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 text-[10px] font-bold">
                      {done ? '已执行' : '待执行'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Live Classroom Event Micro-Timeline */}
        {!isHoliday && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold text-[#8C5E32]">实时课堂动态</div>
            <div className="rounded-xl border border-[#DFD1B8] bg-[#FAF6EE] p-2.5 space-y-1.5">
              {logs.length === 0 ? (
                <div className="text-[11px] text-[#8C7B65]">
                  上课铃刚响，学生与课堂反馈将在此实时记录…
                </div>
              ) : (
                logs.map((line, i) => (
                  <div
                    key={`${i}-${line}`}
                    className="flex items-start gap-1.5 text-[11px] leading-snug text-[#3B332A]"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1E4D3B]" />
                    <span className="min-w-0 break-words">{line}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Pinned Footer */}
      <div className="shrink-0 border-t border-[#DFD1B8] bg-[#FFFDF8] p-3">
        <button
          type="button"
          onClick={() => onDispatch({ type: 'SKIP_LIVE_CYCLE' })}
          className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-[#C28A52] bg-[#FDF0C7] py-2.5 text-sm font-bold text-[#6E4900] transition hover:bg-[#F5C451]/70"
        >
          <FastForward className="h-4 w-4" />
          跳过演绎 · 进入结算
        </button>
      </div>
    </div>
  );
};
