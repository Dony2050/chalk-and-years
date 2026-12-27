import React from 'react';
import {
  Pause,
  Play,
  FastForward,
  Sparkles,
  Sun,
  Cloud,
  CloudRain,
  Wind,
  Snowflake,
  Volume2,
  VolumeX,
  Save,
  Settings,
  HelpCircle,
  Wallet,
  Award,
  Bot,
} from 'lucide-react';
import type { WorldState, WeatherType, Motives } from '@/engine/types';
import {
  SEASON_LABELS,
  WEATHER_LABELS,
  TITLE_LABELS,
  formatMoney,
  getCycleShortLabel,
  clampPct,
} from '@/ui/shared/formatters';

interface TopHudBarProps {
  world: WorldState;
  muted: boolean;
  onSetSpeed: (speed: 0 | 1 | 2 | 4) => void;
  onToggleAutoManage: () => void;
  onOpenSave: () => void;
  onOpenSettings: () => void;
  onOpenPlaybook: () => void;
  onToggleMute: () => void;
}

const WEATHER_ICON: Record<WeatherType, React.ReactNode> = {
  sunny: <Sun className="h-3.5 w-3.5 text-[#D99100]" />,
  cloudy: <Cloud className="h-3.5 w-3.5 text-[#7A838A]" />,
  rainy: <CloudRain className="h-3.5 w-3.5 text-[#3D7EA6]" />,
  breeze: <Wind className="h-3.5 w-3.5 text-[#3B8B6F]" />,
  snowy: <Snowflake className="h-3.5 w-3.5 text-[#5D95C9]" />,
};

const MOTIVE_ITEMS: Array<{
  key: keyof Motives;
  label: string;
  tip: string;
  barColor: (v: number) => string;
}> = [
  {
    key: 'energy',
    label: '精力',
    tip: '影响授课效率与行动分配，低于15将触发过劳预警',
    barColor: (v) => (v < 25 ? '#D64545' : v < 50 ? '#D99100' : '#1E4D3B'),
  },
  {
    key: 'health',
    label: '嗓音',
    tip: '咽喉健康与体力，板书拆解/高负荷讲课会消耗',
    barColor: (v) => (v < 25 ? '#D64545' : v < 50 ? '#D99100' : '#2D7D5F'),
  },
  {
    key: 'mood',
    label: '心态',
    tip: '影响课堂亲和力与教学灵感，可靠休养与家庭时光恢复',
    barColor: (v) => (v < 25 ? '#D64545' : v < 50 ? '#D99100' : '#C28A52'),
  },
  {
    key: 'stress',
    label: '压力',
    tip: '反向指标：过高易触发职业倦怠，建议锻炼或出游解压',
    barColor: (v) => (v > 78 ? '#D64545' : v > 55 ? '#D99100' : '#5882A6'),
  },
  {
    key: 'social',
    label: '社交',
    tip: '同事与亲友归属感，影响师徒互助与家校信任',
    barColor: (v) => (v < 25 ? '#D64545' : v < 50 ? '#D99100' : '#7D608C'),
  },
];

