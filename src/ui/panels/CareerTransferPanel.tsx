import React from 'react';
import {
  Award,
  CheckCircle2,
  XCircle,
  BookOpen,
  Briefcase,
  ShieldCheck,
  ArrowRightLeft,
  UserCog,
} from 'lucide-react';
import type {
  CareerTrack,
  EngineCommand,
  SchoolStage,
  SchoolTier,
  TitleRank,
  WorldState,
} from '@/engine/types';
import { TITLE_RANKS, CAREER_TRACKS } from '@/data';
import {
  SKILL_LABELS,
  SKILL_ORDER,
  TITLE_LABELS,
  TRACK_LABELS,
  getDegreeLabel,
} from '@/ui/shared/formatters';

export interface PromotionCheckResult {
  eligible: boolean;
  nextRank: TitleRank | null;
  nextRankName: string;
  missingReasons: string[];
  passChance: number;
}

export interface TransferOptionItem {
  kind: 'track' | 'school' | 'stage' | 'degree';
  id: string;
  label: string;
  desc: string;
  eligible: boolean;
  missing: string[];
}

interface CareerTransferPanelProps {
  world: WorldState;
  promoCheck: PromotionCheckResult | null;
  transferOptions: TransferOptionItem[];
  onDispatch: (cmd: EngineCommand) => void;
}

const formatMissingLabel = (raw: string): string =>
  raw
    .replace(/\bsubject\b/g, '学科功底')
    .replace(/\bpedagogy\b/g, '教学艺术')
    .replace(/\bclassMgmt\b/g, '班级管理')
    .replace(/\bcommunication\b/g, '家校沟通')
    .replace(/\bresearch\b/g, '教研科研')
    .replace(/\bleadership\b/g, '行政领导')
    .replace(/\bassociate\b/g, '大专')
    .replace(/\bbachelor\b/g, '本科')
    .replace(/\bmaster\b/g, '硕士')
    .replace(/\bphd\b/g, '博士');

const RANK_ORDER: TitleRank[] = ['level3', 'level2', 'level1', 'senior', 'master'];

