import React from 'react';
import { ChevronRight, X, Sparkles } from 'lucide-react';

interface GuidedTourProps {
  completed: boolean;
  step: number; // 0..3
  onAdvance: (step: number) => void;
  onFinish: () => void;
}

const TOUR_STEPS = [
  {
    title: '看懂 2.5D 校园与小人',
    badge: '第 1 / 4 步',
    desc: '中央是实时运转的校园场景：点击学生头顶冒泡即可安抚、提问或鼓励；切换左上角标签可前往「办公室 / 操场 / 家」；点击「布置模式」还能用班费与校经费添置黑板、书架、绿植提升教室评级！',
    tip: '提示：鼠标悬停物品可查看功能加成，滚轮缩放视角。',
    posClass: 'bottom-24 left-6',
  },
  {
    title: '安排本周期日程与 AP',
    badge: '第 2 / 4 步',
    desc: '右侧「日程」面板控制每周期的精力点（AP）分配：备课、批改、家访、写论文还是休养护嗓，全由你决定。也可用「智能排班」一键搭配教学与护嗓节奏。',
    tip: '提示：寒暑假周期会自动切换出游与进修选项。',
    posClass: 'top-24 right-[394px] xl:right-[438px]',
  },
  {
    title: '课堂互动与家长微信群',
    badge: '第 3 / 4 步',
    desc: '点击「开始本周期」进入课堂实时演绎：下方会出现 5 个课堂互动技能（巡堂、提问、拆解板书、趣味拓展、约谈）。留意「微信」红点，妥善回复家长群与工作群消息，守住师德红线！',
    tip: '提示：排座位支持拖拽互换，也支持先后点击两人互换。',
    posClass: 'bottom-24 right-[394px] xl:right-[438px]',
  },
  {
    title: '职称晋升、成家与桃李满天下',
    badge: '第 4 / 4 步',
    desc: '在「晋升」查看五级职称阶梯与跨校/转轨机会；在「财务」查看透明工资条、升级住房、维系伴侣与父母健康。每一届学生毕业都会收录进《桃李录》，陪你写完一生师途。',
    tip: '提示：点击右上角「设置」随时可重播本引导。',
    posClass: 'top-24 right-[394px] xl:right-[438px]',
  },
];

export const GuidedTour: React.FC<GuidedTourProps> = ({
  completed,
  step,
  onAdvance,
  onFinish,
}) => {
  if (completed) return null;
  const clamped = Math.max(0, Math.min(TOUR_STEPS.length - 1, step));
  const current = TOUR_STEPS[clamped]!;
  const isLast = clamped >= TOUR_STEPS.length - 1;

  return (
    <div
      className={`fixed z-40 w-[330px] max-w-[calc(100vw-2rem)] ${current.posClass} animate-fade-in-up`}
      role="region"
      aria-label="新教师引导"
    >
      <div className="paper-surface rounded-2xl border-2 border-[#1E4D3B] p-4 shadow-xl">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF0C7] px-2.5 py-0.5 text-[11px] font-bold text-[#8A5A00]">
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

        <h3 className="font-serif-title mt-2.5 text-base font-bold text-[#1E4D3B]">
          {current.title}
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed text-[#2B2620]">{current.desc}</p>
        <p className="mt-2 rounded-lg bg-[#F1E8D8]/80 px-2.5 py-1.5 text-[11px] text-[#6E6254]">
          {current.tip}
        </p>

        <div className="mt-3 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {TOUR_STEPS.map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all ${
                  idx === clamped ? 'w-5 bg-[#1E4D3B]' : 'w-1.5 bg-[#DFD1B8]'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => (isLast ? onFinish() : onAdvance(clamped + 1))}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#1E4D3B] px-3.5 py-1.5 text-xs font-semibold text-[#FAF6EE] transition hover:bg-[#2B674F]"
          >
            {isLast ? '开始执教' : '下一步'}
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
