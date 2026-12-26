import { getCareerTrack, getSchoolTemplate, getTitleRank, SCHOOL_TEMPLATES } from '../../data';
import type { EmitFn } from '../core/EventBus';
import type { SeededRNG } from '../core/SeededRNG';
import type {
  CareerTrack,
  Moodlet,
  SchoolStage,
  SchoolTier,
  SubjectId,
  TitleRank,
  WorldState,
} from '../types';
import { startCardDuel } from './CardDuelSystem';
import { initPrincipalState } from './PrincipalSystem';

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function pushLog(
  state: WorldState,
  category: 'career' | 'milestone' | 'life',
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

function addMoodletSafe(state: WorldState, moodlet: Moodlet): void {
  const idx = state.player.moodlets.findIndex((m) => m.id === moodlet.id);
  if (idx >= 0) {
    state.player.moodlets[idx] = moodlet;
  } else {
    state.player.moodlets.push(moodlet);
    if (state.player.moodlets.length > 8) state.player.moodlets.shift();
  }
}

const RANK_ORDER: TitleRank[] = ['level3', 'level2', 'level1', 'senior', 'master'];
const DEGREE_ORDER = ['associate', 'bachelor', 'master', 'phd'] as const;

const RANK_LABELS: Record<TitleRank, string> = {
  level3: '三级教师',
  level2: '二级教师',
  level1: '一级教师',
  senior: '高级教师',
  master: '正高级/特级教师',
};

const TIER_LABELS: Record<SchoolTier, string> = {
  rural: '乡村学校/乡镇中学',
  public_normal: '城区普通公办',
  key_elite: '省市重点名校',
  private_super: '民办精英/超级中学',
};

const STAGE_LABELS: Record<SchoolStage, string> = {
  primary: '小学',
  middle: '初中',
  high: '高中',
};

const TRACK_DEFAULT_ROLES: Record<CareerTrack, string[]> = {
  teaching_master: ['一线学科教师', '校骨干教师', '区学科带头人', '市名师工作室主持人', '省特级/正高名师'],
  homeroom_admin: ['见习班主任', '骨干班主任', '年级/德育主任', '教学副校长', '校长'],
  research_specialist: ['备课组长', '教研组长', '区县教研员', '市命题专家', '市教科院首席专家'],
  education_bureau: ['教育局科员', '基教科副科长', '基教科科长', '教育局副局长', '教育局局长'],
  university_transfer: ['高校助教/博士后', '大学讲师', '高校副教授', '高校教授', '教育学院院长'],
  edu_creator: ['教育专栏作者', '科普教辅主编', '知名教育博主', '独立研学主理人', '公益书院院长'],
};

function degreeAtLeast(
  current: WorldState['player']['degree'],
  required: WorldState['player']['degree'],
): boolean {
  return DEGREE_ORDER.indexOf(current) >= DEGREE_ORDER.indexOf(required);
}

export function getPromotionEligibility(state: WorldState): {
  eligible: boolean;
  nextRank: TitleRank | null;
  nextRankName: string;
  missingReasons: string[];
  passChance: number;
} {
  const curIdx = RANK_ORDER.indexOf(state.career.titleRank);
  const nextRank = RANK_ORDER[curIdx + 1] ?? null;
  if (!nextRank) {
    return {
      eligible: false,
      nextRank: null,
      nextRankName: '已达最高职称',
      missingReasons: ['已评聘为正高级/特级教师'],
      passChance: 0,
    };
  }

  const def = getTitleRank(nextRank);
  const nextRankName = def?.name ?? RANK_LABELS[nextRank];
  const missingReasons: string[] = [];

  if (state.career.promotionCooldown > 0) {
    missingReasons.push(`评聘冷却中（还需 ${state.career.promotionCooldown} 周期）`);
  }
  if (state.player.ethics < 60) {
    missingReasons.push('师德考核需 ≥ 60 分');
  }

  // 乡村教师绿色倾斜通道：在乡村任教满 2 年可放宽高级/一级门槛
  const isRuralChannel =
    (state.career.schoolTier === 'rural' || state.career.yearsRural >= 2) &&
    (nextRank === 'senior' || nextRank === 'level1');
  const relax = isRuralChannel ? clamp(def?.ruralRelaxFactor ?? 0.78, 0.65, 0.95) : 1.0;

  // 精炼模式加速年限要求，保证 12 年内能完整体验晋升阶梯
  const modeFactor = state.meta.mode === 'condensed_12y' ? 0.5 : 1.0;

  const isMasterPlus = state.player.degree === 'master' || state.player.degree === 'phd';
  const baseMinYears =
    isMasterPlus && def?.minYearsMaster !== undefined
      ? def.minYearsMaster
      : (def?.minYearsInPrev ?? (curIdx === 0 ? 1 : curIdx === 1 ? 4 : 5));
  const requiredYears = Math.max(1, Math.round(baseMinYears * modeFactor * (isRuralChannel ? 0.85 : 1)));

  const minPedagogy = Math.round((def?.minPedagogy ?? curIdx * 180) * relax);
  const minSubject = Math.round((def?.minSubject ?? curIdx * 160) * relax);
  const minResearch = Math.round((def?.minResearch ?? curIdx * 130) * relax);
  const minAwardsOrPapers = Math.max(
    0,
    Math.floor((def?.minAwardsOrPapers ?? (curIdx >= 2 ? curIdx - 1 : 0)) * (isRuralChannel ? 0.75 : 1)),
  );
  const minHomeroomYears = Math.max(
    0,
    Math.floor((def?.minHomeroomYears ?? (nextRank === 'senior' ? 3 : 0)) * modeFactor * (isRuralChannel ? 0.7 : 1)),
  );

  if (state.career.yearsInCurrentTitle < requiredYears) {
    missingReasons.push(
      `现职称任职满 ${requiredYears} 年（当前 ${state.career.yearsInCurrentTitle} 年）`,
    );
  }
  if (state.player.skills.pedagogy < minPedagogy) {
    missingReasons.push(`教学艺术 ≥ ${minPedagogy}（当前 ${Math.round(state.player.skills.pedagogy)}）`);
  }
  if (state.player.skills.subject < minSubject) {
    missingReasons.push(`学科功底 ≥ ${minSubject}（当前 ${Math.round(state.player.skills.subject)}）`);
  }
  if (state.player.skills.research < minResearch) {
    missingReasons.push(`教研科研 ≥ ${minResearch}（当前 ${Math.round(state.player.skills.research)}）`);
  }
  const accomplishments = state.career.awards + state.career.papers + state.career.projects;
  if (accomplishments < minAwardsOrPapers) {
    missingReasons.push(
      `奖项/论文/课题合计 ≥ ${minAwardsOrPapers} 项（当前 ${accomplishments} 项）`,
    );
  }
  if (state.career.homeroomYears < minHomeroomYears) {
    missingReasons.push(
      `累计班主任经历 ≥ ${minHomeroomYears} 年（当前 ${state.career.homeroomYears} 年）`,
    );
  }

  // 通过率估计（结合师长关系、乡村倾斜、成果超额程度）
  const principalNpc = state.npcs.find((n) => n.role === 'principal' || n.role === 'vice_principal');
  const recBonus = principalNpc ? clamp((principalNpc.affection - 50) * 0.004, -0.06, 0.14) : 0;
  const school = getSchoolTemplate(state.career.schoolId);
  const quotaDiff = clamp(def?.quotaDifficulty ?? (0.1 + curIdx * 0.16), 0.05, 0.75);
  const ruralBoost = isRuralChannel ? 0.14 : 0;
  const seniorQuotaBonus = school?.hasSeniorQuotaBonus && nextRank === 'senior' ? 0.08 : 0;
  const repBonus = clamp(state.player.reputation / 2800, 0, 0.16);
  const extraAccomp = clamp((accomplishments - minAwardsOrPapers) * 0.04, 0, 0.16);

  const passChance = Number(
    clamp(0.86 - quotaDiff + recBonus + ruralBoost + seniorQuotaBonus + repBonus + extraAccomp, 0.25, 0.96).toFixed(2),
  );

  return {
    eligible: missingReasons.length === 0,
    nextRank,
    nextRankName,
    missingReasons,
    passChance,
  };
}

export function applyPromotion(
  state: WorldState,
  rng: SeededRNG,
  emit: EmitFn,
): { success: boolean; message: string } {
  const check = getPromotionEligibility(state);
  if (!check.nextRank) {
    return { success: false, message: '已达到最高职称等级【正高级/特级教师】。' };
  }
  if (!check.eligible) {
    const msg = `暂不满足晋升条件：${check.missingReasons.slice(0, 2).join('；')}`;
    emit({ type: 'TOAST', text: msg, tone: 'warning' });
    return { success: false, message: msg };
  }

  // 一级/高级/正高级优先进入交互式职称答辩对决（若当前非自动托管快进且无进行中对决）
  const needsDefense =
    check.nextRank === 'level1' || check.nextRank === 'senior' || check.nextRank === 'master';
  if (needsDefense && !state.meta.autoManage && !state.activeDuel) {
    startCardDuel(state, 'title_defense', rng, emit);
    const msg = `已入围【${check.nextRankName}】专家评审，请完成职称答辩！`;
    emit({ type: 'TOAST', text: msg, tone: 'info' });
    return { success: true, message: msg };
  }

  // 常规评审 / 自动托管加权名额评定
  if (rng.chance(check.passChance)) {
    state.career.titleRank = check.nextRank;
    state.career.yearsInCurrentTitle = 0;
    state.career.promotionCooldown = 0;
    state.career.lastEvalMult = clamp(state.career.lastEvalMult + 0.08, 0.75, 1.45);
    state.player.reputation = clamp(state.player.reputation + 25, 0, 99999);
    state.player.motives.mood = clamp(state.player.motives.mood + 20, 0, 100);
    state.player.motives.stress = clamp(state.player.motives.stress - 12, 0, 100);

    addMoodletSafe(state, {
      id: 'promoted_title',
      label: `晋升${check.nextRankName}`,
      description: '职称评聘成功，岗位工资与话语权同步跃升！',
      kind: 'positive',
      remainingCycles: 4,
      deltas: { mood: 8, social: 4 },
      teachingBonus: 0.08,
      icon: '🎓',
    });

    state.timeline.push({
      year: state.clock.year,
      age: state.player.age,
      title: `评聘为${check.nextRankName}`,
      detail: `凭借扎实的教学实绩与育人口碑顺利通过职称评审。`,
      icon: '🏅',
    });
    pushLog(state, 'milestone', `恭喜！正式晋升为【${check.nextRankName}】，薪资阶梯跃升！`, true);
    emit({ type: 'SFX', sfx: 'promote' });
    emit({ type: 'TOAST', text: `晋升成功！成为【${check.nextRankName}】`, tone: 'success' });
    emit({ type: 'STATE_CHANGED', reason: 'title_promoted' });
    return { success: true, message: `成功晋升为【${check.nextRankName}】！` };
  }

  state.career.promotionCooldown = 2;
  state.player.motives.mood = clamp(state.player.motives.mood - 8, 0, 100);
  state.player.motives.stress = clamp(state.player.motives.stress + 10, 0, 100);
  pushLog(state, 'career', `本轮【${check.nextRankName}】校内名额紧张遗憾落选，2周期后可再次申报。`);
  emit({ type: 'SFX', sfx: 'warn' });
  emit({ type: 'TOAST', text: `名额有限，本轮未通过【${check.nextRankName}】评聘`, tone: 'warning' });
  emit({ type: 'STATE_CHANGED', reason: 'title_failed' });
  return { success: false, message: `本轮名额竞争激烈，遗憾落选【${check.nextRankName}】。` };
}

export function getAvailableTransfers(state: WorldState): Array<{
  kind: 'track' | 'school' | 'stage' | 'degree';
  id: string;
  label: string;
  desc: string;
  eligible: boolean;
  missing: string[];
}> {
  const results: Array<{
    kind: 'track' | 'school' | 'stage' | 'degree';
    id: string;
    label: string;
    desc: string;
    eligible: boolean;
    missing: string[];
  }> = [];

  // 1. 职业路线转换
  const allTracks: CareerTrack[] = [
    'teaching_master',
    'homeroom_admin',
    'research_specialist',
    'education_bureau',
    'university_transfer',
    'edu_creator',
  ];
  for (const trackId of allTracks) {
    if (trackId === state.career.track) continue;
    const def = getCareerTrack(trackId);
    const missing: string[] = [];
    const req = def?.unlockRequirements;
    if (req?.minAge && state.player.age < req.minAge) missing.push(`年龄 ≥ ${req.minAge}`);
    if (req?.minYearsTeaching && state.career.yearsTeaching < req.minYearsTeaching) {
      missing.push(`教龄 ≥ ${req.minYearsTeaching} 年`);
    }
    if (req?.minSkill && state.player.skills[req.minSkill.skill] < req.minSkill.value) {
      missing.push(`能力 ${req.minSkill.skill} ≥ ${req.minSkill.value}`);
    }
    if (req?.minReputation && state.player.reputation < req.minReputation) {
      missing.push(`声望 ≥ ${req.minReputation}`);
    }
    if (req?.minDegree && !degreeAtLeast(state.player.degree, req.minDegree)) {
      missing.push(`学历 ≥ ${req.minDegree}`);
    }
    if (req?.minMoney && state.player.money < req.minMoney) {
      missing.push(`存款 ≥ ¥${req.minMoney.toLocaleString()}`);
    }
    if (req?.minAwards && state.career.awards < req.minAwards) {
      missing.push(`奖项 ≥ ${req.minAwards}`);
    }
    if (state.career.bondYearsLeft > 0 && (trackId === 'education_bureau' || trackId === 'edu_creator')) {
      missing.push(`服务期尚余 ${state.career.bondYearsLeft} 年`);
    }

    results.push({
      kind: 'track',
      id: trackId,
      label: def?.name ?? trackId,
      desc: def?.description ?? '转换职业发展方向，解锁全新岗位阶梯。',
      eligible: missing.length === 0,
      missing,
    });
  }

  // 2. 跨校流动（支教 / 考编进城 / 重点名校 / 民办高薪）
  const tiers: SchoolTier[] = ['rural', 'public_normal', 'key_elite', 'private_super'];
  for (const tier of tiers) {
    if (tier === state.career.schoolTier) continue;
    const missing: string[] = [];
    if (state.career.bondYearsLeft > 0 && tier !== 'rural') {
      missing.push(`公费/定向服务期尚余 ${state.career.bondYearsLeft} 年`);
    }
    if (tier === 'key_elite') {
      if (state.player.skills.pedagogy < 300) missing.push('教学艺术 ≥ 300');
      if (state.player.skills.subject < 280) missing.push('学科功底 ≥ 280');
      if (state.player.reputation < 140) missing.push('声望 ≥ 140');
    } else if (tier === 'private_super') {
      if (state.player.skills.pedagogy < 220) missing.push('教学艺术 ≥ 220');
    } else if (tier === 'public_normal' && state.career.schoolTier === 'rural') {
      if (state.career.yearsRural < 1 && state.player.skills.pedagogy < 180) {
        missing.push('乡村任教满1年或教学艺术≥180');
      }
    }

    const descMap: Record<SchoolTier, string> = {
      rural: '申请支教或扎根乡村：享补贴与高级职称绿色通道，情感羁绊深厚。',
      public_normal: '考编/选调进入城区公办校：编制稳固、生源均衡、五险二金齐全。',
      key_elite: '竞聘省市重点实验校：教研顶尖、高声望与重本指标并存。',
      private_super: '跳槽民办精英/超级中学：高薪高绩效，无编制且竞争激烈。',
    };

    results.push({
      kind: 'school',
      id: tier,
      label: TIER_LABELS[tier],
      desc: descMap[tier],
      eligible: missing.length === 0,
      missing,
    });
  }

  // 3. 跨学段任教
  const stages: SchoolStage[] = ['primary', 'middle', 'high'];
  for (const stage of stages) {
    if (stage === state.career.stage) continue;
    const missing: string[] = [];
    if (stage === 'high' && state.player.skills.subject < 260) {
      missing.push('学科功底 ≥ 260（需考取高中教资）');
    }
    if (stage === 'middle' && state.player.skills.subject < 160) {
      missing.push('学科功底 ≥ 160');
    }
    results.push({
      kind: 'stage',
      id: stage,
      label: `转任${STAGE_LABELS[stage]}学段`,
      desc: `切换至${STAGE_LABELS[stage]}年级教学，迎接不同成长阶段的学生生态。`,
      eligible: missing.length === 0,
      missing,
    });
  }

  // 4. 在职学历深造
  if (state.player.degree !== 'phd') {
    const nextDeg =
      state.player.degree === 'associate'
        ? 'bachelor'
        : state.player.degree === 'bachelor'
          ? 'master'
          : 'phd';
    const cost = nextDeg === 'bachelor' ? 12000 : nextDeg === 'master' ? 28000 : 48000;
    const missing: string[] = [];
    if (state.player.money < cost) missing.push(`学费 ≥ ¥${cost.toLocaleString()}`);
    if (nextDeg === 'phd' && state.player.skills.research < 360) {
      missing.push('教研科研 ≥ 360');
    }
    const labelMap = { bachelor: '专升本进修', master: '在职攻读教育硕士', phd: '攻读教育学博士' };
    results.push({
      kind: 'degree',
      id: nextDeg,
      label: labelMap[nextDeg],
      desc: `学费 ¥${cost.toLocaleString()}，大幅提升教研能力、加快职称年限并解锁高校转岗。`,
      eligible: missing.length === 0,
      missing,
    });
  }

  return results;
}

export function transferCareer(
  state: WorldState,
  cmd: {
    targetTrack?: CareerTrack;
    targetSchoolTier?: SchoolTier;
    targetStage?: SchoolStage;
    targetSubject?: SubjectId;
    studyDegree?: boolean;
  },
  _rng: SeededRNG,
  emit: EmitFn,
): boolean {
  let changed = false;

  if (cmd.studyDegree) {
    const degOpt = getAvailableTransfers(state).find((t) => t.kind === 'degree');
    if (!degOpt || !degOpt.eligible) {
      emit({
        type: 'TOAST',
        text: degOpt ? `暂不可进修：${degOpt.missing.join('；')}` : '已达最高学历博士！',
        tone: 'warning',
      });
      return false;
    }
    const nextDeg = degOpt.id as WorldState['player']['degree'];
    const cost = nextDeg === 'bachelor' ? 12000 : nextDeg === 'master' ? 28000 : 48000;
    state.player.money -= cost;
    state.player.degree = nextDeg;
    state.player.skills.research = clamp(state.player.skills.research + 75, 0, 1000);
    state.player.skills.subject = clamp(state.player.skills.subject + 45, 0, 1000);
    state.player.reputation = clamp(state.player.reputation + 16, 0, 99999);
    state.career.transferHistory.push(`${state.clock.year}年 取得${degOpt.label}`);
    state.timeline.push({
      year: state.clock.year,
      age: state.player.age,
      title: degOpt.label,
      detail: '坚持在职深造完成学业，学术视野与晋升起点全面升级。',
      icon: '📜',
    });
    pushLog(state, 'milestone', `完成【${degOpt.label}】！教研 +75，学科功底 +45。`, true);
    changed = true;
  }

  if (cmd.targetTrack && cmd.targetTrack !== state.career.track) {
    const opt = getAvailableTransfers(state).find(
      (t) => t.kind === 'track' && t.id === cmd.targetTrack,
    );
    if (!opt || !opt.eligible) {
      emit({
        type: 'TOAST',
        text: opt ? `转岗条件未满足：${opt.missing.join('；')}` : '无法转换至该路线。',
        tone: 'warning',
      });
      return false;
    }
    const def = getCareerTrack(cmd.targetTrack);
    const roles = def?.roles ?? TRACK_DEFAULT_ROLES[cmd.targetTrack];
    state.career.track = cmd.targetTrack;
    state.career.roleLevel = Math.min(state.career.roleLevel, 1);
    state.career.roleTitle = roles[state.career.roleLevel] ?? roles[0] ?? cmd.targetTrack;
    state.career.transferHistory.push(`${state.clock.year}年 转入${def?.name ?? cmd.targetTrack}`);
    state.timeline.push({
      year: state.clock.year,
      age: state.player.age,
      title: `转入${def?.shortName ?? opt.label}`,
      detail: `开启新阶段角色：【${state.career.roleTitle}】。`,
      icon: '🧭',
    });
    pushLog(state, 'milestone', `职业路线切换至【${opt.label}】，现任【${state.career.roleTitle}】。`, true);
    changed = true;
  }

  if (cmd.targetSchoolTier && cmd.targetSchoolTier !== state.career.schoolTier) {
    const opt = getAvailableTransfers(state).find(
      (t) => t.kind === 'school' && t.id === cmd.targetSchoolTier,
    );
    if (!opt || !opt.eligible) {
      emit({
        type: 'TOAST',
        text: opt ? `调动条件未满足：${opt.missing.join('；')}` : '无法调动至该类型学校。',
        tone: 'warning',
      });
      return false;
    }
    const matched = SCHOOL_TEMPLATES.find(
      (s) => s.tier === cmd.targetSchoolTier && s.stage === (cmd.targetStage ?? state.career.stage),
    );
    state.career.schoolTier = cmd.targetSchoolTier;
    if (matched) {
      state.career.schoolId = matched.id;
      state.career.schoolName = matched.name;
      state.career.hasTenure = matched.hasTenure;
    } else {
      state.career.hasTenure = cmd.targetSchoolTier !== 'private_super';
    }
    state.career.transferHistory.push(`${state.clock.year}年 调任${state.career.schoolName}`);
    if (cmd.targetSchoolTier === 'rural') {
      state.player.reputation = clamp(state.player.reputation + 16, 0, 99999);
      state.player.ethics = clamp(state.player.ethics + 5, 0, 100);
    }
    state.timeline.push({
      year: state.clock.year,
      age: state.player.age,
      title: `赴${state.career.schoolName}任教`,
      detail: `踏上【${TIER_LABELS[cmd.targetSchoolTier]}】的新讲台。`,
      icon: '🏫',
    });
    pushLog(state, 'milestone', `顺利调动至【${state.career.schoolName}】（${TIER_LABELS[cmd.targetSchoolTier]}）。`, true);
    changed = true;
  }

  if (cmd.targetStage && cmd.targetStage !== state.career.stage) {
    const opt = getAvailableTransfers(state).find(
      (t) => t.kind === 'stage' && t.id === cmd.targetStage,
    );
    if (!opt || !opt.eligible) {
      emit({
        type: 'TOAST',
        text: opt ? `跨学段条件未满足：${opt.missing.join('；')}` : '无法切换学段。',
        tone: 'warning',
      });
      return false;
    }
    state.career.stage = cmd.targetStage;
    const matched = SCHOOL_TEMPLATES.find(
      (s) => s.tier === state.career.schoolTier && s.stage === cmd.targetStage,
    );
    if (matched) {
      state.career.schoolId = matched.id;
      state.career.schoolName = matched.name;
    }
    state.cohort.maxGradeYears = cmd.targetStage === 'primary' ? 3 : 3;
    state.career.transferHistory.push(`${state.clock.year}年 转任${STAGE_LABELS[cmd.targetStage]}`);
    pushLog(state, 'career', `跨学段任教【${STAGE_LABELS[cmd.targetStage]}】，将在新学期迎接对应年级学生。`);
    changed = true;
  }

  if (cmd.targetSubject && cmd.targetSubject !== state.career.subject) {
    state.career.subject = cmd.targetSubject;
    pushLog(state, 'career', `调换任教学科为 ${cmd.targetSubject}。`);
    changed = true;
  }

  if (changed) {
    emit({ type: 'SFX', sfx: 'promote' });
    emit({ type: 'TOAST', text: '职业变动已生效！', tone: 'success' });
    emit({ type: 'STATE_CHANGED', reason: 'career_transferred' });
  }
  return changed;
}

export function toggleHomeroom(state: WorldState, emit: EmitFn): void {
  state.career.isHomeroom = !state.career.isHomeroom;
  if (state.career.isHomeroom) {
    pushLog(state, 'career', '接任本班班主任：津贴与晋升资历加分生效，但日常沟通压力也会增加。');
    emit({ type: 'TOAST', text: '已担任班主任（享津贴与晋升加分）', tone: 'success' });
  } else {
    pushLog(state, 'career', '卸任班主任专心科任教学：时间更充裕，精力损耗减缓。');
    emit({ type: 'TOAST', text: '已卸任班主任，专注学科教学', tone: 'info' });
  }
  emit({ type: 'SFX', sfx: 'click' });
  emit({ type: 'STATE_CHANGED', reason: 'homeroom_toggled' });
}

export function updateAnnualCareer(
  state: WorldState,
  _rng: SeededRNG,
  emit: EmitFn,
): void {
  state.career.yearsTeaching += 1;
  state.career.yearsInCurrentTitle += 1;
  if (state.career.schoolTier === 'rural') state.career.yearsRural += 1;
  if (state.career.isHomeroom) state.career.homeroomYears += 1;
  if (state.career.bondYearsLeft > 0) state.career.bondYearsLeft -= 1;

  // 内部岗位阶梯推进（角色成长感）
  const trackDef = getCareerTrack(state.career.track);
  const roles = trackDef?.roles ?? TRACK_DEFAULT_ROLES[state.career.track];
  const maxRoleIdx = Math.max(0, roles.length - 1);

  const avgSkill =
    (state.player.skills.subject +
      state.player.skills.pedagogy +
      state.player.skills.classMgmt +
      state.player.skills.communication +
      state.player.skills.research +
      state.player.skills.leadership) /
    6;

  let desiredRoleLevel = 0;
  if (state.career.track === 'homeroom_admin') {
    if (state.player.skills.leadership >= 520 && state.career.yearsTeaching >= 10 && state.player.reputation >= 380) {
      desiredRoleLevel = 4;
    } else if (state.player.skills.leadership >= 360 && state.career.yearsTeaching >= 6) {
      desiredRoleLevel = 3;
    } else if (state.player.skills.leadership >= 230 || state.career.homeroomYears >= 3) {
      desiredRoleLevel = 2;
    } else if (state.career.homeroomYears >= 1 || state.career.yearsTeaching >= 2) {
      desiredRoleLevel = 1;
    }
  } else {
    if (avgSkill >= 560 && state.player.reputation >= 480) desiredRoleLevel = 4;
    else if (avgSkill >= 420 && state.player.reputation >= 300) desiredRoleLevel = 3;
    else if (avgSkill >= 300 || state.career.yearsTeaching >= 5) desiredRoleLevel = 2;
    else if (avgSkill >= 180 || state.career.yearsTeaching >= 2) desiredRoleLevel = 1;
  }

  // 精炼模式下适当提速行政/校级解锁
  if (
    state.meta.mode === 'condensed_12y' &&
    state.career.track === 'homeroom_admin' &&
    state.player.skills.leadership >= 280 &&
    state.career.yearsTeaching >= 4
  ) {
    desiredRoleLevel = Math.max(desiredRoleLevel, 3);
  }

  desiredRoleLevel = Math.min(maxRoleIdx, desiredRoleLevel);
  if (desiredRoleLevel > state.career.roleLevel) {
    state.career.roleLevel = desiredRoleLevel;
    state.career.roleTitle = roles[desiredRoleLevel] ?? state.career.roleTitle;
    pushLog(state, 'milestone', `职务晋升为【${state.career.roleTitle}】！`, true);
    state.timeline.push({
      year: state.clock.year,
      age: state.player.age,
      title: `出任${state.career.roleTitle}`,
      detail: `在【${trackDef?.shortName ?? state.career.track}】路线迈上新台阶。`,
      icon: '⭐',
    });
    emit({ type: 'SFX', sfx: 'promote' });
    emit({ type: 'TOAST', text: `职务晋升：【${state.career.roleTitle}】`, tone: 'success' });

    if (state.career.track === 'homeroom_admin' && state.career.roleLevel >= 3 && !state.principal) {
      state.principal = initPrincipalState(state);
      pushLog(state, 'milestone', '已解锁【治校管理面板】：可制定全校作息、升级硬件、迎检评优！', true);
      emit({ type: 'TOAST', text: '已晋升校级领导，解锁【治校管理面板】！', tone: 'success' });
    }
  }
}
