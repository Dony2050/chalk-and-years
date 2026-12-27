import { getSmartObject, getTrait } from '../../data';
import type { EmitFn } from '../core/EventBus';
import type { SeededRNG } from '../core/SeededRNG';
import { addMoodlet, applyMotiveDeltas, finiteClamp } from '../systems/MotiveSystem';
import type {
  Advertisement,
  LiveActor,
  Motives,
  ProfessionalSkills,
  SmartObjectDef,
  SmartObjectInstance,
  WorldState,
} from '../types';
import { findPath } from './AStarGrid';

export interface UtilityCandidate {
  object: SmartObjectInstance;
  def: SmartObjectDef;
  ad: Advertisement;
  score: number;
}

/**
 * GDD 非线性需求紧迫度曲线：U(m) = (1 - m / 100)^2.2
 */
export function computeMotiveUrgency(motiveKey: keyof Motives, value: number): number {
  const clamped = finiteClamp(value, 0, 100, 50);
  if (motiveKey === 'stress') {
    return Math.pow(clamped / 100, 2.2);
  }
  return Math.pow(1 - clamped / 100, 2.2);
}

function getTraitMotiveWeight(state: WorldState, motiveKey: keyof Motives): number {
  let w = 1.0;
  for (const tid of state.player.traitIds) {
    const def = getTrait(tid);
    const mod = def?.motiveWeights?.[motiveKey];
    if (typeof mod === 'number' && Number.isFinite(mod)) {
      w *= mod;
    }
  }
  return finiteClamp(w, 0.4, 2.2, 1.0);
}

export function isEmergencyNeed(motives: Motives): boolean {
  return motives.energy < 15 || motives.health < 15 || motives.stress > 92;
}

function isRecoveryAdvertisement(ad: Advertisement): boolean {
  return (
    (ad.motiveDeltas.energy ?? 0) > 0 ||
    (ad.motiveDeltas.health ?? 0) > 0 ||
    (ad.motiveDeltas.stress ?? 0) < 0
  );
}

/**
 * 对单个智能物体的交互广告进行 Utility 评分：
 * 总分 = Σ(非线性紧迫度 × 特质权重 × 改善收益) - 距离惩罚 - 时间惩罚
 */
export function scoreAdvertisement(
  state: WorldState,
  actor: LiveActor,
  obj: SmartObjectInstance,
  def: SmartObjectDef,
  ad: Advertisement,
): number {
  const m = state.player.motives;
  const emergency = isEmergencyNeed(m);
  let score = 0.08; // 基础可用分，避免全部为 0

  const motiveKeys: readonly (keyof Motives)[] = ['energy', 'health', 'mood', 'stress', 'social'];
  for (const key of motiveKeys) {
    const delta = ad.motiveDeltas[key];
    if (delta === undefined || !Number.isFinite(delta) || delta === 0) continue;
    const urgency = computeMotiveUrgency(key, m[key]);
    const weight = getTraitMotiveWeight(state, key);
    if (key === 'stress') {
      // stress 越低越好
      score += (-delta / 25) * (0.35 + urgency * 2.1) * weight;
    } else {
      score += (delta / 25) * (0.35 + urgency * 2.1) * weight;
    }
  }

  // 技能收益对教师日常有一定吸引力
  if (actor.role === 'teacher' && ad.skillDeltas) {
    const vals = Object.values(ad.skillDeltas);
    let skillSum = 0;
    for (const v of vals) {
      if (typeof v === 'number' && Number.isFinite(v)) skillSum += v;
    }
    score += Math.min(0.6, skillSum * 0.04);
  }

  // 紧急抢占：当精力/健康低于 15 或压力高于 92 时，压倒一切优先自救
  if (emergency) {
    if (isRecoveryAdvertisement(ad)) {
      score += 3.5;
    } else {
      score -= 2.5;
    }
  }

  // 距离惩罚与耗时惩罚
  const dist = Math.abs(obj.tileX - actor.tileX) + Math.abs(obj.tileY - actor.tileY);
  score -= dist * 0.06;
  score -= Math.max(0, ad.durationSec) * 0.02;

  // 若是当前刚占用或已被他人占用，扣分
  if (obj.occupiedByGuid && obj.occupiedByGuid !== actor.guid) {
    score -= 1.2;
  }

  return Number.isFinite(score) ? score : 0;
}

