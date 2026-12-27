import React, { useEffect, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Paintbrush,
  X,
  Play,
  FastForward,
  Footprints,
  Hand,
  PenLine,
  Sparkles,
  MessageSquareHeart,
  Building2,
  Home,
  School,
  TreePine,
  BookOpen,
} from 'lucide-react';
import type {
  ClassroomSkillId,
  EngineCommand,
  SceneId,
  SmartObjectDef,
  StudentLiveState,
  WorldState,
} from '@/engine/types';
import { CLASSROOM_SKILLS } from '@/data';
import { CampusRenderer, type HoverInfo } from '@/renderer';
import { getEngine, subscribeEngineEvent } from '@/store/gameStore';
import {
  PHASE_SUB_LABELS,
  SCENE_LABELS,
  STUDENT_STATE_LABELS,
  clampPct,
  formatMoney,
  getCostSourceLabel,
  getCycleShortLabel,
  getRoomGrade,
} from '@/ui/shared/formatters';

interface CampusViewportProps {
  world: WorldState;
  buildModeDefId: string | null;
  selectedStudentGuid: string | null;
  placeableObjects: SmartObjectDef[];
  onSetBuildMode: (defId: string | null) => void;
  onSelectStudent: (guid: string | null) => void;
  onOpenClassTab: () => void;
  onOpenPrincipalTab: () => void;
  onOpenScheduleTab?: () => void;
  onDispatch: (cmd: EngineCommand) => void;
}

const SCENE_TABS: Array<{ id: SceneId; label: string; icon: React.ReactNode }> = [
  { id: 'classroom', label: SCENE_LABELS.classroom, icon: <School className="h-3.5 w-3.5" /> },
  { id: 'office', label: SCENE_LABELS.office, icon: <BookOpen className="h-3.5 w-3.5" /> },
  { id: 'courtyard', label: SCENE_LABELS.courtyard, icon: <TreePine className="h-3.5 w-3.5" /> },
  { id: 'home', label: SCENE_LABELS.home, icon: <Home className="h-3.5 w-3.5" /> },
];

const SKILL_ICONS: Record<ClassroomSkillId, React.ReactNode> = {
  patrol: <Footprints className="h-3.5 w-3.5 shrink-0" />,
  cold_call: <Hand className="h-3.5 w-3.5 shrink-0" />,
  chalk_explain: <PenLine className="h-3.5 w-3.5 shrink-0" />,
  fun_expand: <Sparkles className="h-3.5 w-3.5 shrink-0" />,
  schedule_talk: <MessageSquareHeart className="h-3.5 w-3.5 shrink-0" />,
};

const SKILL_SHORT_FALLBACK: Record<ClassroomSkillId, string> = {
  patrol: '整顿纪律 · 纪律+14',
  cold_call: '唤醒分心 · 专注+12',
  chalk_explain: '化解卡壳 · 听懂+14',
  fun_expand: '提神解压 · 全班减压',
  schedule_talk: '课后谈心 · 信任+12',
};

const URGENT_PRIORITY: Partial<Record<StudentLiveState, number>> = {
  sleepy: 5,
  phone: 4,
  chatting: 3,
  confused: 2,
  anxious: 1,
};

