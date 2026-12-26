import type { EmitFn } from '../core/EventBus';
import type { SeededRNG } from '../core/SeededRNG';
import type { WorldState } from '../types';

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function pushLog(
  state: WorldState,
  category: 'life' | 'career' | 'milestone',
  text: string,
  highlight = false,
): void {
  state.lifeLog.push({
    id: `log_${state.clock.totalCycles}_${state.lifeLog.length}`,
    year: state.clock.year,
    age: state.player.age,
    cycleLabel: `第${state.clock.termIndex + 1}周期`,
    category,
    text,
    highlight,
  });
  if (state.lifeLog.length > 160) {
    state.lifeLog.splice(0, state.lifeLog.length - 160);
  }
}

function computeChildGrade(childAge: number): string {
  if (childAge < 3) return '婴幼儿阶段';
  if (childAge < 6) return '幼儿园';
  if (childAge < 12) return `小学${childAge - 5}年级`;
  if (childAge < 15) return `初${childAge - 11}`;
  if (childAge < 18) return `高${childAge - 14}`;
  if (childAge <= 22) return '大学在读';
  return '已独立工作';
}

export function tickFamilyCycle(
  state: WorldState,
  rng: SeededRNG,
  _emit: EmitFn,
): void {
  if (state.player.hasPartner) {
    const partner = state.npcs.find((n) => n.role === 'partner');
    const warmBoost = partner && partner.affection >= 65 ? 3 : 1;
    state.player.motives.social = clamp(state.player.motives.social + warmBoost, 0, 100);
    state.player.motives.mood = clamp(state.player.motives.mood + warmBoost - 0.5, 0, 100);
    if (partner) {
      partner.affection = clamp(partner.affection + rng.range(-0.6, 1.2), 10, 100);
    }
  }

  if (state.player.hasChild) {
    if (state.player.childAge >= 6 && state.player.childAge <= 17 && rng.chance(0.16)) {
      // 辅导自家孩子写作业的经典真实波动
      state.player.motives.stress = clamp(state.player.motives.stress + 3, 0, 100);
      state.player.motives.mood = clamp(state.player.motives.mood + 1, 0, 100);
    } else if (state.player.childAge >= 18) {
      state.player.motives.mood = clamp(state.player.motives.mood + 1.5, 0, 100);
    }
  }

  if (state.player.parentsHealth < 50 && rng.chance(0.18)) {
    state.player.motives.stress = clamp(state.player.motives.stress + 2, 0, 100);
  }
}

export function tickFamilyYear(
  state: WorldState,
  rng: SeededRNG,
  emit: EmitFn,
): void {
  for (const npc of state.npcs) {
    if (npc.role === 'partner' || npc.role === 'mother' || npc.role === 'father' || npc.role === 'child') {
      npc.age += 1;
    }
  }

  if (state.player.hasChild) {
    state.player.childAge += 1;
    const newGrade = computeChildGrade(state.player.childAge);
    const changed = newGrade !== state.player.childGrade;
    state.player.childGrade = newGrade;
    if (changed && (state.player.childAge === 6 || state.player.childAge === 12 || state.player.childAge === 15 || state.player.childAge === 18)) {
      pushLog(
        state,
        'milestone',
        `家里孩子${state.player.childName ?? ''}顺利迈入【${newGrade}】，你突然觉得时光飞快。`,
        true,
      );
      emit({
        type: 'TOAST',
        text: `家庭喜讯：${state.player.childName ?? '孩子'}进入${newGrade}`,
        tone: 'success',
      });
    }
  }

  // 父母温和衰老曲线（维持温情照料空间，不突兀骤降）
  if (state.player.age >= 32) {
    const decay =
      state.player.age >= 50
        ? rng.range(1.8, 3.6)
        : state.player.age >= 40
          ? rng.range(1.0, 2.2)
          : rng.range(0.4, 1.2);
    state.player.parentsHealth = Math.round(clamp(state.player.parentsHealth - decay, 18, 100));
    if (state.player.parentsHealth <= 42 && state.player.parentsHealth > 38) {
      pushLog(state, 'life', '父母体检指标波动，记得常回家看看或安排一次全面体检。');
    }
  }
}

