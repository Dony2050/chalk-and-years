import {
  DYNAMIC_SCHEDULE_SPECIALS,
  SCHEDULE_ACTIVITIES,
  getScheduleActivity,
  getScheduleSpecial,
} from '../../data';
import type { EmitFn } from '../core/EventBus';
import { isHolidayCycle } from '../core/Clock';
import type { SeededRNG } from '../core/SeededRNG';
import { getPromotionEligibility } from './CareerSystem';
import { computeRoomRating } from './ClassSystem';
import { addMoodlet, applyMotiveDeltas, finiteClamp } from './MotiveSystem';
import type {
  CardDuelType,
  Motives,
  ProfessionalSkills,
  ScheduleActivityId,
  SchedulePresetId,
  ScheduleSpecialDef,
  WorldState,
} from '../types';

export interface ScheduleExecutionResult {
  motiveChanges: Partial<Motives>;
  skillChanges: Partial<ProfessionalSkills>;
  highlights: string[];
  sideIncomeEarned: number;
  triggerDuel?: CardDuelType;
}

/**
 * 获取当前周期与职业状态下激活的动态限定行动（置顶金色角标展示）。
 */
export function getActiveScheduleSpecials(state: WorldState): ScheduleSpecialDef[] {
  const termIndex = state.clock.termIndex;
  const holiday = isHolidayCycle(termIndex);
  const elig = getPromotionEligibility(state);
  const active: ScheduleSpecialDef[] = [];

  for (const sp of DYNAMIC_SCHEDULE_SPECIALS) {
    let matched = false;
    if (sp.termIndices && sp.termIndices.includes(termIndex)) {
      matched = true;
    }
    if (sp.isHoliday && holiday) {
      matched = true;
    }
    if (sp.condition === 'title_ready') {
      matched =
        elig.nextRank !== null &&
        (elig.eligible || (elig.missingReasons.length <= 1 && state.career.yearsInCurrentTitle >= 2));
    } else if (sp.condition === 'admin_role') {
      matched =
        state.career.track === 'homeroom_admin' ||
        state.principal !== null ||
        state.career.roleLevel >= 2;
    } else if (sp.condition === 'rural_school') {
      matched = state.career.schoolTier === 'rural';
    } else if (sp.condition === 'low_energy') {
      matched = state.player.motives.energy < 35 || state.player.motives.health < 45;
    }

    if (matched) {
      active.push(sp);
    }
  }
  return active;
}

function isActivityAllowed(state: WorldState, activityId: ScheduleActivityId): boolean {
  const holiday = isHolidayCycle(state.clock.termIndex);
  if (SCHEDULE_ACTIVITIES.some((a) => a.id === activityId)) {
    if (activityId === 'travel_vacation' && !holiday) return false;
    return true;
  }
  if (getScheduleSpecial(activityId)) {
    return getActiveScheduleSpecials(state).some((sp) => sp.id === activityId);
  }
  return false;
}

/**
 * 动态计算本周期行动力（AP）预算。
 * 寒暑假拥有 8 点整块自由支配时间；教学周期基础 6 点，受精力/健康/职业倦怠调节。
 */
export function computeApBudget(state: WorldState): number {
  const holiday = isHolidayCycle(state.clock.termIndex);
  let budget = holiday ? 8 : 6;

  if (state.player.motives.energy >= 80 && state.player.motives.health >= 70) {
    budget += 1;
  }
  if (state.player.motives.energy < 22 || state.player.motives.health < 25) {
    budget -= 1;
  }
  if (state.player.moodlets.some((m) => m.id === 'collapse_warning')) {
    budget -= 1;
  }
  return finiteClamp(Math.round(budget), 4, 9, 6);
}

export function recalcApUsed(state: WorldState): number {
  let used = 0;
  for (const [id, count] of Object.entries(state.schedule.allocations)) {
    const qty = Math.max(0, Math.trunc(count ?? 0));
    if (qty <= 0) continue;
    const def = getScheduleActivity(id as ScheduleActivityId);
    used += qty * (def?.apCost ?? 1);
  }
  state.schedule.apUsed = used;
  return used;
}

