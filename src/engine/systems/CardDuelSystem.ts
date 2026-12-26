import { getCard, getSchoolTemplate, TEACHING_CARDS } from '../../data';
import type { EmitFn } from '../core/EventBus';
import type { SeededRNG } from '../core/SeededRNG';
import type {
  CardDuelState,
  CardDuelType,
  CardInstance,
  Moodlet,
  ProfessionalSkills,
  TitleRank,
  WorldState,
} from '../types';

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function addMoodletSafe(state: WorldState, moodlet: Moodlet): void {
  const existingIdx = state.player.moodlets.findIndex((m) => m.id === moodlet.id);
  if (existingIdx >= 0) {
    state.player.moodlets[existingIdx] = moodlet;
  } else {
    state.player.moodlets.push(moodlet);
    if (state.player.moodlets.length > 8) {
      state.player.moodlets.shift();
    }
  }
}

function pushLog(
  state: WorldState,
  category: 'career' | 'student' | 'life' | 'economy' | 'policy' | 'milestone',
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

const DUEL_META: Record<
  CardDuelType,
  { title: string; subtitle: string; maxTurns: number; baseTarget: number }
> = {
  open_class: {
    title: '公开课示范展示',
    subtitle: '教研专家后排听课，把握节奏与启发氛围',
    maxTurns: 4,
    baseTarget: 58,
  },
  teaching_contest: {
    title: '市级优质课赛课',
    subtitle: '名师云集同台竞技，组合教法连击冲击一等奖',
    maxTurns: 5,
    baseTarget: 82,
  },
  parent_meeting: {
    title: '家长会焦点博弈',
    subtitle: '用数据与共情回应焦虑，赢得全班家庭信任',
    maxTurns: 4,
    baseTarget: 62,
  },
  title_defense: {
    title: '职称评审专家答辩',
    subtitle: '展示育人实绩与教研积淀，突破岗位指标门槛',
    maxTurns: 5,
    baseTarget: 88,
  },
  crisis_hearing: {
    title: '家校舆情听证应对',
    subtitle: '冷静控场、依据政策沟通，守住师德与口碑',
    maxTurns: 4,
    baseTarget: 68,
  },
};

const TITLE_TARGET_MULT: Record<TitleRank, number> = {
  level3: 0.78,
  level2: 0.92,
  level1: 1.08,
  senior: 1.28,
  master: 1.48,
};

const NEXT_RANK_MAP: Record<TitleRank, TitleRank | null> = {
  level3: 'level2',
  level2: 'level1',
  level1: 'senior',
  senior: 'master',
  master: null,
};

const RANK_LABELS: Record<TitleRank, string> = {
  level3: '三级教师',
  level2: '二级教师',
  level1: '一级教师',
  senior: '高级教师',
  master: '正高级/特级教师',
};

function drawFromPile(duel: CardDuelState, count: number, rng: SeededRNG): void {
  for (let i = 0; i < count; i++) {
    if (duel.hand.length >= 7) break;
    if (duel.drawPile.length === 0) {
      if (duel.discardPile.length === 0) break;
      duel.drawPile = rng.shuffle(duel.discardPile);
      duel.discardPile = [];
    }
    const nextCard = duel.drawPile.pop();
    if (nextCard) {
      duel.hand.push(nextCard);
    }
  }
}

function getRelevantSkillBonus(skills: ProfessionalSkills, category: string): number {
  let skillVal = skills.pedagogy;
  switch (category) {
    case 'engage':
      skillVal = (skills.pedagogy + skills.communication) * 0.5;
      break;
    case 'mastery':
      skillVal = (skills.subject + skills.pedagogy) * 0.5;
      break;
    case 'control':
      skillVal = skills.classMgmt;
      break;
    case 'empathy':
      skillVal = skills.communication;
      break;
    case 'authority':
      skillVal = (skills.research + skills.leadership) * 0.5;
      break;
    case 'recovery':
      skillVal = skills.pedagogy;
      break;
    default:
      break;
  }
  return 1 + clamp(skillVal, 0, 1000) / 1600;
}

function buildDuelDeck(state: WorldState, type: CardDuelType): string[] {
  const candidates =
    state.deck.loadout.length > 0
      ? state.deck.loadout
      : state.deck.owned.map((c) => c.defId);

  const usable: string[] = [];
  for (const id of candidates) {
    const def = getCard(id);
    if (!def) continue;
    if (def.applicableDuels === 'all' || def.applicableDuels.includes(type)) {
      usable.push(id);
    }
  }

  // 若筛选后卡牌过少，从全部可用牌库补充保底
  if (usable.length < 6) {
    for (const def of TEACHING_CARDS) {
      if (usable.length >= 8) break;
      if (usable.includes(def.id)) continue;
      if (def.applicableDuels === 'all' || def.applicableDuels.includes(type)) {
        usable.push(def.id);
      }
    }
  }
  return usable;
}

function computeTargetScore(state: WorldState, type: CardDuelType): number {
  const meta = DUEL_META[type];
  const school = getSchoolTemplate(state.career.schoolId);
  const tierMult =
    school?.tier === 'rural'
      ? 0.88
      : school?.tier === 'key_elite'
        ? 1.14
        : school?.tier === 'private_super'
          ? 1.12
          : 1.0;
  const stageMult =
    state.career.stage === 'primary' ? 0.94 : state.career.stage === 'high' ? 1.06 : 1.0;
  const titleMult = TITLE_TARGET_MULT[state.career.titleRank];

  let target = meta.baseTarget * titleMult * tierMult * stageMult;
  if (type === 'title_defense') {
    const nextRank = NEXT_RANK_MAP[state.career.titleRank];
    if (nextRank === 'senior' && state.career.yearsRural >= 2) {
      target *= 0.88; // 乡村教师高级职称绿色倾斜
    }
  }
  return Math.max(38, Math.round(target));
}

export function startCardDuel(
  state: WorldState,
  type: CardDuelType,
  rng: SeededRNG,
  emit: EmitFn,
): CardDuelState {
  const meta = DUEL_META[type];
  const maxEnergy =
    state.player.skills.pedagogy >= 450 ||
    state.career.titleRank === 'senior' ||
    state.career.titleRank === 'master'
      ? 4
      : 3;

  const drawPile = rng.shuffle(buildDuelDeck(state, type));
  const targetScore = computeTargetScore(state, type);
  const classRoomBonus =
    type === 'open_class' || type === 'teaching_contest'
      ? Math.round(clamp((state.stats.roomRatings.classroom ?? 0) * 0.12, 0, 12))
      : 0;

  const duel: CardDuelState = {
    id: `duel_${type}_${state.clock.totalCycles}_${rng.int(100, 999)}`,
    type,
    title: meta.title,
    subtitle: meta.subtitle,
    turn: 1,
    maxTurns: meta.maxTurns,
    energy: maxEnergy,
    maxEnergy,
    score: classRoomBonus,
    targetScore,
    focus: clamp(50 + state.liveClass.avgFocus * 0.25, 30, 85),
    control: clamp(48 + state.player.skills.classMgmt * 0.04, 30, 85),
    empathy: clamp(46 + state.player.skills.communication * 0.04, 30, 85),
    drawPile,
    hand: [],
    discardPile: [],
    playedThisDuel: [],
    lastTag: null,
    log: [
      `${meta.title}正式开始！目标评分 ${targetScore} 分（共 ${meta.maxTurns} 回合）。`,
      ...(classRoomBonus > 0 ? [`教室环境加成带来开场 +${classRoomBonus} 分。`] : []),
    ],
    finished: false,
  };

  drawFromPile(duel, 4, rng);
  state.activeDuel = duel;

  emit({ type: 'DUEL_OPENED', duelType: type });
  emit({ type: 'SFX', sfx: 'bell' });
  emit({ type: 'STATE_CHANGED', reason: 'duel_started' });
  return duel;
}

export function playDuelCard(
  state: WorldState,
  cardIndex: number,
  rng: SeededRNG,
  emit: EmitFn,
): boolean {
  const duel = state.activeDuel;
  if (!duel || duel.finished) return false;
  if (cardIndex < 0 || cardIndex >= duel.hand.length) return false;

  const defId = duel.hand[cardIndex];
  if (!defId) return false;
  const card = getCard(defId);
  if (!card) return false;

  if (duel.energy < card.cost) {
    emit({ type: 'TOAST', text: '本回合精力不足，请结束回合或打出低费牌。', tone: 'warning' });
    return false;
  }

  duel.hand.splice(cardIndex, 1);
  duel.discardPile.push(defId);
  duel.playedThisDuel.push(defId);
  duel.energy = Math.max(0, duel.energy - card.cost);

  const owned = state.deck.owned.find((c) => c.defId === defId);
  const level: 1 | 2 | 3 = owned?.level ?? 1;
  const levelMult = level === 3 ? 1.48 : level === 2 ? 1.22 : 1.0;
  const skillMult = getRelevantSkillBonus(state.player.skills, card.category);
  const moodBonus = state.player.motives.mood >= 75 ? 1.1 : state.player.motives.mood < 30 ? 0.88 : 1.0;

  const synergyTriggered = Boolean(
    card.synergyTag && duel.lastTag && duel.lastTag === card.synergyTag,
  );
  const synergyExtra = synergyTriggered ? (card.synergyBonus ?? 8) : 0;

  const rawScore = (card.scoreGain * levelMult * skillMult * moodBonus) + synergyExtra;
  const gainedScore = Math.max(0, Math.round(rawScore));
  const gainedFocus = Math.round(card.focusGain * levelMult);
  const gainedControl = Math.round(card.controlGain * levelMult);
  const gainedEmpathy = Math.round(card.empathyGain * levelMult);

  duel.score = clamp(duel.score + gainedScore, 0, 999);
  duel.focus = clamp(duel.focus + gainedFocus, 0, 100);
  duel.control = clamp(duel.control + gainedControl, 0, 100);
  duel.empathy = clamp(duel.empathy + gainedEmpathy, 0, 100);

  // 协同连击标签：保留卡牌自身的 synergyTag（无则回退 category）以便同类标签触发连击
  duel.lastTag = card.synergyTag ?? card.category;

  if (card.voiceCost && card.voiceCost > 0) {
    state.player.motives.health = clamp(state.player.motives.health - card.voiceCost, 5, 100);
  }
  if (card.category === 'recovery') {
    state.player.motives.health = clamp(state.player.motives.health + 4, 0, 100);
    state.player.motives.stress = clamp(state.player.motives.stress - 3, 0, 100);
  }

  if (card.drawCards && card.drawCards > 0) {
    drawFromPile(duel, card.drawCards, rng);
  }

  const levelText = level > 1 ? ` Lv.${level}` : '';
  const synText = synergyTriggered ? ` · 连击+${synergyExtra}!` : '';
  duel.log.push(`打出【${card.name}${levelText}】：评分 +${gainedScore}${synText}`);
  if (duel.log.length > 18) {
    duel.log.splice(0, duel.log.length - 18);
  }

  emit({ type: 'SFX', sfx: 'card' });
  emit({ type: 'STATE_CHANGED', reason: 'duel_card_played' });
  return true;
}

export function endDuelTurn(
  state: WorldState,
  rng: SeededRNG,
  emit: EmitFn,
): void {
  const duel = state.activeDuel;
  if (!duel || duel.finished) return;

  // 氛围加成转化：高专注/控场/共情每回合额外提供小额稳定印象分
  const auraTick = Math.round(
    Math.max(0, (duel.focus - 55) * 0.08 + (duel.control - 55) * 0.06 + (duel.empathy - 55) * 0.06),
  );
  if (auraTick > 0) {
    duel.score = clamp(duel.score + auraTick, 0, 999);
    duel.log.push(`课堂余韵加成：评分 +${auraTick}`);
  }

  duel.discardPile.push(...duel.hand);
  duel.hand = [];
  duel.turn += 1;

  if (duel.turn > duel.maxTurns) {
    finishDuel(state, rng, emit);
    return;
  }

  duel.energy = duel.maxEnergy;
  drawFromPile(duel, 4, rng);
  duel.log.push(`—— 第 ${duel.turn}/${duel.maxTurns} 回合 ——`);
  emit({ type: 'SFX', sfx: 'paper' });
  emit({ type: 'STATE_CHANGED', reason: 'duel_turn_ended' });
}

function awardCardMasteryXp(state: WorldState, playedIds: string[], bonusXp: number): number {
  let upgradedCount = 0;
  const uniqueIds = new Set(playedIds);
  for (const id of uniqueIds) {
    let inst: CardInstance | undefined = state.deck.owned.find((c) => c.defId === id);
    if (!inst) {
      inst = { defId: id, level: 1, masteryXp: 0 };
      state.deck.owned.push(inst);
    }
    inst.masteryXp = Math.max(0, inst.masteryXp + bonusXp);
    // 与 ScheduleSystem 统一为 100 XP 升阶阈值
    if (inst.masteryXp >= 100 && inst.level < 3) {
      inst.level = (inst.level + 1) as 2 | 3;
      inst.masteryXp = 0;
      upgradedCount += 1;
    }
  }
  return upgradedCount;
}

export function finishDuel(
  state: WorldState,
  _rng: SeededRNG,
  emit: EmitFn,
): void {
  const duel = state.activeDuel;
  if (!duel || duel.finished) return;

  const ratio = duel.score / Math.max(1, duel.targetScore);
  let tier: NonNullable<CardDuelState['resultTier']>;
  if (ratio < 0.72) tier = 'fail';
  else if (ratio < 0.98) tier = 'pass';
  else if (ratio < 1.25) tier = 'good';
  else if (ratio < 1.55) tier = 'excellent';
  else tier = 'legendary';

  duel.finished = true;
  duel.resultTier = tier;

  const tierIndex =
    tier === 'fail' ? 0 : tier === 'pass' ? 1 : tier === 'good' ? 2 : tier === 'excellent' ? 3 : 4;
  const tierLabels = ['失利', '勉强过关', '表现良好', '全场惊艳', '教科书级典范'];
  const repGain = [4, 14, 28, 45, 70][tierIndex] ?? 10;
  const moneyGain = [0, 600, 1800, 3600, 6500][tierIndex] ?? 0;
  const skillGain = [8, 16, 26, 38, 52][tierIndex] ?? 10;

  state.player.reputation = clamp(state.player.reputation + repGain, 0, 99999);
  state.player.money = clamp(state.player.money + moneyGain, -200000, 99999999);
  state.player.skills.pedagogy = clamp(state.player.skills.pedagogy + skillGain, 0, 1000);
  state.player.skills.communication = clamp(
    state.player.skills.communication + Math.round(skillGain * 0.55),
    0,
    1000,
  );

  const upgradedCards = awardCardMasteryXp(
    state,
    duel.playedThisDuel,
    tier === 'fail' ? 20 : tierIndex >= 3 ? 45 : 32,
  );
  const summaryParts: string[] = [
    `评级：${tierLabels[tierIndex]}（${duel.score}/${duel.targetScore}）`,
    `声望 +${repGain}`,
  ];
  if (moneyGain > 0) summaryParts.push(`奖金 +¥${moneyGain}`);
  summaryParts.push(`教学艺术 +${skillGain}`);
  if (upgradedCards > 0) summaryParts.push(`${upgradedCards}张教法卡磨课升级`);

  if (tier === 'fail') {
    state.player.motives.mood = clamp(state.player.motives.mood - 10, 0, 100);
    state.player.motives.stress = clamp(state.player.motives.stress + 14, 0, 100);
    addMoodletSafe(state, {
      id: 'duel_setback',
      label: '反思磨课',
      description: '这场展示留有遗憾，正好总结教案再出发',
      kind: 'negative',
      remainingCycles: 2,
      deltas: { stress: 4, mood: -3 },
      icon: '📝',
    });
  } else {
    state.player.motives.mood = clamp(state.player.motives.mood + 10 + tierIndex * 3, 0, 100);
    state.player.motives.stress = clamp(state.player.motives.stress - (5 + tierIndex * 2), 0, 100);
    if (tierIndex >= 2) {
      addMoodletSafe(state, {
        id: 'duel_triumph',
        label: '公开课凯旋',
        description: '同行与领导的掌声让你重新燃起教学热情',
        kind: 'positive',
        remainingCycles: 3,
        deltas: { mood: 6, social: 4 },
        teachingBonus: tierIndex >= 3 ? 0.14 : 0.08,
        icon: '🏅',
      });
    }
  }

  // 各类对决专属结算
  if (duel.type === 'open_class' || duel.type === 'teaching_contest') {
    if (tierIndex >= 2) {
      state.stats.openClassesWon += 1;
      state.career.awards += duel.type === 'teaching_contest' && tierIndex >= 3 ? 2 : 1;
      state.career.lastEvalMult = clamp(state.career.lastEvalMult + 0.06, 0.75, 1.45);
      summaryParts.push(`教学奖项 +${duel.type === 'teaching_contest' && tierIndex >= 3 ? 2 : 1}`);
    }
  } else if (duel.type === 'parent_meeting' || duel.type === 'crisis_hearing') {
    if (tierIndex >= 1) {
      state.stats.crisisSurvived += 1;
      for (const s of state.cohort.students) {
        s.trust = clamp(s.trust + 4 + tierIndex * 2, 0, 100);
        s.stress = clamp(s.stress - 3, 0, 100);
      }
      summaryParts.push('家校信任提升');
    } else {
      state.player.motives.stress = clamp(state.player.motives.stress + 8, 0, 100);
      state.career.lastEvalMult = clamp(state.career.lastEvalMult - 0.05, 0.75, 1.45);
    }
  } else if (duel.type === 'title_defense') {
    const nextRank = NEXT_RANK_MAP[state.career.titleRank];
    if (tierIndex >= 1 && nextRank) {
      state.career.titleRank = nextRank;
      state.career.yearsInCurrentTitle = 0;
      state.career.promotionCooldown = 0;
      state.career.lastEvalMult = clamp(state.career.lastEvalMult + 0.1, 0.75, 1.45);
      const label = RANK_LABELS[nextRank];
      summaryParts.push(`晋升【${label}】！`);
      state.timeline.push({
        year: state.clock.year,
        age: state.player.age,
        title: `评聘为${label}`,
        detail: `通过职称评审答辩（${duel.score}分），薪资与岗位阶梯同步跃升。`,
        icon: '🎓',
      });
      pushLog(state, 'milestone', `职称评审答辩通过，正式晋升为【${label}】！`, true);
      emit({ type: 'SFX', sfx: 'promote' });
      emit({ type: 'TOAST', text: `恭喜！正式晋升为【${label}】`, tone: 'success' });
      duel.rewardSummary = summaryParts.join(' · ');
      duel.log.push(`结算：${duel.rewardSummary}`);
      emit({ type: 'STATE_CHANGED', reason: 'duel_finished' });
      return;
    } else {
      state.career.promotionCooldown = 2;
      summaryParts.push('本轮答辩未通过，2周期后可再申报');
    }
  }

  duel.rewardSummary = summaryParts.join(' · ');
  duel.log.push(`结算：${duel.rewardSummary}`);
  pushLog(state, 'career', `${duel.title}结束：${duel.rewardSummary}`, tierIndex >= 3);

  emit({ type: 'SFX', sfx: tierIndex >= 2 ? 'fanfare' : tierIndex === 0 ? 'warn' : 'paper' });
  emit({
    type: 'TOAST',
    text: `${duel.title}：${tierLabels[tierIndex]}（${duel.score}/${duel.targetScore}）`,
    tone: tierIndex >= 2 ? 'success' : tierIndex === 0 ? 'warning' : 'info',
  });
  emit({ type: 'STATE_CHANGED', reason: 'duel_finished' });
}
