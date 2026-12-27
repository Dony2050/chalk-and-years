import React, { useState } from 'react';
import {
  Play,
  FolderOpen,
  Award,
  Sparkles,
  BookOpen,
  X,
  Lock,
  ArrowRight,
  GraduationCap,
} from 'lucide-react';
import type { GameMode, LegacyMeta, SaveSlotMeta } from '@/engine/types';
import { CONTENT_COUNTS, ENDINGS, ORIGINS } from '@/data';
import { MODE_LABELS, formatDateTime } from '@/ui/shared/formatters';

interface TitleScreenProps {
  hasAutoSave: boolean;
  saveSlots: SaveSlotMeta[];
  legacyMeta: LegacyMeta;
  onStartMode: (mode: GameMode) => void;
  onContinue: () => void;
  onOpenSaveModal: () => void;
}

const MODE_ORDER: GameMode[] = ['condensed_12y', 'standard_38y', 'sandbox'];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasAutoSave,
  saveSlots,
  legacyMeta,
  onStartMode,
  onContinue,
  onOpenSaveModal,
}) => {
  const [selectedMode, setSelectedMode] = useState<GameMode>('condensed_12y');
  const [legacyOpen, setLegacyOpen] = useState(false);

  const autoSlot = saveSlots.find((s) => s.slotId === 'auto');

  const storyletCount = CONTENT_COUNTS.storylets;
  const wechatCount = CONTENT_COUNTS.wechatScripts;
  const objectCount = CONTENT_COUNTS.smartObjects;
  const cardCount = CONTENT_COUNTS.teachingCards;
  const endingCount = CONTENT_COUNTS.endings;
  const traitCount = CONTENT_COUNTS.traits;

  return (
    <div className="paper-desk relative flex h-[100dvh] w-full flex-col overflow-y-auto overflow-x-hidden safe-pt safe-pb">
      {/* Subtle sunlit diagonal light beams */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="absolute -left-24 -top-24 h-[620px] w-[420px] rotate-[-18deg] opacity-35"
          style={{
            background:
              'linear-gradient(180deg, rgba(255, 240, 196, 0.72) 0%, rgba(255, 248, 224, 0) 100%)',
          }}
        />
        <div
          className="absolute -right-20 top-12 h-[540px] w-[360px] rotate-[16deg] opacity-25"
          style={{
            background:
              'linear-gradient(180deg, rgba(203, 231, 245, 0.7) 0%, rgba(255, 253, 248, 0) 100%)',
          }}
        />
      </div>

      {/* Top minimal ribbon */}
      <header className="relative z-10 flex min-h-[50px] shrink-0 items-center justify-between gap-2 px-3.5 py-2 sm:h-[54px] sm:px-6 sm:py-0">
        <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-[#6E6254] sm:gap-2 sm:text-xs">
          <GraduationCap className="h-4 w-4 shrink-0 text-[#1E4D3B]" />
          <span className="font-serif-title truncate tracking-wider text-[#1E4D3B]">
            <span className="sm:hidden">师途人生</span>
            <span className="hidden sm:inline">CHALK &amp; YEARS · A TEACHER&apos;S LIFE</span>
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setLegacyOpen(true)}
            className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-[#C28A52] bg-[#FFFDF8]/90 px-2.5 py-1.5 text-[11px] font-bold text-[#8C5E32] shadow-xs transition hover:bg-[#FDF0C7] sm:min-h-0 sm:gap-1.5 sm:px-3.5 sm:text-xs"
          >
            <Award className="h-3.5 w-3.5 shrink-0 text-[#D64545]" />
            <span>师道传承馆</span>
            <span className="rounded-full bg-[#FDF0C7] px-1.5 py-0.2 text-[10px] text-[#7A5000] tabular-nums">
              {legacyMeta.unlockedEndingIds.length}/{endingCount}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSaveModal}
            className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-[#DFD1B8] bg-[#FFFDF8]/90 px-2.5 py-1.5 text-[11px] font-bold text-[#5C4E3E] shadow-xs transition hover:bg-[#F1E8D8] sm:min-h-0 sm:gap-1.5 sm:px-3.5 sm:text-xs"
          >
            <FolderOpen className="h-3.5 w-3.5 shrink-0" />
            <span>读档 / 导入</span>
          </button>
        </div>
      </header>

      {/* Main split showcase */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-start px-3.5 pb-6 pt-1 sm:px-6 sm:pt-2 lg:min-h-0 lg:items-center lg:pt-0">
        <div className="grid w-full min-w-0 grid-cols-1 items-center gap-4 sm:gap-7 lg:grid-cols-[1.08fr_0.92fr]">
          {/* Left: Chalkboard Hero Artwork */}
          <div className="chalkboard-panel relative min-w-0 overflow-hidden rounded-2xl p-4 text-[#FAF6EE] sm:p-7 lg:p-9">
            {/* Decorative chalk doodles */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-5 top-4 hidden font-chalk text-right text-[13px] leading-relaxed text-[#E4EDE7]/25 select-none sm:block"
            >
              <div>y = f(x) + 耐心</div>
              <div>桃李不言 · 下自成蹊</div>
              <div>随风潜入夜</div>
            </div>

            <div className="relative z-10">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <span className="stamp-badge inline-flex rotate-[-4deg] items-center rounded border-2 border-[#E86D6D] bg-[#D64545]/18 px-2 py-0.5 text-[11px] font-black tracking-widest text-[#FFCBCB] sm:px-2.5 sm:text-xs">
                  师途纪事
                </span>
                <span className="text-[11px] font-medium tracking-wider text-[#CFE0D6] sm:text-xs">
                  2.5D 活体校园 × 全生涯人生模拟
                </span>
              </div>

              <h1 className="font-serif-title mt-3 text-3xl font-black leading-[1.16] tracking-[0.06em] text-[#FFFDF8] drop-shadow-sm sm:mt-4 sm:text-5xl lg:text-[58px] lg:leading-[1.12]">
                三尺讲台
                <span className="block text-[#F5C451]">师途人生</span>
              </h1>

              <p className="font-chalk mt-3 max-w-lg text-[13.5px] leading-[1.7] text-[#E6F0EA] sm:mt-4 sm:text-[16px] sm:leading-[1.85]">
                从初登讲台的那声上课铃，到最后一届毕业生笑着挥手。批改作业、安抚焦虑、应对家长群、冲刺职称，写下属于你的教育时代。
              </p>

              {/* Chalk tray ledge */}
              <div className="mt-4 flex flex-wrap gap-1.5 sm:mt-6 sm:gap-2">
                {[
                  `${storyletCount}+ 叙事事件`,
                  `${wechatCount}+ 微信脚本`,
                  `${objectCount}+ 布置物件`,
                  `${cardCount}+ 教学策略卡`,
                  `${traitCount}+ 教师特质`,
                  `${endingCount} 种结局`,
                ].map((label) => (
                  <span
                    key={label}
                    className="rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-[10.5px] font-medium text-[#FAF6EE] sm:px-2.5 sm:py-1 sm:text-[11px]"
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>

            {/* Subtle chalk sticks visual */}
            <div
              aria-hidden="true"
              className="pointer-events-none mt-4 flex items-center gap-2 border-t border-[#8C5E32]/60 pt-2.5 opacity-80 sm:mt-6 sm:pt-3"
            >
              <span className="h-1.5 w-8 rounded-full bg-[#FFFDF8]" />
              <span className="h-1.5 w-6 rounded-full bg-[#F5C451]" />
              <span className="h-1.5 w-5 rounded-full bg-[#FDA4AF]" />
              <span className="ml-auto text-[10px] tracking-widest text-[#CFE0D6]/70">
                100% 本地存档 · 纯净无广告
              </span>
            </div>
          </div>

          {/* Right: Mode cards & CTAs */}
          <div className="flex min-w-0 flex-col gap-3 sm:gap-3.5">
            {hasAutoSave && autoSlot && (
              <button
                type="button"
                onClick={onContinue}
                className="paper-surface group flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 border-[#1E4D3B] px-4 py-3 text-left shadow-sm transition hover:bg-[#F2F8F4] active:scale-[0.99] sm:px-5 sm:py-3.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="shrink-0 rounded bg-[#1E4D3B] px-2 py-0.5 text-[10px] font-bold text-[#FAF6EE]">
                      继续上次生涯
                    </span>
                    <span className="min-w-0 truncate text-sm font-bold text-[#1E4D3B]">
                      {autoSlot.playerName} · {autoSlot.year}年（{autoSlot.age}岁）
                    </span>
                  </div>
                  <div className="mt-1 truncate text-xs text-[#6E6254]">
                    {autoSlot.schoolName} · {autoSlot.titleLabel} ·{' '}
                    {formatDateTime(autoSlot.savedAt)}
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 shrink-0 text-[#1E4D3B] transition group-hover:translate-x-1" />
              </button>
            )}

            <div className="soft-card min-w-0 rounded-2xl p-3.5 space-y-2.5 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <h2 className="font-serif-title flex items-center gap-1.5 text-sm font-bold text-[#1E4D3B]">
                  <BookOpen className="h-4 w-4 shrink-0 text-[#C28A52]" />
                  开启新一段师途
                </h2>
                <span className="text-[11px] text-[#8C5E32]">
                  {ORIGINS.length} 种出身 · 传承点 {legacyMeta.totalPoints}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 md:grid-cols-3 lg:grid-cols-1">
                {MODE_ORDER.map((m) => {
                  const info = MODE_LABELS[m];
                  const active = selectedMode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSelectedMode(m)}
                      className={`w-full min-w-0 cursor-pointer rounded-xl border px-3.5 py-2.5 text-left transition ${
                        active
                          ? 'border-[#1E4D3B] bg-[#E3F0E9]/85 ring-2 ring-[#1E4D3B]/15'
                          : 'border-[#DFD1B8] bg-[#FAF6EE] hover:border-[#C28A52] hover:bg-[#FFFDF8]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#2B2620]">{info.label}</span>
                        <span
                          className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-bold ${
                            m === 'condensed_12y'
                              ? 'bg-[#F5C451] text-[#3E2C06]'
                              : m === 'standard_38y'
                                ? 'bg-[#1E4D3B] text-[#FAF6EE]'
                                : 'bg-[#E6ECF2] text-[#355070]'
                          }`}
                        >
                          {info.tag}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-snug text-[#6E6254]">{info.desc}</p>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onStartMode(selectedMode)}
                className="mt-2 flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1E4D3B] py-3 text-sm font-bold text-[#FAF6EE] shadow-md transition hover:bg-[#2B674F] active:scale-[0.99]"
              >
                <Play className="h-4 w-4 fill-current" />
                登记入职 · 创建角色
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Legacy Hall Modal */}
      {legacyOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2620]/50 p-2.5 backdrop-blur-[2px] sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="师道传承馆"
        >
          <div className="paper-surface animate-fade-in-up flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border-2 border-[#C28A52] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#DFD1B8] px-4 py-3 sm:px-6 sm:py-4">
              <div className="min-w-0">
                <h2 className="font-serif-title flex items-center gap-2 text-lg font-bold text-[#1E4D3B] sm:text-xl">
                  <Sparkles className="h-5 w-5 shrink-0 text-[#D49B1A]" />
                  师道传承馆
                </h2>
                <p className="mt-0.5 text-[11px] text-[#6E6254] sm:text-xs">
                  跨周目累计传承点 <strong className="text-[#B4690E]">{legacyMeta.totalPoints}</strong> ·
                  完成生涯 <strong>{legacyMeta.runsCompleted}</strong> 次 ·
                  累计培育桃李 <strong>{legacyMeta.totalStudentsTaughtAllRuns}</strong> 人
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLegacyOpen(false)}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#6E6254] hover:bg-[#F1E8D8]"
                aria-label="关闭传承馆"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3.5 sm:px-6 sm:py-4">
              <div className="mb-2 text-xs font-bold text-[#8C5E32]">
                已收集结局（{legacyMeta.unlockedEndingIds.length} / {ENDINGS.length}）
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {ENDINGS.map((end) => {
                  const unlocked = legacyMeta.unlockedEndingIds.includes(end.id);
                  return (
                    <div
                      key={end.id}
                      className={`rounded-xl border p-3 text-xs ${
                        unlocked
                          ? 'border-[#C28A52] bg-[#FFFDF8]'
                          : 'border-[#DFD1B8] bg-[#F1E8D8]/60 opacity-65'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold text-[#1E4D3B]">
                          {unlocked ? end.title : '未解锁结局'}
                        </span>
                        {!unlocked && <Lock className="h-3.5 w-3.5 text-[#8C7B65]" />}
                      </div>
                      <p className="mt-1 text-[10.5px] leading-snug text-[#6E6254]">
                        {unlocked ? end.subtitle : end.category === 'hidden' ? '特殊条件触发' : end.subtitle}
                      </p>
                      <div className="mt-1.5 text-[10px] font-semibold text-[#8A5A00]">
                        传承点 +{end.legacyPoints}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
