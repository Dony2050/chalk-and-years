import React from 'react';
import {
  Receipt,
  Home,
  BookOpen,
  Heart,
  Stethoscope,
  Plane,
  Gift,
  MessageSquare,
  Lightbulb,
  CheckCircle2,
  Library,
  Award,
} from 'lucide-react';
import type { EngineCommand, HousingTier, WorldState } from '@/engine/types';
import { HOUSING_TIERS } from '@/data';
import { HOUSING_LABELS, NPC_ROLE_LABELS, formatMoney } from '@/ui/shared/formatters';

interface FinanceFamilyPanelProps {
  world: WorldState;
  onDispatch: (cmd: EngineCommand) => void;
}

const HOUSING_ORDER: HousingTier[] = ['dorm', 'rental_1br', 'mortgage_2br', 'study_3br'];

const LIFE_GOALS: Array<{
  id: 'publish_book' | 'scholarship' | 'rural_library' | 'health_check' | 'family_trip';
  title: string;
  costLabel: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'publish_book',
    title: '出版教学专著',
    costLabel: '¥38,000',
    desc: '需教研≥220或1篇论文，出版后声望+90且每周期版税+¥650',
    icon: <BookOpen className="h-4 w-4 text-[#1E4D3B]" />,
  },
  {
    id: 'scholarship',
    title: '设立励志奖学金',
    costLabel: '¥120,000',
    desc: '以个人名义资助寒门学子，收获校友敬仰、师德+10与声望+135',
    icon: <Award className="h-4 w-4 text-[#B4690E]" />,
  },
  {
    id: 'rural_library',
    title: '捐建乡村图书室',
    costLabel: '¥85,000',
    desc: '两千册书香送往山乡小学，师德+12，解锁特殊传奇结局条件',
    icon: <Library className="h-4 w-4 text-[#D64545]" />,
  },
  {
    id: 'health_check',
    title: '全面体检与护嗓',
    costLabel: '¥3,500',
    desc: '健康+24、压力-12、父母康健+10，缓解慢性疲劳与嗓音损伤',
    icon: <Stethoscope className="h-4 w-4 text-[#2D7D5F]" />,
  },
  {
    id: 'family_trip',
    title: '温馨家庭出游',
    costLabel: '¥9,500',
    desc: '心情+24、压力-28、精力+22，全家人好感度大幅提升',
    icon: <Plane className="h-4 w-4 text-[#355070]" />,
  },
];

