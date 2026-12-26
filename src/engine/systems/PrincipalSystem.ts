import type { EmitFn } from '../core/EventBus';
import type { SeededRNG } from '../core/SeededRNG';
import type { PrincipalState, WorldState } from '../types';

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function pushLog(
  state: WorldState,
  text: string,
  category: 'policy' | 'career' | 'milestone' = 'policy',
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

export function initPrincipalState(state: WorldState): PrincipalState {
  switch (state.career.schoolTier) {
    case 'rural':
      return {
        schoolRating: 58,
        campusMorale: 72,
        enrollmentDemand: 52,
        schoolBudget: 180000,
        teacherCount: 16,
        youthTeachersMentored: 0,
        facilityLevel: 1,
        schedulePolicy: 'balanced',
        lastInspectionResult: '县域均衡发展合格（硬件仍待改善）',
        policiesEnacted: [],
      };
    case 'key_elite':
      return {
        schoolRating: 86,
        campusMorale: 66,
        enrollmentDemand: 92,
        schoolBudget: 680000,
        teacherCount: 56,
        youthTeachersMentored: 2,
        facilityLevel: 4,
        schedulePolicy: 'balanced',
        lastInspectionResult: '市级示范名校年度优秀',
        policiesEnacted: [],
      };
    case 'private_super':
      return {
        schoolRating: 84,
        campusMorale: 62,
        enrollmentDemand: 85,
        schoolBudget: 920000,
        teacherCount: 64,
        youthTeachersMentored: 2,
        facilityLevel: 4,
        schedulePolicy: 'strict_exam',
        lastInspectionResult: '集团办学评估甲等',
        policiesEnacted: [],
      };
    case 'public_normal':
    default:
      return {
        schoolRating: 70,
        campusMorale: 68,
        enrollmentDemand: 70,
        schoolBudget: 340000,
        teacherCount: 32,
        youthTeachersMentored: 1,
        facilityLevel: 2,
        schedulePolicy: 'balanced',
        lastInspectionResult: '区督导评估良好',
        policiesEnacted: [],
      };
  }
}

export function applyPrincipalAction(
  state: WorldState,
  action:
    | 'policy_balanced'
    | 'policy_strict'
    | 'policy_wellbeing'
    | 'policy_innovation'
    | 'upgrade_facility'
    | 'hire_mentor'
    | 'inspect_prep',
  rng: SeededRNG,
  emit: EmitFn,
): void {
  if (!state.principal) {
    if (state.career.track === 'homeroom_admin' && state.career.roleLevel >= 3) {
      state.principal = initPrincipalState(state);
    } else {
      emit({ type: 'TOAST', text: '晋升至副校长/校长后方可开启治校决策。', tone: 'warning' });
      return;
    }
  }

  const p = state.principal;
  const recordPolicy = (label: string) => {
    if (!p.policiesEnacted.includes(label)) {
      p.policiesEnacted.push(label);
      if (p.policiesEnacted.length > 20) p.policiesEnacted.shift();
    }
  };

  switch (action) {
    case 'policy_balanced':
      p.schedulePolicy = 'balanced';
      p.campusMorale = clamp(p.campusMorale + 4, 0, 100);
      p.schoolRating = clamp(p.schoolRating + 2, 0, 100);
      state.career.policyModifiers.drillPenalty = 0;
      state.career.policyModifiers.parentPressureMod = 0;
      state.player.motives.energy = clamp(state.player.motives.energy - 4, 0, 100);
      recordPolicy('五育并举均衡作息');
      pushLog(state, '推行【五育并举均衡作息】，全校秩序稳中向好。');
      emit({ type: 'TOAST', text: '已切换为均衡作息，师生士气 +4', tone: 'success' });
      break;

    case 'policy_strict':
      p.schedulePolicy = 'strict_exam';
      p.schoolRating = clamp(p.schoolRating + 5, 0, 100);
      p.campusMorale = clamp(p.campusMorale - 7, 0, 100);
      p.enrollmentDemand = clamp(p.enrollmentDemand + 4, 0, 100);
      state.career.policyModifiers.drillPenalty = 0.16;
      state.career.policyModifiers.parentPressureMod = 8;
      state.player.motives.energy = clamp(state.player.motives.energy - 6, 0, 100);
      state.player.motives.stress = clamp(state.player.motives.stress + 5, 0, 100);
      recordPolicy('强化培优早晚自习');
      pushLog(state, '推行【强化培优作息】，升学口碑上涨但师生压力明显增大。');
      emit({ type: 'TOAST', text: '已启用强化培优：校评 +5，士气 -7', tone: 'warning' });
      break;

    case 'policy_wellbeing':
      p.schedulePolicy = 'wellbeing';
      p.campusMorale = clamp(p.campusMorale + 9, 0, 100);
      p.enrollmentDemand = clamp(p.enrollmentDemand + 2, 0, 100);
      p.schoolRating = clamp(p.schoolRating - 1, 0, 100);
      state.career.policyModifiers.drillPenalty = -0.1;
      state.career.policyModifiers.parentPressureMod = -6;
      state.player.motives.stress = clamp(state.player.motives.stress - 4, 0, 100);
      recordPolicy('阳光减负与心理护航');
      pushLog(state, '推行【阳光减负与心理护航】，老师与孩子们脸上笑容多了起来。');
      emit({ type: 'TOAST', text: '已推行阳光减负：士气 +9，压力下降', tone: 'success' });
      break;

    case 'policy_innovation': {
      const cost = 20000;
      if (p.schoolBudget < cost) {
        emit({ type: 'TOAST', text: `校级经费不足（需 ¥${cost.toLocaleString()}）。`, tone: 'warning' });
        return;
      }
      p.schoolBudget = Math.max(0, p.schoolBudget - cost);
      p.schedulePolicy = 'innovation';
      p.schoolRating = clamp(p.schoolRating + 4, 0, 100);
      p.campusMorale = clamp(p.campusMorale + 5, 0, 100);
      p.enrollmentDemand = clamp(p.enrollmentDemand + 5, 0, 100);
      state.career.policyModifiers.researchBoost = clamp(
        state.career.policyModifiers.researchBoost + 0.15,
        0,
        0.6,
      );
      state.player.skills.leadership = clamp(state.player.skills.leadership + 14, 0, 1000);
      state.player.motives.energy = clamp(state.player.motives.energy - 6, 0, 100);
      recordPolicy('项目式学习课改实验');
      pushLog(state, '投入 ¥20,000 启动课改实验项目，区域关注度明显上升。', 'policy', true);
      emit({ type: 'TOAST', text: '课改实验启动：校评 +4，教研增益提升', tone: 'success' });
      break;
    }

    case 'upgrade_facility': {
      if (p.facilityLevel >= 5) {
        emit({ type: 'TOAST', text: '校园硬件设施已达五星满级。', tone: 'info' });
        return;
      }
      const cost = 100000 * p.facilityLevel;
      if (p.schoolBudget < cost) {
        emit({
          type: 'TOAST',
          text: `校级经费不足（升级需 ¥${cost.toLocaleString()}）。`,
          tone: 'warning',
        });
        return;
      }
      p.schoolBudget = Math.max(0, p.schoolBudget - cost);
      p.facilityLevel += 1;
      p.schoolRating = clamp(p.schoolRating + 5, 0, 100);
      p.campusMorale = clamp(p.campusMorale + 6, 0, 100);
      p.enrollmentDemand = clamp(p.enrollmentDemand + 6, 0, 100);
      state.player.reputation = clamp(state.player.reputation + 10, 0, 99999);
      state.player.skills.leadership = clamp(state.player.skills.leadership + 18, 0, 1000);
      pushLog(
        state,
        `耗资 ¥${cost.toLocaleString()} 升级校园设施至 Lv.${p.facilityLevel}，师生交口称赞。`,
        'milestone',
        true,
      );
      emit({ type: 'SFX', sfx: 'fanfare' });
      emit({ type: 'TOAST', text: `校园设施升级至 Lv.${p.facilityLevel}！`, tone: 'success' });
      break;
    }

    case 'hire_mentor': {
      const cost = 45000;
      if (p.schoolBudget < cost) {
        emit({
          type: 'TOAST',
          text: `校级经费不足（引进培养需 ¥${cost.toLocaleString()}）。`,
          tone: 'warning',
        });
        return;
      }
      p.schoolBudget = Math.max(0, p.schoolBudget - cost);
      p.teacherCount += 1;
      p.youthTeachersMentored += 1;
      p.campusMorale = clamp(p.campusMorale + 4, 0, 100);
      p.schoolRating = clamp(p.schoolRating + 3, 0, 100);
      state.player.skills.leadership = clamp(state.player.skills.leadership + 16, 0, 1000);
      state.player.reputation = clamp(state.player.reputation + 8, 0, 99999);
      pushLog(state, '启动青蓝工程引进并指导新教师，梯队活力增强。');
      emit({ type: 'TOAST', text: '青年教师加入梯队，师资力量 +1', tone: 'success' });
      break;
    }

    case 'inspect_prep': {
      state.player.motives.energy = clamp(state.player.motives.energy - 8, 0, 100);
      state.player.skills.leadership = clamp(state.player.skills.leadership + 12, 0, 1000);
      state.player.skills.research = clamp(state.player.skills.research + 8, 0, 1000);
      const score =
        p.schoolRating * 0.45 +
        p.campusMorale * 0.25 +
        p.facilityLevel * 6 +
        Math.min(10, p.youthTeachersMentored * 1.5) +
        rng.range(-5, 7);

      if (score >= 82) {
        const grant = 95000;
        p.schoolBudget = clamp(p.schoolBudget + grant, 0, 99999999);
        p.schoolRating = clamp(p.schoolRating + 3, 0, 100);
        state.player.reputation = clamp(state.player.reputation + 14, 0, 99999);
        p.lastInspectionResult = `优秀示范校（拨付奖补 ¥${grant.toLocaleString()}）`;
        pushLog(state, `上级督导评估获评【优秀】，获专项奖补 ¥${grant.toLocaleString()}。`, 'milestone', true);
        emit({ type: 'SFX', sfx: 'fanfare' });
        emit({ type: 'TOAST', text: '督导评估获评优秀，拨款已到账！', tone: 'success' });
      } else if (score >= 64) {
        const grant = 45000;
        p.schoolBudget = clamp(p.schoolBudget + grant, 0, 99999999);
        p.lastInspectionResult = `督导良好（专项补助 ¥${grant.toLocaleString()}）`;
        pushLog(state, `督导评估顺利获评【良好】，获补助 ¥${grant.toLocaleString()}。`);
        emit({ type: 'TOAST', text: '督导评估良好，补助 ¥45,000', tone: 'info' });
      } else {
        p.schoolRating = clamp(p.schoolRating - 2, 0, 100);
        p.lastInspectionResult = '整改待提升（需关注师资与设施）';
        state.player.motives.stress = clamp(state.player.motives.stress + 8, 0, 100);
        pushLog(state, '督导指出校园设施或士气存在短板，已列入下学年整改清单。');
        emit({ type: 'TOAST', text: '督导提示需重点改善硬件与士气', tone: 'warning' });
      }
      break;
    }
  }

  emit({ type: 'SFX', sfx: 'click' });
  emit({ type: 'STATE_CHANGED', reason: 'principal_action' });
}

export function tickPrincipalYearly(
  state: WorldState,
  rng: SeededRNG,
  emit: EmitFn,
): void {
  const p = state.principal;
  if (!p) return;

  // 财政拨款按办学质量与生源热度年度下拨
  const annualGrant = Math.round(
    90000 + p.schoolRating * 1400 + p.enrollmentDemand * 900 + rng.range(-12000, 18000),
  );
  p.schoolBudget = clamp(p.schoolBudget + Math.max(40000, annualGrant), 0, 99999999);

  // 作息政策长期反馈
  if (p.schedulePolicy === 'strict_exam') {
    p.campusMorale = clamp(p.campusMorale - 3, 0, 100);
    p.schoolRating = clamp(p.schoolRating + 1, 0, 100);
  } else if (p.schedulePolicy === 'wellbeing') {
    p.campusMorale = clamp(p.campusMorale + 3, 0, 100);
    p.enrollmentDemand = clamp(p.enrollmentDemand + 2, 0, 100);
  } else if (p.schedulePolicy === 'innovation') {
    p.schoolRating = clamp(p.schoolRating + 2, 0, 100);
  }

  // 声誉回流：好学校反哺校领导口碑
  if (p.schoolRating >= 80) {
    state.player.reputation = clamp(state.player.reputation + 8, 0, 99999);
  }
  pushLog(
    state,
    `新学年办学经费拨付 ¥${annualGrant.toLocaleString()}，当前校评 ${Math.round(p.schoolRating)} 分、师生士气 ${Math.round(p.campusMorale)}%。`,
    'policy',
  );
  emit({ type: 'STATE_CHANGED', reason: 'principal_yearly' });
}
