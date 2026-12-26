import { getTrait } from '../../data';
import type { EmitFn } from '../core/EventBus';
import type { Moodlet, Motives, WorldState } from '../types';

export const MAX_MOODLETS = 8;

export function finite(val: unknown, fallback = 0): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

export function finiteClamp(val: unknown, min: number, max: number, fallback = min): number {
  const n = finite(val, fallback);
  if (n < min) return min;
  if (n > max) return max;
  return n;
}

export function clampMotives(motives: Motives): void {
  motives.energy = finiteClamp(motives.energy, 0, 100, 70);
  motives.health = finiteClamp(motives.health, 0, 100, 80);
  motives.mood = finiteClamp(motives.mood, 0, 100, 70);
  motives.stress = finiteClamp(motives.stress, 0, 100, 25);
  motives.social = finiteClamp(motives.social, 0, 100, 60);
}

function getTraitMultipliers(state: WorldState): {
  voiceDrainMult: number;
  energyGainMult: number;
  socialGainMult: number;
  complaintStressMult: number;
} {
  let voiceDrainMult = 1;
  let energyGainMult = 1;
  let socialGainMult = 1;
  let complaintStressMult = 1;

  for (const tid of state.player.traitIds) {
    const def = getTrait(tid);
    if (!def) continue;
    if (typeof def.voiceDrainMult === 'number' && Number.isFinite(def.voiceDrainMult)) {
      voiceDrainMult *= def.voiceDrainMult;
    }
    if (typeof def.energyGainMult === 'number' && Number.isFinite(def.energyGainMult)) {
      energyGainMult *= def.energyGainMult;
    }
    if (typeof def.socialGainMult === 'number' && Number.isFinite(def.socialGainMult)) {
      socialGainMult *= def.socialGainMult;
    }
    if (typeof def.complaintStressMult === 'number' && Number.isFinite(def.complaintStressMult)) {
      complaintStressMult *= def.complaintStressMult;
    }
  }

  return {
    voiceDrainMult: finiteClamp(voiceDrainMult, 0.4, 2.0, 1),
    energyGainMult: finiteClamp(energyGainMult, 0.5, 1.8, 1),
    socialGainMult: finiteClamp(socialGainMult, 0.5, 1.8, 1),
    complaintStressMult: finiteClamp(complaintStressMult, 0.4, 2.0, 1),
  };
}

/**
 * 对玩家五大动机应用增量，自动叠加特质倍率并做有限区间裁剪。
 */
export function applyMotiveDeltas(
  state: WorldState,
  deltas: Partial<Motives>,
  applyTraitMods = true,
): Partial<Motives> {
  const m = state.player.motives;
  clampMotives(m);
  const mults = applyTraitMods
    ? getTraitMultipliers(state)
    : { voiceDrainMult: 1, energyGainMult: 1, socialGainMult: 1, complaintStressMult: 1 };

  const applied: Partial<Motives> = {};

  if (deltas.energy !== undefined) {
    const raw = finite(deltas.energy, 0);
    const mod = raw > 0 ? raw * mults.energyGainMult : raw;
    const before = m.energy;
    m.energy = finiteClamp(before + mod, 0, 100, before);
    applied.energy = Number((m.energy - before).toFixed(2));
  }

  if (deltas.health !== undefined) {
    const raw = finite(deltas.health, 0);
    const mod = raw < 0 ? raw * mults.voiceDrainMult : raw;
    const before = m.health;
    m.health = finiteClamp(before + mod, 0, 100, before);
    applied.health = Number((m.health - before).toFixed(2));
  }

  if (deltas.mood !== undefined) {
    const raw = finite(deltas.mood, 0);
    const before = m.mood;
    m.mood = finiteClamp(before + raw, 0, 100, before);
    applied.mood = Number((m.mood - before).toFixed(2));
  }

  if (deltas.stress !== undefined) {
    const raw = finite(deltas.stress, 0);
    const mod = raw > 0 ? raw * mults.complaintStressMult : raw;
    const before = m.stress;
    m.stress = finiteClamp(before + mod, 0, 100, before);
    applied.stress = Number((m.stress - before).toFixed(2));
  }

  if (deltas.social !== undefined) {
    const raw = finite(deltas.social, 0);
    const mod = raw > 0 ? raw * mults.socialGainMult : raw;
    const before = m.social;
    m.social = finiteClamp(before + mod, 0, 100, before);
    applied.social = Number((m.social - before).toFixed(2));
  }

  clampMotives(m);
  return applied;
}

/**
 * 添加或刷新情绪状态标签（最多保留 8 个）。
 */
export function addMoodlet(
  state: WorldState,
  moodlet: Omit<Moodlet, 'id'> & { id: string },
): void {
  const safeMoodlet: Moodlet = {
    id: moodlet.id,
    label: moodlet.label,
    description: moodlet.description,
    kind: moodlet.kind,
    remainingCycles: Math.max(1, Math.trunc(finite(moodlet.remainingCycles, 1))),
    deltas: { ...moodlet.deltas },
    teachingBonus:
      moodlet.teachingBonus !== undefined
        ? finiteClamp(moodlet.teachingBonus, -0.5, 0.5, 0)
        : undefined,
    icon: moodlet.icon || '✨',
  };

  const existingIdx = state.player.moodlets.findIndex((x) => x.id === safeMoodlet.id);
  if (existingIdx >= 0) {
    state.player.moodlets[existingIdx] = safeMoodlet;
    return;
  }

  if (state.player.moodlets.length >= MAX_MOODLETS) {
    // 优先替换中性或剩余回合最短的旧情绪
    let dropIdx = 0;
    let dropScore = Infinity;
    for (let i = 0; i < state.player.moodlets.length; i++) {
      const cur = state.player.moodlets[i] as Moodlet;
      const score = (cur.kind === 'neutral' ? 0 : 10) + cur.remainingCycles;
      if (score < dropScore) {
        dropScore = score;
        dropIdx = i;
      }
    }
    state.player.moodlets.splice(dropIdx, 1);
  }

  state.player.moodlets.push(safeMoodlet);
}