function isActiveClassroomLecture(state: WorldState, actor: LiveActor): boolean {
  return (
    actor.role === 'teacher' &&
    state.clock.phase === 'live_campus' &&
    actor.scene === 'classroom' &&
    (state.liveClass.phaseLabel === 'morning_read' || state.liveClass.phaseLabel === 'lecture')
  );
}

const OBJECT_COOLDOWN_SEC = 12;

const PATROL_SPOTS: ReadonlyArray<{ x: number; y: number }> = [
  { x: 5, y: 2 },
  { x: 4, y: 4 },
  { x: 6, y: 4 },
];

/**
 * Top-3 Softmax 温度采样（温度 T 默认 0.35），兼顾合理性与生活感。
 */
export function pickNextActorAction(
  state: WorldState,
  actor: LiveActor,
  rng: SeededRNG,
  temperature = 0.35,
): UtilityCandidate | null {
  const restrictToTeaching = isActiveClassroomLecture(state, actor);
  const cooldowns = actor.objectCooldowns ?? {};
  const allCandidates: UtilityCandidate[] = [];
  const offCooldownCandidates: UtilityCandidate[] = [];
  const sceneObjects = state.objects.filter((o) => o.scene === actor.scene);

  for (const obj of sceneObjects) {
    const def = getSmartObject(obj.defId);
    if (!def || def.advertisements.length === 0) continue;
    // 授课期强制专注教学设施，严禁自主跑去饮水机/空调等非教学生活对象
    if (restrictToTeaching && def.category !== 'teaching') continue;

    const onCooldown = (cooldowns[obj.guid] ?? 0) > 0;
    for (const ad of def.advertisements) {
      if (ad.targetRole !== 'any' && ad.targetRole !== actor.role) {
        if (!(actor.role === 'family' && ad.targetRole === 'colleague')) continue;
      }
      const score = scoreAdvertisement(state, actor, obj, def, ad);
      const entry = { object: obj, def, ad, score };
      allCandidates.push(entry);
      if (!onCooldown) {
        offCooldownCandidates.push(entry);
      }
    }
  }

  // 若课堂教学物体全部在冷却中，返回 null 由 tickActorAI 轻巡讲台/过道，避免频繁刷气泡
  if (offCooldownCandidates.length === 0 && restrictToTeaching) {
    return null;
  }

  const candidates = offCooldownCandidates.length > 0 ? offCooldownCandidates : allCandidates;
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);

  const emergency =
    actor.role === 'teacher' && !restrictToTeaching && isEmergencyNeed(state.player.motives);
  if (emergency) {
    return candidates[0] ?? null;
  }

  const topK = candidates.slice(0, Math.min(3, candidates.length));
  const maxScore = topK[0]?.score ?? 0;
  const temp = Math.max(0.08, temperature);
  const weights = topK.map((c) => Math.exp(finiteClamp((c.score - maxScore) / temp, -12, 0, 0)));
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!Number.isFinite(sum) || sum <= 0) {
    return topK[0] ?? null;
  }

  let r = rng.next() * sum;
  for (let i = 0; i < topK.length; i++) {
    r -= weights[i] ?? 0;
    if (r <= 0) return topK[i] ?? null;
  }
  return topK[0] ?? null;
}

function updateFacing(actor: LiveActor, dx: number, dy: number): void {
  if (Math.abs(dx) >= Math.abs(dy)) {
    actor.facing = dx >= 0 ? 'se' : 'nw';
  } else {
    actor.facing = dy >= 0 ? 'sw' : 'ne';
  }
}

