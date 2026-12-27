import React from 'react';
import { ChevronRight, Sparkles, Wand2, X } from 'lucide-react';
import type { CyclePhase } from '@/engine/types';

interface GuidedTourProps {
  completed: boolean;
  step: number; // 0..3
  phase: CyclePhase;
  apUsed: number;
  onAdvance: (step: number) => void;
  onFinish: () => void;
  onAutoFill?: () => void;
}

interface TourCardContent {
  badge: string;
  title: string;
  desc: string;
  tip: string;
  ctaLabel: string;
  posClass: string;
  showAutoFill?: boolean;
}

export const GuidedTour: React.FC<GuidedTourProps> = ({
  completed,
  step,
  phase,
  apUsed,
  onAdvance,
  onFinish,
  onAutoFill,
}) => {
  if (completed) return null;

  const clamped = Math.max(0, Math.min(3, step));
  const isLast = clamped >= 3;

  const cards: TourCardContent[] = [
    {
      badge: '新手引导 · 1/4',
      title: '自由分配精力与本期专属任务',
      desc: '右侧「日程」已清空为自由排班状态！你可以点击「+」把精力点（AP）投向备课、批改、家访或护嗓；置顶金色卡片是「本期专属」限定行动，上方还有 4 套快捷预设可一键搭配。',
      tip:
        apUsed === 0
          ? '试试点击右侧某个「+」或点下方「帮我试排一套」体验一下！'
          : `已分配 ${apUsed} AP！可继续微调，或点下一步进入开课准备。`,
      ctaLabel: '下一步',
      posClass: 'lg:top-[225px] lg:right-[394px] lg:left-auto lg:bottom-auto xl:right-[438px]',
      showAutoFill: apUsed === 0 && Boolean(onAutoFill),
    },
    {
      badge: '新手引导 · 2/4',
      title: '准备就绪，开启本周期演绎',
      desc: `确认好行动与教学风格后，点击右侧或画布底部的「${
        apUsed === 0 ? '智能排班并开启演绎' : '开始本周期演绎'
      }」按钮！接下来你将进入实时运转的 2.5D 校园课堂，体验唤醒分心学生与战术控场。`,
      tip: '提示：如果直接点「智能排班并开启演绎」，系统会自动为你配满合理方案。',
      ctaLabel: '知道了，去看课堂',
      posClass: 'lg:bottom-24 lg:right-[394px] lg:left-auto lg:top-auto xl:right-[438px]',
    },
    {
      badge: '新手引导 · 3/4',
      title: phase === 'live_campus' ? '亲手互动一次课堂！' : '进入课堂后可实时干预',
      desc:
        phase === 'live_campus'
          ? '课堂进行中（首次已为你放慢节奏）！试着直接点击教室里冒 💤 / ❓ / 📱 / 💬 的学生，或点下方带金色「推荐」角标的战术技能卡，立刻拉升全班专注与听懂率！'
          : `目前还在排班期，先点击「${
              apUsed === 0 ? '智能排班并开启演绎' : '开始本周期演绎'
            }」即可进入实时课堂。进去后可点击异常学生气泡或底部 5 张战术技能卡！`,
      tip: '右侧已同步切换「实时课堂指挥台」，不想手操也可随时点「4x」或「跳过演绎」。',
      ctaLabel: '下一步',
      posClass: 'lg:top-28 lg:left-5 lg:right-auto lg:bottom-auto',
    },
    {
      badge: '新手引导 · 4/4',
      title: '微信红点、职称晋升与桃李录',
      desc: '每个周期结束后，留意右侧「微信」红点回复家长与工作群、守住师德红线；去「晋升」冲击五级职称与公开课奖项。每一届学生毕业都会收录进《桃李录》，陪你写完 38 年师途！',
      tip: '提示：随时可点击顶部「?」打开一页上手图解手册，或重播本引导。',
      ctaLabel: '开启师途',
      posClass: 'lg:top-[225px] lg:right-[394px] lg:left-auto lg:bottom-auto xl:right-[438px]',
    },
  ];

  const current = cards[clamped]!;

  return (
    <div
      className={`fixed inset-x-3 bottom-[calc(68px+env(safe-area-inset-bottom,0px))] z-40 mx-auto max-h-[56dvh] w-auto max-w-md overflow-y-auto animate-fade-in-up lg:inset-x-auto lg:bottom-auto lg:mx-0 lg:max-h-none lg:w-[328px] lg:max-w-[calc(100vw-2rem)] lg:overflow-visible ${current.posClass}`}
      role="region"
      aria-label="新教师引导"
    >
      <div className="paper-surface rounded-2xl border-2 border-[#1E4D3B] p-3.5 shadow-xl lg:p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF0C7] px-2.5 py-0.5 text-[10.5px] font-bold text-[#8A5A00]">
            <Sparkles className="h-3 w-3" />
            {current.badge}
          </span>
          <button
            type="button"
            onClick={onFinish}
            className="inline-flex cursor-pointer items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] text-[#6E6254] transition hover:bg-[#F1E8D8] hover:text-[#2B2620]"
          >
            跳过引导
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <h3 className="font-serif-title mt-2 text-[15px] font-bold text-[#1E4D3B]">
          {current.title}
        </h3>
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#2B2620]">{current.desc}</p>
        <p className="mt-2 rounded-lg bg-[#F1E8D8]/80 px-2.5 py-1.5 text-[10.5px] text-[#6E6254]">
          {current.tip}
        </p>

        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {[0, 1, 2, 3].map((idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all ${
                  idx === clamped ? 'w-5 bg-[#1E4D3B]' : 'w-1.5 bg-[#DFD1B8]'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {current.showAutoFill && onAutoFill && (
              <button
                type="button"
                onClick={onAutoFill}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#C28A52] bg-[#FDF0C7] px-2.5 py-1.5 text-[11px] font-bold text-[#7A5000] transition hover:bg-[#F5E0A3]"
              >
                <Wand2 className="h-3 w-3" />
                试排一套
              </button>
            )}
            <button
              type="button"
              onClick={() => (isLast ? onFinish() : onAdvance(clamped + 1))}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#1E4D3B] px-3 py-1.5 text-xs font-semibold text-[#FAF6EE] transition hover:bg-[#2B674F]"
            >
              {current.ctaLabel}
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