export function updateAllocation(
  state: WorldState,
  activityId: ScheduleActivityId,
  delta: number,
): boolean {
  const def = getScheduleActivity(activityId);
  if (!def) return false;
  if (!isActivityAllowed(state, activityId)) {
    return false;
  }

  const budget = computeApBudget(state);
  state.schedule.apBudget = budget;
  const cur = Math.max(0, Math.trunc(state.schedule.allocations[activityId] ?? 0));
  const step = Math.trunc(delta);
  const next = cur + step;

  if (next < 0 || next > 4) return false;
  const costDelta = (next - cur) * (def.apCost || 1);
  const used = recalcApUsed(state);
  if (used + costDelta > budget) return false;

  if (next === 0) {
    delete state.schedule.allocations[activityId];
  } else {
    state.schedule.allocations[activityId] = next;
  }
  recalcApUsed(state);
  return true;
}

export function clearSchedule(state: WorldState): void {
  state.schedule.allocations = {};
  state.schedule.apUsed = 0;
  state.schedule.apBudget = computeApBudget(state);
}

/**
 * 沿用上一周期的排班方案（自动过滤当前不可用的限定项并控制 AP 预算）。
 */
export function copyLastSchedule(state: WorldState): boolean {
  const last = state.schedule.lastAllocations;
  if (!last) return false;

  const budget = computeApBudget(state);
  const validEntries: Array<{ id: ScheduleActivityId; qty: number; cost: number }> = [];
  for (const [rawId, rawQty] of Object.entries(last)) {
    const id = rawId as ScheduleActivityId;
    const qty = Math.min(4, Math.max(0, Math.trunc(rawQty ?? 0)));
    if (qty <= 0) continue;
    if (!isActivityAllowed(state, id)) continue;
    const def = getScheduleActivity(id);
    if (!def) continue;
    validEntries.push({ id, qty, cost: def.apCost || 1 });
  }

  if (validEntries.length === 0) return false;

  const nextAlloc: Partial<Record<ScheduleActivityId, number>> = {};
  let used = 0;
  for (const entry of validEntries) {
    let added = 0;
    for (let i = 0; i < entry.qty; i++) {
      if (used + entry.cost > budget) break;
      used += entry.cost;
      added += 1;
    }
    if (added > 0) {
      nextAlloc[entry.id] = added;
    }
  }

  if (used === 0) return false;
  state.schedule.apBudget = budget;
  state.schedule.allocations = nextAlloc;
  state.schedule.apUsed = used;
  return true;
}

/**
 * 按策略预设一键生成排班方案（结合当前激活的本期专属限定行动）。
 */
