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
  onDispatch: (cmd: EngineCommand) => void;
}

const SCENE_TABS: Array<{ id: SceneId; label: string; icon: React.ReactNode }> = [
  { id: 'classroom', label: SCENE_LABELS.classroom, icon: <School className="h-3.5 w-3.5" /> },
  { id: 'office', label: SCENE_LABELS.office, icon: <BookOpen className="h-3.5 w-3.5" /> },
  { id: 'courtyard', label: SCENE_LABELS.courtyard, icon: <TreePine className="h-3.5 w-3.5" /> },
  { id: 'home', label: SCENE_LABELS.home, icon: <Home className="h-3.5 w-3.5" /> },
];

const SKILL_ICONS: Record<ClassroomSkillId, React.ReactNode> = {
  patrol: <Footprints className="h-3.5 w-3.5" />,
  cold_call: <Hand className="h-3.5 w-3.5" />,
  chalk_explain: <PenLine className="h-3.5 w-3.5" />,
  fun_expand: <Sparkles className="h-3.5 w-3.5" />,
  schedule_talk: <MessageSquareHeart className="h-3.5 w-3.5" />,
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
  onDispatch,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<CampusRenderer | null>(null);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [buildTrayOpen, setBuildTrayOpen] = useState(false);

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
    const next = Math.max(0.7, Math.min(1.8, Number((zoomLevel + delta).toFixed(2))));
    setZoomLevel(next);
    rendererRef.current?.setCameraZoom(next);
  };

  const handleResetCam = () => {
    setZoomLevel(1);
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
  const { liveClass, clock } = world;

  return (
    <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border-2 border-[#C28A52]/70 bg-[#EDE3D0] shadow-[inset_0_2px_10px_rgba(72,54,34,0.08)]">
      {/* Full-bleed Canvas2D Viewport */}
      <canvas
        ref={canvasRef}
        className="block h-full w-full touch-none select-none"
        aria-label="2.5D 校园实景"
      />

      {/* Top-Left Scene Switch Tabs */}
      <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
        <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-[#DFD1B8] bg-[#FFFDF8]/92 p-1 shadow-sm backdrop-blur-xs">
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
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition whitespace-nowrap ${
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
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#C28A52]/50 bg-[#FDF0C7]/85 px-2.5 py-1 text-xs font-bold text-[#7A5000] transition hover:bg-[#F5C451]/70 whitespace-nowrap"
            >
              <Building2 className="h-3.5 w-3.5" />
              治校
            </button>
          )}
        </div>
      </div>

      {/* Top-Right Zoom & Build Mode */}
      <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-1.5">
        <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-[#DFD1B8] bg-[#FFFDF8]/92 p-1 shadow-sm backdrop-blur-xs">
          <button
            type="button"
            onClick={() => handleZoom(0.15)}
            className="cursor-pointer rounded-lg p-1.5 text-[#5C4E3E] transition hover:bg-[#F1E8D8] hover:text-[#1E4D3B]"
            title="放大"
            aria-label="放大视角"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleZoom(-0.15)}
            className="cursor-pointer rounded-lg p-1.5 text-[#5C4E3E] transition hover:bg-[#F1E8D8] hover:text-[#1E4D3B]"
            title="缩小"
            aria-label="缩小视角"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleResetCam}
            className="cursor-pointer rounded-lg p-1.5 text-[#5C4E3E] transition hover:bg-[#F1E8D8] hover:text-[#1E4D3B]"
            title="复位视角"
            aria-label="复位视角"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={toggleBuildTray}
          className={`pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-sm transition backdrop-blur-xs ${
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

      {/* Hover Info Chip */}
      {hoverInfo && hoverInfo.kind !== 'tile' && (
        <div className="pointer-events-none absolute left-3 top-14 max-w-[260px] rounded-xl border border-[#DFD1B8] bg-[#FFFDF8]/95 px-3 py-2 text-xs shadow-md backdrop-blur-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-[#1E4D3B]">{hoverInfo.title}</span>
            {hoverInfo.condition !== undefined && (
              <span className="text-[10px] text-[#6E6254] tabular-nums">
                完好 {Math.round(hoverInfo.condition)}%
              </span>
            )}
          </div>
          {hoverInfo.subtitle && (
            <div className="mt-0.5 text-[11px] text-[#5C4E3E]">{hoverInfo.subtitle}</div>
          )}
          {hoverInfo.ads && hoverInfo.ads.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {hoverInfo.ads.slice(0, 3).map((ad, i) => (
                <span
                  key={i}
                  className="rounded bg-[#E3F0E9] px-1.5 py-0.5 text-[10px] font-medium text-[#1E4D3B]"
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
        <div className="paper-surface animate-fade-in-up absolute right-3 top-16 w-[216px] rounded-xl border border-[#C28A52] p-3 shadow-lg">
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
          <button
            type="button"
            onClick={onOpenClassTab}
            className="mt-2 w-full cursor-pointer rounded-lg border border-[#1E4D3B]/30 bg-[#E3F0E9] py-1 text-[11px] font-bold text-[#1E4D3B] hover:bg-[#D2E7DC]"
          >
            打开完整学生档案
          </button>
        </div>
      )}

      {/* Bottom Contextual Toolbar */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3">
        {inBuildMode ? (
          /* Build & Decorate Catalog Bar */
          <div className="pointer-events-auto paper-surface animate-fade-in-up rounded-2xl border-2 border-[#C28A52] p-2.5 shadow-xl">
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-serif-title font-bold text-[#1E4D3B]">
                  {SCENE_LABELS[world.activeScene]}布置图鉴
                </span>
                <span className="rounded bg-[#E3F0E9] px-1.5 py-0.5 text-[10px] font-bold text-[#1E4D3B]">
                  当前评分 {activeSceneScore} ({roomGrade.grade})
                </span>
                <span className="text-[11px] text-[#6E6254] tabular-nums">
                  班费 {formatMoney(world.career.classFund)} · 个人 {formatMoney(world.player.money)}
                </span>
                {buildModeDefId && (
                  <span className="rounded bg-[#FDF0C7] px-1.5 py-0.5 text-[10px] font-bold text-[#8A5A00]">
                    点击画布绿框空地摆放
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={exitBuildMode}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#1E4D3B] px-3 py-1 text-[11px] font-bold text-[#FAF6EE] hover:bg-[#2B674F]"
              >
                <X className="h-3.5 w-3.5" />
                退出布置
              </button>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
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
                      className={`flex w-[152px] shrink-0 cursor-pointer flex-col rounded-xl border p-2 text-left transition ${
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
          <div className="pointer-events-auto paper-surface animate-fade-in-up rounded-2xl border border-[#C28A52] px-3.5 py-2.5 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E8DDCB]">
              <div className="flex items-center gap-2.5 min-w-[200px] flex-1">
                <span className="shrink-0 rounded-md bg-[#1E4D3B] px-2 py-0.5 text-[10px] font-bold text-[#FAF6EE]">
                  {PHASE_SUB_LABELS[liveClass.phaseLabel]}
                </span>
                <div className="h-2 flex-1 max-w-[220px] overflow-hidden rounded-full bg-[#E8DDCB]">
                  <div
                    className="h-full rounded-full bg-[#1E4D3B] transition-all duration-150"
                    style={{ width: `${clampPct(liveClass.progressPct)}%` }}
                  />
                </div>
                <span className="text-[11px] font-bold text-[#8C5E32] tabular-nums">
                  {Math.round(liveClass.progressPct)}%
                </span>
              </div>

              <div className="flex items-center gap-3 text-[11px] tabular-nums">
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
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#C28A52] bg-[#FDF0C7] px-2.5 py-1 text-[11px] font-bold text-[#7A5000] hover:bg-[#F5C451]/70"
                >
                  <FastForward className="h-3.5 w-3.5" />
                  跳过演绎
                </button>
              </div>
            </div>

            {/* 5 Classroom Skill Buttons */}
            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {CLASSROOM_SKILLS.map((skill) => {
                const cd = Math.max(0, liveClass.activeSkillCooldowns[skill.id] ?? 0);
                const onCd = cd > 0.05;
                const lowEnergy = world.player.motives.energy < skill.energyCost;
                const disabled = onCd || lowEnergy;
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
                    className={`relative flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-bold transition ${
                      disabled
                        ? 'cursor-not-allowed border-[#DFD1B8] bg-[#F1E8D8]/80 text-[#9B8E7C]'
                        : 'border-[#1E4D3B]/40 bg-[#FFFDF8] text-[#1E4D3B] hover:border-[#1E4D3B] hover:bg-[#E3F0E9]'
                    }`}
                  >
                    {SKILL_ICONS[skill.id]}
                    <span className="truncate">{skill.label}</span>
                    {onCd && (
                      <span className="rounded bg-[#2B2620]/75 px-1 text-[9.5px] text-white tabular-nums">
                        {cd.toFixed(0)}s
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ) : clock.phase === 'planning' ? (
          /* Crisp Planning Status Bar */
          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DFD1B8] bg-[#FFFDF8]/92 px-4 py-2 shadow-md backdrop-blur-xs">
            <div className="flex items-center gap-2 text-xs text-[#5C4E3E]">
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
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#1E4D3B] px-4 py-1.5 text-xs font-bold text-[#FAF6EE] shadow-xs transition hover:bg-[#2B674F] active:scale-[0.98]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              开始本周期
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
};
