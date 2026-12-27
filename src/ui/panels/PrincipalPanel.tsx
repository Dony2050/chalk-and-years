import React from 'react';
import {
  Building2,
  Lock,
  TrendingUp,
  Users,
  Wallet,
  ShieldCheck,
  Wrench,
  UserPlus,
  ClipboardCheck,
} from 'lucide-react';
import type { EngineCommand, WorldState } from '@/engine/types';
import { clampPct, formatMoney } from '@/ui/shared/formatters';

interface PrincipalPanelProps {
  world: WorldState;
  onDispatch: (cmd: EngineCommand) => void;
}

const POLICY_OPTIONS: Array<{
  id: 'policy_balanced' | 'policy_strict' | 'policy_wellbeing' | 'policy_innovation';
  keyMatch: 'balanced' | 'strict_exam' | 'wellbeing' | 'innovation';
  title: string;
  desc: string;
}> = [
  {
    id: 'policy_balanced',
    keyMatch: 'balanced',
    title: '五育并举',
    desc: '兼顾成绩、社团与身心健康，稳中求进。',
  },
  {
    id: 'policy_strict',
    keyMatch: 'strict_exam',
    title: '强基提质',
    desc: '适度加码备考与联考，提升生源口碑但增加师压。',
  },
  {
    id: 'policy_wellbeing',
    keyMatch: 'wellbeing',
    title: '阳光减负',
    desc: '保障师生午休与课间，全校士气大幅回升。',
  },
  {
    id: 'policy_innovation',
    keyMatch: 'innovation',
    title: '课程创新',
    desc: '引入项目式学习与AI教研，学校评级潜力高。',
  },
];

