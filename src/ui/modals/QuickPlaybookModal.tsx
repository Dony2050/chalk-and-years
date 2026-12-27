import React, { useEffect } from 'react';
import {
  Award,
  BookOpen,
  CalendarClock,
  GraduationCap,
  MessageCircle,
  Play,
  Sparkles,
  X,
} from 'lucide-react';

interface QuickPlaybookModalProps {
  open: boolean;
  onClose: () => void;
  onRestartTour: () => void;
}

const CARDS = [
  {
    num: '01',
    title: '排班规划',
    badge: '自由可控 · 本期限定',
    icon: <CalendarClock className="h-5 w-5 text-[#1E4D3B]" />,
    accent: 'border-[#1E4D3B]/35 bg-[#F2F8F4]',
    badgeCls: 'bg-[#1E4D3B] text-[#FAF6EE]',
    points: [
      '每期精力点（AP）默认自由分配，想教研、提分还是护嗓全由你决定。',
      '置顶金色卡片是「本期专属」动态任务，如摸底家访、备战公开课对决。',
      '不想细调？一键点击「提分冲刺 / 教研晋升 / 护嗓回血 / 均衡推荐」4 套预设。',
    ],
  },
  {
    num: '02',
    title: '实时课堂',
    badge: '即时互动 · 智能推荐',
    icon: <Sparkles className="h-5 w-5 text-[#8A5A00]" />,
    accent: 'border-[#C99415]/45 bg-[#FFF9E8]',
    badgeCls: 'bg-[#F5C451] text-[#4E3808]',
    points: [
      '开课后直接点击教室里冒 💤 / ❓ / 📱 / 💬 的学生，立刻唤醒点拨并飘绿字。',
      '右侧自动切换「实时课堂指挥台」，列出异常学生支持一键干预。',
      '底部 5 张双行战术卡标明消耗与效果，遇到分心或卡壳还会金色脉冲推荐！',
    ],
  },
  {
    num: '03',
    title: '微信与事件',
    badge: '家校博弈 · 公开课对决',
    icon: <MessageCircle className="h-5 w-5 text-[#B52B2B]" />,
    accent: 'border-[#D64545]/30 bg-[#FFF5F4]',
    badgeCls: 'bg-[#D64545] text-[#FAF6EE]',
    points: [
      '留意右侧「微信」红点，妥善回复家长群与工作群，守住师德红线拒绝违规补课。',
      '突发事件、期中期末成绩单与时代变迁会直接影响班级氛围与个人声望。',
      '遇到「公开课 / 家长会 / 答辩」时，使用教学策略卡牌对决赢取高额奖项。',
    ],
  },
  {
    num: '04',
    title: '晋升转岗与桃李',
    badge: '五级职称 · 百年树人',
    icon: <GraduationCap className="h-5 w-5 text-[#6E4900]" />,
    accent: 'border-[#C28A52]/45 bg-[#FAF3E6]',
    badgeCls: 'bg-[#8C5E32] text-[#FAF6EE]',
    points: [
      '攒足年限、教研论文与教学口碑，冲击三级 → 二级 → 一级 → 高级 → 正高。',
      '可走名师、班主任校长（解锁治校面板）、教研员、局机关、高校或创作者路线。',
      '每届毕业生都会写入《桃李录》，陪你写完 12 / 38 年温暖而真实的师途人生。',
    ],
  },
];

export const QuickPlaybookModal: React.FC<QuickPlaybookModalProps> = ({
  open,
  onClose,
  onRestartTour,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2620]/45 p-2.5 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="一页上手图解手册"
      onClick={onClose}
    >
      <div
        className="paper-surface animate-fade-in-up flex max-h-[92dvh] w-full max-w-[780px] flex-col overflow-hidden rounded-2xl border-2 border-[#C28A52] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-2.5 border-b border-[#DFD1B8] bg-[#FAF6EE] px-3.5 py-3 sm:gap-3 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1E4D3B] text-[#FAF6EE] shadow-xs sm:h-10 sm:w-10">
              <BookOpen className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif-title text-base font-bold text-[#1E4D3B] sm:text-lg">
                《三尺讲台》一页上手手册
              </h2>
              <p className="mt-0.5 text-[11px] text-[#6E6254] sm:text-xs">
                排班 → 课堂互动 → 微信与事件 → 晋升转岗与桃李，四步看懂完整师途节奏
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#7A6D5E] transition hover:bg-[#F1E8D8] hover:text-[#2B2620]"
            aria-label="关闭手册"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 4 Illustrated Cards */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-2.5 overflow-y-auto p-3.5 sm:grid-cols-2 sm:gap-3 sm:p-5">
          {CARDS.map((card) => (
            <div
              key={card.num}
              className={`flex flex-col rounded-xl border p-3 shadow-xs sm:p-3.5 ${card.accent}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DFD1B8] bg-[#FFFDF8] shadow-xs">
                    {card.icon}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-black text-[#8C7B65] tabular-nums">
                        {card.num}
                      </span>
                      <h3 className="font-serif-title text-sm font-bold text-[#2B2620]">
                        {card.title}
                      </h3>
                    </div>
                  </div>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${card.badgeCls}`}>
                  {card.badge}
                </span>
              </div>

              <ul className="mt-2.5 space-y-1.5 text-[11.5px] leading-relaxed text-[#3B332A]">
                {card.points.map((pt, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C28A52]" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Footer CTA */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#DFD1B8] bg-[#FAF6EE] px-3.5 py-3 sm:px-5 sm:py-3.5">
          <div className="flex items-center gap-1.5 text-[11px] text-[#6E6254]">
            <Award className="h-3.5 w-3.5 shrink-0 text-[#C28A52]" />
            <span>小技巧：轻点教室家具可查看互动收益，右上角「托管」可半自动省心推进。</span>
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <button
              type="button"
              onClick={onRestartTour}
              className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#1E4D3B] px-3 py-2 text-xs font-bold text-[#FAF6EE] shadow-xs transition hover:bg-[#2B674F] sm:min-h-0 sm:flex-none sm:px-4"
            >
              <Play className="h-3.5 w-3.5 shrink-0 fill-current" />
              重新启动手把手交互引导
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] shrink-0 cursor-pointer rounded-xl border border-[#DFD1B8] bg-[#FFFDF8] px-3.5 py-2 text-xs font-bold text-[#5C4E3E] transition hover:bg-[#F1E8D8] sm:min-h-0"
            >
              返回校园
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
