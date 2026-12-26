import { ALL_STORYLETS, getCard, getTrait } from '../../data';
import { isHolidayCycle } from '../core/Clock';
import type { EmitFn } from '../core/EventBus';
import type { SeededRNG } from '../core/SeededRNG';
import { startCardDuel } from './CardDuelSystem';
import { addMoodlet, applyMotiveDeltas, finiteClamp } from './MotiveSystem';
import type {
  ProfessionalSkills,
  QBNStorylet,
  StoryEffects,
  StoryPrerequisites,
  StoryletPriority,
  StoryletResolution,
  WorldState,
} from '../types';

const PRIORITY_ORDER: readonly StoryletPriority[] = ['emergency', 'milestone', 'chain', 'ambient'];

const DEGREE_RANK: Record<WorldState['player']['degree'], number> = {
  associate: 0,
  bachelor: 1,
  master: 2,
  phd: 3,
};

export function getStoryletById(id: string): QBNStorylet | undefined {
  return ALL_STORYLETS.find((s) => s.id === id);
}

/**
 * 声明式前提条件求值器，支持全部 StoryPrerequisites 字段。
 */
export function evaluatePrerequisites(state: WorldState, p: StoryPrerequisites): boolean {
  if (p.yearMin !== undefined && state.clock.year < p.yearMin) return false;
  if (p.yearMax !== undefined && state.clock.year > p.yearMax) return false;
  if (p.ageMin !== undefined && state.player.age < p.ageMin) return false;
  if (p.ageMax !== undefined && state.player.age > p.ageMax) return false;
  if (p.teachingYearsMin !== undefined && state.career.yearsTeaching < p.teachingYearsMin) return false;
  if (p.teachingYearsMax !== undefined && state.career.yearsTeaching > p.teachingYearsMax) return false;

  if (p.schoolTiers && p.schoolTiers.length > 0 && !p.schoolTiers.includes(state.career.schoolTier)) {
    return false;
  }
  if (p.stages && p.stages.length > 0 && !p.stages.includes(state.career.stage)) {
    return false;
  }
  if (p.subjects && p.subjects.length > 0 && !p.subjects.includes(state.career.subject)) {
    return false;
  }
  if (p.titles && p.titles.length > 0 && !p.titles.includes(state.career.titleRank)) {
    return false;
  }
  if (p.tracks && p.tracks.length > 0 && !p.tracks.includes(state.career.track)) {
    return false;
  }

  if (p.isHomeroom !== undefined && state.career.isHomeroom !== p.isHomeroom) return false;
  if (p.hasPartner !== undefined && state.player.hasPartner !== p.hasPartner) return false;
  if (p.hasChild !== undefined && state.player.hasChild !== p.hasChild) return false;
  if (p.noPartner && state.player.hasPartner) return false;

  if (p.minSkill) {
    for (const [k, minVal] of Object.entries(p.minSkill)) {
      if (minVal === undefined) continue;
      if (state.player.skills[k as keyof ProfessionalSkills] < minVal) return false;
    }
  }
  if (p.minMotive) {
    for (const [k, minVal] of Object.entries(p.minMotive)) {
      if (minVal === undefined) continue;
      if (state.player.motives[k as keyof WorldState['player']['motives']] < minVal) return false;
    }
  }
  if (p.maxMotive) {
    for (const [k, maxVal] of Object.entries(p.maxMotive)) {
      if (maxVal === undefined) continue;
      if (state.player.motives[k as keyof WorldState['player']['motives']] > maxVal) return false;
    }
  }

  if (p.minStress !== undefined && state.player.motives.stress < p.minStress) return false;
  if (p.minMoney !== undefined && state.player.money < p.minMoney) return false;
  if (p.maxMoney !== undefined && state.player.money > p.maxMoney) return false;
  if (p.minEthics !== undefined && state.player.ethics < p.minEthics) return false;
  if (p.maxEthics !== undefined && state.player.ethics > p.maxEthics) return false;

  if (p.requiredFlags) {
    for (const f of p.requiredFlags) {
      if (!state.flags.includes(f)) return false;
    }
  }
  if (p.excludedFlags) {
    for (const f of p.excludedFlags) {
      if (state.flags.includes(f)) return false;
    }
  }
  if (p.requiredTraits) {
    for (const t of p.requiredTraits) {
      if (!state.player.traitIds.includes(t)) return false;
    }
  }

  if (p.termIndices && p.termIndices.length > 0 && !p.termIndices.includes(state.clock.termIndex)) {
    return false;
  }
  if (p.isHoliday !== undefined && isHolidayCycle(state.clock.termIndex) !== p.isHoliday) {
    return false;
  }
  if (p.minAlumniCount !== undefined && state.alumni.length < p.minAlumniCount) return false;
  if (p.minAwards !== undefined && state.career.awards < p.minAwards) return false;

  return true;
}

