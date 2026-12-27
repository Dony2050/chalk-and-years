import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  Dices,
  Lock,
  Sparkles,
  Check,
  Glasses,
  GraduationCap,
} from 'lucide-react';
import type {
  AppearanceConfig,
  EraStartYear,
  GameMode,
  LegacyMeta,
  NewGameConfig,
  OriginId,
  SchoolStage,
  SchoolTier,
  SubjectId,
} from '@/engine/types';
import { HEIRLOOMS, ORIGINS, SCHOOL_TEMPLATES, SUBJECTS, TRAITS } from '@/data';
import { drawAvatarPreview } from '@/renderer';
import {
  MODE_LABELS,
  SCHOOL_TIER_LABELS,
  STAGE_LABELS,
  formatMoney,
  getDegreeLabel,
} from '@/ui/shared/formatters';

interface CharacterCreatorProps {
  defaultMode: GameMode;
  legacyMeta: LegacyMeta;
  onBack: () => void;
  onStart: (config: NewGameConfig) => void;
}

const SKIN_TONES = ['#F5D6BA', '#EBC19B', '#DCAA82', '#C98E66', '#AA744F'];
const HAIR_COLORS = ['#2A231E', '#4B3629', '#70492F', '#2C3A47', '#6E5A4F'];
const OUTFIT_COLORS = ['#1E4D3B', '#355070', '#8C5E32', '#9E3A3A', '#5E4B8B', '#3B6E5C'];

const DEFAULT_NAMES_F = ['林知夏', '陈清欢', '周婉宁', '苏映雪', '温初晴', '陆嘉禾'];
const DEFAULT_NAMES_M = ['顾明哲', '陈思远', '周景行', '林子谦', '江北辰', '沈修远'];

const ERA_OPTIONS: Array<{ year: EraStartYear; label: string; desc: string }> = [
  { year: 2005, label: '2005 年入职', desc: '板书磁带年代，亲历新课改与城镇化浪潮' },
  { year: 2015, label: '2015 年入职', desc: '微信家长群兴起，见证新高考与延时服务' },
  { year: 2025, label: '2025 年入职', desc: '双减深水区与 AI 进课堂，迎战少子化转轨' },
];

