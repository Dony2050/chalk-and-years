// ============================================================================
// 2.5D 等轴测校园主渲染引擎（独立 60FPS RAF 循环、HiDPI、离屏缓存、交互与建造）
// ============================================================================

import { getSmartObject } from '../data';
import type {
  LiveActor,
  Motives,
  ProfessionalSkills,
  SceneId,
  Season,
  SmartObjectDef,
  SmartObjectInstance,
  StudentEntity,
  StudentLiveState,
  TimeOfDay,
  WeatherType,
  WorldState,
} from '../engine/types';
import {
  clampCameraPan,
  clampZoom,
  computeFitZoom,
  computeMapOrigin,
  depthKey,
  gridToScreen,
  isInsideMap,
  lerp,
  screenToGrid,
  traceIsoRect,
} from './IsoMath';
import { ParticleAndFX, type BurstParticleKind } from './ParticleAndFX';
import {
  drawLiveActor,
  drawSmartObject,
  drawStudentAtDesk,
} from './ProceduralSprites';
import {
  SCENE_MAPS,
  drawSceneBase,
  drawSunbeams,
  getStudentDeskPosition,
} from './SceneMaps';

export interface HoverInfo {
  kind: 'student' | 'object' | 'tile';
  tileX: number;
  tileY: number;
  title: string;
  subtitle?: string;
  condition?: number;
  ads?: string[];
  studentGuid?: string;
  objectGuid?: string;
  liveState?: StudentLiveState;
  validPlacement?: boolean;
  reason?: string;
  hintText?: string;
  actionable?: boolean;
}

export interface CampusRendererCallbacks {
  onClickStudent?: (guid: string) => void;
  onClickObject?: (guid: string) => void;
  onPlaceObject?: (defId: string, scene: SceneId, tileX: number, tileY: number) => void;
  onHoverChange?: (info: HoverInfo | null) => void;
  onZoomChange?: (zoom: number) => void;
}

interface SmoothPos {
  gx: number;
  gy: number;
  scene: SceneId;
}

interface HitBox {
  kind: 'student' | 'object';
  guid: string;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  depth: number;
}

const LIVE_STATE_LABELS: Record<StudentLiveState, string> = {
  listening: '专注听讲',
  inspired: '灵感顿悟',
  sleepy: '打瞌睡',
  chatting: '小声议论',
  phone: '偷看手机',
  confused: '一脸困惑',
  anxious: '略显焦虑',
};

const ACTIONABLE_STUDENT_STATES = new Set<StudentLiveState>([
  'sleepy',
  'confused',
  'chatting',
  'phone',
  'anxious',
]);

const MOTIVE_SHORT_LABELS: Record<keyof Motives, string> = {
  energy: '精力',
  health: '嗓音',
  mood: '心态',
  stress: '压力',
  social: '社交',
};

const SKILL_SHORT_LABELS: Record<keyof ProfessionalSkills, string> = {
  subject: '学科',
  pedagogy: '教学',
  classMgmt: '控班',
  communication: '沟通',
  research: '教研',
  leadership: '领导',
};

function formatObjectBenefitSummary(def: SmartObjectDef): string {
  const ad = def.advertisements[0];
  if (!ad) return '';
  const parts: string[] = [];
  const motiveKeys = Object.keys(MOTIVE_SHORT_LABELS) as Array<keyof Motives>;
  for (const key of motiveKeys) {
    const val = ad.motiveDeltas[key];
    if (typeof val === 'number' && Number.isFinite(val) && Math.round(val) !== 0) {
      const r = Math.round(val);
      parts.push(`${MOTIVE_SHORT_LABELS[key]}${r > 0 ? `+${r}` : r}`);
    }
  }
  if (ad.skillDeltas) {
    const skillKeys = Object.keys(SKILL_SHORT_LABELS) as Array<keyof ProfessionalSkills>;
    for (const key of skillKeys) {
      const val = ad.skillDeltas[key];
      if (typeof val === 'number' && Number.isFinite(val) && Math.round(val) !== 0) {
        const r = Math.round(val);
        parts.push(`${SKILL_SHORT_LABELS[key]}${r > 0 ? `+${r}` : r}`);
      }
    }
  }
  return parts.slice(0, 3).join(' · ');
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return !(ax + aw <= bx || bx + bw <= ax || ay + ah <= by || by + bh <= ay);
}