export const PrincipalPanel: React.FC<PrincipalPanelProps> = ({ world, onDispatch }) => {
  const { principal, career } = world;

  if (!principal) {
    return (
      <div className="min-w-0 max-w-full space-y-4 overflow-x-hidden p-3.5 pb-6 sm:p-4 lg:pb-4">
        <div className="paper-surface rounded-2xl border border-[#C28A52] p-5 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F1E8D8] text-[#8C5E32]">
            <Lock className="h-6 w-6" />
          </div>
          <h3 className="font-serif-title mt-3 text-lg font-bold text-[#1E4D3B]">
            治校权限尚未解锁
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-[#6E6254]">
            在「班主任与校长行政线」持续深耕并晋升至副校长/校长后，即可掌舵全校办学方针、扩建教学设施、引育青年教师并迎检督导。
          </p>

          <div className="mt-4 rounded-xl border border-[#DFD1B8] bg-[#FAF6EE] p-3 text-left text-xs text-[#5C4E3E] space-y-1.5">
            <div className="flex justify-between">
              <span>当前职业线</span>
              <span className="font-semibold text-[#1E4D3B]">{career.roleTitle}</span>
            </div>
            <div className="flex justify-between">
              <span>当前教龄</span>
              <span className="font-semibold tabular-nums">{career.yearsTeaching} 年</span>
            </div>
            <div className="flex justify-between">
              <span>班主任年限</span>
              <span className="font-semibold tabular-nums">{career.homeroomYears} 年</span>
            </div>
          </div>

          <p className="mt-3 text-[11px] text-[#8C5E32]">
            前往「晋升」标签页 → 切换或深耕行政管理线即可逐步解锁。
          </p>
        </div>

        {/* Preview teaser */}
        <div className="soft-card rounded-xl p-4 opacity-70">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#5C4E3E]">
            <Building2 className="h-4 w-4" />
            治校看板预览
          </div>
          <ul className="space-y-1.5 text-xs text-[#6E6254]">
            <li>• 四大办学作息政策切换（五育 / 强基 / 减负 / 创新）</li>
            <li>• 校园基建升级（智慧教室、实验室、图书阅览馆）</li>
            <li>• 青年教师传帮带与师徒结对计划</li>
            <li>• 迎接上级督导评估与办学经费统筹</li>
          </ul>
        </div>
      </div>
    );
  }

  const gauges = [
    {
      label: '办学评级',
      value: Math.round(clampPct(principal.schoolRating)),
      color: '#1E4D3B',
      icon: <ShieldCheck className="h-3.5 w-3.5 text-[#1E4D3B]" />,
    },
    {
      label: '校园士气',
      value: Math.round(clampPct(principal.campusMorale)),
      color: '#C28A52',
      icon: <Users className="h-3.5 w-3.5 text-[#C28A52]" />,
    },
    {
      label: '招生热度',
      value: Math.round(clampPct(principal.enrollmentDemand)),
      color: '#355070',
      icon: <TrendingUp className="h-3.5 w-3.5 text-[#355070]" />,
    },
  ];

  return (
    <div className="min-w-0 max-w-full space-y-4 overflow-x-hidden p-3.5 pb-6 lg:pb-3.5">
      {/* Header card */}
      <div className="rounded-xl border border-[#C28A52] bg-[#FFFDF8] p-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2 sm:flex-nowrap sm:items-center">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Building2 className="h-4 w-4 shrink-0 text-[#1E4D3B]" />
              <h3 className="font-serif-title truncate text-base font-bold text-[#1E4D3B]">
                {career.schoolName}
              </h3>
            </div>
            <p className="mt-0.5 break-words text-[11px] text-[#6E6254]">
              设施 Lv.{principal.facilityLevel}/5 · 在编教师 {principal.teacherCount} 人 · 已带教青年{' '}
              {principal.youthTeachersMentored} 人
            </p>
          </div>
          <div className="shrink-0 sm:text-right">
            <div className="flex items-center gap-1 text-[10px] text-[#6E6254] sm:justify-end">
              <Wallet className="h-3 w-3 text-[#C28A52]" />
              学校经费
            </div>
            <div className="text-sm font-bold text-[#8A5A00] tabular-nums">
              {formatMoney(principal.schoolBudget)}
            </div>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-1.5 sm:gap-2">
          {gauges.map((g) => (
            <div key={g.label} className="min-w-0 rounded-lg border border-[#DFD1B8] bg-[#FAF6EE] p-2">
              <div className="flex items-center gap-1 text-[10px] text-[#6E6254]">
                {g.icon}
                {g.label}
              </div>
              <div className="mt-0.5 text-base font-bold tabular-nums" style={{ color: g.color }}>
                {g.value}
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#E8DDCB]">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${g.value}%`, backgroundColor: g.color }}
                />
              </div>
            </div>
          ))}
        </div>

        {principal.lastInspectionResult && (
          <div className="mt-2.5 rounded-lg bg-[#FDF0C7]/55 px-2.5 py-1.5 text-[11px] text-[#5C4E3E]">
            最近督导反馈：{principal.lastInspectionResult}
          </div>
        )}
      </div>

      {/* Policies */}
      <div className="soft-card rounded-xl p-3.5">
        <h4 className="mb-2.5 text-xs font-bold text-[#1E4D3B]">办学作息与教改方针</h4>
        <div className="grid grid-cols-2 gap-2">
          {POLICY_OPTIONS.map((opt) => {
            const active = principal.schedulePolicy === opt.keyMatch;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onDispatch({ type: 'PRINCIPAL_ACTION', action: opt.id })}
                className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                  active
                    ? 'border-[#1E4D3B] bg-[#E3F0E9] shadow-xs'
                    : 'border-[#DFD1B8] bg-[#FAF6EE] hover:border-[#C28A52] hover:bg-[#FFFDF8]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-xs font-bold text-[#2B2620]">{opt.title}</span>
                  {active && (
                    <span className="shrink-0 rounded bg-[#1E4D3B] px-1.5 py-0.5 text-[10px] font-bold text-[#FAF6EE]">
                      推行中
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[11px] leading-snug text-[#6E6254]">{opt.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Executive actions */}
      <div className="soft-card rounded-xl p-3.5 space-y-2">
        <h4 className="mb-2 text-xs font-bold text-[#1E4D3B]">校长办公决策</h4>

        <button
          type="button"
          disabled={principal.facilityLevel >= 5}
          onClick={() => onDispatch({ type: 'PRINCIPAL_ACTION', action: 'upgrade_facility' })}
          className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[#DFD1B8] bg-[#FFFDF8] px-3 py-2.5 text-left transition hover:border-[#1E4D3B] hover:bg-[#F3F8F5] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-[#E3F0E9] p-1.5 text-[#1E4D3B]">
              <Wrench className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#2B2620]">
                {principal.facilityLevel >= 5 ? '办学设施已达顶级' : '升级校园教学设施'}
              </div>
              <div className="text-[11px] text-[#6E6254]">提升办学评级与招生吸引力（动用校经费）</div>
            </div>
          </div>
          <span className="shrink-0 text-xs font-bold text-[#8A5A00]">
            Lv.{principal.facilityLevel}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onDispatch({ type: 'PRINCIPAL_ACTION', action: 'hire_mentor' })}
          className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[#DFD1B8] bg-[#FFFDF8] px-3 py-2.5 text-left transition hover:border-[#1E4D3B] hover:bg-[#F3F8F5]"
        >
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-[#FDF0C7] p-1.5 text-[#8A5A00]">
              <UserPlus className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#2B2620]">引进并带教青年教师</div>
              <div className="text-[11px] text-[#6E6254]">充实师资梯队，提升校园士气与口碑</div>
            </div>
          </div>
          <span className="shrink-0 text-xs font-bold text-[#1E4D3B]">执行</span>
        </button>

        <button
          type="button"
          onClick={() => onDispatch({ type: 'PRINCIPAL_ACTION', action: 'inspect_prep' })}
          className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[#DFD1B8] bg-[#FFFDF8] px-3 py-2.5 text-left transition hover:border-[#1E4D3B] hover:bg-[#F3F8F5]"
        >
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-[#E6ECF2] p-1.5 text-[#355070]">
              <ClipboardCheck className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#2B2620]">组织迎检与教研督导</div>
              <div className="text-[11px] text-[#6E6254]">梳理台账与随堂听课，迎接年度综合督导</div>
            </div>
          </div>
          <span className="shrink-0 text-xs font-bold text-[#1E4D3B]">筹备</span>
        </button>
      </div>
    </div>
  );
};