export const CampusViewport: React.FC<CampusViewportProps> = ({
  world,
  buildModeDefId,
  selectedStudentGuid,
  placeableObjects,
  onSetBuildMode,
  onSelectStudent,
  onOpenClassTab,
  onOpenPrincipalTab,
  onOpenScheduleTab,
  onDispatch,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<CampusRenderer | null>(null);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [buildTrayOpen, setBuildTrayOpen] = useState(false);
  const [quickHandledNote, setQuickHandledNote] = useState<string | null>(null);
  const noteTimerRef = useRef<number | null>(null);

  // Sync latest callbacks via ref so renderer doesn't need to be recreated
  const cbRef = useRef({ onSelectStudent, onDispatch, onSetBuildMode });
  cbRef.current = { onSelectStudent, onDispatch, onSetBuildMode };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new CampusRenderer(
      canvas,
      () => {
        const eng = getEngine();
        return eng ? eng.getState() : world;
      },
      {
        onClickStudent: (guid) => {
          cbRef.current.onSelectStudent(guid);
          cbRef.current.onDispatch({ type: 'CLICK_STUDENT', studentGuid: guid });
        },
        onClickObject: (guid) => {
          cbRef.current.onDispatch({ type: 'CLICK_SMART_OBJECT', objectGuid: guid });
        },
        onPlaceObject: (defId, scene, tileX, tileY) => {
          cbRef.current.onDispatch({ type: 'PLACE_OBJECT', defId, scene, tileX, tileY });
        },
        onHoverChange: (info) => {
          setHoverInfo(info);
        },
        onZoomChange: (z) => {
          setZoomLevel(z);
        },
      },
    );
    rendererRef.current = renderer;
    renderer.start();

    const unsub = subscribeEngineEvent((ev) => {
      if (ev.type === 'FLOATING_TEXT') {
        renderer.pushFloatingText(ev.scene, ev.tileX, ev.tileY, ev.text, ev.color);
      } else if (ev.type === 'PARTICLE') {
        renderer.pushParticle(ev.scene, ev.kind, ev.tileX, ev.tileY);
      }
    });

    return () => {
      unsub();
      if (noteTimerRef.current !== null) {
        window.clearTimeout(noteTimerRef.current);
        noteTimerRef.current = null;
      }
      renderer.destroy();
      rendererRef.current = null;
    };
    // Mount once for the playing viewport lifetime
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Forward build mode to CampusRenderer
  useEffect(() => {
    rendererRef.current?.setBuildMode(buildModeDefId);
  }, [buildModeDefId]);

  const activeSceneScore = world.stats.roomRatings[world.activeScene] ?? 0;
  const roomGrade = getRoomGrade(activeSceneScore);

  const selectedStudent = selectedStudentGuid
    ? world.cohort.students.find((s) => s.guid === selectedStudentGuid) ?? null
    : null;

  const handleZoom = (delta: number) => {
    const next = Math.max(0.45, Math.min(1.9, Number((zoomLevel + delta).toFixed(2))));
    setZoomLevel(next);
    rendererRef.current?.setCameraZoom(next);
  };

  const handleResetCam = () => {
    rendererRef.current?.resetCamera();
  };

  const toggleBuildTray = () => {
    if (buildTrayOpen) {
      setBuildTrayOpen(false);
      onSetBuildMode(null);
    } else {
      setBuildTrayOpen(true);
      const firstDef = placeableObjects[0]?.id ?? null;
      if (firstDef) onSetBuildMode(firstDef);
    }
  };

  const exitBuildMode = () => {
    setBuildTrayOpen(false);
    onSetBuildMode(null);
  };

  const inBuildMode = buildTrayOpen || buildModeDefId !== null;
  const { liveClass, clock, cohort } = world;

  // Smart recommendation metrics for classroom skill tactical cards
  const distractedCount = cohort.students.filter(
    (s) => s.liveState === 'sleepy' || s.liveState === 'chatting' || s.liveState === 'phone',
  ).length;
  const confusedCount = cohort.students.filter((s) => s.liveState === 'confused').length;
  const avgStress = cohort.students.length
    ? cohort.students.reduce((sum, s) => sum + s.stress, 0) / cohort.students.length
    : 0;

  const patrolOnCd = (liveClass.activeSkillCooldowns.patrol ?? 0) > 0.05;
  const recommendedSkillTags: Partial<Record<ClassroomSkillId, string>> = {};
  if (distractedCount >= 1) {
    if (!patrolOnCd) {
      recommendedSkillTags.patrol = `推荐·${distractedCount}人分心`;
    } else {
      recommendedSkillTags.cold_call = `推荐·${distractedCount}人分心`;
    }
  }
  if (confusedCount >= 1) {
    recommendedSkillTags.chalk_explain = `推荐·${confusedCount}人卡壳`;
  }
  if (liveClass.avgFocus < 72 || avgStress > 55) {
    recommendedSkillTags.fun_expand = '推荐·提神';
  }

  const showTopLeftHover =
    hoverInfo &&
    hoverInfo.kind !== 'tile' &&
    !(hoverInfo.kind === 'object' && hoverInfo.hintText);

  const urgentStudents = cohort.students
    .filter((s) => (URGENT_PRIORITY[s.liveState] ?? 0) > 0)
    .sort(
      (a, b) =>
        (URGENT_PRIORITY[b.liveState] ?? 0) - (URGENT_PRIORITY[a.liveState] ?? 0) ||
        a.focus - b.focus,
    );
  const topUrgent = urgentStudents[0] ?? null;

  const handleQuickIntervene = () => {
    if (!topUrgent) return;
    onSelectStudent(topUrgent.guid);
    onDispatch({ type: 'CLICK_STUDENT', studentGuid: topUrgent.guid });
    const stLabel = STUDENT_STATE_LABELS[topUrgent.liveState].label;
    setQuickHandledNote(`已处理 ${topUrgent.name}（${stLabel}）`);
    if (noteTimerRef.current !== null) window.clearTimeout(noteTimerRef.current);
    noteTimerRef.current = window.setTimeout(() => setQuickHandledNote(null), 1800);
  };

  return (
    <section className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border-2 border-[#C28A52]/70 bg-[#EDE3D0] shadow-[inset_0_2px_10px_rgba(72,54,34,0.08)]">
      {/* Full-bleed Canvas2D Viewport */}
      <canvas
        ref={canvasRef}
        className="block h-full w-full touch-none select-none"
        aria-label="2.5D 校园实景"
      />

      {/* Top Overlay: compact 2-row anti-overlap on mobile, corner clusters on sm+ */}
      <div className="pointer-events-none absolute inset-x-2 top-2 flex flex-col gap-1.5 sm:inset-x-3 sm:top-3 sm:flex-row sm:items-start sm:justify-between">
        {/* Top-Left Scene Switch Tabs (+ mobile compact build toggle inline) */}
        <div className="flex min-w-0 items-center justify-between gap-1.5">
          <div className="pointer-events-auto flex min-w-0 items-center gap-0.5 overflow-x-auto no-scrollbar rounded-xl border border-[#DFD1B8] bg-[#FFFDF8]/92 p-0.5 sm:gap-1 sm:p-1 shadow-sm backdrop-blur-xs">
            {SCENE_TABS.map((tab) => {
              const active = world.activeScene === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    onDispatch({ type: 'SET_SCENE', scene: tab.id });
                    if (buildTrayOpen) {
                      setBuildTrayOpen(false);
                      onSetBuildMode(null);
                    }
                  }}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-bold transition whitespace-nowrap sm:px-2.5 sm:text-xs ${
                    active
                      ? 'bg-[#1E4D3B] text-[#FAF6EE] shadow-xs'
                      : 'text-[#5C4E3E] hover:bg-[#F1E8D8]'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              );
            })}

            {world.principal && (
              <button
                type="button"
                onClick={onOpenPrincipalTab}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#C28A52]/50 bg-[#FDF0C7]/85 px-1.5 py-1 text-[11px] font-bold text-[#7A5000] transition hover:bg-[#F5C451]/70 whitespace-nowrap sm:px-2.5 sm:text-xs"
              >
                <Building2 className="h-3.5 w-3.5" />
                治校
              </button>
            )}
          </div>

          {/* Mobile Row-1 Right: Build Mode toggle */}
          <button
            type="button"
            onClick={toggleBuildTray}
            className={`pointer-events-auto inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-bold shadow-sm transition backdrop-blur-xs sm:hidden ${
              inBuildMode
                ? 'border-[#1E4D3B] bg-[#1E4D3B] text-[#FAF6EE]'
                : 'border-[#C28A52] bg-[#FFFDF8]/92 text-[#7A5000] hover:bg-[#FDF0C7]'
            }`}
          >
            <Paintbrush className="h-3.5 w-3.5" />
            布置
            <span
              className="rounded px-1 py-0.2 text-[9.5px] font-black text-white"
              style={{ backgroundColor: roomGrade.color }}
            >
              {roomGrade.grade}
            </span>
          </button>
        </div>

        {/* Top-Right Zoom & Desktop Build Mode */}
        <div className="flex shrink-0 items-center justify-end gap-1.5">
          <div className="pointer-events-auto flex items-center gap-0.5 rounded-xl border border-[#DFD1B8] bg-[#FFFDF8]/92 p-0.5 sm:gap-1 sm:p-1 shadow-sm backdrop-blur-xs">
            <button
              type="button"
              onClick={() => handleZoom(0.15)}
              className="cursor-pointer rounded-lg p-1 text-[#5C4E3E] transition hover:bg-[#F1E8D8] hover:text-[#1E4D3B] sm:p-1.5"
              title="放大"
              aria-label="放大视角"
            >
              <ZoomIn className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleZoom(-0.15)}
              className="cursor-pointer rounded-lg p-1 text-[#5C4E3E] transition hover:bg-[#F1E8D8] hover:text-[#1E4D3B] sm:p-1.5"
              title="缩小"
              aria-label="缩小视角"
            >
              <ZoomOut className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            <button
              type="button"
              onClick={handleResetCam}
              className="cursor-pointer rounded-lg p-1 text-[#5C4E3E] transition hover:bg-[#F1E8D8] hover:text-[#1E4D3B] sm:p-1.5"
              title="复位视角"
              aria-label="复位视角"
            >
              <RotateCcw className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={toggleBuildTray}
            className={`pointer-events-auto hidden cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-sm transition backdrop-blur-xs sm:inline-flex ${
              inBuildMode
                ? 'border-[#1E4D3B] bg-[#1E4D3B] text-[#FAF6EE]'
                : 'border-[#C28A52] bg-[#FFFDF8]/92 text-[#7A5000] hover:bg-[#FDF0C7]'
            }`}
          >
            <Paintbrush className="h-3.5 w-3.5" />
            布置模式
            <span
              className="rounded px-1.5 py-0.2 text-[10px] font-black text-white"
              style={{ backgroundColor: roomGrade.color }}
            >
              {roomGrade.grade}
            </span>
          </button>
        </div>
      </div>

      {/* Compact Top-Left Hover Info Chip (students, or objects lacking hintText) */}
      {showTopLeftHover && hoverInfo && (
        <div className="pointer-events-none absolute left-2 top-[76px] max-w-[230px] rounded-xl border border-[#DFD1B8] bg-[#FFFDF8]/95 px-3 py-1.5 text-xs shadow-md backdrop-blur-xs sm:left-3 sm:top-14 sm:max-w-[250px]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-[#1E4D3B]">{hoverInfo.title}</span>
            {hoverInfo.condition !== undefined && (
              <span className="text-[10px] text-[#6E6254] tabular-nums">
                完好 {Math.round(hoverInfo.condition)}%
              </span>
            )}
          </div>
          {hoverInfo.subtitle && (
            <div className="mt-0.5 text-[10.5px] text-[#5C4E3E]">{hoverInfo.subtitle}</div>
          )}
          {hoverInfo.ads && hoverInfo.ads.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {hoverInfo.ads.slice(0, 3).map((ad, i) => (
                <span
                  key={i}
                  className="rounded bg-[#E3F0E9] px-1.5 py-0.5 text-[9.5px] font-medium text-[#1E4D3B]"
                >
                  {ad}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Selected Student Mini-Card Popover */}
      {selectedStudent && !inBuildMode && (
        <div className="paper-surface animate-fade-in-up absolute right-2 top-[72px] z-20 w-[198px] max-w-[calc(100%-16px)] rounded-xl border border-[#C28A52] p-2.5 shadow-lg sm:right-3 sm:top-16 sm:w-[216px] sm:p-3">
          <div className="flex items-start justify-between gap-1">
            <div>
              <div className="text-sm font-bold text-[#1E4D3B]">{selectedStudent.name}</div>
              <div className="mt-0.5 text-[10px] text-[#6E6254]">
                {STUDENT_STATE_LABELS[selectedStudent.liveState].label} · 掌握{' '}
                {Math.round(selectedStudent.mastery)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectStudent(null)}
              className="cursor-pointer rounded p-0.5 text-[#8C7B65] hover:bg-[#F1E8D8]"
              aria-label="关闭学生卡片"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-1 text-center text-[10px] tabular-nums">
            <div className="rounded bg-[#FAF6EE] py-1">
              <div className="text-[#6E6254]">专注</div>
              <div className="font-bold text-[#355070]">{Math.round(selectedStudent.focus)}</div>
            </div>
            <div className="rounded bg-[#FAF6EE] py-1">
              <div className="text-[#6E6254]">压力</div>
              <div
                className={`font-bold ${
                  selectedStudent.stress > 70 ? 'text-[#D64545]' : 'text-[#5C4E3E]'
                }`}
              >
                {Math.round(selectedStudent.stress)}
              </div>
            </div>
            <div className="rounded bg-[#FAF6EE] py-1">
              <div className="text-[#6E6254]">信任</div>
              <div className="font-bold text-[#1E4D3B]">{Math.round(selectedStudent.trust)}</div>
            </div>
          </div>
          {clock.phase === 'live_campus' ? (
            <div className="mt-2 space-y-1">
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  disabled={
                    (liveClass.activeSkillCooldowns.cold_call ?? 0) > 0.05 ||
                    world.player.motives.energy < 6
                  }
                  onClick={() =>
                    onDispatch({
                      type: 'USE_CLASSROOM_SKILL',
                      skillId: 'cold_call',
                      targetStudentGuid: selectedStudent.guid,
                    })
                  }
                  className="cursor-pointer rounded-lg border border-[#C99415] bg-[#FDF0C7] py-1 text-[10.5px] font-bold text-[#7A5000] transition hover:bg-[#F5E0A3] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  精准提问
                </button>
                <button
                  type="button"
                  disabled={
                    (liveClass.activeSkillCooldowns.schedule_talk ?? 0) > 0.05 ||
                    world.player.motives.energy < 5
                  }
                  onClick={() =>
                    onDispatch({
                      type: 'USE_CLASSROOM_SKILL',
                      skillId: 'schedule_talk',
                      targetStudentGuid: selectedStudent.guid,
                    })
                  }
                  className="cursor-pointer rounded-lg border border-[#A3485A]/50 bg-[#FAE9ED] py-1 text-[10.5px] font-bold text-[#8C354C] transition hover:bg-[#F3D7DE] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  约课间谈心
                </button>
              </div>
              <button
                type="button"
                onClick={onOpenClassTab}
                className="w-full cursor-pointer rounded-lg border border-[#1E4D3B]/30 bg-[#E3F0E9] py-1 text-[10.5px] font-bold text-[#1E4D3B] hover:bg-[#D2E7DC]"
              >
                查看完整档案
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenClassTab}
              className="mt-2 w-full cursor-pointer rounded-lg border border-[#1E4D3B]/30 bg-[#E3F0E9] py-1 text-[11px] font-bold text-[#1E4D3B] hover:bg-[#D2E7DC]"
            >
              查看完整档案
            </button>
          )}
        </div>
      )}

      {/* Bottom Contextual Stack (auto-avoids overlap on mobile & desktop) */}
      <div className="pointer-events-none absolute inset-x-2 bottom-2 z-10 flex flex-col gap-1.5 sm:inset-x-3 sm:bottom-3">
        {/* Hover/Touch Hint Capsule */}
        {!inBuildMode && hoverInfo?.hintText && (
          <div className="flex max-w-full justify-start sm:max-w-[440px]">
            <div
              className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold shadow-md backdrop-blur-xs ${
                hoverInfo.actionable === false
                  ? 'border-[#DFD1B8] bg-[#FFFDF8]/95 text-[#5C4E3E]'
                  : 'border-[#1E4D3B]/45 bg-[#1E4D3B]/92 text-[#FAF6EE]'
              }`}
            >
              <Sparkles className="h-3 w-3 shrink-0 text-[#F5C451]" />
              <span className="truncate">{hoverInfo.hintText}</span>
            </div>
          </div>
        )}

        {/* Mobile One-Tap Urgent Student Intervention Pill */}
        {!inBuildMode && clock.phase === 'live_campus' && (topUrgent || quickHandledNote) && (
          <div className="flex items-center justify-between gap-2 lg:hidden">
            {quickHandledNote ? (
              <div className="inline-flex min-w-0 items-center gap-1 rounded-full border border-[#1E4D3B]/40 bg-[#1E4D3B]/92 px-2.5 py-1 text-[10.5px] font-bold text-[#FAF6EE] shadow-md">
                <Sparkles className="h-3 w-3 shrink-0 text-[#F5C451]" />
                <span className="truncate">{quickHandledNote}</span>
              </div>
            ) : (
              <span />
            )}
            {topUrgent && (
              <button
                type="button"
                onClick={handleQuickIntervene}
                className="pointer-events-auto inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#C99415] bg-[#FFF8E2]/96 px-3 py-1.5 text-[11px] font-bold text-[#7A5000] shadow-lg backdrop-blur-xs transition active:scale-[0.97]"
              >
                <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#D64545]" />
                <span>
                  一键处理 {urgentStudents.length} 名异常学生
                </span>
              </button>
            )}
          </div>
        )}

        {/* Mobile Summary CTA to Jump Back to Schedule Summary */}
        {!inBuildMode && clock.phase === 'summary' && onOpenScheduleTab && (
          <div className="flex justify-center pb-1 lg:hidden">
            <button
              type="button"
              onClick={onOpenScheduleTab}
              className="pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-[#C28A52] bg-[#1E4D3B] px-5 py-2.5 text-sm font-bold text-[#FAF6EE] shadow-xl transition hover:bg-[#2B674F] active:scale-[0.98]"
            >
              查看本期结算 →
            </button>
          </div>
        )}

        {inBuildMode ? (
          /* Build & Decorate Catalog Bar */
          <div className="pointer-events-auto paper-surface animate-fade-in-up rounded-2xl border-2 border-[#C28A52] p-2 sm:p-2.5 shadow-xl">
            <div className="mb-2 flex items-start justify-between gap-2 px-1 sm:items-center">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:gap-2 sm:text-xs">
                <span className="font-serif-title font-bold text-[#1E4D3B]">
                  {SCENE_LABELS[world.activeScene]}布置图鉴
                </span>
                <span className="rounded bg-[#E3F0E9] px-1.5 py-0.5 text-[10px] font-bold text-[#1E4D3B]">
                  当前评分 {activeSceneScore} ({roomGrade.grade})
                </span>
                <span className="text-[10.5px] text-[#6E6254] tabular-nums sm:text-[11px]">
                  班费 {formatMoney(world.career.classFund)} · 个人 {formatMoney(world.player.money)}
                </span>
                {buildModeDefId && (
                  <span className="rounded bg-[#FDF0C7] px-1.5 py-0.5 text-[10px] font-bold text-[#8A5A00]">
                    轻点绿框空地直接放置
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={exitBuildMode}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-[#1E4D3B] px-2.5 py-1 text-[11px] font-bold text-[#FAF6EE] hover:bg-[#2B674F] sm:px-3"
              >
                <X className="h-3.5 w-3.5" />
                退出布置
              </button>
            </div>

            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {placeableObjects.length === 0 ? (
                <div className="px-3 py-3 text-xs text-[#6E6254]">当前场景暂无可添置物品。</div>
              ) : (
                placeableObjects
                  .slice()
                  .sort((a, b) => (a.cost === 0 ? 1 : 0) - (b.cost === 0 ? 1 : 0) || b.roomScore - a.roomScore)
                  .map((obj) => {
                  const selected = buildModeDefId === obj.id;
                  const repRequired = obj.minReputation ?? 0;
                  const lockedByRep = repRequired > 0 && world.player.reputation < repRequired;
                  return (
                    <button
                      key={obj.id}
                      type="button"
                      onClick={() => onSetBuildMode(selected ? null : obj.id)}
                      className={`flex w-[132px] shrink-0 cursor-pointer flex-col rounded-xl border p-2 text-left transition sm:w-[152px] ${
                        selected
                          ? 'border-[#1E4D3B] bg-[#E3F0E9] ring-2 ring-[#1E4D3B]/25'
                          : lockedByRep
                            ? 'border-[#DFD1B8] bg-[#F4EFE4] opacity-75 hover:border-[#C28A52]'
                            : 'border-[#DFD1B8] bg-[#FFFDF8] hover:border-[#C28A52]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: obj.accentColor }}
                        />
                        {lockedByRep ? (
                          <span className="rounded bg-[#FCE8E6] px-1.5 py-0.2 text-[9px] font-bold text-[#B52B2B]">
                            需声望≥{repRequired}
                          </span>
                        ) : (
                          <span className="rounded bg-[#FDF0C7] px-1.5 py-0.2 text-[9px] font-bold text-[#8A5A00]">
                            评分+{obj.roomScore}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 truncate text-[11px] font-bold text-[#2B2620]">
                        {obj.name}
                      </div>
                      <div className="mt-0.5 text-[10px] text-[#6E6254] tabular-nums">
                        {obj.cost === 0 ? '基础标配' : `${formatMoney(obj.cost)} · ${getCostSourceLabel(obj.costSource)}`}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        ) : clock.phase === 'live_campus' ? (
          /* Live Classroom Action Bar */
          <div className="pointer-events-auto paper-surface animate-fade-in-up rounded-2xl border border-[#C28A52] px-2.5 py-2 sm:px-3.5 sm:py-2.5 shadow-xl [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-1.5">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-b border-[#E8DDCB] pb-1.5 sm:pb-2 [@media(max-height:500px)]:pb-1">
              <div className="flex min-w-[150px] flex-1 items-center gap-2 sm:min-w-[200px] sm:gap-2.5">
                <span className="shrink-0 rounded-md bg-[#1E4D3B] px-1.5 py-0.5 text-[10px] font-bold text-[#FAF6EE] sm:px-2">
                  {PHASE_SUB_LABELS[liveClass.phaseLabel]}
                </span>
                <div className="h-2 max-w-[220px] flex-1 overflow-hidden rounded-full bg-[#E8DDCB]">
                  <div
                    className="h-full rounded-full bg-[#1E4D3B] transition-all duration-150"
                    style={{ width: `${clampPct(liveClass.progressPct)}%` }}
                  />
                </div>
                <span className="text-[11px] font-bold text-[#8C5E32] tabular-nums">
                  {Math.round(liveClass.progressPct)}%
                </span>
              </div>

              <div className="flex items-center gap-2 text-[10.5px] tabular-nums sm:gap-3 sm:text-[11px]">
                <span className="text-[#355070]">
                  专注 <strong>{Math.round(liveClass.avgFocus)}</strong>
                </span>
                <span className="text-[#1E4D3B]">
                  听懂 <strong>{Math.round(liveClass.comprehension)}</strong>
                </span>
                <span className="text-[#8C5E32]">
                  纪律 <strong>{Math.round(liveClass.discipline)}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => onDispatch({ type: 'SKIP_LIVE_CYCLE' })}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#C28A52] bg-[#FDF0C7] px-2 py-0.5 text-[10.5px] font-bold text-[#7A5000] hover:bg-[#F5C451]/70 whitespace-nowrap sm:px-2.5 sm:py-1 sm:text-[11px]"
                >
                  <FastForward className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  跳过演绎
                </button>
              </div>
            </div>

            {/* 5 Classroom Tactical Skill Cards: 3+2 full-visibility grid on mobile, 5-in-a-row on md+ */}
            <div className="mt-3.5 grid grid-cols-6 gap-x-1.5 gap-y-3.5 md:mt-3.5 md:grid-cols-5 md:gap-1.5 [@media(max-height:500px)]:mt-2">
              {CLASSROOM_SKILLS.map((skill, idx) => {
                const cd = Math.max(0, liveClass.activeSkillCooldowns[skill.id] ?? 0);
                const onCd = cd > 0.05;
                const lowEnergy = world.player.motives.energy < skill.energyCost;
                const disabled = onCd || lowEnergy;
                const recBadge = !disabled ? recommendedSkillTags[skill.id] : undefined;
                const shortEffect = skill.shortEffect || SKILL_SHORT_FALLBACK[skill.id];
                return (
                  <button
                    key={skill.id}
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      onDispatch({
                        type: 'USE_CLASSROOM_SKILL',
                        skillId: skill.id,
                        targetStudentGuid: selectedStudentGuid ?? undefined,
                      })
                    }
                    title={skill.desc}
                    className={`relative flex cursor-pointer flex-col items-start rounded-xl border px-1.5 pt-2.5 pb-1.5 text-left transition sm:px-2 md:py-1.5 ${
                      idx < 3 ? 'col-span-2 md:col-span-1' : 'col-span-3 md:col-span-1'
                    } ${
                      disabled
                        ? 'cursor-not-allowed border-[#DFD1B8] bg-[#F1E8D8]/80 text-[#9B8E7C]'
                        : recBadge
                          ? 'border-[#C99415] bg-[#FFF8E2] text-[#2B2620] ring-2 ring-[#F5C451]/65 shadow-sm hover:bg-[#FDF0C7]'
                          : 'border-[#1E4D3B]/35 bg-[#FFFDF8] text-[#1E4D3B] hover:border-[#1E4D3B] hover:bg-[#E3F0E9]'
                    }`}
                  >
                    {recBadge && (
                      <span className="animate-pulse absolute -top-2.5 right-1 rounded-full bg-[#C99415] px-1.5 py-0.2 text-[8px] font-black text-white shadow-xs whitespace-nowrap sm:right-1.5 md:-top-2 md:text-[8.5px]">
                        {recBadge}
                      </span>
                    )}
                    <div className="flex w-full items-center justify-between gap-0.5 sm:gap-1">
                      <span className="flex min-w-0 items-center gap-0.5 text-[10.5px] font-bold sm:gap-1 sm:text-[11px]">
                        {SKILL_ICONS[skill.id]}
                        <span className="whitespace-nowrap">{skill.label}</span>
                      </span>
                      {onCd ? (
                        <span className="shrink-0 rounded bg-[#2B2620]/80 px-1 text-[9px] font-bold text-white tabular-nums">
                          {Math.ceil(cd)}s
                        </span>
                      ) : (
                        <span
                          className={`shrink-0 rounded px-1 text-[8.5px] font-bold tabular-nums sm:text-[9px] ${
                            lowEnergy
                              ? 'bg-[#FCE8E6] text-[#B52B2B]'
                              : 'bg-[#F1E8D8] text-[#7A5000]'
                          }`}
                        >
                          ⚡-{skill.energyCost}
                        </span>
                      )}
                    </div>
                    <div
                      className={`mt-0.5 w-full whitespace-nowrap text-[9px] leading-tight sm:text-[9.5px] [@media(max-height:500px)]:hidden ${
                        disabled ? 'text-[#A09483]' : 'text-[#5C4E3E]'
                      }`}
                    >
                      {shortEffect}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : clock.phase === 'planning' ? (
          /* Crisp Planning Status Bar */
          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DFD1B8] bg-[#FFFDF8]/92 px-3 py-2 shadow-md backdrop-blur-xs sm:px-4">
            <div className="flex items-center gap-1.5 text-[11.5px] text-[#5C4E3E] sm:gap-2 sm:text-xs">
              <span className="font-bold text-[#1E4D3B]">{world.career.schoolName}</span>
              <span className="text-[#C28A52]">·</span>
              <span>{getCycleShortLabel(clock.termIndex)}</span>
              <span className="hidden text-[#8C7B65] sm:inline">
                （可先在右侧微调日程，或直接开启本周期）
              </span>
            </div>
            <button
              type="button"
              onClick={() => onDispatch({ type: 'START_LIVE_CYCLE' })}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#1E4D3B] px-3.5 py-1.5 text-xs font-bold text-[#FAF6EE] shadow-xs transition hover:bg-[#2B674F] active:scale-[0.98] sm:px-4"
            >
              {world.schedule.apUsed === 0 ? (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-[#F5C451]" />
                  智能排班并开启演绎
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  开始本周期演绎
                </>
              )}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
};