export const FinanceFamilyPanel: React.FC<FinanceFamilyPanelProps> = ({ world, onDispatch }) => {
  const { player, career, lastSalarySlip, npcs } = world;
  const currentHousingIdx = HOUSING_ORDER.indexOf(player.housing);

  return (
    <div className="min-w-0 max-w-full space-y-4 overflow-x-hidden p-3.5 pb-6 lg:pb-3.5">
      {/* Wealth Overview */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
        <div className="soft-card min-w-0 rounded-xl p-2 text-center sm:p-2.5">
          <div className="text-[10px] text-[#6E6254]">个人存款</div>
          <div className="mt-0.5 truncate text-xs font-bold text-[#1E4D3B] tabular-nums sm:text-sm">
            {formatMoney(player.money)}
          </div>
        </div>
        <div className="soft-card min-w-0 rounded-xl p-2 text-center sm:p-2.5">
          <div className="text-[10px] text-[#6E6254]">班费余额</div>
          <div className="mt-0.5 truncate text-xs font-bold text-[#8A5A00] tabular-nums sm:text-sm">
            {formatMoney(career.classFund)}
          </div>
        </div>
        <div className="soft-card min-w-0 rounded-xl p-2 text-center sm:p-2.5">
          <div className="text-[10px] text-[#6E6254]">剩余房贷</div>
          <div className="mt-0.5 truncate text-xs font-bold text-[#B52B2B] tabular-nums sm:text-sm">
            {formatMoney(player.debt)}
          </div>
        </div>
      </div>

      {/* Salary Slip */}
      <div className="paper-surface rounded-xl border border-[#C28A52] p-3.5">
        <div className="mb-2 flex items-center justify-between">
          <h4 className="flex items-center gap-1.5 text-xs font-bold text-[#1E4D3B]">
            <Receipt className="h-4 w-4 text-[#C28A52]" />
            本周期工资条
          </h4>
          {lastSalarySlip && (
            <span className="text-[10px] text-[#8C5E32] tabular-nums">
              {lastSalarySlip.year}年 · 第{lastSalarySlip.cycle}周期
            </span>
          )}
        </div>

        {!lastSalarySlip ? (
          <p className="py-2 text-xs text-[#6E6254]">完成第一个教学周期后将生成透明工资明细。</p>
        ) : (
          <div className="space-y-1.5 text-[11px] sm:text-xs">
            <div className="grid grid-cols-2 gap-x-2.5 gap-y-1 border-b border-dashed border-[#DFD1B8] pb-2 sm:gap-x-4">
              <div className="flex justify-between">
                <span className="text-[#6E6254]">岗位工资</span>
                <span className="tabular-nums">{formatMoney(lastSalarySlip.basePost)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E6254]">薪级教龄</span>
                <span className="tabular-nums">{formatMoney(lastSalarySlip.seniority)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E6254]">绩效奖励</span>
                <span className="tabular-nums">
                  {formatMoney(
                    lastSalarySlip.perfBase * lastSalarySlip.evalMult * lastSalarySlip.schoolMult,
                  )}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E6254]">班主任津贴</span>
                <span className="tabular-nums">
                  {formatMoney(lastSalarySlip.homeroomAllowance)}
                </span>
              </div>
              {lastSalarySlip.ruralSubsidy > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#6E6254]">乡村补贴</span>
                  <span className="text-[#1E4D3B] tabular-nums">
                    {formatMoney(lastSalarySlip.ruralSubsidy)}
                  </span>
                </div>
              )}
              {lastSalarySlip.afterSchoolPay > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#6E6254]">课后延时</span>
                  <span className="tabular-nums">{formatMoney(lastSalarySlip.afterSchoolPay)}</span>
                </div>
              )}
              {lastSalarySlip.sideIncome > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#6E6254]">合规稿费</span>
                  <span className="text-[#1E4D3B] tabular-nums">
                    {formatMoney(lastSalarySlip.sideIncome)}
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-x-2.5 gap-y-1 border-b border-dashed border-[#DFD1B8] pb-2 text-[#7F3939] sm:gap-x-4">
              <div className="flex justify-between">
                <span>生活开销</span>
                <span className="tabular-nums">-{formatMoney(lastSalarySlip.livingExpense)}</span>
              </div>
              <div className="flex justify-between">
                <span>房租/月供</span>
                <span className="tabular-nums">-{formatMoney(lastSalarySlip.housingCost)}</span>
              </div>
              <div className="flex justify-between">
                <span>家庭赡养</span>
                <span className="tabular-nums">
                  -{formatMoney(lastSalarySlip.familyExpense + lastSalarySlip.medicalOrCare)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>五险一金税</span>
                <span className="tabular-nums">-{formatMoney(lastSalarySlip.taxAndInsurance)}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1 pt-0.5 font-bold">
              <span className="text-[#2B2620]">
                应发 {formatMoney(lastSalarySlip.grossIncome)} · 净结余
              </span>
              <span
                className={`text-sm tabular-nums ${
                  lastSalarySlip.netChange >= 0 ? 'text-[#1E4D3B]' : 'text-[#D64545]'
                }`}
              >
                {lastSalarySlip.netChange >= 0
                  ? `+${formatMoney(lastSalarySlip.netChange)}`
                  : formatMoney(lastSalarySlip.netChange)}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Housing Upgrade Ladder */}
      <div className="soft-card rounded-xl p-3.5">
        <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-[#1E4D3B]">
          <Home className="h-4 w-4 text-[#C28A52]" />
          安居阶梯（当前：{HOUSING_LABELS[player.housing]}）
        </h4>
        <div className="space-y-2">
          {HOUSING_TIERS.map((h) => {
            const tierIdx = HOUSING_ORDER.indexOf(h.id);
            const isCurrent = h.id === player.housing;
            const isLower = tierIdx < currentHousingIdx;
            const canAfford = player.money >= h.downPayment;

            return (
              <div
                key={h.id}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                  isCurrent
                    ? 'border-[#1E4D3B] bg-[#E3F0E9]/80'
                    : 'border-[#DFD1B8] bg-[#FAF6EE]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-[#2B2620]">{h.name}</span>
                    <span className="text-[10px] text-[#6E6254]">{h.sizeLabel}</span>
                    {isCurrent && (
                      <span className="rounded bg-[#1E4D3B] px-1.5 py-0.5 text-[10px] font-bold text-[#FAF6EE]">
                        居住中
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 break-words text-[10px] text-[#6E6254]">
                    {h.downPayment > 0
                      ? `首付 ${formatMoney(h.downPayment)} · 月供 ${formatMoney(h.monthlyMortgage)}`
                      : `月租 ${formatMoney(h.monthlyRent)}`}
                    {` · 睡眠+${h.roomBonusSleep} 备课+${h.roomBonusPrep}`}
                  </div>
                </div>

                {!isCurrent && !isLower && (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onDispatch({ type: 'UPGRADE_HOUSING', target: h.id })}
                    className="shrink-0 cursor-pointer rounded-lg bg-[#C28A52] px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#A6723F] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {h.downPayment > 0 ? '置业' : '租房'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Life Goals */}
      <div className="soft-card rounded-xl p-3.5">
        <h4 className="mb-2.5 text-xs font-bold text-[#1E4D3B]">人生心愿与公益行动</h4>
        <div className="space-y-2">
          {LIFE_GOALS.map((goal) => {
            const done =
              (goal.id === 'publish_book' && career.bookPublished) ||
              (goal.id === 'scholarship' && career.scholarshipEstablished) ||
              (goal.id === 'rural_library' && career.ruralLibraryBuilt);
            return (
              <button
                key={goal.id}
                type="button"
                disabled={done}
                onClick={() => onDispatch({ type: 'PURCHASE_LIFE_GOAL', goal: goal.id })}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#DFD1B8] bg-[#FFFDF8] px-3 py-2 text-left transition hover:border-[#1E4D3B] hover:bg-[#F3F8F5] disabled:cursor-default disabled:bg-[#E3F0E9]/50"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="shrink-0 rounded-lg bg-[#FAF6EE] p-1.5">{goal.icon}</div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#2B2620]">{goal.title}</div>
                    <div className="text-[10px] leading-snug text-[#6E6254]">{goal.desc}</div>
                  </div>
                </div>
                <span className="shrink-0 text-[11px] font-bold text-[#8A5A00] tabular-nums">
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-[#1E4D3B]" />
                  ) : (
                    goal.costLabel
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Family Status */}
      <div className="soft-card rounded-xl p-3.5">
        <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#1E4D3B]">
          <Heart className="h-4 w-4 text-[#D64545]" />
          家庭近况
        </h4>
        <div className="grid grid-cols-1 gap-2 text-xs">
          <div className="flex items-center justify-between rounded-lg bg-[#FAF6EE] px-3 py-2">
            <span className="text-[#6E6254]">伴侣</span>
            <span className="font-semibold text-[#2B2620]">
              {player.hasPartner
                ? `${player.partnerName ?? '伴侣'}（${player.partnerJob ?? '同行支持'}）`
                : '尚未成家'}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-[#FAF6EE] px-3 py-2">
            <span className="text-[#6E6254]">孩子</span>
            <span className="font-semibold text-[#2B2620]">
              {player.hasChild
                ? `${player.childName ?? '孩子'} · ${player.childAge}岁${player.childGrade ? `（${player.childGrade}）` : ''}`
                : '暂无'}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-[#FAF6EE] px-3 py-2">
            <span className="text-[#6E6254]">父母康健</span>
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#E8DDCB]">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.max(0, Math.min(100, player.parentsHealth))}%`,
                    backgroundColor: player.parentsHealth < 40 ? '#D64545' : '#2D7D5F',
                  }}
                />
              </div>
              <span className="font-bold tabular-nums">{Math.round(player.parentsHealth)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* NPC Relationships */}
      <div className="soft-card rounded-xl p-3.5">
        <h4 className="mb-2.5 text-xs font-bold text-[#1E4D3B]">人脉往来（{npcs.length}）</h4>
        <div className="space-y-2">
          {npcs.map((npc) => (
            <div
              key={npc.guid}
              className="rounded-xl border border-[#DFD1B8] bg-[#FAF6EE] p-2.5 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-[#2B2620]">{npc.name}</span>
                    <span className="rounded bg-[#E3F0E9] px-1.5 py-0.5 text-[10px] font-medium text-[#1E4D3B]">
                      {NPC_ROLE_LABELS[npc.role]}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#6E6254]">
                    {npc.personality} · 好感 {Math.round(npc.affection)} · 信任 {Math.round(npc.trust)}
                  </div>
                </div>
              </div>

              <div className="mt-2 grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onDispatch({ type: 'INTERACT_NPC', npcGuid: npc.guid, kind: 'chat' })
                  }
                  className="inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1 rounded-lg border border-[#DFD1B8] bg-[#FFFDF8] py-1 text-[11px] font-medium text-[#2B2620] transition hover:border-[#1E4D3B] hover:bg-[#E3F0E9] lg:min-h-0"
                >
                  <MessageSquare className="h-3 w-3" />
                  寒暄
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onDispatch({ type: 'INTERACT_NPC', npcGuid: npc.guid, kind: 'gift' })
                  }
                  className="inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1 rounded-lg border border-[#DFD1B8] bg-[#FFFDF8] py-1 text-[11px] font-medium text-[#8C5E32] transition hover:border-[#C28A52] hover:bg-[#FDF0C7] lg:min-h-0"
                >
                  <Gift className="h-3 w-3" />
                  送礼
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onDispatch({ type: 'INTERACT_NPC', npcGuid: npc.guid, kind: 'consult' })
                  }
                  className="inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1 rounded-lg border border-[#DFD1B8] bg-[#FFFDF8] py-1 text-[11px] font-medium text-[#1E4D3B] transition hover:border-[#1E4D3B] hover:bg-[#E3F0E9] lg:min-h-0"
                >
                  <Lightbulb className="h-3 w-3" />
                  请教
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