/**
 * 统一应用 StoryEffects（供 QBNDirector 与 SocialSystem 复用），返回可读结果徽章。
 */
export function applyStoryEffects(
  state: WorldState,
  effects: StoryEffects,
  rng: SeededRNG,
  emit: EmitFn,
): string[] {
  const badges: string[] = [];

  if (effects.motives) {
    const applied = applyMotiveDeltas(state, effects.motives);
    if (applied.energy) badges.push(`精力 ${applied.energy > 0 ? '+' : ''}${Math.round(applied.energy)}`);
    if (applied.health) badges.push(`嗓音/健康 ${applied.health > 0 ? '+' : ''}${Math.round(applied.health)}`);
    if (applied.mood) badges.push(`心态 ${applied.mood > 0 ? '+' : ''}${Math.round(applied.mood)}`);
    if (applied.stress) badges.push(`压力 ${applied.stress > 0 ? '+' : ''}${Math.round(applied.stress)}`);
    if (applied.social) badges.push(`社交 ${applied.social > 0 ? '+' : ''}${Math.round(applied.social)}`);
  }

  if (effects.skills) {
    const labels: Record<keyof ProfessionalSkills, string> = {
      subject: '学科',
      pedagogy: '教学',
      classMgmt: '控班',
      communication: '沟通',
      research: '教研',
      leadership: '领导',
    };
    for (const [k, delta] of Object.entries(effects.skills)) {
      if (delta === undefined || !Number.isFinite(delta) || delta === 0) continue;
      const key = k as keyof ProfessionalSkills;
      const before = state.player.skills[key];
      state.player.skills[key] = finiteClamp(before + delta, 0, 1000, before);
      const diff = Math.round(state.player.skills[key] - before);
      if (diff !== 0) badges.push(`${labels[key]} ${diff > 0 ? '+' : ''}${diff}`);
    }
  }

  if (effects.money !== undefined && Number.isFinite(effects.money) && effects.money !== 0) {
    const delta = Math.round(effects.money);
    state.player.money = Math.round(state.player.money + delta);
    badges.push(`存款 ${delta > 0 ? '+' : ''}¥${delta.toLocaleString()}`);
    if (delta > 0) emit({ type: 'SFX', sfx: 'coin' });
  }

  if (effects.reputation !== undefined && Number.isFinite(effects.reputation) && effects.reputation !== 0) {
    const raw = effects.reputation;
    const delta = raw > 0 ? Math.max(1, Math.round(raw * 0.35)) : Math.round(raw);
    state.player.reputation = Math.max(0, Math.round(state.player.reputation + delta));
    badges.push(`声望 ${delta > 0 ? '+' : ''}${delta}`);
  }

  if (effects.ethics !== undefined && Number.isFinite(effects.ethics) && effects.ethics !== 0) {
    state.player.ethics = finiteClamp(state.player.ethics + effects.ethics, 0, 100, state.player.ethics);
    badges.push(`师德 ${effects.ethics > 0 ? '+' : ''}${Math.round(effects.ethics)}`);
  }

  if (effects.classFocus || effects.classMastery || effects.classStress || effects.classTrust) {
    for (const st of state.cohort.students) {
      if (effects.classFocus) st.focus = finiteClamp(st.focus + effects.classFocus, 0, 100, st.focus);
      if (effects.classMastery) st.mastery = finiteClamp(st.mastery + effects.classMastery, 0, 100, st.mastery);
      if (effects.classStress) st.stress = finiteClamp(st.stress + effects.classStress, 0, 100, st.stress);
      if (effects.classTrust) st.trust = finiteClamp(st.trust + effects.classTrust, 0, 100, st.trust);
    }
    if (effects.classMastery) badges.push(`学业 ${effects.classMastery > 0 ? '+' : ''}${effects.classMastery}`);
    if (effects.classTrust) badges.push(`信任 ${effects.classTrust > 0 ? '+' : ''}${effects.classTrust}`);
    if (effects.classStress) badges.push(`学压 ${effects.classStress > 0 ? '+' : ''}${effects.classStress}`);
  }

  if (effects.classFund) {
    state.career.classFund = Math.max(0, Math.round(state.career.classFund + effects.classFund));
    badges.push(`班费 ${effects.classFund > 0 ? '+' : ''}¥${effects.classFund}`);
  }
  if (effects.schoolBudget && state.principal) {
    state.principal.schoolBudget = Math.max(0, Math.round(state.principal.schoolBudget + effects.schoolBudget));
    badges.push(`校经费 ${effects.schoolBudget > 0 ? '+' : ''}¥${effects.schoolBudget}`);
  }
  if (effects.papersDelta) {
    state.career.papers = Math.max(0, state.career.papers + Math.trunc(effects.papersDelta));
    badges.push(`论文 ${effects.papersDelta > 0 ? '+' : ''}${effects.papersDelta}`);
  }
  if (effects.awardsDelta) {
    state.career.awards = Math.max(0, state.career.awards + Math.trunc(effects.awardsDelta));
    badges.push(`荣誉奖项 ${effects.awardsDelta > 0 ? '+' : ''}${effects.awardsDelta}`);
  }
  if (effects.projectsDelta) {
    state.career.projects = Math.max(0, state.career.projects + Math.trunc(effects.projectsDelta));
    badges.push(`课题 ${effects.projectsDelta > 0 ? '+' : ''}${effects.projectsDelta}`);
  }

  if (effects.addFlags) {
    for (const f of effects.addFlags) {
      if (!state.flags.includes(f)) state.flags.push(f);
    }
  }
  if (effects.removeFlags) {
    state.flags = state.flags.filter((f) => !effects.removeFlags?.includes(f));
  }

  if (effects.addTrait && !state.player.traitIds.includes(effects.addTrait)) {
    state.player.traitIds.push(effects.addTrait);
    const tDef = getTrait(effects.addTrait);
    badges.push(`获得特质「${tDef?.name ?? effects.addTrait}」`);
  }

  if (effects.addMoodlet) {
    addMoodlet(state, effects.addMoodlet);
    badges.push(`状态：${effects.addMoodlet.label}`);
  }

  if (effects.npcAffection) {
    const npc = state.npcs.find((n) => n.role === effects.npcAffection?.role);
    if (npc) {
      npc.affection = finiteClamp(npc.affection + effects.npcAffection.delta, 0, 100, npc.affection);
      npc.trust = finiteClamp(npc.trust + effects.npcAffection.delta * 0.5, 0, 100, npc.trust);
      badges.push(`${npc.name}好感 ${effects.npcAffection.delta > 0 ? '+' : ''}${effects.npcAffection.delta}`);
    }
  }

  if (effects.unlockCard) {
    const existing = state.deck.owned.find((c) => c.defId === effects.unlockCard);
    if (!existing) {
      state.deck.owned.push({ defId: effects.unlockCard, level: 1, masteryXp: 0 });
      if (state.deck.loadout.length < 10) {
        state.deck.loadout.push(effects.unlockCard);
      }
      const cDef = getCard(effects.unlockCard);
      badges.push(`新教法卡「${cDef?.name ?? effects.unlockCard}」`);
    }
  }

  if (effects.upgradeRandomCard && state.deck.owned.length > 0) {
    const upgradeable = state.deck.owned.filter((c) => c.level < 3);
    if (upgradeable.length > 0) {
      const target = rng.pick(upgradeable);
      target.level = (target.level + 1) as 2 | 3;
      const cDef = getCard(target.defId);
      badges.push(`卡牌升阶「${cDef?.name ?? target.defId}」`);
    }
  }

  if (effects.marryPartner && !state.player.hasPartner) {
    state.player.partnerMet = true;
    state.player.hasPartner = true;
    state.player.partnerName = state.player.partnerName || '林知夏';
    state.player.partnerJob = state.player.partnerJob || '城市规划师';
    if (!state.npcs.some((n) => n.role === 'partner')) {
      state.npcs.push({
        guid: `npc_partner_${state.clock.year}`,
        name: state.player.partnerName,
        role: 'partner',
        personality: '温厚包容、热爱生活',
        profession: state.player.partnerJob,
        affection: 85,
        trust: 88,
        age: state.player.age,
        metYear: state.clock.year,
        lastInteractionCycle: state.clock.totalCycles,
        statusNote: '新婚燕尔，携手经营小家。',
      });
    }
    badges.push('喜结连理 💍');
  }

  if (effects.haveChild && !state.player.hasChild) {
    state.player.hasChild = true;
    state.player.childName = state.player.childName || '念禾';
    state.player.childAge = 0;
    state.player.childGrade = '婴幼儿';
    if (!state.npcs.some((n) => n.role === 'child')) {
      state.npcs.push({
        guid: `npc_child_${state.clock.year}`,
        name: state.player.childName,
        role: 'child',
        personality: '灵动好奇',
        profession: '家有萌宝',
        affection: 95,
        trust: 90,
        age: 0,
        metYear: state.clock.year,
        lastInteractionCycle: state.clock.totalCycles,
        statusNote: '刚来到这个世界的温暖小生命。',
      });
    }
    badges.push('迎来新生命 👶');
  }

  if (effects.publishBook && !state.career.bookPublished) {
    state.career.bookPublished = true;
    state.player.reputation += 80;
    badges.push('正式出版个人专著 📚');
  }
  if (effects.setScholarship && !state.career.scholarshipEstablished) {
    state.career.scholarshipEstablished = true;
    state.player.reputation += 60;
    badges.push('设立校园奖学金 🎓');
  }
  if (effects.ruralLibrary && !state.career.ruralLibraryBuilt) {
    state.career.ruralLibraryBuilt = true;
    state.player.reputation += 70;
    badges.push('捐建乡村图书室 📖');
  }

  // 安全触发卡牌对决（公开课 / 赛课 / 家长会 / 听证）
  if (effects.triggerDuel && !state.activeDuel) {
    const duel = startCardDuel(state, effects.triggerDuel, rng, emit);
    badges.push(`开启博弈：${duel.title}`);
  }

  // 防止学位相关遗留类型引用告警
  void DEGREE_RANK;
  return badges;
}