const SkillRadarChart: React.FC<{ skills: WorldState['player']['skills'] }> = ({ skills }) => {
  const cx = 110;
  const cy = 96;
  const maxR = 62;

  const angleFor = (idx: number) => (Math.PI * 2 * idx) / 6 - Math.PI / 2;

  const polygonPoints = (ratioFn: (idx: number) => number) =>
    SKILL_ORDER.map((_, idx) => {
      const a = angleFor(idx);
      const r = maxR * ratioFn(idx);
      return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
    }).join(' ');

  return (
    <svg viewBox="0 0 220 192" className="mx-auto h-auto max-h-[176px] w-full max-w-[240px]" aria-label="六维专业能力雷达图">
      {[0.25, 0.5, 0.75, 1].map((lv) => (
        <polygon
          key={lv}
          points={polygonPoints(() => lv)}
          fill={lv === 1 ? '#FAF6EE' : 'none'}
          stroke="#DFD1B8"
          strokeWidth="1"
        />
      ))}

      {SKILL_ORDER.map((_, idx) => {
        const a = angleFor(idx);
        return (
          <line
            key={idx}
            x1={cx}
            y1={cy}
            x2={cx + Math.cos(a) * maxR}
            y2={cy + Math.sin(a) * maxR}
            stroke="#DFD1B8"
            strokeWidth="1"
          />
        );
      })}

      <polygon
        points={polygonPoints((idx) => {
          const key = SKILL_ORDER[idx]!;
          return Math.max(0.06, Math.min(1, (skills[key] ?? 0) / 1000));
        })}
        fill="rgba(30, 77, 59, 0.28)"
        stroke="#1E4D3B"
        strokeWidth="2"
      />

      {SKILL_ORDER.map((key, idx) => {
        const a = angleFor(idx);
        const r = maxR * Math.max(0.06, Math.min(1, (skills[key] ?? 0) / 1000));
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        const lx = cx + Math.cos(a) * (maxR + 22);
        const ly = cy + Math.sin(a) * (maxR + 18);
        return (
          <g key={key}>
            <circle cx={px} cy={py} r="3" fill="#1E4D3B" />
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-[#2B2620] text-[9.5px] font-semibold"
            >
              {SKILL_LABELS[key]}
            </text>
            <text
              x={lx}
              y={ly + 11}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-[#8C5E32] text-[9px] font-bold tabular-nums"
            >
              {Math.round(skills[key] ?? 0)}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

export const CareerTransferPanel: React.FC<CareerTransferPanelProps> = ({
  world,
  promoCheck,
  transferOptions,
  onDispatch,
}) => {
  const { career, player } = world;
  const currentRankIdx = RANK_ORDER.indexOf(career.titleRank);

  const handleTransferClick = (opt: TransferOptionItem) => {
    if (opt.kind === 'track') {
      onDispatch({ type: 'TRANSFER_CAREER', targetTrack: opt.id as CareerTrack });
    } else if (opt.kind === 'school') {
      onDispatch({ type: 'TRANSFER_CAREER', targetSchoolTier: opt.id as SchoolTier });
    } else if (opt.kind === 'stage') {
      onDispatch({ type: 'TRANSFER_CAREER', targetStage: opt.id as SchoolStage });
    } else if (opt.kind === 'degree') {
      onDispatch({ type: 'TRANSFER_CAREER', studyDegree: true });
    }
  };

  return (
    <div className="min-w-0 max-w-full space-y-4 overflow-x-hidden p-3.5 pb-6 lg:pb-3.5">
      {/* Career Header */}
      <div className="paper-surface rounded-xl border border-[#C28A52] p-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2 sm:flex-nowrap">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded bg-[#1E4D3B] px-2 py-0.5 text-[10px] font-bold text-[#FAF6EE]">
                {TITLE_LABELS[career.titleRank]}
              </span>
              <span className="rounded bg-[#FDF0C7] px-2 py-0.5 text-[10px] font-bold text-[#8A5A00]">
                {getDegreeLabel(player.degree)}
              </span>
            </div>
            <h3 className="font-serif-title mt-1.5 text-base font-bold text-[#1E4D3B]">
              {career.roleTitle}
            </h3>
            <p className="break-words text-[11px] text-[#6E6254]">
              {TRACK_LABELS[career.track]} · {career.schoolName} · 教龄 {career.yearsTeaching} 年
            </p>
          </div>

          <button
            type="button"
            onClick={() => onDispatch({ type: 'TOGGLE_HOMEROOM' })}
            className={`inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition lg:min-h-0 ${
              career.isHomeroom
                ? 'border-[#1E4D3B] bg-[#E3F0E9] text-[#1E4D3B]'
                : 'border-[#DFD1B8] bg-[#FAF6EE] text-[#6E6254] hover:bg-[#F1E8D8]'
            }`}
          >
            <UserCog className="h-3.5 w-3.5" />
            {career.isHomeroom ? '班主任在任' : '申请班主任'}
          </button>
        </div>

        {/* Career achievement mini stats */}
        <div className="mt-3 grid grid-cols-4 gap-1.5 text-center text-[10px]">
          <div className="rounded-lg bg-[#FAF6EE] py-1.5">
            <div className="text-[#6E6254]">获奖</div>
            <div className="text-sm font-bold text-[#B4690E] tabular-nums">{career.awards}</div>
          </div>
          <div className="rounded-lg bg-[#FAF6EE] py-1.5">
            <div className="text-[#6E6254]">论文</div>
            <div className="text-sm font-bold text-[#1E4D3B] tabular-nums">{career.papers}</div>
          </div>
          <div className="rounded-lg bg-[#FAF6EE] py-1.5">
            <div className="text-[#6E6254]">课题</div>
            <div className="text-sm font-bold text-[#355070] tabular-nums">{career.projects}</div>
          </div>
          <div className="rounded-lg bg-[#FAF6EE] py-1.5">
            <div className="text-[#6E6254]">师德</div>
            <div
              className={`text-sm font-bold tabular-nums ${
                player.ethics < 60 ? 'text-[#D64545]' : 'text-[#2D7D5F]'
              }`}
            >
              {Math.round(player.ethics)}
            </div>
          </div>
        </div>
      </div>

      {/* 6-Axis Radar */}
      <div className="soft-card rounded-xl p-3">
        <h4 className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[#1E4D3B]">
          <BookOpen className="h-3.5 w-3.5" />
          六维专业素养
        </h4>
        <SkillRadarChart skills={player.skills} />
      </div>

      {/* 5-Tier Title Rank Ladder */}
      <div className="soft-card rounded-xl p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <h4 className="flex items-center gap-1.5 text-xs font-bold text-[#1E4D3B]">
            <Award className="h-4 w-4 text-[#B4690E]" />
            中小学五级职称阶梯
          </h4>
          {career.yearsRural > 0 && (
            <span className="rounded bg-[#E5F4EE] px-1.5 py-0.5 text-[10px] font-semibold text-[#1E4D3B]">
              乡村绿通 +{career.yearsRural}年
            </span>
          )}
        </div>

        <div className="no-scrollbar mb-3 flex items-center justify-between gap-1 overflow-x-auto pb-0.5">
          {TITLE_RANKS.map((rank) => {
            const idx = RANK_ORDER.indexOf(rank.id);
            const passed = idx < currentRankIdx;
            const current = idx === currentRankIdx;
            return (
              <div
                key={rank.id}
                className={`min-w-[54px] flex-1 rounded-lg border px-1 py-1.5 text-center text-[10px] transition ${
                  current
                    ? 'border-[#1E4D3B] bg-[#1E4D3B] font-bold text-[#FAF6EE]'
                    : passed
                      ? 'border-[#A7CBB7] bg-[#E3F0E9] font-semibold text-[#1E4D3B]'
                      : 'border-[#DFD1B8] bg-[#FAF6EE] text-[#8C7B65]'
                }`}
              >
                <div className="whitespace-nowrap">
                  {rank.id === 'master' ? '正高/特级' : rank.name.replace('教师', '')}
                </div>
                <div className="text-[9px] opacity-80 tabular-nums">×{rank.salaryFactor.toFixed(2)}</div>
              </div>
            );
          })}
        </div>

        {promoCheck && promoCheck.nextRank ? (
          <div className="rounded-xl border border-[#DFD1B8] bg-[#FAF6EE] p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#2B2620]">
                下一级：{promoCheck.nextRankName}
              </span>
              <span className="text-[11px] font-semibold text-[#8A5A00] tabular-nums">
                预计通过率 {Math.round(promoCheck.passChance * 100)}%
              </span>
            </div>

            {promoCheck.missingReasons.length > 0 ? (
              <ul className="mt-2 space-y-1 text-[11px] text-[#8C3B2B]">
                {promoCheck.missingReasons.map((r, i) => (
                  <li key={i} className="flex items-start gap-1">
                    <XCircle className="mt-0.5 h-3 w-3 shrink-0 text-[#D64545]" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-[#1E4D3B]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                已满足全部评审申报条件！
              </div>
            )}

            <button
              type="button"
              disabled={!promoCheck.eligible}
              onClick={() => onDispatch({ type: 'APPLY_PROMOTION' })}
              className="mt-3 w-full cursor-pointer rounded-xl bg-[#1E4D3B] py-2 text-xs font-bold text-[#FAF6EE] transition hover:bg-[#2B674F] disabled:cursor-not-allowed disabled:bg-[#C6BCB0]"
            >
              申报职称评审{career.promotionCooldown > 0 ? `（冷却${career.promotionCooldown}期）` : ''}
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-1.5 rounded-xl bg-[#FDF0C7]/70 py-2.5 text-xs font-bold text-[#8A5A00]">
            <ShieldCheck className="h-4 w-4" />
            已登顶正高级教师！
          </div>
        )}
      </div>

      {/* Transfer & Career Track Hall */}
      <div className="soft-card rounded-xl p-3.5">
        <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-[#1E4D3B]">
          <ArrowRightLeft className="h-4 w-4 text-[#C28A52]" />
          跨校流动与多元职业转轨
        </h4>

        {transferOptions.length === 0 ? (
          <div className="space-y-2">
            {CAREER_TRACKS.map((track) => (
              <div
                key={track.id}
                className="flex items-center justify-between rounded-lg border border-[#DFD1B8] bg-[#FAF6EE] px-2.5 py-2 text-xs"
              >
                <div>
                  <span className="font-bold text-[#2B2620]">{track.name}</span>
                  <span className="ml-1.5 text-[10px] text-[#6E6254]">{track.shortName}</span>
                </div>
                {track.id === career.track && (
                  <span className="rounded bg-[#E3F0E9] px-1.5 py-0.5 text-[10px] font-bold text-[#1E4D3B]">
                    当前
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {transferOptions.map((opt) => (
              <div
                key={`${opt.kind}-${opt.id}`}
                className="rounded-xl border border-[#DFD1B8] bg-[#FAF6EE] p-2.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Briefcase className="h-3.5 w-3.5 shrink-0 text-[#8C5E32]" />
                      <span className="font-bold text-[#2B2620]">{opt.label}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#6E6254]">{opt.desc}</p>
                    {!opt.eligible && opt.missing.length > 0 && (
                      <div className="mt-1 text-[10px] text-[#B52B2B]">
                        待达成：{opt.missing.map(formatMissingLabel).join('、')}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={!opt.eligible}
                    onClick={() => handleTransferClick(opt)}
                    className="min-h-[36px] shrink-0 cursor-pointer whitespace-nowrap rounded-lg bg-[#C28A52] px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#A6723F] disabled:cursor-not-allowed disabled:bg-[#CFC5B5] lg:min-h-0 lg:px-2.5"
                  >
                    {opt.kind === 'degree' ? '进修' : '申请'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
