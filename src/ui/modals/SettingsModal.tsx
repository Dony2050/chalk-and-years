import React from 'react';
import { X, Volume2, VolumeX, Compass, Home, Award } from 'lucide-react';

interface SettingsModalProps {
  open: boolean;
  inGame: boolean;
  bgmVolume: number;
  sfxVolume: number;
  muted: boolean;
  autoManageDefault: boolean;
  onClose: () => void;
  onBgmVolumeChange: (v: number) => void;
  onSfxVolumeChange: (v: number) => void;
  onToggleMute: () => void;
  onAutoManageDefaultChange: (v: boolean) => void;
  onReplayTutorial: () => void;
  onEarlyRetire: () => void;
  onReturnToTitle: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  inGame,
  bgmVolume,
  sfxVolume,
  muted,
  autoManageDefault,
  onClose,
  onBgmVolumeChange,
  onSfxVolumeChange,
  onToggleMute,
  onAutoManageDefaultChange,
  onReplayTutorial,
  onEarlyRetire,
  onReturnToTitle,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2620]/45 p-2.5 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="设置"
    >
      <div className="paper-surface animate-fade-in-up flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border-2 border-[#C28A52] shadow-2xl">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#DFD1B8] px-4 py-3 sm:px-6 sm:py-4">
          <h2 className="font-serif-title text-lg font-bold text-[#1E4D3B] sm:text-xl">讲台设置</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#6E6254] transition hover:bg-[#F1E8D8]"
            aria-label="关闭设置"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:space-y-5 sm:px-6 sm:py-5">
          {/* Audio section */}
          <div className="soft-card space-y-3.5 rounded-xl p-3.5 sm:p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#2B2620]">校园原声音频</span>
              <button
                type="button"
                onClick={onToggleMute}
                className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition sm:min-h-0 ${
                  muted
                    ? 'border-[#E7B5B0] bg-[#FCE8E6] text-[#B52B2B]'
                    : 'border-[#B8D8C6] bg-[#E5F4EE] text-[#1E4D3B]'
                }`}
              >
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                {muted ? '已静音' : '开启中'}
              </button>
            </div>

            <label className="block">
              <div className="mb-1 flex justify-between text-xs text-[#6E6254]">
                <span>背景音乐（BGM）</span>
                <span className="tabular-nums">{Math.round(bgmVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={bgmVolume}
                onChange={(e) => onBgmVolumeChange(parseFloat(e.target.value))}
                className="w-full accent-[#1E4D3B]"
              />
            </label>

            <label className="block">
              <div className="mb-1 flex justify-between text-xs text-[#6E6254]">
                <span>交互音效（SFX）</span>
                <span className="tabular-nums">{Math.round(sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={sfxVolume}
                onChange={(e) => onSfxVolumeChange(parseFloat(e.target.value))}
                className="w-full accent-[#1E4D3B]"
              />
            </label>
          </div>

          {/* Gameplay preferences */}
          <label className="soft-card flex cursor-pointer items-center justify-between gap-3 rounded-xl p-3.5 sm:p-4">
            <div>
              <div className="text-sm font-bold text-[#2B2620]">默认启用智能托管</div>
              <div className="text-xs text-[#6E6254]">开局自动填充日程并轻度托管课堂</div>
            </div>
            <input
              type="checkbox"
              checked={autoManageDefault}
              onChange={(e) => onAutoManageDefaultChange(e.target.checked)}
              className="h-4 w-4 accent-[#1E4D3B]"
            />
          </label>

          {/* Actions */}
          {inGame && (
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => {
                  onReplayTutorial();
                  onClose();
                }}
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#C28A52] bg-[#FFFDF8] px-4 py-2.5 text-sm font-semibold text-[#8C5E32] transition hover:bg-[#FDF0C7]/60 sm:min-h-0"
              >
                <Compass className="h-4 w-4" />
                重播新教师引导
              </button>

              <button
                type="button"
                onClick={() => {
                  onEarlyRetire();
                  onClose();
                }}
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E7B5B0] bg-[#FCE8E6]/70 px-4 py-2.5 text-sm font-semibold text-[#B52B2B] transition hover:bg-[#FCE8E6] sm:min-h-0"
              >
                <Award className="h-4 w-4" />
                光荣提前退休（结算当前师途）
              </button>

              <button
                type="button"
                onClick={() => {
                  onReturnToTitle();
                  onClose();
                }}
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#DFD1B8] bg-[#F1E8D8] px-4 py-2.5 text-sm font-semibold text-[#5C4E3E] transition hover:bg-[#E7DAC3] sm:min-h-0"
              >
                <Home className="h-4 w-4" />
                返回标题页
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