export function triggerStorylet(
  state: WorldState,
  storyletId: string,
  emit: EmitFn,
): boolean {
  const def = getStoryletById(storyletId);
  if (!def) return false;

  state.activeStorylet = {
    storyletId: def.id,
    title: def.title,
    category: def.category,
    priority: def.priority,
    body: def.body,
    choices: def.choices,
  };
  state.lastStoryletResolution = null;
  if (def.category === 'era' && !state.eraEventsSeen.includes(def.id)) {
    state.eraEventsSeen.push(def.id);
  }
  const prev = state.storyletTriggers[def.id] ?? { count: 0, lastCycle: -999 };
  state.storyletTriggers[def.id] = {
    count: prev.count + 1,
    lastCycle: state.clock.totalCycles,
  };
  emit({ type: 'STORYLET_OPENED', storyletId: def.id });
  emit({ type: 'SFX', sfx: 'paper' });
  return true;
}

/**
 * 依据队列与四级优先级 (emergency > milestone > chain > ambient) 抽取下一条合法故事片。
 */
export function pickNextStorylet(
  state: WorldState,
  rng: SeededRNG,
  emit: EmitFn,
): QBNStorylet | null {
  if (state.activeStorylet) {
    return getStoryletById(state.activeStorylet.storyletId) ?? null;
  }

  // 优先消耗强制/链式队列
  while (state.pendingStoryletQueue.length > 0) {
    const queuedId = state.pendingStoryletQueue.shift() as string;
    const def = getStoryletById(queuedId);
    if (def && triggerStorylet(state, def.id, emit)) {
      return def;
    }
  }

  const eligibleByPriority: Record<StoryletPriority, QBNStorylet[]> = {
    emergency: [],
    milestone: [],
    chain: [],
    ambient: [],
  };

  for (const s of ALL_STORYLETS) {
    const trig = state.storyletTriggers[s.id];
    if (trig) {
      if (trig.count >= s.maxTriggers) continue;
      if (state.clock.totalCycles - trig.lastCycle < s.cooldownCycles) continue;
    }
    if (!evaluatePrerequisites(state, s.prerequisites)) continue;
    eligibleByPriority[s.priority].push(s);
  }

  for (const tier of PRIORITY_ORDER) {
    const pool = eligibleByPriority[tier];
    if (pool.length === 0) continue;
    const totalWeight = pool.reduce((acc, s) => acc + Math.max(0.1, s.weight), 0);
    let r = rng.next() * totalWeight;
    let picked = pool[0] as QBNStorylet;
    for (const s of pool) {
      r -= Math.max(0.1, s.weight);
      if (r <= 0) {
        picked = s;
        break;
      }
    }
    triggerStorylet(state, picked.id, emit);
    return picked;
  }

  return null;
}