export function interactWithNpc(
  state: WorldState,
  npcGuid: string,
  kind: 'chat' | 'gift' | 'consult',
  rng: SeededRNG,
  emit: EmitFn,
): void {
  const npc = state.npcs.find((n) => n.guid === npcGuid);
  if (!npc) return;

  npc.lastInteractionCycle = state.clock.totalCycles;

  if (kind === 'chat') {
    const aff = rng.int(5, 9);
    npc.affection = clamp(npc.affection + aff, 0, 100);
    npc.trust = clamp(npc.trust + rng.int(2, 5), 0, 100);
    state.player.motives.energy = clamp(state.player.motives.energy - 3, 0, 100);
    state.player.motives.social = clamp(state.player.motives.social + 9, 0, 100);
    state.player.motives.mood = clamp(state.player.motives.mood + 5, 0, 100);
    pushLog(state, 'life', `与【${npc.name}】畅聊近况，好感 +${aff}。`);
    emit({ type: 'SFX', sfx: 'click' });
    emit({ type: 'TOAST', text: `与 ${npc.name} 聊得很投机（好感 +${aff}）`, tone: 'success' });
  } else if (kind === 'gift') {
    const cost = 380;
    if (state.player.money < cost) {
      emit({ type: 'TOAST', text: `存款不足（准备心意礼物需 ¥${cost}）。`, tone: 'warning' });
      return;
    }
    state.player.money -= cost;
    const aff = rng.int(12, 18);
    npc.affection = clamp(npc.affection + aff, 0, 100);
    npc.trust = clamp(npc.trust + rng.int(5, 9), 0, 100);
    state.player.motives.mood = clamp(state.player.motives.mood + 7, 0, 100);
    state.player.motives.social = clamp(state.player.motives.social + 7, 0, 100);
    if (npc.role === 'mother' || npc.role === 'father') {
      state.player.parentsHealth = clamp(state.player.parentsHealth + 4, 0, 100);
    }
    pushLog(state, 'life', `送给【${npc.name}】一份贴心伴手礼，对方笑着道谢（好感 +${aff}）。`);
    emit({ type: 'SFX', sfx: 'coin' });
    emit({ type: 'TOAST', text: `赠礼成功：${npc.name} 好感 +${aff}`, tone: 'success' });
  } else {
    // consult：请教/商议，按对方身份赋予不同收益
    state.player.motives.energy = clamp(state.player.motives.energy - 5, 0, 100);
    npc.trust = clamp(npc.trust + 6, 0, 100);
    let summary = '';
    if (npc.role === 'mentor' || npc.role === 'researcher') {
      state.player.skills.pedagogy = clamp(state.player.skills.pedagogy + 12, 0, 1000);
      state.player.skills.research = clamp(state.player.skills.research + 12, 0, 1000);
      summary = '教学艺术 +12，教研科研 +12';
    } else if (npc.role === 'principal' || npc.role === 'vice_principal' || npc.role === 'dept_head') {
      state.player.skills.leadership = clamp(state.player.skills.leadership + 12, 0, 1000);
      state.player.reputation = clamp(state.player.reputation + 8, 0, 99999);
      summary = '行政领导 +12，声望 +8';
    } else if (npc.role === 'parent_rep') {
      state.player.skills.communication = clamp(state.player.skills.communication + 14, 0, 1000);
      summary = '家校沟通 +14';
    } else if (npc.role === 'partner' || npc.role === 'mother' || npc.role === 'father') {
      state.player.motives.stress = clamp(state.player.motives.stress - 12, 0, 100);
      state.player.motives.mood = clamp(state.player.motives.mood + 8, 0, 100);
      summary = '压力 -12，心情 +8';
    } else {
      state.player.skills.classMgmt = clamp(state.player.skills.classMgmt + 10, 0, 1000);
      state.player.motives.social = clamp(state.player.motives.social + 6, 0, 100);
      summary = '班级管理 +10，社交 +6';
    }
    pushLog(state, 'career', `向【${npc.name}】虚心请教交流：${summary}。`);
    emit({ type: 'SFX', sfx: 'paper' });
    emit({ type: 'TOAST', text: `请教收获：${summary}`, tone: 'success' });
  }

  emit({ type: 'STATE_CHANGED', reason: 'npc_interacted' });
}