export function assignActorTarget(
  state: WorldState,
  actor: LiveActor,
  obj: SmartObjectInstance,
  def: SmartObjectDef,
  ad: Advertisement,
  options?: { isManual?: boolean; silent?: boolean },
): void {
  // 释放旧目标占用
  if (actor.targetObjectGuid) {
    const oldObj = state.objects.find((o) => o.guid === actor.targetObjectGuid);
    if (oldObj && oldObj.occupiedByGuid === actor.guid) {
      oldObj.occupiedByGuid = null;
    }
  }

  if (options?.isManual && actor.objectCooldowns) {
    delete actor.objectCooldowns[obj.guid];
  }

  actor.targetObjectGuid = obj.guid;
  actor.targetTileX = obj.tileX;
  actor.targetTileY = obj.tileY;
  actor.activity = ad.actionId;
  actor.actionLabel = ad.label;
  actor.actionTimer = Math.max(2.0, ad.durationSec * 0.65);
  actor.path = findPath(actor.scene, actor.tileX, actor.tileY, obj.tileX, obj.tileY, state.objects);
  actor.liveState = actor.path.length > 0 ? 'walking' : ad.targetRole === 'teacher' ? 'teaching' : 'working';
  if (!options?.silent) {
    actor.bubbleText = ad.label;
    actor.bubbleIcon =
      (ad.motiveDeltas.health ?? 0) > 0
        ? '🍵'
        : (ad.motiveDeltas.energy ?? 0) > 0
          ? '💤'
          : ad.skillDeltas
            ? '📖'
            : '✨';
    actor.bubbleTimer = options?.isManual ? 2.2 : 1.6;
  } else {
    actor.bubbleText = undefined;
    actor.bubbleIcon = undefined;
    actor.bubbleTimer = 0;
  }
  obj.occupiedByGuid = actor.guid;
}

/**
 * 推进单个角色（主控教师或同事）的 Utility AI 寻路与交互状态机。
 */
export function tickActorAI(
  state: WorldState,
  actor: LiveActor,
  dtSec: number,
  rng: SeededRNG,
  emit: EmitFn,
): void {
  const dt = finiteClamp(dtSec, 0, 2.0, 0);
  if (dt <= 0) return;

  // 衰减每个智能对象的防连刷冷却时间
  if (actor.objectCooldowns) {
    for (const key of Object.keys(actor.objectCooldowns)) {
      const next = (actor.objectCooldowns[key] ?? 0) - dt;
      if (next <= 0) {
        delete actor.objectCooldowns[key];
      } else {
        actor.objectCooldowns[key] = next;
      }
    }
  }

  if (actor.bubbleTimer > 0) {
    actor.bubbleTimer = Math.max(0, actor.bubbleTimer - dt);
    if (actor.bubbleTimer === 0) {
      actor.bubbleText = undefined;
      actor.bubbleIcon = undefined;
    }
  }

  // 若正在沿路径行走
  if (actor.path.length > 0) {
    const nextNode = actor.path[0] as { x: number; y: number };
    const dx = nextNode.x - actor.tileX;
    const dy = nextNode.y - actor.tileY;
    const dist = Math.hypot(dx, dy);
    const speed = actor.role === 'teacher' ? 2.4 : 1.75; // tiles/sec

    updateFacing(actor, dx, dy);
    actor.liveState = 'walking';
    actor.walkPhase = (actor.walkPhase + dt * 6.5) % (Math.PI * 2);

    if (dist <= speed * dt) {
      actor.tileX = nextNode.x;
      actor.tileY = nextNode.y;
      actor.path.shift();
      if (actor.path.length === 0) {
        actor.liveState =
          actor.activity.includes('rest') || actor.activity.includes('sleep') || actor.activity.includes('tea')
            ? 'resting'
            : actor.role === 'teacher' && actor.scene === 'classroom'
              ? 'teaching'
              : 'working';
      }
    } else {
      actor.tileX += (dx / dist) * speed * dt;
      actor.tileY += (dy / dist) * speed * dt;
    }
    return;
  }

  // 若正在执行交互计时
  if (actor.actionTimer > 0) {
    actor.actionTimer = Math.max(0, actor.actionTimer - dt);
    actor.walkPhase = 0;
    if (actor.actionTimer === 0 && actor.targetObjectGuid) {
      const obj = state.objects.find((o) => o.guid === actor.targetObjectGuid);
      if (obj) {
        const def = getSmartObject(obj.defId);
        const ad = def?.advertisements.find((a) => a.actionId === actor.activity);
        if (actor.role === 'teacher' && def && ad) {
          applyTeacherObjectEffect(state, actor, obj, def, ad, emit);
        }
        if (obj.occupiedByGuid === actor.guid) {
          obj.occupiedByGuid = null;
        }
        if (!actor.objectCooldowns) actor.objectCooldowns = {};
        actor.objectCooldowns[obj.guid] = OBJECT_COOLDOWN_SEC;
      }
      actor.targetObjectGuid = null;
    }
    return;
  }

  // 选择下一个高 Utility 行为
  const candidate = pickNextActorAction(state, actor, rng);
  if (candidate) {
    assignActorTarget(state, actor, candidate.object, candidate.def, candidate.ad);
  } else if (isActiveClassroomLecture(state, actor)) {
    // 授课期所有教学设施冷却时，轻巡讲台与过道，不冒多余气泡
    const spot = rng.pick([...PATROL_SPOTS]);
    actor.targetTileX = spot.x;
    actor.targetTileY = spot.y;
    actor.activity = 'lecture_patrol';
    actor.actionLabel = '巡堂授课';
    actor.actionTimer = rng.range(2.2, 3.6);
    actor.path = findPath(actor.scene, actor.tileX, actor.tileY, spot.x, spot.y, state.objects);
    actor.liveState = actor.path.length > 0 ? 'walking' : 'teaching';
    actor.bubbleText = undefined;
    actor.bubbleIcon = undefined;
    actor.bubbleTimer = 0;
  } else {
    actor.actionTimer = rng.range(1.5, 3.0);
    actor.liveState = 'resting';
  }
}