export const TopHudBar: React.FC<TopHudBarProps> = ({
  world,
  muted,
  onSetSpeed,
  onToggleAutoManage,
  onOpenSave,
  onOpenSettings,
  onOpenPlaybook,
  onToggleMute,
}) => {
  const { clock, player, career, meta } = world;
  const cycleLabel = getCycleShortLabel(clock.termIndex);
  const mobileCycleLabel = cycleLabel.replace(/^[上下]学期·/, '');
  const seasonText = SEASON_LABELS[clock.season] ?? '';
  const weatherText = WEATHER_LABELS[clock.weather] ?? '';

  const cycleNextSpeed = (): 0 | 1 | 2 | 4 => {
    if (meta.speed === 1) return 2;
    if (meta.speed === 2) return 4;
    if (meta.speed === 4) return 0;
    return 1;
  };

  const mobileSpeedBadge =
    meta.speed === 0
      ? { label: '暂停', icon: <Pause className="h-3 w-3 shrink-0" />, active: false }
      : meta.speed === 1
        ? { label: '1x', icon: <Play className="h-3 w-3 shrink-0" />, active: true }
        : meta.speed === 2
          ? { label: '2x', icon: <FastForward className="h-3 w-3 shrink-0" />, active: true }
          : { label: '4x', icon: <Sparkles className="h-3 w-3 shrink-0" />, active: true };

  return (
    <header className="w-full max-w-full shrink-0 overflow-x-hidden border-b border-[#DFD1B8] bg-[#FFFDF8]/95 shadow-[0_1px_6px_rgba(72,54,34,0.06)]">
      {/* Mobile (< lg): Compact Two-Row Native Header */}
      <div className="safe-pt flex w-full min-w-0 flex-col lg:hidden">
        {/* Row 1: Date/Term + Weather | Money + Quick Actions */}
        <div className="flex h-[40px] w-full min-w-0 items-center justify-between gap-1.5 border-b border-[#EFE6D6] px-2">
          <div
            className="flex min-w-0 items-center gap-1 rounded-lg border border-[#DFD1B8] bg-[#FAF6EE] px-2 py-1"
            title={`${clock.year}年 · ${player.age}岁 · ${cycleLabel} · ${seasonText}季${weatherText}`}
          >
            <span className="shrink-0 font-serif-title text-[12px] font-bold text-[#1E4D3B] tabular-nums whitespace-nowrap">
              {clock.year}年
            </span>
            <span className="shrink-0 text-[10px] text-[#8C5E32] tabular-nums whitespace-nowrap">
              ·{player.age}岁
            </span>
            <span className="h-2.5 w-px shrink-0 bg-[#DFD1B8]" />
            <span className="inline-flex shrink-0 items-center">{WEATHER_ICON[clock.weather]}</span>
            <span className="min-w-0 truncate text-[11px] font-semibold text-[#2B2620]">
              <span className="sm:hidden">{mobileCycleLabel}</span>
              <span className="hidden sm:inline">{cycleLabel}</span>
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <span
              className="inline-flex max-w-[84px] items-center gap-0.5 truncate rounded-lg border border-[#DFD1B8] bg-[#FAF6EE] px-1.5 py-1 text-[11px] font-bold text-[#8A5A00] tabular-nums whitespace-nowrap"
              title="个人积蓄"
            >
              <Wallet className="h-3 w-3 shrink-0 text-[#C28A52]" />
              <span className="truncate">{formatMoney(player.money)}</span>
            </span>
            <button
              type="button"
              onClick={onToggleMute}
              className="hidden h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#DFD1B8] bg-[#FFFDF8] text-[#5C4E3E] transition active:bg-[#F1E8D8] sm:inline-flex"
              title={muted ? '取消静音' : '静音'}
              aria-label={muted ? '取消静音' : '静音'}
            >
              {muted ? <VolumeX className="h-3.5 w-3.5 text-[#D64545]" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onOpenPlaybook}
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#DFD1B8] bg-[#FFFDF8] text-[#5C4E3E] transition active:bg-[#F1E8D8]"
              title="一页上手手册"
              aria-label="一页上手手册"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenSave}
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#DFD1B8] bg-[#FFFDF8] text-[#5C4E3E] transition active:bg-[#F1E8D8]"
              title="存档/读档"
              aria-label="存档/读档"
            >
              <Save className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#DFD1B8] bg-[#FFFDF8] text-[#5C4E3E] transition active:bg-[#F1E8D8]"
              title="设置"
              aria-label="设置"
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Row 2: 5 Micro Motives | Cycle Speed + Auto Manage */}
        <div className="flex h-[34px] w-full min-w-0 items-center justify-between gap-1.5 px-2">
          <div className="grid min-w-0 max-w-[360px] flex-1 grid-cols-5 gap-1">
            {MOTIVE_ITEMS.map((item) => {
              const val = Math.round(clampPct(player.motives[item.key]));
              const color = item.barColor(val);
              const warn = item.key === 'stress' ? val > 78 : val < 25;
              return (
                <div
                  key={item.key}
                  className="flex min-w-0 flex-col gap-0.5 rounded px-0.5 py-0.5"
                  title={`${item.label} ${val}/100：${item.tip}`}
                >
                  <div className="flex items-center justify-between gap-0.5 text-[9.5px] leading-none">
                    <span
                      className={`truncate ${
                        warn ? 'font-bold text-[#D64545]' : 'text-[#6E6254]'
                      }`}
                    >
                      {item.label}
                    </span>
                    <span
                      className={`shrink-0 font-bold tabular-nums ${
                        warn ? 'text-[#D64545]' : 'text-[#2B2620]'
                      }`}
                    >
                      {val}
                    </span>
                  </div>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-[#E8DDCB]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${val}%`, backgroundColor: color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => onSetSpeed(cycleNextSpeed())}
              className={`inline-flex h-7 min-w-[46px] shrink-0 cursor-pointer items-center justify-center gap-0.5 rounded-lg border px-1.5 text-[10.5px] font-bold transition whitespace-nowrap ${
                mobileSpeedBadge.active
                  ? 'border-[#1E4D3B] bg-[#1E4D3B] text-[#FAF6EE]'
                  : 'border-[#DFD1B8] bg-[#F1E8D8] text-[#5C4E3E]'
              }`}
              title="点击切换时间流速（1x → 2x → 4x → 暂停）"
              aria-label={`时间流速 ${mobileSpeedBadge.label}，点击切换`}
            >
              {mobileSpeedBadge.icon}
              <span className="tabular-nums">{mobileSpeedBadge.label}</span>
            </button>
            <button
              type="button"
              onClick={onToggleAutoManage}
              className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-0.5 rounded-lg border px-1.5 text-[10.5px] font-bold transition whitespace-nowrap ${
                meta.autoManage
                  ? 'border-[#C99415] bg-[#F5C451] text-[#4E3808]'
                  : 'border-[#DFD1B8] bg-[#FAF6EE] text-[#6E6254]'
              }`}
              title="开启后将自动排班并在周期内轻度托管教学"
              aria-label="托管开关"
            >
              <Bot className="h-3 w-3 shrink-0" />
              <span>托管</span>
            </button>
          </div>
        </div>
      </div>

      {/* Desktop (lg+): Original Single-Row Header */}
      <div className="hidden h-[56px] w-full items-center justify-between gap-2 px-3 lg:flex">
        {/* Left: Year / Term / Season / Weather */}
        <div className="flex min-w-0 shrink-0 items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-[#DFD1B8] bg-[#FAF6EE] px-2.5 py-1">
            <span className="font-serif-title text-sm font-bold text-[#1E4D3B] tabular-nums whitespace-nowrap">
              {clock.year}年
            </span>
            <span className="text-[11px] text-[#8C5E32] tabular-nums whitespace-nowrap">
              {player.age}岁
            </span>
            <span className="h-3 w-px bg-[#DFD1B8]" />
            <span className="text-xs font-medium text-[#2B2620] whitespace-nowrap">
              {cycleLabel}
            </span>
            <span className="h-3 w-px bg-[#DFD1B8]" />
            <span
              className="inline-flex items-center gap-1 text-[11px] text-[#6E6254] whitespace-nowrap"
              title={`${seasonText}季 · ${weatherText}`}
            >
              {WEATHER_ICON[clock.weather]}
              {seasonText}
            </span>
          </div>

          {/* Speed controls */}
          <div
            className="flex items-center rounded-xl border border-[#DFD1B8] bg-[#F1E8D8]/75 p-0.5"
            role="group"
            aria-label="时间流速控制"
          >
            {(
              [
                { s: 0 as const, label: '暂停', icon: <Pause className="h-3.5 w-3.5" /> },
                { s: 1 as const, label: '1x', icon: <Play className="h-3.5 w-3.5" /> },
                { s: 2 as const, label: '2x', icon: <FastForward className="h-3.5 w-3.5" /> },
                { s: 4 as const, label: '4x', icon: <Sparkles className="h-3.5 w-3.5" /> },
              ]
            ).map(({ s, label, icon }) => {
              const active = meta.speed === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => onSetSpeed(s)}
                  title={label}
                  className={`inline-flex cursor-pointer items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-bold transition whitespace-nowrap ${
                    active
                      ? 'bg-[#1E4D3B] text-[#FAF6EE] shadow-xs'
                      : 'text-[#5C4E3E] hover:bg-[#FFFDF8]/70'
                  }`}
                >
                  {icon}
                  {s !== 0 && <span>{label}</span>}
                </button>
              );
            })}
            <button
              type="button"
              onClick={onToggleAutoManage}
              title="开启后将自动排班并在周期内轻度托管教学"
              className={`ml-0.5 inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition whitespace-nowrap ${
                meta.autoManage
                  ? 'bg-[#F5C451] text-[#4E3808]'
                  : 'text-[#6E6254] hover:bg-[#FFFDF8]/70'
              }`}
            >
              <Bot className="h-3.5 w-3.5" />
              托管
            </button>
          </div>
        </div>

        {/* Center: 5 Motive mini-bars */}
        <div className="hidden items-center gap-2 xl:flex">
          {MOTIVE_ITEMS.map((item) => {
            const val = Math.round(clampPct(player.motives[item.key]));
            const color = item.barColor(val);
            const warn = item.key === 'stress' ? val > 78 : val < 25;
            return (
              <div
                key={item.key}
                className="group relative flex w-[68px] flex-col gap-0.5"
                title={`${item.label} ${val}/100：${item.tip}`}
              >
                <div className="flex items-center justify-between text-[10px] leading-none">
                  <span className={warn ? 'font-bold text-[#D64545]' : 'text-[#6E6254]'}>
                    {item.label}
                  </span>
                  <span
                    className={`font-bold tabular-nums ${
                      warn ? 'text-[#D64545]' : 'text-[#2B2620]'
                    }`}
                  >
                    {val}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E8DDCB]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${val}%`, backgroundColor: color }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Compact Motive pills for 1024-1279px width */}
        <div className="flex items-center gap-1.5 xl:hidden">
          {MOTIVE_ITEMS.map((item) => {
            const val = Math.round(clampPct(player.motives[item.key]));
            const color = item.barColor(val);
            return (
              <div
                key={item.key}
                className="flex flex-col items-center rounded-md border border-[#DFD1B8] bg-[#FAF6EE] px-1.5 py-0.5"
                title={`${item.label} ${val}/100：${item.tip}`}
              >
                <span className="text-[9px] leading-tight text-[#6E6254]">{item.label}</span>
                <span className="text-[11px] font-bold leading-tight tabular-nums" style={{ color }}>
                  {val}
                </span>
              </div>
            );
          })}
        </div>

        {/* Right: Money / Reputation / Title+School + utility icon buttons */}
        <div className="flex shrink-0 items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-[#DFD1B8] bg-[#FAF6EE] px-2.5 py-1">
            <span
              className="inline-flex items-center gap-1 text-xs font-bold text-[#8A5A00] tabular-nums whitespace-nowrap"
              title="个人积蓄"
            >
              <Wallet className="h-3.5 w-3.5 text-[#C28A52]" />
              {formatMoney(player.money)}
            </span>
            <span className="h-3 w-px bg-[#DFD1B8]" />
            <span
              className="inline-flex items-center gap-1 text-xs font-bold text-[#1E4D3B] tabular-nums whitespace-nowrap"
              title="师德口碑与教坛声望"
            >
              <Award className="h-3.5 w-3.5 text-[#1E4D3B]" />
              {Math.round(player.reputation)}
            </span>
            <span className="hidden h-3 w-px bg-[#DFD1B8] 2xl:inline-block" />
            <span
              className="hidden max-w-[180px] truncate text-[11px] font-medium text-[#5C4E3E] 2xl:inline-block"
              title={`${TITLE_LABELS[career.titleRank]} · ${career.schoolName}`}
            >
              {TITLE_LABELS[career.titleRank]} · {career.schoolName}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleMute}
              className="cursor-pointer rounded-lg border border-[#DFD1B8] bg-[#FFFDF8] p-1.5 text-[#5C4E3E] transition hover:bg-[#F1E8D8] hover:text-[#1E4D3B]"
              title={muted ? '取消静音' : '静音'}
              aria-label={muted ? '取消静音' : '静音'}
            >
              {muted ? <VolumeX className="h-4 w-4 text-[#D64545]" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onOpenPlaybook}
              className="cursor-pointer rounded-lg border border-[#DFD1B8] bg-[#FFFDF8] p-1.5 text-[#5C4E3E] transition hover:bg-[#F1E8D8] hover:text-[#1E4D3B]"
              title="一页上手手册"
              aria-label="一页上手手册"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onOpenSave}
              className="cursor-pointer rounded-lg border border-[#DFD1B8] bg-[#FFFDF8] p-1.5 text-[#5C4E3E] transition hover:bg-[#F1E8D8] hover:text-[#1E4D3B]"
              title="存档/读档"
              aria-label="存档/读档"
            >
              <Save className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="cursor-pointer rounded-lg border border-[#DFD1B8] bg-[#FFFDF8] p-1.5 text-[#5C4E3E] transition hover:bg-[#F1E8D8] hover:text-[#1E4D3B]"
              title="设置"
              aria-label="设置"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
