import React, { useState } from 'react';
import { GraduationCap, Milestone, ScrollText, Heart } from 'lucide-react';
import type { LifeLogEntry, WorldState } from '@/engine/types';
import { FAMILY_TYPE_LABELS } from '@/data';
import { STAGE_LABELS } from '@/ui/shared/formatters';

interface AlumniMemoirPanelProps {
  world: WorldState;
}

type LogFilter = 'all' | LifeLogEntry['category'];

const LOG_FILTER_TABS: Array<{ id: LogFilter; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'milestone', label: '里程碑' },
  { id: 'career', label: '职业' },
  { id: 'student', label: '学生' },
  { id: 'life', label: '生活' },
  { id: 'policy', label: '时代' },
];

export const AlumniMemoirPanel: React.FC<AlumniMemoirPanelProps> = ({ world }) => {
  const [subTab, setSubTab] = useState<'alumni' | 'timeline' | 'log'>('alumni');
  const [logFilter, setLogFilter] = useState<LogFilter>('all');

  const alumniList = [...world.alumni].reverse();
  const timelineList = [...world.timeline].reverse();
  const filteredLogs = [...world.lifeLog]
    .reverse()
    .filter((entry) => logFilter === 'all' || entry.category === logFilter);

  return (
    <div className="flex h-full min-h-0 min-w-0 max-w-full flex-col overflow-x-hidden">
      {/* Sub-tabs */}
      <div className="no-scrollbar flex shrink-0 gap-1 overflow-x-auto border-b border-[#DFD1B8] bg-[#FAF6EE] px-2.5 py-2 sm:px-3">
        {(
          [
            {
              id: 'alumni' as const,
              label: `桃李录 (${world.alumni.length})`,
              icon: <GraduationCap className="h-3.5 w-3.5" />,
            },
            {
              id: 'timeline' as const,
              label: `大事记 (${world.timeline.length})`,
              icon: <Milestone className="h-3.5 w-3.5" />,
            },
            {
              id: 'log' as const,
              label: '日志',
              icon: <ScrollText className="h-3.5 w-3.5" />,
            },
          ]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`inline-flex min-h-[34px] flex-1 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg px-1.5 py-1.5 text-[11px] font-semibold transition sm:px-2 sm:text-xs lg:min-h-0 ${
              subTab === tab.id
                ? 'bg-[#1E4D3B] text-[#FAF6EE]'
                : 'text-[#6E6254] hover:bg-[#F1E8D8]'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-3.5 pb-6 lg:pb-3.5">
        {subTab === 'alumni' && (
          <div className="space-y-3">
            {/* Summary banner */}
            <div className="grid grid-cols-3 gap-2">
              <div className="soft-card rounded-xl p-2.5 text-center">
                <div className="text-[10px] text-[#6E6254]">累计桃李</div>
                <div className="mt-0.5 text-lg font-bold text-[#1E4D3B] tabular-nums">
                  {world.stats.totalStudentsTaught}
                </div>
              </div>
              <div className="soft-card rounded-xl p-2.5 text-center">
                <div className="text-[10px] text-[#6E6254]">重点录取</div>
                <div className="mt-0.5 text-lg font-bold text-[#B4690E] tabular-nums">
                  {world.stats.eliteAdmits}
                </div>
              </div>
              <div className="soft-card rounded-xl p-2.5 text-center">
                <div className="text-[10px] text-[#6E6254]">已毕业校友</div>
                <div className="mt-0.5 text-lg font-bold text-[#D64545] tabular-nums">
                  {world.alumni.length}
                </div>
              </div>
            </div>

            {alumniList.length === 0 ? (
              <div className="paper-surface rounded-xl border border-dashed border-[#C28A52] p-6 text-center">
                <GraduationCap className="mx-auto h-8 w-8 text-[#C28A52]" />
                <h4 className="font-serif-title mt-2 text-sm font-bold text-[#1E4D3B]">
                  第一届桃李尚在园中
                </h4>
                <p className="mt-1 text-xs text-[#6E6254]">
                  待本届学生顺利完成毕业考后，他们的去向、增值飞跃与未来来信都将永久收录在《桃李录》中。
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {alumniList.map((stu) => {
                  const grad = stu.graduated;
                  if (!grad) return null;
                  const delta = Math.round(grad.bestScore - grad.baselineScore);
                  return (
                    <div key={stu.guid} className="soft-card rounded-xl p-3">
                      <div className="flex flex-wrap items-start justify-between gap-2 sm:flex-nowrap">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-bold text-[#2B2620]">{stu.name}</span>
                            <span className="rounded bg-[#F1E8D8] px-1.5 py-0.5 text-[10px] text-[#6E6254]">
                              {grad.year}届 {STAGE_LABELS[grad.stage]}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#6E6254]">
                            {FAMILY_TYPE_LABELS[stu.familyType]?.label ?? '普通家庭'} · 基线{' '}
                            {Math.round(grad.baselineScore)} → 最佳{' '}
                            <span className="font-bold text-[#1E4D3B]">
                              {Math.round(grad.bestScore)}
                            </span>
                            <span className="ml-1 text-[#B4690E]">
                              ({delta >= 0 ? `+${delta}` : delta})
                            </span>
                          </div>
                        </div>

                        <span className="shrink-0 rounded-md bg-[#E3F0E9] px-2 py-0.5 text-[11px] font-semibold text-[#1E4D3B]">
                          {grad.destination}
                        </span>
                      </div>

                      {grad.careerUpdate && (
                        <div className="mt-2 rounded-lg bg-[#FDF0C7]/45 px-2.5 py-1.5 text-[11px] leading-snug text-[#5C4E3E]">
                          近况：{grad.careerUpdate}
                        </div>
                      )}

                      <div className="mt-2 flex items-center justify-between text-[10px] text-[#8C7B65]">
                        <span className="inline-flex items-center gap-1">
                          <Heart className="h-3 w-3 text-[#D64545]" />
                          感念度 {Math.round(grad.gratitude)}
                        </span>
                        <span>回校探望 {grad.revisitedCount} 次</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {subTab === 'timeline' && (
          <div className="space-y-3">
            {timelineList.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#6E6254]">
                你的师途故事刚刚翻开扉页。
              </p>
            ) : (
              timelineList.map((m, idx) => (
                <div
                  key={`${m.year}-${idx}`}
                  className="soft-card relative rounded-xl border-l-4 border-l-[#1E4D3B] p-3"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[#8C5E32] tabular-nums">
                      {m.year}年 · {m.age}岁
                    </span>
                    <span className="text-base">{m.icon}</span>
                  </div>
                  <div className="font-serif-title mt-0.5 text-sm font-bold text-[#1E4D3B]">
                    {m.title}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#5C4E3E]">{m.detail}</p>
                </div>
              ))
            )}
          </div>
        )}

        {subTab === 'log' && (
          <div className="space-y-2.5">
            <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 lg:flex-wrap lg:overflow-visible lg:pb-0">
              {LOG_FILTER_TABS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setLogFilter(f.id)}
                  className={`min-h-[30px] shrink-0 cursor-pointer whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition lg:min-h-0 ${
                    logFilter === f.id
                      ? 'bg-[#C28A52] text-[#FFFDF8]'
                      : 'border border-[#DFD1B8] bg-[#FFFDF8] text-[#6E6254] hover:bg-[#F1E8D8]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              {filteredLogs.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#6E6254]">暂无此类记录。</p>
              ) : (
                filteredLogs.slice(0, 80).map((entry) => (
                  <div
                    key={entry.id}
                    className={`rounded-lg border px-2.5 py-2 text-xs leading-snug ${
                      entry.highlight
                        ? 'border-[#E8CE82] bg-[#FDF0C7]/50 text-[#2B2620]'
                        : 'border-[#E8DDCB] bg-[#FFFDF8] text-[#4E4438]'
                    }`}
                  >
                    <div className="mb-0.5 flex items-center justify-between text-[10px] text-[#8C7B65]">
                      <span className="tabular-nums">
                        {entry.year}年 · {entry.age}岁 · {entry.cycleLabel}
                      </span>
                    </div>
                    <div className="break-words">{entry.text}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