export function applyTeacherObjectEffect(
  state: WorldState,
  actor: LiveActor,
  obj: SmartObjectInstance,
  def: SmartObjectDef,
  ad: Advertisement,
  emit: EmitFn,
): void {
  const scaledMotives: Partial<Motives> = {};
  if (ad.motiveDeltas.energy !== undefined) scaledMotives.energy = ad.motiveDeltas.energy * 0.45;
  if (ad.motiveDeltas.health !== undefined) scaledMotives.health = ad.motiveDeltas.health * 0.45;
  if (ad.motiveDeltas.mood !== undefined) scaledMotives.mood = ad.motiveDeltas.mood * 0.45;
  if (ad.motiveDeltas.stress !== undefined) scaledMotives.stress = ad.motiveDeltas.stress * 0.45;
  if (ad.motiveDeltas.social !== undefined) scaledMotives.social = ad.motiveDeltas.social * 0.45;

  const applied = applyMotiveDeltas(state, scaledMotives);

  if (ad.skillDeltas) {
    const sk = state.player.skills;
    const keys: readonly (keyof ProfessionalSkills)[] = [
      'subject',
      'pedagogy',
      'classMgmt',
      'communication',
      'research',
      'leadership',
    ];
    for (const k of keys) {
      const d = ad.skillDeltas[k];
      if (typeof d === 'number' && Number.isFinite(d)) {
        sk[k] = finiteClamp(sk[k] + d * 0.6, 0, 1000, sk[k]);
      }
    }
  }

  if (ad.moodletId === 'tea_calm') {
    addMoodlet(state, {
      id: 'tea_calm',
      label: '清茶润喉',
      description: '温热的茶水舒缓了嗓子，心境也平静了许多。',
      kind: 'positive',
      remainingCycles: 1,
      deltas: { health: 2, stress: -2 },
      icon: '🍵',
    });
  }

  const label =
    (applied.health ?? 0) >= 1
      ? `${def.name} · 嗓音+${Math.round(applied.health ?? 0)}`
      : (applied.energy ?? 0) >= 1
        ? `${def.name} · 精力+${Math.round(applied.energy ?? 0)}`
        : (applied.stress ?? 0) <= -1
          ? `${def.name} · 压力${Math.round(applied.stress ?? 0)}`
          : null;

  if (label) {
    emit({
      type: 'FLOATING_TEXT',
      scene: obj.scene,
      tileX: actor.tileX,
      tileY: actor.tileY,
      text: label,
      color: '#1E4D3B',
    });
  }
}
