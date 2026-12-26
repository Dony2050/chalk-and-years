import React from 'react';
import { Award, TrendingUp, AlertTriangle, GraduationCap, ArrowRight } from 'lucide-react';
import type { ExamReport } from '@/engine/types';
import { FAMILY_TYPE_LABELS } from '@/data';
import { formatDelta, formatMoney } from '@/ui/shared/formatters';

interface ExamReportModalProps {
  report: ExamReport | null;
  onDismiss: () => void;
}

export const ExamReportModal: React.FC<ExamReportModalProps> = ({ report, onDismiss }) => {
  if (!report) return null;

  const avgDelta = report.classAverage - report.prevAverage;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2620]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="成绩报告单"
    >
      <div className="paper-surface animate-fade-in-up flex max-h-[88vh] w-full max-w-3xl flex-col rounded-2xl border-2 border-[#C28A52] shadow-2xl">
        {/* Authentic school exam header */}
        <div className="flex items-center justify-between rounded-t-[14px] border-b border-[#DFD1B8] bg-[#FFFDF8] px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              {report.isGraduation ? (
                <GraduationCap className="h-5 w-5 text-[#D64545]" />
              ) : (
                <Award className="h-5 w-5 text-[#1E4D3B]" />
              )}
              <h2 className="font-serif-title text-xl font-bold text-[#1E4D3B]">
                {report.title}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-[#6E6254]">
              年级评价：{report.schoolRankLabel} · 声望{' '}
              <span className={report.reputationDelta >= 0 ? 'text-[#1E4D3B]' : 'text-[#D64545]'}>
                {formatDelta(report.reputationDelta)}
              </span>
              {report.bonusMoney > 0 && (
                <span className="ml-2 text-[#B4690E]">
                  教学奖 {formatMoney(report.bonusMoney)}
                </span>
              )}
            </p>
          </div>

          <div className="stamp-badge flex h-14 w-14 rotate-[-8deg] flex-col items-center justify-center rounded-full border-2 text-center leading-tight">
            <span className="text-[10px]">
              {report.isGraduation ? '毕业礼' : '成绩单'}
            </span>
            <span className="text-sm font-black tabular-nums">
              {report.classAverage.toFixed(1)}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-6 py-5 space-y-5">
          {/* 4 KPI cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="soft-card rounded-xl p-3 text-center">
              <div className="text-xs text-[#6E6254]">班级均分</div>
              <div className="mt-1 text-2xl font-bold text-[#1E4D3B] tabular-nums">
                {report.classAverage.toFixed(1)}
              </div>
              <div
                className={`mt-0.5 text-xs font-semibold tabular-nums ${
                  avgDelta >= 0 ? 'text-[#1E4D3B]' : 'text-[#D64545]'
                }`}
              >
                较上期 {avgDelta >= 0 ? `+${avgDelta.toFixed(1)}` : avgDelta.toFixed(1)}
              </div>
            </div>

            <div className="soft-card rounded-xl p-3 text-center">
              <div className="text-xs text-[#6E6254]">及格率</div>
              <div className="mt-1 text-2xl font-bold text-[#2B2620] tabular-nums">
                {Math.round(report.passRate)}%
              </div>
              <div className="mt-0.5 text-xs text-[#6E6254]">基线稳固度</div>
            </div>

            <div className="soft-card rounded-xl p-3 text-center">
              <div className="text-xs text-[#6E6254]">优秀率</div>
              <div className="mt-1 text-2xl font-bold text-[#B4690E] tabular-nums">
                {Math.round(report.excellentRate)}%
              </div>
              <div className="mt-0.5 text-xs text-[#6E6254]">高分段比例</div>
            </div>

            <div className="rounded-xl border border-[#B8D8C6] bg-[#E5F4EE] p-3 text-center">
              <div className="flex items-center justify-center gap-1 text-xs font-medium text-[#1E4D3B]">
                <TrendingUp className="h-3.5 w-3.5" />
                增值评价
              </div>
              <div className="mt-1 text-2xl font-bold text-[#1E4D3B] tabular-nums">
                {report.valueAddedScore >= 0
                  ? `+${report.valueAddedScore.toFixed(1)}`
                  : report.valueAddedScore.toFixed(1)}
              </div>
              <div className="mt-0.5 text-xs text-[#2B674F]">较入班基线净增</div>
            </div>
          </div>

          <p className="rounded-xl border border-[#DFD1B8] bg-[#FDF0C7]/45 px-4 py-2.5 text-sm leading-relaxed text-[#5C4E3E]">
            “{report.comment}”
          </p>

          {/* 3 list sections */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* Top students */}
            <div className="soft-card rounded-xl p-3.5">
              <h3 className="mb-2 text-xs font-bold tracking-wide text-[#1E4D3B]">
                榜首荣光
              </h3>
              <ul className="space-y-2 text-xs">
                {report.topStudents.map((s, i) => (
                  <li key={`${s.name}-${i}`} className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-[#2B2620]">
                      {i + 1}. {s.name}
                    </span>
                    <span className="shrink-0 font-bold text-[#1E4D3B] tabular-nums">
                      {s.score.toFixed(0)}分
                      <span className="ml-1 font-normal text-[#6E6254]">
                        ({formatDelta(s.delta)})
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Most improved */}
            <div className="soft-card rounded-xl p-3.5">
              <h3 className="mb-2 flex items-center gap-1 text-xs font-bold tracking-wide text-[#B4690E]">
                <TrendingUp className="h-3.5 w-3.5" />
                进步之星
              </h3>
              <ul className="space-y-2 text-xs">
                {report.improvedStars.map((s, i) => (
                  <li key={`${s.name}-${i}`} className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-[#2B2620]">{s.name}</span>
                    <span className="shrink-0 text-[#6E6254] tabular-nums">
                      {Math.round(s.baseline)}→
                      <span className="mx-0.5 font-bold text-[#B4690E]">
                        {Math.round(s.score)}
                      </span>
                      <span className="text-[#1E4D3B]">(+{Math.round(s.delta)})</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Stress warning */}
            <div className="soft-card rounded-xl p-3.5">
              <h3 className="mb-2 flex items-center gap-1 text-xs font-bold tracking-wide text-[#D64545]">
                <AlertTriangle className="h-3.5 w-3.5" />
                心理与学业预警
              </h3>
              {report.warningStudents.length === 0 ? (
                <p className="text-xs text-[#6E6254]">本班状态平稳，暂无预警学生。</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {report.warningStudents.map((s, i) => (
                    <li key={`${s.name}-${i}`} className="rounded-lg bg-[#FCE8E6]/65 px-2 py-1.5">
                      <div className="flex items-center justify-between gap-2 font-semibold text-[#9E2A2B]">
                        <span>{s.name}</span>
                        <span className="tabular-nums">
                          {Math.round(s.score)}分 · 压{Math.round(s.stress)}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#7F3939]">{s.reason}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Graduation destinations */}
          {report.isGraduation &&
            report.graduationDestinations &&
            report.graduationDestinations.length > 0 && (
              <div className="rounded-xl border border-[#C28A52] bg-[#FFFDF8] p-4">
                <h3 className="font-serif-title mb-3 flex items-center gap-1.5 text-sm font-bold text-[#1E4D3B]">
                  <GraduationCap className="h-4 w-4 text-[#D64545]" />
                  本届毕业去向榜（已记入《桃李录》）
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {report.graduationDestinations.map((g, idx) => (
                    <div
                      key={`${g.name}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#DFD1B8] bg-[#FAF6EE] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#2B2620]">{g.name}</div>
                        <div className="text-[11px] text-[#6E6254]">
                          {FAMILY_TYPE_LABELS[g.familyType]?.label ?? '普通家庭'} · {Math.round(g.score)}分
                        </div>
                      </div>
                      <span className="shrink-0 rounded-md bg-[#E3F0E9] px-2 py-0.5 text-[11px] font-semibold text-[#1E4D3B]">
                        {g.destination}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
        </div>

        {/* Footer */}
        <div className="flex justify-end rounded-b-[14px] border-t border-[#DFD1B8] bg-[#F1E8D8]/60 px-6 py-3.5">
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#1E4D3B] px-5 py-2 text-sm font-semibold text-[#FAF6EE] transition hover:bg-[#2B674F] active:scale-[0.98]"
          >
            {report.isGraduation ? '送别本届，迎接新苗' : '收好成绩单'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