export const CharacterCreator: React.FC<CharacterCreatorProps> = ({
  defaultMode,
  legacyMeta,
  onBack,
  onStart,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const selectableTraits = TRAITS.filter((t) => t.congenital);

  const [mode, setMode] = useState<GameMode>(defaultMode);
  const [name, setName] = useState('林知夏');
  const [eraStartYear, setEraStartYear] = useState<EraStartYear>(2015);
  const [appearance, setAppearance] = useState<AppearanceConfig>({
    gender: 'F',
    skinTone: SKIN_TONES[0]!,
    hairStyle: 1,
    hairColor: HAIR_COLORS[0]!,
    glasses: true,
    outfitStyle: 0,
    outfitColor: OUTFIT_COLORS[0]!,
  });
  const [originId, setOriginId] = useState<OriginId>('regular_normal');
  const [traitIds, setTraitIds] = useState<string[]>(() => {
    const first = selectableTraits[0]?.id;
    const second = selectableTraits[1]?.id;
    return [first, second].filter((x): x is string => Boolean(x));
  });
  const [stage, setStage] = useState<SchoolStage>('middle');
  const [subject, setSubject] = useState<SubjectId>('chinese');
  const [schoolTier, setSchoolTier] = useState<SchoolTier>('public_normal');
  const [isHomeroom, setIsHomeroom] = useState(true);
  const [heirloomId, setHeirloomId] = useState<string | null>(null);

  const selectedOrigin = ORIGINS.find((o) => o.id === originId) ?? ORIGINS[0]!;
  const matchedSchool = SCHOOL_TEMPLATES.find(
    (s) => s.tier === schoolTier && s.stage === stage,
  );

  // Ensure schoolTier stays allowed when switching origin
  useEffect(() => {
    if (!selectedOrigin.allowedTiers.includes(schoolTier)) {
      const next = selectedOrigin.allowedTiers[0];
      if (next) setSchoolTier(next);
    }
  }, [selectedOrigin, schoolTier]);

  // Live 2.5D avatar preview canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = 180;
    const h = 210;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    drawAvatarPreview(ctx, appearance, w, h);
  }, [appearance]);

  const isOriginUnlocked = (o: (typeof ORIGINS)[number]): boolean => {
    const cost = o.legacyUnlockCost ?? 0;
    if (cost <= 0) return true;
    return legacyMeta.unlockedOrigins.includes(o.id) || legacyMeta.totalPoints >= cost;
  };

  const isHeirloomUnlocked = (h: (typeof HEIRLOOMS)[number]): boolean =>
    h.cost <= 0 || legacyMeta.heirloomsOwned.includes(h.id) || legacyMeta.totalPoints >= h.cost;

  const toggleTrait = (id: string) => {
    setTraitIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1]!, id];
      return [...prev, id];
    });
  };

  const randomRollTraits = () => {
    const pool = [...selectableTraits];
    if (pool.length < 2) return;
    const i1 = Math.floor(Math.random() * pool.length);
    let i2 = Math.floor(Math.random() * pool.length);
    if (i2 === i1) i2 = (i1 + 1) % pool.length;
    setTraitIds([pool[i1]!.id, pool[i2]!.id]);
  };

  const randomName = () => {
    const pool = appearance.gender === 'F' ? DEFAULT_NAMES_F : DEFAULT_NAMES_M;
    setName(pool[Math.floor(Math.random() * pool.length)] ?? '陈老师');
  };

  const handleSubmit = () => {
    const trimmed = name.trim() || '新老师';
    onStart({
      name: trimmed,
      mode,
      eraStartYear,
      appearance,
      originId,
      traitIds: traitIds.length > 0 ? traitIds : [selectableTraits[0]?.id ?? 'gentle_breeze'],
      stage,
      subject,
      schoolTier,
      isHomeroom,
      useHeirloom: heirloomId,
    });
  };

  return (
    <div className="paper-desk flex h-[100dvh] w-full flex-col overflow-hidden safe-pt">
      {/* Top header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#DFD1B8] bg-[#FFFDF8]/95 px-3.5 py-2 sm:flex-nowrap sm:px-5 lg:h-[56px] lg:py-0">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#DFD1B8] bg-[#FAF6EE] px-2.5 py-1.5 text-xs font-semibold text-[#5C4E3E] transition hover:bg-[#F1E8D8] lg:min-h-0"
          >
            <ChevronLeft className="h-4 w-4" />
            返回
          </button>
          <div className="min-w-0">
            <h1 className="font-serif-title truncate text-base font-bold text-[#1E4D3B] sm:text-lg">
              新教师入职登记笺
            </h1>
          </div>
        </div>

        <div className="flex w-full items-center gap-3 sm:w-auto">
          <div className="grid w-full grid-cols-3 rounded-lg border border-[#DFD1B8] bg-[#FAF6EE] p-0.5 text-xs sm:flex sm:w-auto">
            {(['condensed_12y', 'standard_38y', 'sandbox'] as GameMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`min-h-[32px] cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-bold transition lg:min-h-0 ${
                  mode === m ? 'bg-[#1E4D3B] text-[#FAF6EE]' : 'text-[#6E6254]'
                }`}
              >
                {MODE_LABELS[m].label.replace('模式', '')}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            className="hidden cursor-pointer items-center gap-1.5 rounded-xl bg-[#1E4D3B] px-5 py-2 text-sm font-bold text-[#FAF6EE] shadow-sm transition hover:bg-[#2B674F] active:scale-[0.98] lg:inline-flex"
          >
            <GraduationCap className="h-4 w-4" />
            踏上三尺讲台
          </button>
        </div>
      </header>

      {/* Main 2-column scrollable layout */}
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3.5 py-3.5 sm:px-5 sm:py-4">
        <div className="mx-auto grid max-w-6xl min-w-0 grid-cols-1 gap-4 pb-2 sm:gap-5 lg:grid-cols-[340px_1fr] lg:pb-0">
          {/* Left column: Avatar Preview & Appearance & Era */}
          <div className="min-w-0 space-y-3.5 sm:space-y-4">
            <div className="paper-surface rounded-2xl border-2 border-[#C28A52] p-3.5 sm:p-4">
              <div className="flex items-center gap-3 sm:block">
                <div className="relative flex shrink-0 flex-col items-center rounded-xl border border-[#DFD1B8] bg-gradient-to-b from-[#CBE7F5]/65 via-[#FAF6EE] to-[#EDE2CE] px-2 py-1.5 sm:py-2">
                  <canvas
                    ref={canvasRef}
                    className="block h-[126px] w-[108px] sm:h-[210px] sm:w-[180px]"
                    aria-label="角色形象实时预览"
                  />
                  <span className="stamp-badge absolute right-1.5 top-1.5 rotate-[6deg] rounded px-1 py-0.5 text-[9px] sm:right-2.5 sm:top-2.5 sm:px-1.5 sm:text-[10px]">
                    {getDegreeLabel(selectedOrigin.degree)}
                  </span>
                </div>

                {/* Name + Gender (beside avatar on small mobile, below on sm+) */}
                <div className="min-w-0 flex-1 space-y-2 sm:mt-3 sm:flex sm:items-center sm:gap-2 sm:space-y-0">
                  <input
                    type="text"
                    maxLength={8}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="请输入姓名"
                    className="w-full min-w-0 rounded-xl border border-[#C28A52] bg-[#FFFDF8] px-3 py-2 text-sm font-bold text-[#2B2620] outline-none focus:ring-2 focus:ring-[#1E4D3B]/30 sm:flex-1 sm:py-1.5"
                  />
                  <div className="flex items-center gap-2 sm:shrink-0">
                    <button
                      type="button"
                      onClick={randomName}
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#DFD1B8] bg-[#FAF6EE] text-[#8C5E32] hover:bg-[#F1E8D8] sm:h-auto sm:w-auto sm:p-2"
                      title="随机姓名"
                      aria-label="随机姓名"
                    >
                      <Dices className="h-4 w-4" />
                    </button>
                    <div className="flex flex-1 rounded-xl border border-[#DFD1B8] bg-[#FAF6EE] p-0.5 text-xs font-bold sm:flex-none">
                      <button
                        type="button"
                        onClick={() => setAppearance((a) => ({ ...a, gender: 'F' }))}
                        className={`min-h-[32px] flex-1 cursor-pointer rounded-lg px-2.5 py-1 sm:min-h-0 sm:flex-none ${
                          appearance.gender === 'F' ? 'bg-[#D64545] text-white' : 'text-[#6E6254]'
                        }`}
                      >
                        女
                      </button>
                      <button
                        type="button"
                        onClick={() => setAppearance((a) => ({ ...a, gender: 'M' }))}
                        className={`min-h-[32px] flex-1 cursor-pointer rounded-lg px-2.5 py-1 sm:min-h-0 sm:flex-none ${
                          appearance.gender === 'M' ? 'bg-[#1E4D3B] text-white' : 'text-[#6E6254]'
                        }`}
                      >
                        男
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Appearance pickers */}
              <div className="mt-3.5 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="shrink-0 text-[#6E6254]">肤色</span>
                  <div className="flex flex-wrap gap-1.5">
                    {SKIN_TONES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setAppearance((a) => ({ ...a, skinTone: c }))}
                        style={{ backgroundColor: c }}
                        className={`h-6 w-6 cursor-pointer rounded-full border-2 sm:h-5 sm:w-5 ${
                          appearance.skinTone === c ? 'border-[#1E4D3B] scale-110' : 'border-white'
                        }`}
                        aria-label={`肤色 ${c}`}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="shrink-0 text-[#6E6254]">发型 / 发色</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="flex gap-0.5 rounded-lg border border-[#DFD1B8] bg-[#FAF6EE] p-0.5">
                      {[0, 1, 2, 3, 4].map((hs) => (
                        <button
                          key={hs}
                          type="button"
                          onClick={() => setAppearance((a) => ({ ...a, hairStyle: hs }))}
                          className={`h-6 w-6 cursor-pointer rounded text-[10px] font-bold sm:h-5 sm:w-5 ${
                            appearance.hairStyle === hs
                              ? 'bg-[#1E4D3B] text-white'
                              : 'text-[#6E6254]'
                          }`}
                        >
                          {hs + 1}
                        </button>
                      ))}
                    </div>
                    {HAIR_COLORS.slice(0, 4).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setAppearance((a) => ({ ...a, hairColor: c }))}
                        style={{ backgroundColor: c }}
                        className={`h-5 w-5 cursor-pointer rounded-full border sm:h-4 sm:w-4 ${
                          appearance.hairColor === c
                            ? 'border-[#1E4D3B] ring-1 ring-[#1E4D3B]'
                            : 'border-white'
                        }`}
                        aria-label={`发色 ${c}`}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="shrink-0 text-[#6E6254]">服饰 / 眼镜</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {OUTFIT_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setAppearance((a) => ({ ...a, outfitColor: c }))}
                        style={{ backgroundColor: c }}
                        className={`h-5 w-5 cursor-pointer rounded-full border sm:h-4 sm:w-4 ${
                          appearance.outfitColor === c
                            ? 'border-[#1E4D3B] ring-1 ring-[#1E4D3B]'
                            : 'border-white'
                        }`}
                        aria-label={`服饰色 ${c}`}
                      />
                    ))}
                    <button
                      type="button"
                      onClick={() => setAppearance((a) => ({ ...a, glasses: !a.glasses }))}
                      className={`ml-0.5 inline-flex min-h-[28px] cursor-pointer items-center gap-0.5 rounded-lg border px-2 py-0.5 text-[10px] font-bold sm:ml-1 sm:min-h-0 ${
                        appearance.glasses
                          ? 'border-[#1E4D3B] bg-[#E3F0E9] text-[#1E4D3B]'
                          : 'border-[#DFD1B8] bg-[#FAF6EE] text-[#6E6254]'
                      }`}
                    >
                      <Glasses className="h-3 w-3" />
                      {appearance.glasses ? '戴镜' : '无镜'}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Era Start Year */}
            <div className="soft-card rounded-2xl p-3.5 space-y-2">
              <div className="text-xs font-bold text-[#1E4D3B]">入职时代起点</div>
              {ERA_OPTIONS.map((era) => {
                const active = eraStartYear === era.year;
                return (
                  <button
                    key={era.year}
                    type="button"
                    onClick={() => setEraStartYear(era.year)}
                    className={`w-full cursor-pointer rounded-xl border px-3 py-2 text-left transition ${
                      active
                        ? 'border-[#1E4D3B] bg-[#E3F0E9]'
                        : 'border-[#DFD1B8] bg-[#FAF6EE] hover:bg-[#FFFDF8]'
                    }`}
                  >
                    <div className="text-xs font-bold text-[#2B2620]">{era.label}</div>
                    <div className="text-[10.5px] text-[#6E6254]">{era.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right column: Origins / Traits / School & Subject / Heirloom */}
          <div className="min-w-0 space-y-3.5 sm:space-y-4">
            {/* Origins */}
            <div className="soft-card rounded-2xl p-3.5 sm:p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
                <h2 className="font-serif-title text-sm font-bold text-[#1E4D3B]">选择出身背景</h2>
                <span className="text-[11px] text-[#8C5E32]">
                  当前传承点：{legacyMeta.totalPoints}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                {ORIGINS.map((o) => {
                  const unlocked = isOriginUnlocked(o);
                  const active = o.id === originId;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => setOriginId(o.id)}
                      className={`flex cursor-pointer flex-col rounded-xl border p-3 text-left transition ${
                        !unlocked
                          ? 'cursor-not-allowed border-[#DFD1B8] bg-[#F1E8D8]/60 opacity-65'
                          : active
                            ? 'border-[#1E4D3B] bg-[#E3F0E9]/85 ring-2 ring-[#1E4D3B]/20'
                            : 'border-[#DFD1B8] bg-[#FFFDF8] hover:border-[#C28A52]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-[#1E4D3B]">{o.name}</span>
                        {!unlocked ? (
                          <span className="inline-flex items-center gap-0.5 rounded bg-[#E8DDCB] px-1.5 py-0.5 text-[9.5px] font-bold text-[#6E6254]">
                            <Lock className="h-2.5 w-2.5" />
                            {o.legacyUnlockCost}点
                          </span>
                        ) : active ? (
                          <Check className="h-4 w-4 text-[#1E4D3B]" />
                        ) : null}
                      </div>
                      <div className="mt-0.5 text-[10px] font-medium text-[#8C5E32]">
                        {o.tagline.trim()}
                      </div>
                      <div className="mt-1.5 text-[10px] text-[#5C4E3E] tabular-nums">
                        启动 {formatMoney(o.initialMoney)} · {getDegreeLabel(o.degree)}
                        {o.bondYears > 0 ? ` · 服务期${o.bondYears}年` : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Stage, Subject, School Tier, Homeroom */}
            <div className="soft-card rounded-2xl p-4 space-y-3">
              <h2 className="font-serif-title text-sm font-bold text-[#1E4D3B]">
                任教学段、学科与首任学校
              </h2>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1.5 text-[11px] font-semibold text-[#6E6254]">学段</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['primary', 'middle', 'high'] as SchoolStage[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStage(st)}
                        className={`cursor-pointer rounded-lg border py-1.5 text-xs font-bold transition ${
                          stage === st
                            ? 'border-[#1E4D3B] bg-[#1E4D3B] text-[#FAF6EE]'
                            : 'border-[#DFD1B8] bg-[#FAF6EE] text-[#5C4E3E]'
                        }`}
                      >
                        {STAGE_LABELS[st]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-[11px] font-semibold text-[#6E6254]">学校层次</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['rural', 'public_normal', 'key_elite', 'private_super'] as SchoolTier[]).map(
                      (tier) => {
                        const allowed = selectedOrigin.allowedTiers.includes(tier);
                        return (
                          <button
                            key={tier}
                            type="button"
                            disabled={!allowed}
                            onClick={() => setSchoolTier(tier)}
                            className={`cursor-pointer rounded-lg border py-1.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                              schoolTier === tier
                                ? 'border-[#C28A52] bg-[#FDF0C7] text-[#6E4900]'
                                : 'border-[#DFD1B8] bg-[#FAF6EE] text-[#5C4E3E]'
                            }`}
                          >
                            {SCHOOL_TIER_LABELS[tier]}
                          </button>
                        );
                      },
                    )}
                  </div>
                </div>
              </div>

              {matchedSchool && (
                <div className="rounded-xl border border-[#DFD1B8] bg-[#FAF6EE] px-3 py-2 text-xs text-[#5C4E3E]">
                  <span className="font-bold text-[#1E4D3B]">拟入职：{matchedSchool.name}</span>
                  <span className="mx-2 text-[#C28A52]">|</span>
                  <span>{matchedSchool.description}</span>
                </div>
              )}

              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-[11px] font-semibold text-[#6E6254]">任教学科</span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#1E4D3B]">
                    <input
                      type="checkbox"
                      checked={isHomeroom}
                      onChange={(e) => setIsHomeroom(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#1E4D3B]"
                    />
                    同时兼任班主任（津贴更高）
                  </label>
                </div>
                <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
                  {SUBJECTS.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSubject(sub.id)}
                      className={`min-h-[36px] cursor-pointer rounded-lg border py-1.5 text-xs font-bold transition sm:min-h-0 ${
                        subject === sub.id
                          ? 'border-[#1E4D3B] bg-[#1E4D3B] text-[#FAF6EE]'
                          : 'border-[#DFD1B8] bg-[#FAF6EE] text-[#2B2620] hover:border-[#C28A52]'
                      }`}
                      title={sub.description}
                    >
                      {sub.shortName === '体美' ? '音体美' : sub.name.replace('道德与法治', '道法')}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Trait Picker (pick 2) */}
            <div className="soft-card rounded-2xl p-3.5 sm:p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif-title text-sm font-bold text-[#1E4D3B]">
                    性格特质（已选 {traitIds.length} / 2）
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={randomRollTraits}
                  className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-lg border border-[#C28A52] bg-[#FDF0C7] px-2.5 py-1 text-[11px] font-bold text-[#7A5000] hover:bg-[#F5C451]/60 sm:min-h-0"
                >
                  <Dices className="h-3.5 w-3.5" />
                  随机抽取
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:max-h-[210px] sm:grid-cols-3 sm:overflow-y-auto sm:pr-1 xl:grid-cols-4">
                {selectableTraits.map((t) => {
                  const selected = traitIds.includes(t.id);
                  const kindCls =
                    t.kind === 'positive'
                      ? 'text-[#1E4D3B]'
                      : t.kind === 'negative'
                        ? 'text-[#B52B2B]'
                        : 'text-[#8A5A00]';
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTrait(t.id)}
                      className={`cursor-pointer rounded-xl border p-2 text-left transition ${
                        selected
                          ? 'border-[#1E4D3B] bg-[#E3F0E9] ring-1 ring-[#1E4D3B]'
                          : 'border-[#DFD1B8] bg-[#FFFDF8] hover:border-[#C28A52]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-bold ${kindCls}`}>{t.name}</span>
                        {selected && <Check className="h-3.5 w-3.5 text-[#1E4D3B]" />}
                      </div>
                      <p className="mt-1 text-[10px] leading-snug text-[#6E6254]">
                        {t.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Heirloom */}
            <div className="soft-card rounded-2xl p-3.5 sm:p-4">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-serif-title flex items-center gap-1.5 text-sm font-bold text-[#1E4D3B]">
                  <Sparkles className="h-4 w-4 text-[#D49B1A]" />
                  随身教坛信物（可选）
                </h2>
                {heirloomId && (
                  <button
                    type="button"
                    onClick={() => setHeirloomId(null)}
                    className="cursor-pointer text-[11px] text-[#6E6254] underline"
                  >
                    暂不携带
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {HEIRLOOMS.map((h) => {
                  const unlocked = isHeirloomUnlocked(h);
                  const active = heirloomId === h.id;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => setHeirloomId(active ? null : h.id)}
                      className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                        !unlocked
                          ? 'cursor-not-allowed border-[#DFD1B8] bg-[#F1E8D8]/60 opacity-60'
                          : active
                            ? 'border-[#C28A52] bg-[#FDF0C7] ring-1 ring-[#C28A52]'
                            : 'border-[#DFD1B8] bg-[#FFFDF8] hover:border-[#C28A52]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[11px] font-bold text-[#2B2620]">{h.name}</span>
                        {!unlocked && (
                          <span className="shrink-0 text-[9.5px] text-[#6E6254]">{h.cost}点</span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[10px] leading-snug text-[#6E6254]">{h.subtitle}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile / Tablet sticky bottom confirmation bar */}
      <div className="shrink-0 border-t border-[#DFD1B8] bg-[#FFFDF8]/95 px-3.5 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_14px_rgba(43,38,32,0.08)] backdrop-blur-sm lg:hidden">
        <div className="flex items-center justify-between gap-2.5">
          <div className="min-w-0 flex-1 text-[11px] leading-snug text-[#5C4E3E]">
            <div className="truncate font-bold text-[#1E4D3B]">
              {name.trim() || '新老师'} · {eraStartYear}年 · {STAGE_LABELS[stage]}
            </div>
            <div className="truncate text-[10.5px] text-[#6E6254]">
              {selectedOrigin.name} · {SCHOOL_TIER_LABELS[schoolTier]} · 特质{traitIds.length}/2
            </div>
          </div>
          <button
            type="button"
            onClick={handleSubmit}
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1E4D3B] px-4 py-2.5 text-sm font-bold text-[#FAF6EE] shadow-md transition hover:bg-[#2B674F] active:scale-[0.98]"
          >
            <GraduationCap className="h-4 w-4" />
            踏上三尺讲台
          </button>
        </div>
      </div>
    </div>
  );
};