export function applySchedulePreset(state: WorldState, presetId: SchedulePresetId): void {
  clearSchedule(state);
  const budget = state.schedule.apBudget;
  const holiday = isHolidayCycle(state.clock.termIndex);
  const activeIds = new Set(getActiveScheduleSpecials(state).map((sp) => sp.id));

  if (!holiday) {
    switch (presetId) {
      case 'sprint':
        state.schedule.stance = 'drill';
        state.schedule.homework = 'moderate';
        break;
      case 'research':
        state.schedule.stance = 'inspire';
        state.schedule.homework = 'moderate';
        break;
      case 'recovery':
        state.schedule.stance = 'gentle';
        state.schedule.homework = 'light';
        break;
      case 'balanced':
        state.schedule.stance = 'inspire';
        state.schedule.homework = 'moderate';
        break;
    }
  }

  const queue: ScheduleActivityId[] = [];
  if (holiday) {
    switch (presetId) {
      case 'sprint':
        queue.push('sp_holiday_workshop', 'self_study', 'prep_lesson', 'research_paper', 'rest_voice');
        break;
      case 'research':
        queue.push('sp_holiday_workshop', 'sp_title_materials', 'research_paper', 'self_study', 'side_hustle', 'rest_voice');
        break;
      case 'recovery':
        queue.push('sp_deep_voice_care', 'travel_vacation', 'rest_voice', 'family_time', 'exercise', 'rest_voice');
        break;
      case 'balanced':
        queue.push('sp_holiday_workshop', 'travel_vacation', 'rest_voice', 'family_time', 'prep_lesson', 'self_study');
        break;
    }
  } else {
    switch (presetId) {
      case 'sprint':
        queue.push(
          'sp_final_sprint',
          'sp_midterm_review',
          'sp_open_class_prep',
          'sp_class_rules',
          'prep_lesson',
          'grade_homework',
          'prep_lesson',
          'grade_homework',
          'student_talk',
        );
        break;
      case 'research':
        queue.push(
          'sp_title_materials',
          'sp_open_class_prep',
          'sp_cross_school_observe',
          'sp_admin_meeting',
          'research_paper',
          'self_study',
          'prep_lesson',
          'admin_work',
        );
        break;
      case 'recovery':
        queue.push(
          'sp_deep_voice_care',
          'sp_decompress_meeting',
          'sp_warm_comments',
          'rest_voice',
          'family_time',
          'exercise',
          'rest_voice',
          'student_talk',
        );
        break;
      case 'balanced':
        queue.push(
          'sp_new_home_visit',
          'sp_class_rules',
          'sp_midterm_review',
          'sp_decompress_meeting',
          'sp_cross_school_observe',
          'sp_warm_comments',
          'sp_rural_home_teaching',
          'prep_lesson',
          'student_talk',
          'research_paper',
          'rest_voice',
          'grade_homework',
          'family_time',
        );
        break;
    }
  }

  for (const id of queue) {
    if (recalcApUsed(state) >= budget) break;
    if (getScheduleSpecial(id) && !activeIds.has(id)) continue;
    updateAllocation(state, id, 1);
  }

  const fallbackOrder = SCHEDULE_ACTIVITIES.filter((a) =>
    holiday ? a.id !== 'grade_homework' : a.id !== 'travel_vacation',
  ).map((a) => a.id);

  let safety = 0;
  while (recalcApUsed(state) < budget && safety < 20) {
    safety++;
    let placed = false;
    for (const id of fallbackOrder) {
      if (updateAllocation(state, id, 1)) {
        placed = true;
        break;
      }
    }
    if (!placed) break;
  }
}

/**
 * 智能排班：根据当前动机健康、假期/学期阶段与晋升路线自动填满 AP。
 */
export function autoFillSchedule(state: WorldState): void {
  const budget = computeApBudget(state);
  state.schedule.apBudget = budget;
  state.schedule.allocations = {};
  state.schedule.apUsed = 0;

  const holiday = isHolidayCycle(state.clock.termIndex);
  const m = state.player.motives;
  const track = state.career.track;

  const priorityQueue: ScheduleActivityId[] = [];

  if (m.health < 42 || m.energy < 32) {
    priorityQueue.push('rest_voice', 'rest_voice', 'exercise');
  }
  if (m.stress > 68) {
    priorityQueue.push(holiday ? 'travel_vacation' : 'family_time', 'exercise');
  }

  if (holiday) {
    priorityQueue.push('travel_vacation', 'rest_voice', 'self_study', 'research_paper', 'family_time', 'side_hustle', 'prep_lesson');
  } else {
    priorityQueue.push('prep_lesson', 'grade_homework', 'student_talk');
    if (track === 'research_specialist' || track === 'university_transfer') {
      priorityQueue.push('research_paper', 'self_study');
    } else if (track === 'homeroom_admin' || track === 'education_bureau') {
      priorityQueue.push('admin_work', 'home_visit');
    } else if (track === 'edu_creator') {
      priorityQueue.push('side_hustle', 'research_paper');
    } else {
      priorityQueue.push('prep_lesson', 'research_paper');
    }
    if (state.player.hasPartner || state.player.hasChild) {
      priorityQueue.push('family_time');
    }
    priorityQueue.push('rest_voice', 'home_visit', 'exercise', 'grade_homework');
  }

  for (const actId of priorityQueue) {
    const used = recalcApUsed(state);
    if (used >= budget) break;
    updateAllocation(state, actId, 1);
  }

  // 若仍未填满，用默认可用项补足
  const fallbackOrder = SCHEDULE_ACTIVITIES.filter((a) =>
    holiday ? a.id !== 'grade_homework' : a.id !== 'travel_vacation',
  ).map((a) => a.id);

  let safety = 0;
  while (recalcApUsed(state) < budget && safety < 20) {
    safety++;
    let placed = false;
    for (const id of fallbackOrder) {
      if (updateAllocation(state, id, 1)) {
        placed = true;
        break;
      }
    }
    if (!placed) break;
  }
}