export function resolveStoryletChoice(
  state: WorldState,
  choiceId: string,
  rng: SeededRNG,
  emit: EmitFn,
): StoryletResolution | null {
  const active = state.activeStorylet;
  if (!active) return null;

  const choice = active.choices.find((c) => c.id === choiceId) ?? active.choices[0];
  if (!choice) return null;

  if (choice.requireSkill) {
    if (state.player.skills[choice.requireSkill.skill] < choice.requireSkill.min) {
      emit({ type: 'TOAST', text: '当前能力尚不足以选择此项。', tone: 'warning' });
      return null;
    }
  }
  if (choice.requireMoney !== undefined && state.player.money < choice.requireMoney) {
    emit({ type: 'TOAST', text: `需要存款至少 ¥${choice.requireMoney.toLocaleString()}。`, tone: 'warning' });
    return null;
  }

  let succeeded = true;
  let resultText = choice.resultText;
  let effectsToApply = choice.effects;

  if (choice.skillCheck) {
    const curSkill = state.player.skills[choice.skillCheck.skill];
    const passProb = finiteClamp(0.55 + (curSkill - choice.skillCheck.target) / 220, 0.15, 0.95, 0.55);
    succeeded = rng.chance(passProb);
    if (!succeeded) {
      effectsToApply = choice.skillCheck.failEffects ?? {};
      resultText = choice.skillCheck.failText ?? `${choice.resultText}（不过执行略显生涩，效果打了折扣）`;
    } else {
      resultText = `【检定成功】${choice.resultText}`;
    }
  }

  const summaryBadges = applyStoryEffects(state, effectsToApply, rng, emit);

  // 若故事片声明了后续链且未被队列收录，按需排入下一周期队列
  const def = getStoryletById(active.storyletId);
  if (def?.chainNextId && succeeded && !state.pendingStoryletQueue.includes(def.chainNextId)) {
    const nextTrig = state.storyletTriggers[def.chainNextId];
    if (!nextTrig || nextTrig.count === 0) {
      state.pendingStoryletQueue.push(def.chainNextId);
    }
  }

  const resolution: StoryletResolution = {
    title: active.title,
    choiceText: choice.text,
    resultText,
    summaryBadges,
  };

  state.activeStorylet = null;
  state.lastStoryletResolution = resolution;
  emit({ type: 'SFX', sfx: succeeded ? 'click' : 'warn' });
  return resolution;
}
