import React from 'react';
import { Award, Download, ImageDown, RotateCcw, Sparkles, GraduationCap } from 'lucide-react';
import type { EndingSummary } from '@/engine/types';
import { TITLE_LABELS, TRACK_LABELS, formatMoney } from '@/ui/shared/formatters';

interface EndingMemoirModalProps {
  summary: EndingSummary | null;
  playerName: string;
  schoolName: string;
  onExportJson: () => string | null;
  onNewRun: () => void;
  onContinueSandbox?: () => void;
}

const GRADE_STYLE: Record<EndingSummary['grade'], { bg: string; color: string; border: string }> = {
  'S+': { bg: '#FCE8E6', color: '#B52B2B', border: '#D64545' },
  S: { bg: '#FDF0C7', color: '#8A5A00', border: '#C99415' },
  A: { bg: '#E5F4EE', color: '#1E4D3B', border: '#2B674F' },
  B: { bg: '#E6ECF2', color: '#355070', border: '#54739A' },
  C: { bg: '#F1E8D8', color: '#6E6254', border: '#B7A489' },
};

function downloadShareCardPng(summary: EndingSummary, playerName: string, schoolName: string): void {
  const width = 960;
  const height = 600;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background paper
  ctx.fillStyle = '#FAF6EE';
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative horizontal lines
  ctx.strokeStyle = 'rgba(194, 138, 82, 0.14)';
  ctx.lineWidth = 1;
  for (let y = 36; y < height; y += 28) {
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(width - 28, y);
    ctx.stroke();
  }

  // Outer double border
  ctx.strokeStyle = '#1E4D3B';
  ctx.lineWidth = 8;
  ctx.strokeRect(20, 20, width - 40, height - 40);
  ctx.strokeStyle = '#C28A52';
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 32, width - 64, height - 64);

  // Header
  ctx.fillStyle = '#1E4D3B';
  ctx.font = 'bold 20px "Songti SC", "STSong", serif';
  ctx.fillText('《三尺讲台：师途人生》 · 纪念证书', 60, 82);

  ctx.fillStyle = '#8C5E32';
  ctx.font = 'bold 40px "Songti SC", "STSong", serif';
  ctx.fillText(summary.ending.title, 60, 146);

  ctx.fillStyle = '#5C4E3E';
  ctx.font = '18px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(`${playerName} 老师 · 执教 ${summary.teachingYears} 年 · ${schoolName}`, 60, 184);
  ctx.fillText(
    `${TITLE_LABELS[summary.titleRank]} · ${TRACK_LABELS[summary.track]} · ${summary.roleTitle}`,
    60,
    214,
  );

  // Grade seal circle
  ctx.save();
  ctx.translate(820, 132);
  ctx.rotate(-0.14);
  ctx.strokeStyle = '#D64545';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(214, 69, 69, 0.08)';
  ctx.fill();
  ctx.fillStyle = '#D64545';
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px "PingFang SC", sans-serif';
  ctx.fillText('师途评定', 0, -24);
  ctx.font = 'bold 44px "Georgia", serif';
  ctx.fillText(summary.grade, 0, 18);
  ctx.font = 'bold 14px "PingFang SC", sans-serif';
  ctx.fillText(`${summary.finalScore} 分`, 0, 42);
  ctx.restore();

  // Epitaph box
  ctx.fillStyle = '#FFFDF8';
  ctx.fillRect(60, 244, width - 120, 88);
  ctx.strokeStyle = '#DFD1B8';
  ctx.lineWidth = 2;
  ctx.strokeRect(60, 244, width - 120, 88);
  ctx.fillStyle = '#2B2620';
  ctx.font = 'italic 18px "Kaiti SC", "STKaiti", serif';
  ctx.fillText(`“${summary.ending.epitaph.slice(0, 42)}”`, 82, 286);
  if (summary.ending.epitaph.length > 42) {
    ctx.fillText(summary.ending.epitaph.slice(42, 86), 82, 314);
  }

  // Stats grid
  const stats = [
    ['累计授课', `${summary.totalLessons} 节`],
    ['培育桃李', `${summary.totalStudents} 人`],
    ['重点录取', `${summary.eliteAdmits} 人`],
    ['教研论文', `${summary.papers} 篇`],
    ['荣誉表彰', `${summary.awards} 项`],
    ['传承点数', `+${summary.legacyPointsEarned}`],
  ];
  stats.forEach(([label, val], idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = 60 + col * 288;
    const y = 368 + row * 82;
    ctx.fillStyle = '#F1E8D8';
    ctx.fillRect(x, y, 264, 66);
    ctx.fillStyle = '#6E6254';
    ctx.font = '14px "PingFang SC", sans-serif';
    ctx.fillText(label ?? '', x + 18, y + 26);
    ctx.fillStyle = '#1E4D3B';
    ctx.font = 'bold 24px "PingFang SC", sans-serif';
    ctx.fillText(val ?? '', x + 18, y + 54);
  });

  // Footer
  ctx.fillStyle = '#8C5E32';
  ctx.font = '14px "PingFang SC", sans-serif';
  ctx.fillText(
    `最终声望 ${Math.round(summary.reputation)} · 师德 ${Math.round(summary.ethics)} · 终年 ${summary.finalYear} 年（${summary.finalAge}岁）`,
    60,
    552,
  );

  const link = document.createElement('a');
  link.download = `师途回忆录-${playerName}-${summary.finalYear}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export const EndingMemoirModal: React.FC<EndingMemoirModalProps> = ({
  summary,
  playerName,
  schoolName,
  onExportJson,
  onNewRun,
  onContinueSandbox,
}) => {
  if (!summary) return null;

  const gradeStyle = GRADE_STYLE[summary.grade];

  const handleExportJson = () => {
    const json = onExportJson();
    if (!json) return;
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `师途回忆录-${playerName}-${summary.finalYear}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2620]/60 p-2.5 backdrop-blur-[3px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="师途回忆录"
    >
      <div className="paper-surface animate-fade-in-up flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border-[3px] border-[#1E4D3B] shadow-2xl">
        {/* Certificate header */}
        <div className="relative flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-t-[13px] border-b-2 border-[#C28A52] bg-gradient-to-r from-[#FAF6EE] via-[#FFFDF8] to-[#F5ECDA] px-4 py-3.5 sm:gap-4 sm:px-7 sm:py-5">
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#1E4D3B] px-3 py-0.5 text-[11px] font-semibold text-[#FAF6EE] sm:text-xs">
              <Award className="h-3.5 w-3.5 text-[#F5C451]" />
              师途回忆录 · 荣休纪念册
            </div>
            <h1 className="font-serif-title mt-2 text-2xl font-bold text-[#1E4D3B] sm:text-3xl">
              {summary.ending.title}
            </h1>
            <p className="mt-1 text-xs text-[#6E6254] sm:text-sm">
              {summary.ending.subtitle} · {playerName}（{summary.finalYear}年，{summary.finalAge}岁）
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#5C4E3E] sm:gap-2 sm:text-xs">
              <span className="rounded border border-[#DFD1B8] bg-[#FFFDF8] px-2 py-0.5">
                {schoolName}
              </span>
              <span className="rounded border border-[#DFD1B8] bg-[#FFFDF8] px-2 py-0.5">
                {TITLE_LABELS[summary.titleRank]}
              </span>
              <span className="rounded border border-[#DFD1B8] bg-[#FFFDF8] px-2 py-0.5">
                {TRACK_LABELS[summary.track]} · {summary.roleTitle}
              </span>
            </div>
          </div>

          <div
            className="flex h-20 w-20 shrink-0 rotate-[-8deg] flex-col items-center justify-center rounded-full border-[3px] shadow-sm sm:h-24 sm:w-24"
            style={{
              backgroundColor: gradeStyle.bg,
              color: gradeStyle.color,
              borderColor: gradeStyle.border,
            }}
          >
            <span className="text-[10px] font-bold sm:text-[11px]">生涯评级</span>
            <span className="font-serif-title text-2xl font-black leading-none sm:text-3xl">{summary.grade}</span>
            <span className="mt-0.5 text-[10px] font-bold tabular-nums sm:text-[11px]">{summary.finalScore}分</span>
          </div>
        </div>

        {/* Scrollable memoir body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-4 py-3.5 sm:space-y-5 sm:px-7 sm:py-5">
          <blockquote className="rounded-xl border border-[#DFD1B8] bg-[#FFFDF8] px-4 py-3 text-center font-chalk text-[14px] leading-relaxed text-[#2B2620] sm:px-5 sm:py-3.5 sm:text-[16px]">
            “{summary.ending.epitaph}”
          </blockquote>

          {/* Career stats grid */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
            {[
              { label: '执教年限', val: `${summary.teachingYears} 年` },
              { label: '累计授课', val: `${summary.totalLessons} 节` },
              { label: '培育桃李', val: `${summary.totalStudents} 人` },
              { label: '重点录取', val: `${summary.eliteAdmits} 人` },
              { label: '教研论文', val: `${summary.papers} 篇` },
              { label: '荣誉奖项', val: `${summary.awards} 项` },
              { label: '课题项目', val: `${summary.projects} 项` },
              { label: '终生声望', val: `${Math.round(summary.reputation)}` },
              { label: '师德口碑', val: `${Math.round(summary.ethics)}` },
              { label: '家庭积蓄', val: formatMoney(summary.money) },
            ].map((item) => (
              <div key={item.label} className="soft-card min-w-0 rounded-xl px-3 py-2 sm:px-3.5 sm:py-2.5">
                <div className="text-[10.5px] text-[#6E6254] sm:text-[11px]">{item.label}</div>
                <div className="mt-0.5 truncate text-sm font-bold text-[#1E4D3B] tabular-nums sm:text-base">
                  {item.val}
                </div>
              </div>
            ))}

            <div className="col-span-2 flex items-center justify-between gap-2 rounded-xl border border-[#E8CE82] bg-[#FDF0C7]/70 px-3.5 py-2.5 sm:px-4">
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-xs font-bold text-[#8A5A00]">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  本局获得传承点
                </div>
                <div className="text-[10.5px] text-[#6E6254] sm:text-[11px]">可用于解锁教育世家、海归硕士与教坛信物</div>
              </div>
              <span className="shrink-0 font-serif-title text-2xl font-black text-[#B4690E] tabular-nums">
                +{summary.legacyPointsEarned}
              </span>
            </div>
          </div>

          {/* Two columns: Timeline + Top Alumni */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="soft-card rounded-xl p-4">
              <h3 className="font-serif-title mb-3 text-sm font-bold text-[#1E4D3B]">
                生涯大事记
              </h3>
              <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                {summary.timeline.length === 0 ? (
                  <p className="text-xs text-[#6E6254]">三尺讲台，平淡亦见真章。</p>
                ) : (
                  summary.timeline.map((m, i) => (
                    <div key={`${m.year}-${i}`} className="flex gap-2.5 border-l-2 border-[#C28A52] pl-3 text-xs">
                      <span className="shrink-0 font-bold text-[#8C5E32] tabular-nums">
                        {m.year}
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-[#2B2620]">
                          {m.icon} {m.title}
                        </div>
                        <div className="text-[11px] text-[#6E6254]">{m.detail}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="soft-card rounded-xl p-4">
              <h3 className="font-serif-title mb-3 flex items-center gap-1.5 text-sm font-bold text-[#1E4D3B]">
                <GraduationCap className="h-4 w-4 text-[#D64545]" />
                难忘桃李代表
              </h3>
              <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                {summary.topAlumni.length === 0 ? (
                  <p className="text-xs text-[#6E6254]">桃李不言，下自成蹊。</p>
                ) : (
                  summary.topAlumni.map((a, i) => (
                    <div
                      key={`${a.name}-${i}`}
                      className="rounded-lg border border-[#DFD1B8] bg-[#FAF6EE] px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#2B2620]">{a.name}</span>
                        <span className="rounded bg-[#E3F0E9] px-2 py-0.5 text-[11px] font-semibold text-[#1E4D3B]">
                          {a.destination}
                        </span>
                      </div>
                      {a.careerUpdate && (
                        <p className="mt-1 text-[11px] text-[#6E6254]">{a.careerUpdate}</p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex shrink-0 flex-col items-stretch justify-between gap-2 rounded-b-[13px] border-t border-[#DFD1B8] bg-[#F1E8D8]/75 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3 sm:px-7 sm:py-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadShareCardPng(summary, playerName, schoolName)}
              className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#C28A52] bg-[#FFFDF8] px-3 py-2 text-xs font-semibold text-[#8C5E32] transition hover:bg-[#FDF0C7]/70 sm:min-h-0 sm:flex-none sm:px-4"
            >
              <ImageDown className="h-4 w-4 shrink-0" />
              下载纪念卡片 (PNG)
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#DFD1B8] bg-[#FFFDF8] px-3 py-2 text-xs font-semibold text-[#5C4E3E] transition hover:bg-[#FAF6EE] sm:min-h-0 sm:flex-none sm:px-4"
            >
              <Download className="h-4 w-4 shrink-0" />
              导出存档 JSON
            </button>
          </div>

          <div className="flex items-center gap-2">
            {onContinueSandbox && (
              <button
                type="button"
                onClick={onContinueSandbox}
                className="min-h-[42px] flex-1 cursor-pointer rounded-xl border border-[#1E4D3B]/40 bg-[#E3F0E9] px-3 py-2 text-xs font-semibold text-[#1E4D3B] transition hover:bg-[#D2E7DC] sm:min-h-0 sm:flex-none sm:px-4"
              >
                继续留在校园
              </button>
            )}
            <button
              type="button"
              onClick={onNewRun}
              className="inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#1E4D3B] px-4 py-2 text-sm font-semibold text-[#FAF6EE] shadow-sm transition hover:bg-[#2B674F] active:scale-[0.98] sm:min-h-0 sm:flex-none sm:px-5"
            >
              <RotateCcw className="h-4 w-4" />
              开启下一段师途
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