function addSkill(
  state: WorldState,
  skill: keyof ProfessionalSkills,
  delta: number,
  tracker: Partial<ProfessionalSkills>,
): void {
  const cur = state.player.skills[skill];
  const next = finiteClamp(cur + delta, 0, 1000, cur);
  const diff = Number((next - cur).toFixed(1));
  state.player.skills[skill] = next;
  tracker[skill] = Number(((tracker[skill] ?? 0) + diff).toFixed(1));
}

function mergeMotive(
  target: Partial<Motives>,
  applied: Partial<Motives>,
): void {
  const keys: readonly (keyof Motives)[] = ['energy', 'health', 'mood', 'stress', 'social'];
  for (const k of keys) {
    const v = applied[k];
    if (v !== undefined && Number.isFinite(v)) {
      target[k] = Number(((target[k] ?? 0) + v).toFixed(1));
    }
  }
}

/**
 * 结算当前周期的日程安排分配（AP），产生技能成长、动机变化、教研产出与班级加成。
 */
export function executeSchedule(
  state: WorldState,
  rng: SeededRNG,
  emit: EmitFn,
): ScheduleExecutionResult {
  const motiveChanges: Partial<Motives> = {};
  const skillChanges: Partial<ProfessionalSkills> = {};
  const highlights: string[] = [];
  let sideIncomeEarned = 0;
  let triggerDuel: CardDuelType | undefined;

  const homeRating = computeRoomRating(state, 'home');
  const officeRating = computeRoomRating(state, 'office');
  const prepMult = 1 + homeRating.prepEfficiency * 0.25 + officeRating.prepEfficiency * 0.25;
  const researchBoost = 1 + Math.max(0, state.career.policyModifiers.researchBoost);
  const students = state.cohort.students;

  for (const [rawId, rawCount] of Object.entries(state.schedule.allocations)) {
    const qty = Math.max(0, Math.trunc(rawCount ?? 0));
    if (qty <= 0) continue;
    const id = rawId as ScheduleActivityId;

    for (let i = 0; i < qty; i++) {
      switch (id) {
        case 'prep_lesson': {
          addSkill(state, 'pedagogy', 12 * prepMult, skillChanges);
          addSkill(state, 'subject', 9 * prepMult, skillChanges);
          mergeMotive(motiveChanges, applyMotiveDeltas(state, { energy: -8, health: -2, stress: 3 }));
          for (const st of students) {
            st.mastery = finiteClamp(st.mastery + 2.2 * prepMult, 0, 100, st.mastery);
            st.focus = finiteClamp(st.focus + 2.0, 0, 100, st.focus);
          }
          // 备课积攒随机一张卡牌熟练度
          if (state.deck.owned.length > 0 && rng.chance(0.45)) {
            const card = rng.pick(state.deck.owned);
            card.masteryXp += 15;
            if (card.masteryXp >= 100 && card.level < 3) {
              card.level = (card.level + 1) as 2 | 3;
              card.masteryXp = 0;
              highlights.push('磨课突破：一张教学卡牌成功升阶！');
            }
          }
          break;
        }
        case 'grade_homework': {
          addSkill(state, 'subject', 8, skillChanges);
          addSkill(state, 'classMgmt', 6, skillChanges);
          mergeMotive(motiveChanges, applyMotiveDeltas(state, { energy: -9, health: -3, stress: 5 }));
          for (const st of students) {
            st.mastery = finiteClamp(st.mastery + 2.8, 0, 100, st.mastery);
            st.stress = finiteClamp(st.stress + 1.5, 0, 100, st.stress);
          }
          break;
        }
        case 'student_talk': {
          addSkill(state, 'communication', 11, skillChanges);
          addSkill(state, 'classMgmt', 8, skillChanges);
          mergeMotive(motiveChanges, applyMotiveDeltas(state, { energy: -7, health: -3, mood: 4, social: 4 }));
          const targets = students
            .slice()
            .sort((a, b) => (b.stress - b.trust) - (a.stress - a.trust))
            .slice(0, 4);
          for (const st of targets) {
            st.trust = finiteClamp(st.trust + 10, 0, 100, st.trust);
            st.confidence = finiteClamp(st.confidence + 7, 0, 100, st.confidence);
            st.stress = finiteClamp(st.stress - 9, 0, 100, st.stress);
            st.pendingTalk = false;
          }
          if (state.career.schoolTier === 'rural') {
            state.stats.ruralStudentsHelped += 1;
          }
          if (targets[0]) {
            highlights.push(`与${targets[0].name}等学生深谈，班级信任度回升。`);
          }
          break;
        }
        case 'home_visit': {
          addSkill(state, 'communication', 15, skillChanges);
          mergeMotive(motiveChanges, applyMotiveDeltas(state, { energy: -10, health: -2, stress: 4, social: 6 }));
          state.player.reputation = Math.round(state.player.reputation + 2);
          for (const st of students.slice(0, 3)) {
            st.trust = finiteClamp(st.trust + 8, 0, 100, st.trust);
            st.respect = finiteClamp(st.respect + 6, 0, 100, st.respect);
          }
          highlights.push('实地家访拉近了家校距离，声望 +8。');
          break;
        }
        case 'research_paper': {
          addSkill(state, 'research', 18 * researchBoost, skillChanges);
          addSkill(state, 'subject', 6, skillChanges);
          mergeMotive(motiveChanges, applyMotiveDeltas(state, { energy: -10, health: -2, stress: 6 }));
          const chance = finiteClamp(0.14 + (state.player.skills.research / 1000) * 0.25, 0.12, 0.5, 0.18);
          if (rng.chance(chance)) {
            state.career.papers += 1;
            state.player.reputation = Math.round(state.player.reputation + 8);
            highlights.push('教研论文顺利录用发表（论文 +1，声望 +22）！');
            emit({ type: 'SFX', sfx: 'paper' });
          } else if (rng.chance(0.12)) {
            state.career.projects += 1;
            highlights.push('成功立项校/区级小课题（课题 +1）。');
          }
          break;
        }
        case 'admin_work': {
          addSkill(state, 'leadership', 16, skillChanges);
          addSkill(state, 'communication', 6, skillChanges);
          mergeMotive(motiveChanges, applyMotiveDeltas(state, { energy: -9, stress: 6, social: 5 }));
          state.player.reputation = Math.round(state.player.reputation + 2);
          if (state.principal) {
            state.principal.campusMorale = finiteClamp(state.principal.campusMorale + 3, 0, 100, 70);
            state.principal.schoolRating = finiteClamp(state.principal.schoolRating + 1.5, 0, 100, 70);
          }
          break;
        }
        case 'self_study': {
          addSkill(state, 'subject', 12, skillChanges);
          addSkill(state, 'research', 10, skillChanges);
          addSkill(state, 'pedagogy', 8, skillChanges);
          mergeMotive(motiveChanges, applyMotiveDeltas(state, { energy: -8, stress: 4, mood: 2 }));
          break;
        }
        case 'rest_voice': {
          const rec = 16 + homeRating.voiceRecovery * 6;
          mergeMotive(
            motiveChanges,
            applyMotiveDeltas(state, { energy: 18, health: rec, mood: 7, stress: -12 }),
          );
          addMoodlet(state, {
            id: 'throat_soothed',
            label: '嗓音清爽',
            description: '充分的静音休养与润喉护嗓让你元气满满。',
            kind: 'positive',
            remainingCycles: 1,
            deltas: { health: 2 },
            teachingBonus: 0.05,
            icon: '🍯',
          });
          break;
        }
        case 'family_time': {
          mergeMotive(
            motiveChanges,
            applyMotiveDeltas(state, { energy: 8, mood: 14, stress: -14, social: 14 }),
          );
          for (const npc of state.npcs) {
            if (npc.role === 'partner' || npc.role === 'child' || npc.role === 'mother' || npc.role === 'father') {
              npc.affection = finiteClamp(npc.affection + 5, 0, 100, npc.affection);
              npc.trust = finiteClamp(npc.trust + 4, 0, 100, npc.trust);
            }
          }
          if (state.player.hasPartner && state.player.childAge > 0 && state.player.hasChild) {
            highlights.push('陪家人度过温馨时光，家庭羁绊更加深厚。');
          }
          break;
        }
        case 'exercise': {
          mergeMotive(
            motiveChanges,
            applyMotiveDeltas(state, { energy: 4, health: 12, mood: 10, stress: -10 }),
          );
          break;
        }
        case 'side_hustle': {
          const earn = Math.round(
            1800 + (state.player.skills.subject + state.player.skills.research) * 3.2 + rng.int(-200, 600),
          );
          state.player.money = Math.round(state.player.money + earn);
          sideIncomeEarned += earn;
          addSkill(state, 'research', 5, skillChanges);
          mergeMotive(motiveChanges, applyMotiveDeltas(state, { energy: -9, stress: 5 }));
          highlights.push(`合规教辅写作/讲座创收 +¥${earn.toLocaleString()}。`);
          break;
        }
        case 'travel_vacation': {
          const cost = 2200;
          if (state.player.money >= cost) {
            state.player.money -= cost;
            mergeMotive(
              motiveChanges,
              applyMotiveDeltas(state, { energy: 28, health: 14, mood: 22, stress: -28, social: 8 }),
            );
            addMoodlet(state, {
              id: 'vacation_glow',
              label: '旅途见闻',
              description: '看过了山海湖光，新学期的课堂故事也丰富起来。',
              kind: 'positive',
              remainingCycles: 2,
              deltas: { mood: 3, stress: -2 },
              teachingBonus: 0.08,
              icon: '🌄',
            });
            highlights.push(`假期出游焕然一新（花费 ¥${cost}，压力大幅释放）。`);
          } else {
            mergeMotive(
              motiveChanges,
              applyMotiveDeltas(state, { energy: 18, health: 8, mood: 10, stress: -15 }),
            );
            highlights.push('经费紧张，改为近郊公园散步放空。');
          }
          break;
        }
        // --- v2.0 本期专属动态限定行动 ---
        case 'sp_new_home_visit': {
          addSkill(state, 'communication', 14, skillChanges);
          mergeMotive(motiveChanges, applyMotiveDeltas(state, { energy: -8, health: -2, social: 6, stress: 2 }));
          state.player.reputation = Math.round(state.player.reputation + 3);
          for (const st of students) {
            st.trust = finiteClamp(st.trust + 12, 0, 100, st.trust);
            st.respect = finiteClamp(st.respect + 8, 0, 100, st.respect);
          }
          highlights.push('完成新生摸底家访：摸清全班底细，师生信任大幅提升！');
          break;
        }
        case 'sp_class_rules': {
          addSkill(state, 'classMgmt', 14, skillChanges);
          addSkill(state, 'leadership', 6, skillChanges);
          mergeMotive(motiveChanges, applyMotiveDeltas(state, { energy: -7, stress: 2 }));
          for (const st of students) {
            st.focus = finiteClamp(st.focus + 9, 0, 100, st.focus);
            st.stress = finiteClamp(st.stress - 3, 0, 100, st.stress);
            st.respect = finiteClamp(st.respect + 5, 0, 100, st.respect);
          }
          highlights.push('制定班级公约并选出班委骨干，新学期纪律根基更稳。');
          break;
        }
        case 'sp_midterm_review': {
          addSkill(state, 'pedagogy', 12 * prepMult, skillChanges);
          addSkill(state, 'subject', 10 * prepMult, skillChanges);
          mergeMotive(motiveChanges, applyMotiveDeltas(state, { energy: -9, health: -3, stress: 4 }));
          for (const st of students) {
            st.mastery = finiteClamp(st.mastery + 3.8 * prepMult, 0, 100, st.mastery);
            st.focus = finiteClamp(st.focus + 4, 0, 100, st.focus);
          }
          highlights.push('期中专题串讲打通核心考点，全班掌握度显著上涨！');
          break;
        }
        case 'sp_decompress_meeting': {
          addSkill(state, 'communication', 9, skillChanges);
          addSkill(state, 'classMgmt', 6, skillChanges);
          mergeMotive(motiveChanges, applyMotiveDeltas(state, { energy: -6, mood: 6, stress: -5 }));
          for (const st of students) {
            st.stress = finiteClamp(st.stress - 12, 0, 100, st.stress);
            st.confidence = finiteClamp(st.confidence + 8, 0, 100, st.confidence);
            st.trust = finiteClamp(st.trust + 6, 0, 100, st.trust);
          }
          highlights.push('考前减压班会温情满满，全班焦虑值骤降。');
          break;
        }
        case 'sp_open_class_prep': {
          addSkill(state, 'pedagogy', 22 * prepMult, skillChanges);
          addSkill(state, 'subject', 12 * prepMult, skillChanges);
          addSkill(state, 'research', 10, skillChanges);
          mergeMotive(motiveChanges, applyMotiveDeltas(state, { energy: -14, health: -4, stress: 7 }));
          state.player.reputation = Math.round(state.player.reputation + 6);
          triggerDuel = 'open_class';
          highlights.push('全力备战公开课赛课：已准备就绪，即刻开启公开课策略对决！');
          emit({ type: 'SFX', sfx: 'fanfare' });
          break;
        }
        case 'sp_cross_school_observe': {
          addSkill(state, 'pedagogy', 13, skillChanges);
          addSkill(state, 'research', 11, skillChanges);
          mergeMotive(motiveChanges, applyMotiveDeltas(state, { energy: -6, social: 5, stress: 1 }));
          state.player.reputation = Math.round(state.player.reputation + 3);
          if (state.deck.owned.length > 0) {
            const card = rng.pick(state.deck.owned);
            card.masteryXp += 25;
            if (card.masteryXp >= 100 && card.level < 3) {
              card.level = (card.level + 1) as 2 | 3;
              card.masteryXp = 0;
            }
          }
          highlights.push('跨校听评课满载而归，收获新教法灵感与教研积累。');
          break;
        }
        case 'sp_final_sprint': {
          addSkill(state, 'subject', 14 * prepMult, skillChanges);
          addSkill(state, 'pedagogy', 12 * prepMult, skillChanges);
          mergeMotive(motiveChanges, applyMotiveDeltas(state, { energy: -14, health: -4, stress: 8 }));
          for (const st of students) {
            st.mastery = finiteClamp(st.mastery + 5.5, 0, 100, st.mastery);
            st.stress = finiteClamp(st.stress + 4, 0, 100, st.stress);
          }
          highlights.push('期末压轴密卷冲刺完成，全班知识掌握度跃升！');
          break;
        }
        case 'sp_warm_comments': {
          addSkill(state, 'communication', 12, skillChanges);
          mergeMotive(motiveChanges, applyMotiveDeltas(state, { energy: -7, mood: 8, stress: -4, social: 5 }));
          state.player.reputation = Math.round(state.player.reputation + 4);
          for (const st of students) {
            st.trust = finiteClamp(st.trust + 13, 0, 100, st.trust);
            st.respect = finiteClamp(st.respect + 10, 0, 100, st.respect);
            st.confidence = finiteClamp(st.confidence + 8, 0, 100, st.confidence);
          }
          highlights.push('手写期末暖心评语感动无数家长，师生羁绊全面升温。');
          break;
        }
        case 'sp_holiday_workshop': {
          addSkill(state, 'pedagogy', 18, skillChanges);
          addSkill(state, 'research', 18 * researchBoost, skillChanges);
          addSkill(state, 'subject', 12, skillChanges);
          mergeMotive(motiveChanges, applyMotiveDeltas(state, { energy: -10, mood: 5, stress: 3 }));
          state.player.reputation = Math.round(state.player.reputation + 6);
          if (state.deck.owned.length > 0) {
            const card = rng.pick(state.deck.owned);
            card.masteryXp += 40;
            if (card.masteryXp >= 100 && card.level < 3) {
              card.level = (card.level + 1) as 2 | 3;
              card.masteryXp = 0;
              highlights.push('名师研修营突破：一张教学卡牌成功升阶！');
            }
          }
          if (rng.chance(0.25)) {
            state.career.projects += 1;
            highlights.push('寒暑期名师研修营成果入选校级课题（课题 +1）！');
          } else {
            highlights.push('完成寒暑期名师研修营，教学与教研功底双丰收。');
          }
          break;
        }
        case 'sp_title_materials': {
          addSkill(state, 'research', 16 * researchBoost, skillChanges);
          addSkill(state, 'leadership', 10, skillChanges);
          mergeMotive(motiveChanges, applyMotiveDeltas(state, { energy: -12, stress: 6 }));
          state.player.reputation = Math.round(state.player.reputation + 5);
          if (state.career.promotionCooldown > 0) {
            state.career.promotionCooldown = Math.max(0, state.career.promotionCooldown - 1);
          }
          highlights.push('整理完善职称答辩材料，教研履历更加耀眼。');
          break;
        }
        case 'sp_admin_meeting': {
          addSkill(state, 'leadership', 18, skillChanges);
          addSkill(state, 'communication', 8, skillChanges);
          mergeMotive(motiveChanges, applyMotiveDeltas(state, { energy: -8, stress: 5, social: 6 }));
          state.player.reputation = Math.round(state.player.reputation + 4);
          if (state.principal) {
            state.principal.campusMorale = finiteClamp(state.principal.campusMorale + 4, 0, 100, 70);
            state.principal.schoolRating = finiteClamp(state.principal.schoolRating + 2, 0, 100, 70);
          }
          highlights.push('主持校务教研会协调多方节奏，校园凝聚力显著增强。');
          break;
        }
        case 'sp_rural_home_teaching': {
          addSkill(state, 'communication', 15, skillChanges);
          mergeMotive(motiveChanges, applyMotiveDeltas(state, { energy: -9, mood: 6, social: 5 }));
          state.player.ethics = finiteClamp(state.player.ethics + 3, 0, 100, state.player.ethics);
          state.player.reputation = Math.round(state.player.reputation + 5);
          state.stats.ruralStudentsHelped += 2;
          for (const st of students.slice(0, 4)) {
            st.trust = finiteClamp(st.trust + 12, 0, 100, st.trust);
            st.mastery = finiteClamp(st.mastery + 2.5, 0, 100, st.mastery);
          }
          highlights.push('山区送教上门获全村点赞，师德 +3、声望 +5！');
          break;
        }
        case 'sp_deep_voice_care': {
          mergeMotive(
            motiveChanges,
            applyMotiveDeltas(state, { energy: 24, health: 26 + homeRating.voiceRecovery * 6, mood: 10, stress: -16 }),
          );
          addMoodlet(state, {
            id: 'throat_soothed',
            label: '深度润喉',
            description: '系统雾化理疗与充分静养让你迅速恢复授课状态。',
            kind: 'positive',
            remainingCycles: 2,
            deltas: { health: 3 },
            teachingBonus: 0.06,
            icon: '🍵',
          });
          highlights.push('完成深度休养护嗓，精力与嗓音大幅回血！');
          break;
        }
      }
    }
  }

  return { motiveChanges, skillChanges, highlights, sideIncomeEarned, triggerDuel };
}