/**
 * 周期结算时应用所有活跃情绪标签的持续修正，并递减剩余周期。
 */
export function tickMoodletsCycle(state: WorldState): Partial<Motives> {
  const net: Partial<Motives> = {};
  const next: Moodlet[] = [];

  for (const moodlet of state.player.moodlets) {
    const applied = applyMotiveDeltas(state, moodlet.deltas, false);
    if (applied.energy) net.energy = (net.energy ?? 0) + applied.energy;
    if (applied.health) net.health = (net.health ?? 0) + applied.health;
    if (applied.mood) net.mood = (net.mood ?? 0) + applied.mood;
    if (applied.stress) net.stress = (net.stress ?? 0) + applied.stress;
    if (applied.social) net.social = (net.social ?? 0) + applied.social;

    const rem = Math.trunc(finite(moodlet.remainingCycles, 0)) - 1;
    if (rem > 0) {
      next.push({ ...moodlet, remainingCycles: rem });
    }
  }

  state.player.moodlets = next;
  clampMotives(state.player.motives);
  return net;
}

export function getTeachingBonusFromMoodlets(state: WorldState): number {
  let bonus = 0;
  for (const m of state.player.moodlets) {
    if (m.teachingBonus !== undefined) {
      bonus += finite(m.teachingBonus, 0);
    }
  }
  return finiteClamp(bonus, -0.45, 0.45, 0);
}

/**
 * 检测嗓音/职业倦怠/过劳危机，及时挂载对应情绪标签并入队紧急事件。
 */
export function checkCrisisMoodlets(
  state: WorldState,
  emit: EmitFn,
): { triggeredCrisis: string | null } {
  const m = state.player.motives;
  clampMotives(m);
  let triggeredCrisis: string | null = null;

  if (m.health <= 12 || (m.health <= 18 && m.energy <= 10)) {
    const hadBefore = state.player.moodlets.some((x) => x.id === 'collapse_warning');
    addMoodlet(state, {
      id: 'collapse_warning',
      label: '过劳晕倒预警',
      description: '长期高强度讲课与熬夜批改让身体发出严重警报，亟需就医休整。',
      kind: 'negative',
      remainingCycles: 3,
      deltas: { energy: -6, mood: -6, stress: 5 },
      teachingBonus: -0.25,
      icon: '🚑',
    });
    if (!hadBefore) {
      state.player.healthIncidents = Math.max(0, Math.trunc(state.player.healthIncidents) + 1);
      triggeredCrisis = 'overwork_collapse';
      emit({ type: 'SFX', sfx: 'warn' });
      emit({ type: 'TOAST', text: '健康亮红灯！出现过劳预警，请尽快安排休养或体检。', tone: 'danger' });
    }
  } else if (m.health < 28) {
    const hadBefore = state.player.moodlets.some((x) => x.id === 'voice_inflammation');
    addMoodlet(state, {
      id: 'voice_inflammation',
      label: '声带发炎',
      description: '嗓音沙哑刺痛，板书效率与授课感染力明显下降。',
      kind: 'negative',
      remainingCycles: 2,
      deltas: { health: -2, mood: -4, stress: 3 },
      teachingBonus: -0.15,
      icon: '🤒',
    });
    if (!hadBefore) {
      triggeredCrisis = 'voice_loss';
      emit({ type: 'SFX', sfx: 'warn' });
      emit({ type: 'TOAST', text: '嗓音过度疲劳已引发声带发炎，建议安排“休养护嗓”！', tone: 'warning' });
    }
  }

  if (m.stress >= 85) {
    const hadBefore = state.player.moodlets.some((x) => x.id === 'job_burnout');
    addMoodlet(state, {
      id: 'job_burnout',
      label: '职业倦怠',
      description: '指标考核、家长焦虑与重复事务令人喘不过气。',
      kind: 'negative',
      remainingCycles: 2,
      deltas: { energy: -4, mood: -6, social: -3 },
      teachingBonus: -0.12,
      icon: '😮‍💨',
    });
    if (!hadBefore) {
      if (!triggeredCrisis) triggeredCrisis = 'burnout';
      emit({ type: 'TOAST', text: '压力爆表，已陷入【职业倦怠】，请陪家人或出游减压！', tone: 'warning' });
    }
  } else if (m.energy < 15) {
    addMoodlet(state, {
      id: 'exhausted',
      label: '精力透支',
      description: '连续作战让注意力难以集中，课堂互动反应变慢。',
      kind: 'negative',
      remainingCycles: 1,
      deltas: { mood: -3, stress: 3 },
      teachingBonus: -0.1,
      icon: '🪫',
    });
  }

  // 积极状态奖励：身心舒畅
  if (m.energy >= 75 && m.health >= 75 && m.mood >= 75 && m.stress <= 30) {
    addMoodlet(state, {
      id: 'radiant_teacher',
      label: '神采奕奕',
      description: '精气神俱佳，讲台上的每一句话都格外有穿透力。',
      kind: 'positive',
      remainingCycles: 2,
      deltas: { mood: 2 },
      teachingBonus: 0.1,
      icon: '🌟',
    });
  }

  return { triggeredCrisis };
}