export class CampusRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private getState: () => WorldState;
  private callbacks: CampusRendererCallbacks;
  private fx = new ParticleAndFX();

  private rafId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private lastTimestamp = 0;
  private animTime = 0;

  private viewW = 960;
  private viewH = 560;
  private dpr = 1;

  // 相机状态
  private zoom = 1.05;
  private userZoomed = false;
  private lastReportedZoom = -1;
  private panX = 0;
  private panY = 0;
  private wasHidden = false;

  // 多点指针与触控手势交互
  private activePointers = new Map<number, { x: number; y: number; pointerType: string }>();
  private singlePointerId: number | null = null;
  private isDragging = false;
  private dragMoved = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private panStartX = 0;
  private panStartY = 0;
  private pinchActive = false;
  private pinchInitialDist = 0;
  private pinchInitialZoom = 1;
  private pinchLastMidX = 0;
  private pinchLastMidY = 0;
  private suppressTapUntilAllUp = false;
  private pointerX = -999;
  private pointerY = -999;
  private hoverTile: { gx: number; gy: number } | null = null;
  private hoveredGuid: string | null = null;
  private lastHoverKey = '';

  // 建造/布置模式
  private buildDefId: string | null = null;
  private invalidPlaceFlash: {
    scene: SceneId;
    tx: number;
    ty: number;
    w: number;
    h: number;
    until: number;
  } | null = null;

  // 角色平滑插值缓存
  private smoothActors = new Map<string, SmoothPos>();
  private lastScene: SceneId | null = null;
  private hitBoxes: HitBox[] = [];

  // 静态底盘离屏缓存
  private bgCache: HTMLCanvasElement | null = null;
  private bgCacheKey = '';

  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundPointerCancel: (e: PointerEvent) => void;
  private boundPointerLeave: (e: PointerEvent) => void;
  private boundWindowBlur: () => void;
  private boundWheel: (e: WheelEvent) => void;

  constructor(
    canvas: HTMLCanvasElement,
    getState: () => WorldState,
    callbacks: CampusRendererCallbacks = {}
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('无法初始化 2D Canvas 渲染上下文');
    }
    this.ctx = context;
    this.getState = getState;
    this.callbacks = callbacks;

    this.boundPointerDown = this.handlePointerDown.bind(this);
    this.boundPointerMove = this.handlePointerMove.bind(this);
    this.boundPointerUp = this.handlePointerUp.bind(this);
    this.boundPointerCancel = this.handlePointerUp.bind(this);
    this.boundPointerLeave = this.handlePointerLeave.bind(this);
    this.boundWindowBlur = this.resetPointerState.bind(this);
    this.boundWheel = this.handleWheel.bind(this);
  }

  public start(): void {
    this.resize();
    this.canvas.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointermove', this.boundPointerMove);
    window.addEventListener('pointerup', this.boundPointerUp);
    window.addEventListener('pointercancel', this.boundPointerCancel);
    window.addEventListener('blur', this.boundWindowBlur);
    this.canvas.addEventListener('pointerleave', this.boundPointerLeave);
    this.canvas.addEventListener('wheel', this.boundWheel, { passive: false });

    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas.parentElement);
    }

    if (this.rafId === null) {
      this.lastTimestamp = performance.now();
      const loop = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
        this.lastTimestamp = now;
        this.animTime += dt;
        this.renderFrame(dt);
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    this.canvas.removeEventListener('pointerdown', this.boundPointerDown);
    window.removeEventListener('pointermove', this.boundPointerMove);
    window.removeEventListener('pointerup', this.boundPointerUp);
    window.removeEventListener('pointercancel', this.boundPointerCancel);
    window.removeEventListener('blur', this.boundWindowBlur);
    this.canvas.removeEventListener('pointerleave', this.boundPointerLeave);
    this.canvas.removeEventListener('wheel', this.boundWheel);
    this.resetPointerState();
    this.bgCache = null;
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : this.canvas.getBoundingClientRect();
    // 隐藏或 0 尺寸容器（例如手机端切到其他 Tab）跳过，防止误设为 320x240
    if (rect.width < 10 || rect.height < 10) {
      this.wasHidden = true;
      return;
    }

    const nextW = Math.round(rect.width);
    const nextH = Math.round(rect.height);
    const nextDpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    const sizeChanged = Math.abs(nextW - this.viewW) > 12 || Math.abs(nextH - this.viewH) > 12;
    const recovering = this.wasHidden;
    this.wasHidden = false;

    this.viewW = nextW;
    this.viewH = nextH;
    this.dpr = nextDpr;

    this.canvas.width = Math.round(nextW * nextDpr);
    this.canvas.height = Math.round(nextH * nextDpr);
    this.canvas.style.width = `${nextW}px`;
    this.canvas.style.height = `${nextH}px`;

    const state = this.getState();
    const spec = SCENE_MAPS[state.activeScene];
    if (!this.userZoomed) {
      this.zoom = computeFitZoom(nextW, nextH, spec.width, spec.height);
    }
    const clamped = clampCameraPan(this.panX, this.panY, nextW, nextH, spec.width, spec.height, this.zoom);
    this.panX = clamped.x;
    this.panY = clamped.y;
    if (recovering || sizeChanged || this.bgCacheKey !== '') {
      this.bgCacheKey = '';
    }
    this.reportZoomChange(recovering);
  }

  public setBuildMode(defId: string | null): void {
    this.buildDefId = defId;
    this.invalidPlaceFlash = null;
    this.canvas.style.cursor = defId ? 'crosshair' : 'grab';
    this.lastHoverKey = '';
  }

  public getBuildMode(): string | null {
    return this.buildDefId;
  }

  public setCameraZoom(z: number): void {
    this.userZoomed = true;
    this.zoom = clampZoom(z);
    const spec = SCENE_MAPS[this.getState().activeScene];
    const clamped = clampCameraPan(this.panX, this.panY, this.viewW, this.viewH, spec.width, spec.height, this.zoom);
    this.panX = clamped.x;
    this.panY = clamped.y;
    this.bgCacheKey = '';
    this.reportZoomChange();
  }

  public resetCamera(): void {
    this.userZoomed = false;
    const spec = SCENE_MAPS[this.getState().activeScene];
    this.zoom = computeFitZoom(this.viewW, this.viewH, spec.width, spec.height);
    this.panX = 0;
    this.panY = 0;
    this.bgCacheKey = '';
    this.reportZoomChange(true);
  }

  private reportZoomChange(force = false): void {
    if (!this.callbacks.onZoomChange) return;
    if (force || Math.abs(this.zoom - this.lastReportedZoom) >= 0.01) {
      this.lastReportedZoom = this.zoom;
      this.callbacks.onZoomChange(Number(this.zoom.toFixed(3)));
    }
  }

  private resetPointerState(): void {
    this.activePointers.clear();
    this.singlePointerId = null;
    this.isDragging = false;
    this.dragMoved = false;
    this.pinchActive = false;
    this.suppressTapUntilAllUp = false;
    this.canvas.style.cursor = this.buildDefId ? 'crosshair' : 'grab';
  }

  public pushFloatingText(scene: SceneId, tileX: number, tileY: number, text: string, color: string): void {
    this.fx.pushFloatingText(scene, tileX, tileY, text, color);
  }

  public pushParticle(scene: SceneId, kind: BurstParticleKind, tileX: number, tileY: number): void {
    this.fx.pushParticle(scene, kind, tileX, tileY);
  }

  // --------------------------------------------------------------------------
  // 指针与缩放事件处理
  // --------------------------------------------------------------------------

  private handlePointerDown(e: PointerEvent): void {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const rect = this.canvas.getBoundingClientRect();
    this.activePointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      pointerType: e.pointerType,
    });

    if (this.activePointers.size === 1) {
      this.pointerX = e.clientX - rect.left;
      this.pointerY = e.clientY - rect.top;
      this.singlePointerId = e.pointerId;
      this.isDragging = true;
      this.dragMoved = false;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.panStartX = this.panX;
      this.panStartY = this.panY;
      if (!this.buildDefId && e.pointerType !== 'touch') {
        this.canvas.style.cursor = 'grabbing';
      }
    } else if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      const p1 = pts[0]!;
      const p2 = pts[1]!;
      this.pinchActive = true;
      this.suppressTapUntilAllUp = true;
      this.isDragging = false;
      this.dragMoved = true;
      this.pinchInitialDist = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      this.pinchInitialZoom = this.zoom;
      this.pinchLastMidX = (p1.x + p2.x) * 0.5;
      this.pinchLastMidY = (p1.y + p2.y) * 0.5;
    } else {
      this.suppressTapUntilAllUp = true;
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    if (!this.activePointers.has(e.pointerId)) {
      if (e.pointerType !== 'touch') {
        this.pointerX = e.clientX - rect.left;
        this.pointerY = e.clientY - rect.top;
      }
      return;
    }

    this.activePointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      pointerType: e.pointerType,
    });

    if (this.pinchActive && this.activePointers.size >= 2) {
      const pts = Array.from(this.activePointers.values());
      const p1 = pts[0]!;
      const p2 = pts[1]!;
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const midX = (p1.x + p2.x) * 0.5;
      const midY = (p1.y + p2.y) * 0.5;
      const dMidX = midX - this.pinchLastMidX;
      const dMidY = midY - this.pinchLastMidY;
      this.pinchLastMidX = midX;
      this.pinchLastMidY = midY;

      const prevZoom = this.zoom;
      const nextZoom = clampZoom(
        this.pinchInitialZoom * (dist / Math.max(10, this.pinchInitialDist))
      );
      this.userZoomed = true;
      const localMidX = midX - rect.left;
      const localMidY = midY - rect.top;
      const dxCenter = localMidX - this.viewW * 0.5;
      const dyCenter = localMidY - this.viewH * 0.52;
      const ratio = nextZoom / Math.max(0.01, prevZoom);
      const rawPanX = dxCenter - (dxCenter - this.panX) * ratio + dMidX;
      const rawPanY = dyCenter - (dyCenter - this.panY) * ratio + dMidY;

      this.zoom = nextZoom;
      const spec = SCENE_MAPS[this.getState().activeScene];
      const clamped = clampCameraPan(
        rawPanX,
        rawPanY,
        this.viewW,
        this.viewH,
        spec.width,
        spec.height,
        this.zoom
      );
      this.panX = clamped.x;
      this.panY = clamped.y;
      if (Math.abs(nextZoom - prevZoom) > 0.002) {
        this.bgCacheKey = '';
      }
      this.reportZoomChange();
      return;
    }

    if (this.isDragging && e.pointerId === this.singlePointerId) {
      this.pointerX = e.clientX - rect.left;
      this.pointerY = e.clientY - rect.top;
      const dx = e.clientX - this.dragStartX;
      const dy = e.clientY - this.dragStartY;
      const moveThreshold = e.pointerType === 'touch' ? 10 : 6;
      if (Math.hypot(dx, dy) >= moveThreshold) {
        this.dragMoved = true;
      }
      if (this.dragMoved) {
        const spec = SCENE_MAPS[this.getState().activeScene];
        const clamped = clampCameraPan(
          this.panStartX + dx,
          this.panStartY + dy,
          this.viewW,
          this.viewH,
          spec.width,
          spec.height,
          this.zoom
        );
        this.panX = clamped.x;
        this.panY = clamped.y;
      }
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    const isCancel = e.type === 'pointercancel';
    const tracked = this.activePointers.get(e.pointerId);
    this.activePointers.delete(e.pointerId);
    if (!tracked) return;

    if (this.pinchActive) {
      if (this.activePointers.size < 2) {
        this.pinchActive = false;
        if (this.activePointers.size === 1) {
          const [remId, remPos] = this.activePointers.entries().next().value as [
            number,
            { x: number; y: number; pointerType: string },
          ];
          this.singlePointerId = remId;
          this.isDragging = true;
          this.dragMoved = true;
          this.dragStartX = remPos.x;
          this.dragStartY = remPos.y;
          this.panStartX = this.panX;
          this.panStartY = this.panY;
        } else {
          this.isDragging = false;
          this.singlePointerId = null;
          this.suppressTapUntilAllUp = false;
          this.pointerX = -999;
          this.pointerY = -999;
          this.hoverTile = null;
        }
      }
      return;
    }

    if (e.pointerId !== this.singlePointerId) {
      if (this.activePointers.size === 0) {
        this.suppressTapUntilAllUp = false;
      }
      return;
    }

    const isTouch = tracked.pointerType === 'touch';
    const wasTap = !isCancel && !this.dragMoved && !this.suppressTapUntilAllUp;
    this.isDragging = false;
    this.singlePointerId = null;
    if (this.activePointers.size === 0) {
      this.suppressTapUntilAllUp = false;
    }
    this.canvas.style.cursor = this.buildDefId ? 'crosshair' : this.hoveredGuid ? 'pointer' : 'grab';

    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (isTouch) {
      this.pointerX = -999;
      this.pointerY = -999;
      this.hoverTile = null;
      this.hoveredGuid = null;
      if (this.lastHoverKey !== '') {
        this.lastHoverKey = '';
        this.callbacks.onHoverChange?.(null);
      }
    }

    if (!wasTap) return;
    if (sx < 0 || sy < 0 || sx > rect.width || sy > rect.height) return;

    const state = this.getState();
    const scene = state.activeScene;
    const spec = SCENE_MAPS[scene];
    const origin = computeMapOrigin(this.viewW, this.viewH, spec.width, spec.height, this.zoom, this.panX, this.panY, spec.wallHeight);

    // 建造模式下轻点绿框空地直接放置（不依赖 PC hover）
    if (this.buildDefId) {
      const gp = screenToGrid(sx, sy, origin.x, origin.y, this.zoom);
      const tx = Math.floor(gp.gx);
      const ty = Math.floor(gp.gy);
      const check = this.checkPlacement(state, this.buildDefId, scene, tx, ty);
      if (check.valid) {
        this.invalidPlaceFlash = null;
        this.callbacks.onPlaceObject?.(this.buildDefId, scene, tx, ty);
      } else {
        const w = Math.max(1, check.def?.widthTiles ?? 1);
        const h = Math.max(1, check.def?.heightTiles ?? 1);
        const clampedX = Math.max(0, Math.min(spec.width - 1, tx));
        const clampedY = Math.max(0, Math.min(spec.height - 1, ty));
        if (isInsideMap(tx, ty, spec.width, spec.height)) {
          this.invalidPlaceFlash = {
            scene,
            tx,
            ty,
            w,
            h,
            until: this.animTime + 0.55,
          };
        }
        this.fx.pushFloatingText(
          scene,
          clampedX + 0.5,
          clampedY + 0.5,
          check.reason || '此处无法摆放',
          '#D64545'
        );
      }
      return;
    }

    // 普通模式：触控自动放宽热区并优先选离点击点最近的前景目标
    const hit = this.pickHit(sx, sy, isTouch);
    if (hit) {
      if (hit.kind === 'student') {
        this.callbacks.onClickStudent?.(hit.guid);
      } else {
        this.callbacks.onClickObject?.(hit.guid);
      }
    }
  }

  private handlePointerLeave(e: PointerEvent): void {
    if (e.pointerType === 'touch' || this.activePointers.size > 0) return;
    this.pointerX = -999;
    this.pointerY = -999;
    this.hoverTile = null;
    this.hoveredGuid = null;
    if (!this.isDragging) {
      this.canvas.style.cursor = this.buildDefId ? 'crosshair' : 'grab';
    }
    if (this.lastHoverKey !== '') {
      this.lastHoverKey = '';
      this.callbacks.onHoverChange?.(null);
    }
  }

  private handleWheel(e: WheelEvent): void {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.92 : 1.09;
    this.setCameraZoom(this.zoom * factor);
  }

  private pickHit(sx: number, sy: number, isTouch = false): HitBox | null {
    const pad = isTouch ? 12 : 0;
    let best: HitBox | null = null;
    let bestDist = Infinity;
    for (const h of this.hitBoxes) {
      const rx = Math.max(1, h.rx + pad);
      const ry = Math.max(1, h.ry + pad);
      const dx = (sx - h.cx) / rx;
      const dy = (sy - h.cy) / ry;
      const normDist = dx * dx + dy * dy;
      if (normDist <= 1.0) {
        if (isTouch) {
          if (
            !best ||
            (Math.abs(normDist - bestDist) < 0.06
              ? h.depth > best.depth
              : normDist < bestDist)
          ) {
            best = h;
            bestDist = normDist;
          }
        } else if (!best || h.depth >= best.depth) {
          best = h;
          bestDist = normDist;
        }
      }
    }
    return best;
  }

  private checkPlacement(
    state: WorldState,
    defId: string,
    scene: SceneId,
    tileX: number,
    tileY: number
  ): { valid: boolean; reason?: string; def?: SmartObjectDef } {
    const def = getSmartObject(defId);
    if (!def) return { valid: false, reason: '未知物件' };
    if (def.scene !== scene) return { valid: false, reason: '需切换至对应场景' };
    const spec = SCENE_MAPS[scene];
    const w = Math.max(1, def.widthTiles);
    const h = Math.max(1, def.heightTiles);
    if (!isInsideMap(tileX, tileY, spec.width, spec.height) || !isInsideMap(tileX + w - 1, tileY + h - 1, spec.width, spec.height)) {
      return { valid: false, reason: '超出边界', def };
    }
    if (scene === 'classroom' && def.spriteType !== 'rug') {
      if (rectsOverlap(tileX, tileY, w, h, 2, 3, 7, 5)) {
        return { valid: false, reason: '课桌保留区', def };
      }
    }
    for (const obj of state.objects) {
      if (obj.scene !== scene) continue;
      const exDef = getSmartObject(obj.defId);
      const ew = Math.max(1, exDef?.widthTiles ?? 1);
      const eh = Math.max(1, exDef?.heightTiles ?? 1);
      if (rectsOverlap(tileX, tileY, w, h, obj.tileX, obj.tileY, ew, eh)) {
        return { valid: false, reason: `与「${exDef?.name ?? '物品'}」重叠`, def };
      }
    }
    return { valid: true, def };
  }

  // --------------------------------------------------------------------------
  // 主帧渲染
  // --------------------------------------------------------------------------

  private renderFrame(dt: number): void {
    const parent = this.canvas.parentElement;
    if (parent && (parent.clientWidth < 10 || parent.clientHeight < 10)) {
      this.wasHidden = true;
      return;
    }
    if (this.wasHidden || this.canvas.width === 0 || this.canvas.height === 0) {
      this.resize();
      if (this.wasHidden || this.canvas.width === 0 || this.canvas.height === 0) {
        return;
      }
    }

    const ctx = this.ctx;
    const state = this.getState();
    const scene = state.activeScene;
    const spec = SCENE_MAPS[scene];
    const season = state.clock.season;
    const timeOfDay = state.clock.timeOfDay;
    const weather = state.clock.weather;
    const housing = state.player.housing;

    if (this.lastScene !== scene) {
      this.lastScene = scene;
      this.smoothActors.clear();
      this.bgCacheKey = '';
      this.hoveredGuid = null;
      this.invalidPlaceFlash = null;
      if (!this.userZoomed) {
        this.zoom = computeFitZoom(this.viewW, this.viewH, spec.width, spec.height);
        this.reportZoomChange();
      }
    }

    this.fx.update(dt, season, weather);

    const origin = computeMapOrigin(
      this.viewW,
      this.viewH,
      spec.width,
      spec.height,
      this.zoom,
      this.panX,
      this.panY,
      spec.wallHeight
    );

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 1. 温暖故事书天空/纸张外背景
    this.drawSkyBackdrop(ctx, scene, season, timeOfDay, weather);

    // 2. 地面、墙壁与动态四季窗景（静止地板墙体层使用离屏缓存，若窗景需动则轻量重绘）
    const animBucket = Math.floor(this.animTime * 4);
    const cacheKey = `${scene}|${season}|${timeOfDay}|${weather}|${housing}|${this.viewW}x${this.viewH}|${this.dpr}|${this.zoom.toFixed(3)}|${Math.round(this.panX)}|${Math.round(this.panY)}|${animBucket % 16}`;
    if (!this.bgCache || this.bgCacheKey !== cacheKey) {
      this.ensureBgCache(scene, season, timeOfDay, weather, housing, origin.x, origin.y, cacheKey);
    }
    if (this.bgCache) {
      ctx.drawImage(this.bgCache, 0, 0, this.viewW, this.viewH);
    }

    // 3. 建造模式网格辅助线（直接高亮可摆放的绿色空地）
    if (this.buildDefId) {
      this.drawBuildGrid(ctx, state, scene, this.buildDefId, origin.x, origin.y);
    }

    // 4. 收集并深度排序所有可绘制实体 (家具 / 学生课桌 / 教师 / 同事)
    this.hitBoxes = [];
    const renderItems: Array<{ depth: number; draw: () => void }> = [];

    // 4a. 智能物件
    for (const obj of state.objects) {
      if (obj.scene !== scene) continue;
      const def = getSmartObject(obj.defId);
      const w = Math.max(1, def?.widthTiles ?? 1);
      const h = Math.max(1, def?.heightTiles ?? 1);
      const isFlat = (def?.spriteType ?? '').includes('rug') || (def?.spriteType ?? '').includes('mat');
      const d = isFlat ? depthKey(obj.tileX, obj.tileY, -2.5) : depthKey(obj.tileX + w * 0.5, obj.tileY + h * 0.5, 0);

      const center = gridToScreen(obj.tileX + w * 0.5, obj.tileY + h * 0.5, origin.x, origin.y, this.zoom, 16);
      this.hitBoxes.push({
        kind: 'object',
        guid: obj.guid,
        cx: center.x,
        cy: center.y,
        rx: (16 + w * 14) * this.zoom,
        ry: (18 + h * 9) * this.zoom,
        depth: d,
      });

      const isHov = this.hoveredGuid === obj.guid && !this.buildDefId;
      renderItems.push({
        depth: d,
        draw: () =>
          drawSmartObject(ctx, obj, def, origin.x, origin.y, this.zoom, timeOfDay, housing, this.animTime, isHov),
      });
    }

    // 4b. 教室课桌与在座学生
    const showStudentBubbles =
      state.clock.phase === 'live_campus' &&
      (state.liveClass.phaseLabel === 'morning_read' || state.liveClass.phaseLabel === 'lecture') &&
      timeOfDay !== 'night';
    if (scene === 'classroom') {
      for (const stu of state.cohort.students) {
        const pos = getStudentDeskPosition(stu.seatRow, stu.seatCol);
        const d = depthKey(pos.gx + 0.45, pos.gy + 0.52, 0.2);
        const sp = gridToScreen(pos.gx + 0.45, pos.gy + 0.5, origin.x, origin.y, this.zoom, 16);
        this.hitBoxes.push({
          kind: 'student',
          guid: stu.guid,
          cx: sp.x,
          cy: sp.y,
          rx: 20 * this.zoom,
          ry: 24 * this.zoom,
          depth: d + 0.4,
        });

        const isHov = this.hoveredGuid === stu.guid && !this.buildDefId;
        renderItems.push({
          depth: d,
          draw: () =>
            drawStudentAtDesk(
              ctx,
              stu,
              pos.gx,
              pos.gy,
              origin.x,
              origin.y,
              this.zoom,
              this.animTime,
              isHov,
              showStudentBubbles
            ),
        });
      }
    }

    // 4c. 自由移动角色（主角教师 + 当前场景同事/家人）
    const suppressTeacherNoiseBubble =
      state.clock.phase === 'live_campus' &&
      (state.liveClass.phaseLabel === 'morning_read' || state.liveClass.phaseLabel === 'lecture');
    const actors: LiveActor[] = [];
    if (state.teacherActor.scene === scene) actors.push(state.teacherActor);
    for (const c of state.colleagueActors) {
      if (c.scene === scene) actors.push(c);
    }

    for (const actor of actors) {
      const sp = this.updateSmoothActor(actor, scene, dt);
      const d = depthKey(sp.gx + 0.5, sp.gy + 0.5, 0.35);
      const app = actor.role === 'teacher' ? state.player.appearance : undefined;
      renderItems.push({
        depth: d,
        draw: () =>
          drawLiveActor(
            ctx,
            actor,
            sp.gx,
            sp.gy,
            origin.x,
            origin.y,
            this.zoom,
            this.animTime,
            app,
            suppressTeacherNoiseBubble
          ),
      });
    }

    renderItems.sort((a, b) => a.depth - b.depth);
    for (const item of renderItems) {
      item.draw();
    }

    // 5. 建造模式幽灵预览与无效放置红框闪烁提醒
    if (this.buildDefId && this.hoverTile) {
      this.drawBuildGhost(ctx, state, scene, this.buildDefId, this.hoverTile.gx, this.hoverTile.gy, origin.x, origin.y);
    }
    if (this.invalidPlaceFlash) {
      if (this.invalidPlaceFlash.scene === scene && this.animTime < this.invalidPlaceFlash.until) {
        const f = this.invalidPlaceFlash;
        const pulse = 0.25 + 0.25 * Math.sin(this.animTime * 28);
        ctx.save();
        traceIsoRect(ctx, f.tx, f.ty, f.w, f.h, origin.x, origin.y, this.zoom, 0.9);
        ctx.fillStyle = `rgba(214, 69, 69, ${pulse.toFixed(3)})`;
        ctx.fill();
        ctx.strokeStyle = '#B82E2E';
        ctx.lineWidth = Math.max(2, 2.6 * this.zoom);
        ctx.stroke();
        ctx.restore();
      } else {
        this.invalidPlaceFlash = null;
      }
    }

    // 6. 窗边斜射金色阳光柱（位于地板家具之上，轻透暖光）
    drawSunbeams(ctx, scene, timeOfDay, weather, origin.x, origin.y, this.zoom);

    // 7. 爆发粒子与浮动文字
    this.fx.drawBurstsAndTexts(ctx, scene, origin.x, origin.y, this.zoom);

    // 8. 昼夜氛围光晕叠加
    this.drawTimeOfDayOverlay(ctx, timeOfDay, weather);

    // 9. 环境四季漂浮粒子
    this.fx.drawAmbient(ctx, this.viewW, this.viewH, scene, season, weather);

    // 10. 更新悬停反馈
    this.updateHover(state, scene, origin.x, origin.y);

    ctx.restore();
  }

  private ensureBgCache(
    scene: SceneId,
    season: Season,
    timeOfDay: TimeOfDay,
    weather: WeatherType,
    housing: WorldState['player']['housing'],
    originX: number,
    originY: number,
    key: string
  ): void {
    const cw = Math.max(1, Math.round(this.viewW * this.dpr));
    const ch = Math.max(1, Math.round(this.viewH * this.dpr));
    if (!this.bgCache) {
      this.bgCache = document.createElement('canvas');
    }
    if (this.bgCache.width !== cw || this.bgCache.height !== ch) {
      this.bgCache.width = cw;
      this.bgCache.height = ch;
    }
    const bctx = this.bgCache.getContext('2d');
    if (!bctx) return;
    bctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    bctx.clearRect(0, 0, this.viewW, this.viewH);
    drawSceneBase(bctx, scene, season, timeOfDay, weather, housing, originX, originY, this.zoom, this.animTime);
    this.bgCacheKey = key;
  }

  private updateSmoothActor(actor: LiveActor, scene: SceneId, dt: number): SmoothPos {
    const existing = this.smoothActors.get(actor.guid);
    if (!existing || existing.scene !== scene || Math.hypot(existing.gx - actor.tileX, existing.gy - actor.tileY) > 3.5) {
      const fresh: SmoothPos = { gx: actor.tileX, gy: actor.tileY, scene };
      this.smoothActors.set(actor.guid, fresh);
      return fresh;
    }
    const t = Math.min(1, dt * 8.5);
    existing.gx = lerp(existing.gx, actor.tileX, t);
    existing.gy = lerp(existing.gy, actor.tileY, t);
    return existing;
  }

  private drawSkyBackdrop(
    ctx: CanvasRenderingContext2D,
    scene: SceneId,
    season: Season,
    timeOfDay: TimeOfDay,
    weather: WeatherType
  ): void {
    const grad = ctx.createLinearGradient(0, 0, 0, this.viewH);
    if (timeOfDay === 'night') {
      grad.addColorStop(0, '#25334F');
      grad.addColorStop(1, '#384C6E');
    } else if (timeOfDay === 'dusk') {
      grad.addColorStop(0, '#DF9F7D');
      grad.addColorStop(1, '#F6DEC1');
    } else if (timeOfDay === 'dawn') {
      grad.addColorStop(0, '#EBC4B5');
      grad.addColorStop(1, '#F9EFE0');
    } else if (scene === 'courtyard') {
      grad.addColorStop(0, weather === 'rainy' ? '#A4B5C2' : season === 'autumn' ? '#95C6E4' : '#8AD0EE');
      grad.addColorStop(1, '#E8F3E8');
    } else {
      grad.addColorStop(0, '#EFE7D6');
      grad.addColorStop(1, '#E3D5BC');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.viewW, this.viewH);
  }

  private drawBuildGrid(
    ctx: CanvasRenderingContext2D,
    state: WorldState,
    scene: SceneId,
    defId: string,
    originX: number,
    originY: number
  ): void {
    const spec = SCENE_MAPS[scene];
    ctx.save();
    for (let gy = 0; gy < spec.height; gy++) {
      for (let gx = 0; gx < spec.width; gx++) {
        const canPlace = this.checkPlacement(state, defId, scene, gx, gy).valid;
        traceIsoRect(ctx, gx, gy, 1, 1, originX, originY, this.zoom, 0.4);
        if (canPlace) {
          ctx.fillStyle = 'rgba(45, 138, 98, 0.14)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(30, 111, 78, 0.48)';
          ctx.lineWidth = Math.max(0.8, 1.1 * this.zoom);
        } else {
          ctx.strokeStyle = 'rgba(30, 77, 59, 0.14)';
          ctx.lineWidth = Math.max(0.5, 0.7 * this.zoom);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawBuildGhost(
    ctx: CanvasRenderingContext2D,
    state: WorldState,
    scene: SceneId,
    defId: string,
    tileX: number,
    tileY: number,
    originX: number,
    originY: number
  ): void {
    const check = this.checkPlacement(state, defId, scene, tileX, tileY);
    const def = check.def;
    const w = Math.max(1, def?.widthTiles ?? 1);
    const h = Math.max(1, def?.heightTiles ?? 1);

    ctx.save();
    traceIsoRect(ctx, tileX, tileY, w, h, originX, originY, this.zoom, 0.8);
    ctx.fillStyle = check.valid ? 'rgba(45, 138, 98, 0.34)' : 'rgba(214, 69, 69, 0.36)';
    ctx.fill();
    ctx.strokeStyle = check.valid ? '#1E6F4E' : '#B82E2E';
    ctx.lineWidth = Math.max(1.5, 2.4 * this.zoom);
    ctx.stroke();

    if (def) {
      const ghostInst: SmartObjectInstance = {
        guid: '__ghost__',
        defId: def.id,
        scene,
        tileX,
        tileY,
        rotation: 0,
        occupiedByGuid: null,
        condition: 100,
      };
      ctx.globalAlpha = 0.65;
      drawSmartObject(ctx, ghostInst, def, originX, originY, this.zoom, state.clock.timeOfDay, state.player.housing, this.animTime, false);
    }
    ctx.restore();
  }

  private drawTimeOfDayOverlay(
    ctx: CanvasRenderingContext2D,
    timeOfDay: TimeOfDay,
    weather: WeatherType
  ): void {
    ctx.save();
    let tint = '';
    if (timeOfDay === 'dawn') tint = 'rgba(255, 200, 165, 0.08)';
    else if (timeOfDay === 'morning') tint = 'rgba(255, 248, 210, 0.05)';
    else if (timeOfDay === 'afternoon') tint = 'rgba(255, 224, 155, 0.07)';
    else if (timeOfDay === 'dusk') tint = 'rgba(235, 145, 85, 0.16)';
    else if (timeOfDay === 'night') tint = 'rgba(24, 38, 72, 0.22)';

    if (tint) {
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    if (weather === 'rainy') {
      ctx.fillStyle = 'rgba(72, 94, 118, 0.1)';
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    // 柔和四周暗角提升故事书景深感
    const vig = ctx.createRadialGradient(
      this.viewW * 0.5,
      this.viewH * 0.5,
      Math.min(this.viewW, this.viewH) * 0.38,
      this.viewW * 0.5,
      this.viewH * 0.5,
      Math.max(this.viewW, this.viewH) * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, timeOfDay === 'night' ? 'rgba(18, 27, 48, 0.28)' : 'rgba(68, 48, 26, 0.11)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, this.viewW, this.viewH);
    ctx.restore();
  }

  private updateHover(state: WorldState, scene: SceneId, originX: number, originY: number): void {
    if (this.pointerX < 0 || this.pointerY < 0) return;

    const spec = SCENE_MAPS[scene];
    const gp = screenToGrid(this.pointerX, this.pointerY, originX, originY, this.zoom);
    const tx = Math.floor(gp.gx);
    const ty = Math.floor(gp.gy);
    this.hoverTile = isInsideMap(tx, ty, spec.width, spec.height) ? { gx: tx, gy: ty } : null;

    let info: HoverInfo | null = null;
    let key = '';

    if (this.buildDefId && this.hoverTile) {
      const check = this.checkPlacement(state, this.buildDefId, scene, tx, ty);
      info = {
        kind: 'tile',
        tileX: tx,
        tileY: ty,
        title: check.def ? `放置：${check.def.name}` : '放置模式',
        subtitle: check.valid ? '点击此处完成布置' : check.reason || '不可放置',
        validPlacement: check.valid,
        reason: check.reason,
      };
      key = `build:${this.buildDefId}:${tx},${ty}:${check.valid}`;
      this.hoveredGuid = null;
    } else {
      const hit = this.pickHit(this.pointerX, this.pointerY);
      this.hoveredGuid = hit?.guid ?? null;
      if (hit?.kind === 'student') {
        const stu: StudentEntity | undefined = state.cohort.students.find((s) => s.guid === hit.guid);
        if (stu) {
          const actionable =
            state.clock.phase === 'live_campus' && ACTIONABLE_STUDENT_STATES.has(stu.liveState);
          const hintText = actionable
            ? `点击即时干预 · ${stu.name}（${LIVE_STATE_LABELS[stu.liveState]}）`
            : `点击查看 · ${stu.name}（掌握 ${Math.round(stu.mastery)}）`;
          info = {
            kind: 'student',
            tileX: stu.seatCol,
            tileY: stu.seatRow,
            title: stu.name,
            subtitle: `${LIVE_STATE_LABELS[stu.liveState]} · 掌握 ${Math.round(stu.mastery)} · 专注 ${Math.round(stu.focus)}`,
            studentGuid: stu.guid,
            liveState: stu.liveState,
            hintText,
            actionable,
          };
          key = `stu:${stu.guid}:${stu.liveState}:${Math.round(stu.focus)}:${actionable}`;
        }
      } else if (hit?.kind === 'object') {
        const inst = state.objects.find((o) => o.guid === hit.guid);
        const def = inst ? getSmartObject(inst.defId) : undefined;
        if (inst && def) {
          const benefitSummary = formatObjectBenefitSummary(def);
          const hintText = `点击互动 · ${def.name}${benefitSummary ? `（${benefitSummary}）` : ''}`;
          info = {
            kind: 'object',
            tileX: inst.tileX,
            tileY: inst.tileY,
            title: def.name,
            subtitle: def.description,
            condition: Math.round(inst.condition),
            ads: def.advertisements.map((a) => a.label),
            objectGuid: inst.guid,
            hintText,
            actionable: true,
          };
          key = `obj:${inst.guid}:${Math.round(inst.condition)}:${hintText}`;
        }
      }
    }

    if (!this.isDragging && !this.buildDefId) {
      this.canvas.style.cursor =
        info && (info.kind === 'student' || info.kind === 'object') ? 'pointer' : 'grab';
    }

    if (key !== this.lastHoverKey) {
      this.lastHoverKey = key;
      this.callbacks.onHoverChange?.(info);
    }
  }
}
