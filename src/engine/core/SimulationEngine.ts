import {
  HEIRLOOMS,
  SCHOOL_TEMPLATES,
  TEACHING_CARDS,
  getCareerTrack,
  getOrigin,
  getSmartObject,
  getTrait,
} from '../../data';
import {
  getPlaceableDefsForScene,
  buildDefaultSmartObjects,
  moveSmartObject,
  placeSmartObject,
  removeSmartObject,
} from '../ai/SmartObjects';
import { assignActorTarget, tickActorAI } from '../ai/UtilityAI';
import { deserializeSnapshot, serializeSnapshot } from '../save/SaveCodec';
import { graduateCohort, tickAlumniYearly, triggerTeachersDayPostcards } from '../systems/AlumniSystem';
import { endDuelTurn, finishDuel, playDuelCard, startCardDuel } from '../systems/CardDuelSystem';
import {
  applyPromotion,
  getAvailableTransfers,
  getPromotionEligibility,
  toggleHomeroom,
  transferCareer,
  updateAnnualCareer,
} from '../systems/CareerSystem';
import {
  applyScheduleToClass,
  clickStudent,
  computeRoomRating,
  conductExam,
  generateCohort,
  interveneStudent,
  pushLiveLog,
  swapStudentSeats,
  tickLiveClass,
  useClassroomSkill,
} from '../systems/ClassSystem';
import {
  applyCycleEconomy,
  purchaseLifeGoal,
  upgradeHousing,
} from '../systems/EconomySystem';
import { buildEndingSummary, shouldAutoEnd } from '../systems/EndingSystem';
import { interactWithNpc, tickFamilyCycle, tickFamilyYear } from '../systems/FamilyLifeSystem';
import {
  addMoodlet,
  checkCrisisMoodlets,
  clampMotives,
  finiteClamp,
  tickMoodletsCycle,
} from '../systems/MotiveSystem';
import { applyPrincipalAction, tickPrincipalYearly } from '../systems/PrincipalSystem';
import { pickNextStorylet, resolveStoryletChoice } from '../systems/QBNDirector';
import {
  applySchedulePreset,
  autoFillSchedule,
  clearSchedule,
  computeApBudget,
  copyLastSchedule,
  executeSchedule,
  updateAllocation,
} from '../systems/ScheduleSystem';
import {
  dispatchWeChatForCycle,
  dispatchWelcomeWeChat,
  initNPCs,
  markThreadRead,
  replyToWeChat,
} from '../systems/SocialSystem';
import type {
  CardInstance,
  CycleSummaryReport,
  EngineCommand,
  EngineEvent,
  LifeLogEntry,
  LiveActor,
  NewGameConfig,
  SaveSnapshotV1,
  SceneId,
  ScheduleActivityId,
  SmartObjectDef,
  WorldState,
} from '../types';
import {
  advanceClockCycle,
  getCycleLabel,
  getPhaseLabelForProgress,
  getSeasonForCycle,
  getTimeOfDayForProgress,
  getWeatherForCycle,
  isExamCycle,
  isHolidayCycle,
} from './Clock';
import { EventBus, type EmitFn } from './EventBus';
import { SeededRNG } from './SeededRNG';

const LIVE_CYCLE_DURATION_SEC = 22;

function defaultConfig(): NewGameConfig {
  return {
    name: '林远',
    mode: 'standard_38y',
    eraStartYear: 2025,
    appearance: {
      gender: 'M',
      skinTone: '#F4C9A4',
      hairStyle: 1,
      hairColor: '#2B2520',
      glasses: true,
      outfitStyle: 0,
      outfitColor: '#3B5E78',
    },
    originId: 'public_normal_uni',
    traitIds: ['iron_voice', 'gentle_breeze'],
    stage: 'middle',
    subject: 'chinese',
    schoolTier: 'public_normal',
    isHomeroom: true,
    useHeirloom: null,
  };
}

function buildStarterDeck(): { owned: CardInstance[]; loadout: string[] } {
  const commons = TEACHING_CARDS.filter((c) => c.rarity === 'common' && !c.unlockSkill);
  const source = commons.length >= 10 ? commons : TEACHING_CARDS;
  const starterIds = source.slice(0, Math.min(10, source.length)).map((c) => c.id);
  return {
    owned: starterIds.map((defId) => ({ defId, level: 1, masteryXp: 0 })),
    loadout: starterIds,
  };
}

function createTeacherActor(name: string, scene: SceneId): LiveActor {
  return {
    guid: 'actor_teacher',
    role: 'teacher',
    name,
    scene,
    tileX: 5,
    tileY: 2,
    targetTileX: 5,
    targetTileY: 2,
    path: [],
    facing: 'sw',
    activity: 'lecture',
    actionLabel: '走上三尺讲台',
    actionTimer: 2.0,
    targetObjectGuid: null,
    liveState: 'teaching',
    bubbleText: '同学们好！',
    bubbleIcon: '📚',
    bubbleTimer: 3.5,
    appearanceSeed: 1,
    walkPhase: 0,
    objectCooldowns: {},
  };
}

function createColleagueActors(rng: SeededRNG): LiveActor[] {
  const list: Array<{ name: string; scene: SceneId; x: number; y: number; label: string }> = [
    { name: '陈师傅', scene: 'office', x: 2, y: 3, label: '手写教案中' },
    { name: '苏老师', scene: 'office', x: 6, y: 3, label: '批改随堂测' },
    { name: '周老师', scene: 'courtyard', x: 5, y: 5, label: '课间巡视' },
  ];
  return list.map((c, idx) => ({
    guid: `actor_colleague_${idx + 1}`,
    role: 'colleague',
    name: c.name,
    scene: c.scene,
    tileX: c.x,
    tileY: c.y,
    targetTileX: c.x,
    targetTileY: c.y,
    path: [],
    facing: 'se',
    activity: 'work',
    actionLabel: c.label,
    actionTimer: rng.range(1.5, 4.0),
    targetObjectGuid: null,
    liveState: 'working',
    bubbleTimer: 0,
    appearanceSeed: rng.int(100, 9999),
    walkPhase: 0,
    objectCooldowns: {},
  }));
}

export function createInitialState(config: NewGameConfig, seed?: number): WorldState {
  const numericSeed =
    typeof seed === 'number' && Number.isFinite(seed)
      ? Math.trunc(seed)
      : Math.trunc((Date.now() % 1_000_000_000) ^ 0x5a5a5a);
  const rng = new SeededRNG(numericSeed);

  const origin = getOrigin(config.originId);
  const school =
    SCHOOL_TEMPLATES.find((sc) => sc.tier === config.schoolTier && sc.stage === config.stage) ??
    SCHOOL_TEMPLATES.find((sc) => sc.tier === config.schoolTier) ??
    SCHOOL_TEMPLATES[0];
  const track = getCareerTrack(config.isHomeroom ? 'homeroom_admin' : 'teaching_master');
  const season = getSeasonForCycle(0);

  const baseSkills = {
    subject: 180,
    pedagogy: 160,
    classMgmt: 150,
    communication: 150,
    research: 110,
    leadership: 90,
  };

  if (origin?.skillBonuses) {
    for (const [k, v] of Object.entries(origin.skillBonuses)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        const key = k as keyof typeof baseSkills;
        baseSkills[key] = finiteClamp(baseSkills[key] + v, 0, 1000, baseSkills[key]);
      }
    }
  }
  for (const tid of config.traitIds) {
    const tDef = getTrait(tid);
    if (tDef?.skillBonuses) {
      for (const [k, v] of Object.entries(tDef.skillBonuses)) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          const key = k as keyof typeof baseSkills;
          baseSkills[key] = finiteClamp(baseSkills[key] + v, 0, 1000, baseSkills[key]);
        }
      }
    }
  }

  let bonusMoney = 0;
  let bonusRep = 20;
  let heirloomUnlockCard: string | undefined;
  let heirloomEthicsBonus = 0;
  const heirloomMotiveBonuses: Partial<WorldState['player']['motives']> = {};
  if (config.useHeirloom) {
    const hl = HEIRLOOMS.find((h) => h.id === config.useHeirloom);
    if (hl) {
      if (hl.bonuses.skills) {
        for (const [k, v] of Object.entries(hl.bonuses.skills)) {
          if (typeof v === 'number' && Number.isFinite(v)) {
            const key = k as keyof typeof baseSkills;
            baseSkills[key] = finiteClamp(baseSkills[key] + v, 0, 1000, baseSkills[key]);
          }
        }
      }
      if (hl.bonuses.motives) {
        Object.assign(heirloomMotiveBonuses, hl.bonuses.motives);
      }
      bonusMoney += hl.bonuses.money ?? 0;
      bonusRep += hl.bonuses.reputation ?? 0;
      heirloomEthicsBonus += hl.bonuses.ethics ?? 0;
      heirloomUnlockCard = hl.bonuses.unlockCardId;
    }
  }

  const startAge = origin?.degree === 'phd' ? 27 : origin?.degree === 'master' ? 24 : 22;

  const state: WorldState = {
    meta: {
      schemaVersion: 1,
      createdAt: Date.now(),
      mode: config.mode,
      rngSeed: numericSeed,
      rngState: rng.getState(),
      autoManage: false,
      speed: 1,
      tutorialCompleted: false,
      tutorialStep: 0,
    },
    clock: {
      startYear: config.eraStartYear,
      year: config.eraStartYear,
      termIndex: 0,
      totalCycles: 0,
      season,
      timeOfDay: 'morning',
      weather: getWeatherForCycle(season, rng),
      phase: 'planning',
      dayProgress: 0,
    },
    player: {
      name: config.name.trim() || '林远',
      age: startAge,
      appearance: { ...config.appearance },
      originId: config.originId,
      degree: origin?.degree ?? 'bachelor',
      traitIds: config.traitIds.slice(0, 3),
      motives: {
        energy: finiteClamp(84 + (heirloomMotiveBonuses.energy ?? 0), 0, 100, 84),
        health: finiteClamp(86 + (heirloomMotiveBonuses.health ?? 0), 0, 100, 86),
        mood: finiteClamp(80 + (heirloomMotiveBonuses.mood ?? 0), 0, 100, 80),
        stress: finiteClamp(18 + (heirloomMotiveBonuses.stress ?? 0), 0, 100, 18),
        social: finiteClamp(62 + (heirloomMotiveBonuses.social ?? 0), 0, 100, 62),
      },
      skills: baseSkills,
      moodlets: [],
      ethics: finiteClamp(90 + heirloomEthicsBonus, 0, 100, 90),
      reputation: bonusRep,
      money: (origin?.initialMoney ?? 18000) + bonusMoney,
      debt: 0,
      housing: 'dorm',
      partnerMet: false,
      hasPartner: false,
      hasChild: false,
      childAge: 0,
      parentsHealth: 85,
      healthIncidents: 0,
      bribeFlags: 0,
      heirloomId: config.useHeirloom ?? null,
    },
    career: {
      schoolId: school?.id ?? `school_${config.schoolTier}_${config.stage}`,
      schoolName: school?.name ?? '清禾中学',
      schoolTier: config.schoolTier,
      stage: config.stage,
      subject: config.subject,
      titleRank: origin?.initialTitle ?? 'level2',
      track: config.isHomeroom ? 'homeroom_admin' : 'teaching_master',
      roleLevel: 0,
      roleTitle: track?.roles[0] ?? '新任教师',
      isHomeroom: config.isHomeroom,
      hasTenure: school?.hasTenure ?? true,
      bondYearsLeft: origin?.bondYears ?? 0,
      yearsTeaching: 0,
      yearsInCurrentTitle: 0,
      yearsRural: config.schoolTier === 'rural' ? 1 : 0,
      homeroomYears: config.isHomeroom ? 1 : 0,
      papers: 0,
      projects: 0,
      awards: 0,
      totalLessons: 0,
      bookPublished: false,
      scholarshipEstablished: false,
      ruralLibraryBuilt: false,
      classFund: 2600,
      lastEvalMult: 1.0,
      promotionCooldown: 0,
      transferHistory: [`${config.eraStartYear} 入职 ${school?.name ?? '清禾中学'}`],
      policyModifiers: {
        drillPenalty: 0,
        afterSchoolBonus: 0,
        researchBoost: 0,
        parentPressureMod: 0,
      },
    },
    principal: null,
    activeScene: 'classroom',
    teacherActor: createTeacherActor(config.name.trim() || '林远', 'classroom'),
    colleagueActors: createColleagueActors(rng),
    objects: buildDefaultSmartObjects(),
    cohort: {
      id: `cohort_${config.eraStartYear}`,
      name: `${config.eraStartYear}级初一(3)班`,
      gradeYear: 1,
      maxGradeYears: 3,
      students: [],
    },
    alumni: [],
    deck: buildStarterDeck(),
    schedule: {
      allocations: {},
      lastAllocations: {},
      stance: 'inspire',
      homework: 'moderate',
      apBudget: 6,
      apUsed: 0,
    },
    liveClass: {
      active: false,
      elapsedSec: 0,
      durationSec: LIVE_CYCLE_DURATION_SEC,
      phaseLabel: 'morning_read',
      progressPct: 0,
      avgFocus: 72,
      comprehension: 60,
      discipline: 76,
      activeSkillCooldowns: {
        patrol: 0,
        cold_call: 0,
        chalk_explain: 0,
        fun_expand: 0,
        schedule_talk: 0,
      },
      lessonCountThisCycle: 0,
      interventionsCount: 0,
      liveLogs: [],
      executedActivityIds: [],
    },
    npcs: [],
    wechatThreads: [],
    unreadWeChatCount: 0,
    activeStorylet: null,
    lastStoryletResolution: null,
    pendingStoryletQueue: [],
    activeDuel: null,
    pendingExamReport: null,
    lastCycleSummary: null,
    lastSalarySlip: null,
    salaryHistory: [],
    storyletTriggers: {},
    wechatCooldowns: {},
    flags: origin?.defaultFlags ? [...origin.defaultFlags] : [],
    eraEventsSeen: [],
    lifeLog: [],
    timeline: [],
    stats: {
      totalStudentsTaught: 0,
      eliteAdmits: 0,
      crisisSurvived: 0,
      openClassesWon: 0,
      bribesRefused: 0,
      ruralStudentsHelped: 0,
      roomRatings: { classroom: 55, office: 52, courtyard: 55, home: 50 },
    },
    ending: null,
  };

  // 若传承信物自带签名教学卡牌，则加入卡组
  if (heirloomUnlockCard && !state.deck.owned.some((c) => c.defId === heirloomUnlockCard)) {
    state.deck.owned.push({ defId: heirloomUnlockCard, level: 1, masteryXp: 0 });
    if (state.deck.loadout.length < 10) {
      state.deck.loadout.push(heirloomUnlockCard);
    } else {
      state.deck.loadout[state.deck.loadout.length - 1] = heirloomUnlockCard;
    }
  }

  // 生成初始班级、NPC、欢迎情绪与日程安排
  state.cohort = generateCohort(state, rng);
  state.stats.totalStudentsTaught = state.cohort.students.length;
  initNPCs(state, rng);

  addMoodlet(state, {
    id: 'first_chalk',
    label: '初登讲台',
    description: '粉笔灰落在袖口，第一批学生的目光让你满怀热忱。',
    kind: 'positive',
    remainingCycles: 2,
    deltas: { mood: 3 },
    teachingBonus: 0.05,
    icon: '🌱',
  });

  state.schedule.apBudget = computeApBudget(state);
  if (state.meta.autoManage) {
    autoFillSchedule(state);
  }

  const noopEmit: EmitFn = () => {};
  dispatchWelcomeWeChat(state, rng, noopEmit);

  // 刷新空间评级
  for (const sc of ['classroom', 'office', 'courtyard', 'home'] as const) {
    state.stats.roomRatings[sc] = computeRoomRating(state, sc).score;
  }

  state.timeline.push({
    year: config.eraStartYear,
    age: state.player.age,
    title: '初登三尺讲台',
    detail: `入职${state.career.schoolName}，接手${state.cohort.name}`,
    icon: '🎓',
  });

  state.lifeLog.push({
    id: `log_init_${config.eraStartYear}`,
    year: config.eraStartYear,
    age: state.player.age,
    cycleLabel: getCycleLabel(0),
    category: 'milestone',
    text: `你站在${state.career.schoolName}的讲台上，开启了属于自己的师途人生。`,
    highlight: true,
  });

  clampMotives(state.player.motives);
  state.meta.rngState = rng.getState();
  return state;
}

/**
 * 《三尺讲台：师途人生》纯无头主模拟引擎
 * 完全独立于 React / DOM / PixiJS，可运行在浏览器、Web Worker 或 Node Monte Carlo 中。
 */
export class SimulationEngine {
  private state: WorldState;
  private rng: SeededRNG;
  private bus = new EventBus();
  private stateListeners = new Set<() => void>();
  private lastEventReason = 'init';
  private pendingGraduationExam = false;

  constructor(initialConfig?: NewGameConfig, seed?: number) {
    const cfg = initialConfig ?? defaultConfig();
    this.state = createInitialState(cfg, seed);
    this.rng = new SeededRNG(this.state.meta.rngState);
  }

  private emit: EmitFn = (event: EngineEvent) => {
    this.bus.emit(event);
    if (event.type === 'STATE_CHANGED') {
      this.lastEventReason = event.reason;
    }
  };

  private notifyStateChanged(reason: string): void {
    this.state.meta.rngState = this.rng.getState();
    this.emit({ type: 'STATE_CHANGED', reason });
    for (const listener of this.stateListeners) {
      listener();
    }
  }

  getState(): WorldState {
    return this.state;
  }

  getLastReason(): string {
    return this.lastEventReason;
  }

  subscribe(listener: () => void): () => void {
    this.stateListeners.add(listener);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  onEvent(listener: (event: EngineEvent) => void): () => void {
    return this.bus.on(listener);
  }

  newGame(config: NewGameConfig, seed?: number): WorldState {
    this.state = createInitialState(config, seed);
    this.rng = new SeededRNG(this.state.meta.rngState);
    this.pendingGraduationExam = false;
    this.refreshRoomRatings();
    this.notifyStateChanged('new_game');
    return this.state;
  }

  toSnapshot(slotName = '手动存档'): SaveSnapshotV1 {
    return serializeSnapshot(slotName, this.state, this.rng.getState());
  }

  fromSnapshot(raw: SaveSnapshotV1 | string): void {
    const snap = deserializeSnapshot(raw);
    this.state = snap.state;
    this.rng = new SeededRNG(snap.rngState);
    this.pendingGraduationExam = Boolean(this.state.pendingExamReport?.isGraduation);
    this.refreshRoomRatings();
    this.notifyStateChanged('load_snapshot');
  }

  addLifeLog(category: LifeLogEntry['category'], text: string, highlight = false): void {
    this.state.lifeLog.unshift({
      id: `log_${this.state.clock.totalCycles}_${this.rng.int(1000, 9999)}`,
      year: this.state.clock.year,
      age: this.state.player.age,
      cycleLabel: getCycleLabel(this.state.clock.termIndex),
      category,
      text,
      highlight,
    });
    if (this.state.lifeLog.length > 180) {
      this.state.lifeLog.length = 180;
    }
  }

  addTimelineMilestone(title: string, detail: string, icon: string): void {
    this.state.timeline.push({
      year: this.state.clock.year,
      age: this.state.player.age,
      title,
      detail,
      icon,
    });
  }

  getPromotionCheck() {
    return getPromotionEligibility(this.state);
  }

  getTransferOptions() {
    return getAvailableTransfers(this.state);
  }

  getPlaceableObjects(scene: SceneId): SmartObjectDef[] {
    return getPlaceableDefsForScene(scene);
  }

  private refreshRoomRatings(): void {
    for (const sc of ['classroom', 'office', 'courtyard', 'home'] as const) {
      this.state.stats.roomRatings[sc] = computeRoomRating(this.state, sc).score;
    }
  }

  private triggerEnding(): void {
    if (this.state.clock.phase === 'ending' && this.state.ending) return;
    const summary = buildEndingSummary(this.state);
    this.state.ending = summary;
    this.state.clock.phase = 'ending';
    this.state.liveClass.active = false;
    this.state.meta.speed = 0;
    this.emit({ type: 'SFX', sfx: 'fanfare' });
    this.emit({ type: 'ENDING_REACHED', ending: summary });
    this.notifyStateChanged('ending_reached');
  }

  private startLivePhase(): void {
    const s = this.state;
    const holiday = isHolidayCycle(s.clock.termIndex);

    // 快照上一次非空排班，方便下周期一键沿用
    if (s.schedule.apUsed > 0) {
      s.schedule.lastAllocations = { ...s.schedule.allocations };
    }

    s.clock.phase = 'live_campus';
    s.clock.dayProgress = 0;
    s.clock.timeOfDay = getTimeOfDayForProgress(0);
    s.liveClass.active = true;
    s.liveClass.elapsedSec = 0;
    s.liveClass.durationSec = holiday ? 14 : LIVE_CYCLE_DURATION_SEC;
    s.liveClass.progressPct = 0;
    s.liveClass.phaseLabel = holiday ? 'evening_home' : 'morning_read';
    s.liveClass.interventionsCount = 0;
    s.liveClass.liveLogs = [];
    s.liveClass.executedActivityIds = Object.keys(s.schedule.allocations) as ScheduleActivityId[];
    s.liveClass.activeSkillCooldowns = {
      patrol: 0,
      cold_call: 0,
      chalk_explain: 0,
      fun_expand: 0,
      schedule_talk: 0,
    };

    // 清理上一周期教师残余气泡与对象冷却，复位讲台
    s.teacherActor.path = [];
    s.teacherActor.targetObjectGuid = null;
    s.teacherActor.bubbleText = undefined;
    s.teacherActor.bubbleIcon = undefined;
    s.teacherActor.bubbleTimer = 0;
    s.teacherActor.actionTimer = 0.25;
    s.teacherActor.objectCooldowns = {};

    // 新手教程自动切至第 2 步（实时课堂互动引导）
    if (!s.meta.tutorialCompleted && s.meta.tutorialStep < 2) {
      s.meta.tutorialStep = 2;
    }

    if (holiday) {
      s.activeScene = 'home';
      s.teacherActor.scene = 'home';
      s.teacherActor.tileX = 4;
      s.teacherActor.tileY = 5;
      s.teacherActor.targetTileX = 4;
      s.teacherActor.targetTileY = 5;
      s.teacherActor.facing = 'sw';
      s.teacherActor.liveState = 'resting';
      pushLiveLog(s, '寒暑假自由时光开始，可切换场景放松或直接快进结算。');
      this.emit({ type: 'SCENE_CHANGED', scene: 'home' });
      this.emit({ type: 'TOAST', text: '进入寒暑假自由时光！', tone: 'info' });
    } else {
      s.activeScene = 'classroom';
      s.teacherActor.scene = 'classroom';
      s.teacherActor.tileX = 5;
      s.teacherActor.tileY = 2;
      s.teacherActor.targetTileX = 5;
      s.teacherActor.targetTileY = 2;
      s.teacherActor.facing = 'sw';
      s.teacherActor.liveState = 'teaching';

      // 确保进入课堂时立刻有至少 2 名学生处于可干预的异常状态（sleepy + confused）
      const students = s.cohort.students;
      if (students.length >= 2) {
        const hasSleepy = students.some((st) => st.liveState === 'sleepy');
        const hasConfused = students.some((st) => st.liveState === 'confused');
        if (!hasSleepy) {
          const target =
            students
              .slice()
              .sort((a, b) => a.focus - b.focus)
              .find((st) => st.liveState === 'listening' || st.liveState === 'inspired') ??
            students[students.length - 1]!;
          target.liveState = 'sleepy';
          target.stateTimer = 12;
        }
        if (!hasConfused) {
          const target =
            students
              .slice()
              .sort((a, b) => a.mastery - b.mastery)
              .find((st) => st.liveState === 'listening' || st.liveState === 'inspired') ??
            students.find((st) => st.liveState !== 'sleepy') ??
            students[0]!;
          target.liveState = 'confused';
          target.stateTimer = 12;
        }
      }

      pushLiveLog(s, '早读铃响！点击冒 💤/❓ 的学生或下方技能即可实时干预。');
      this.emit({ type: 'SCENE_CHANGED', scene: 'classroom' });
      this.emit({ type: 'SFX', sfx: 'bell' });
    }
  }

  private finishLivePhase(): void {
    const s = this.state;
    if (s.clock.phase === 'ending') return;

    s.liveClass.active = false;
    s.liveClass.progressPct = 100;
    const holiday = isHolidayCycle(s.clock.termIndex);

    const motivesBefore = { ...s.player.motives };
    const skillsBefore = { ...s.player.skills };
    const moneyBefore = s.player.money;
    const repBefore = s.player.reputation;

    // 1. 执行本周期 AP 日程
    const schedRes = executeSchedule(s, this.rng, this.emit);
    if (schedRes.triggerDuel && !s.activeDuel) {
      s.activeDuel = startCardDuel(s, schedRes.triggerDuel, this.rng, this.emit);
    }

    // 2. 应用教学姿态/作业量对班级的作用（假期跳过）
    if (!holiday) {
      s.career.totalLessons += 12;
      s.liveClass.lessonCountThisCycle += 12;
      applyScheduleToClass(s, this.rng, this.emit);
    }

    // 3. 家庭、职称冷却与情绪标签周期演进
    tickFamilyCycle(s, this.rng, this.emit);
    s.career.promotionCooldown = Math.max(0, s.career.promotionCooldown - 1);
    tickMoodletsCycle(s);
    const { triggeredCrisis } = checkCrisisMoodlets(s, this.emit);
    if (triggeredCrisis && !s.pendingStoryletQueue.includes(triggeredCrisis)) {
      s.pendingStoryletQueue.unshift(triggeredCrisis);
    }

    // 4. 工资条与经济结算（applyCycleEconomy 已负责写入 lastSalarySlip 与 salaryHistory）
    const slip = applyCycleEconomy(s, this.emit);

    // 5. 微信事件派发
    dispatchWeChatForCycle(s, this.rng, this.emit);

    // 6. 期末大考与毕业考核
    if (isExamCycle(s.clock.termIndex)) {
      const isGraduation =
        s.clock.termIndex === 8 && s.cohort.gradeYear >= s.cohort.maxGradeYears;
      const report = conductExam(s, true, isGraduation, this.rng, this.emit);
      s.pendingExamReport = report;
      this.pendingGraduationExam = isGraduation;
      this.addLifeLog(
        'student',
        `${report.title}：班均分 ${report.classAverage.toFixed(1)}（增值 ${report.valueAddedScore >= 0 ? '+' : ''}${report.valueAddedScore.toFixed(1)}）`,
        isGraduation,
      );
    }

    // 7. 构建本周期总结
    const { avgFocus, comprehension, discipline } = s.liveClass;
    const classRating: 'S' | 'A' | 'B' | 'C' =
      avgFocus >= 82 && comprehension >= 78 && discipline >= 82
        ? 'S'
        : avgFocus >= 70 && comprehension >= 66 && discipline >= 70
          ? 'A'
          : avgFocus >= 56 && comprehension >= 54 && discipline >= 56
            ? 'B'
            : 'C';

    const summary: CycleSummaryReport = {
      year: s.clock.year,
      termIndex: s.clock.termIndex,
      cycleLabel: getCycleLabel(s.clock.termIndex),
      motiveChanges: {
        energy: Number((s.player.motives.energy - motivesBefore.energy).toFixed(1)),
        health: Number((s.player.motives.health - motivesBefore.health).toFixed(1)),
        mood: Number((s.player.motives.mood - motivesBefore.mood).toFixed(1)),
        stress: Number((s.player.motives.stress - motivesBefore.stress).toFixed(1)),
        social: Number((s.player.motives.social - motivesBefore.social).toFixed(1)),
      },
      skillChanges: {
        subject: Number((s.player.skills.subject - skillsBefore.subject).toFixed(1)),
        pedagogy: Number((s.player.skills.pedagogy - skillsBefore.pedagogy).toFixed(1)),
        classMgmt: Number((s.player.skills.classMgmt - skillsBefore.classMgmt).toFixed(1)),
        communication: Number((s.player.skills.communication - skillsBefore.communication).toFixed(1)),
        research: Number((s.player.skills.research - skillsBefore.research).toFixed(1)),
        leadership: Number((s.player.skills.leadership - skillsBefore.leadership).toFixed(1)),
      },
      moneyDelta: Math.round(s.player.money - moneyBefore),
      reputationDelta: Math.round(s.player.reputation - repBefore),
      studentHighlights: schedRes.highlights.slice(0, 4),
      salarySlip: slip,
      classRating,
      avgFocus,
      comprehension,
      discipline,
      nextHint:
        s.player.motives.health < 35
          ? '嗓音与健康偏低，下周期建议优先安排“休养护嗓”！'
          : s.player.motives.stress > 70
            ? '压力积攒较高，适当陪伴家人或操场锻炼能稳住心态。'
            : isHolidayCycle((s.clock.termIndex + 1) % 10)
              ? '马上迎来假期整块时间，提前规划进修或远行吧。'
              : '保持教学节奏与教研积累，稳步向下一级职称迈进。',
    };
    s.lastCycleSummary = summary;

    // 8. 检查结局条件
    if (shouldAutoEnd(s)) {
      this.triggerEnding();
      return;
    }

    // 9. 进入事件阶段并尝试抽取故事片（若公开课对决已弹出则避免叠加故事弹窗）
    s.clock.phase = 'events';
    const picked = s.activeDuel ? null : pickNextStorylet(s, this.rng, this.emit);
    if (!picked && !s.pendingExamReport && !s.activeDuel) {
      s.clock.phase = 'summary';
    }
  }

  private advanceFromEventsIfReady(): void {
    const s = this.state;
    if (s.clock.phase !== 'events') return;
    if (s.activeStorylet || s.lastStoryletResolution || s.activeDuel || s.pendingExamReport) {
      return;
    }
    if (shouldAutoEnd(s)) {
      this.triggerEnding();
      return;
    }
    s.clock.phase = 'summary';
  }

  private finishSummaryNextCycle(): void {
    const s = this.state;
    if (s.clock.phase === 'ending') return;

    const { yearRolled } = advanceClockCycle(s, this.rng);
    if (yearRolled) {
      s.player.age = Math.min(95, s.player.age + 1);
      updateAnnualCareer(s, this.rng, this.emit);
      tickFamilyYear(s, this.rng, this.emit);
      tickAlumniYearly(s, this.rng, this.emit);
      if (s.principal) {
        tickPrincipalYearly(s, this.rng, this.emit);
      }

      if (this.pendingGraduationExam || s.cohort.gradeYear >= s.cohort.maxGradeYears) {
        this.pendingGraduationExam = false;
        s.cohort = generateCohort(s, this.rng);
        s.stats.totalStudentsTaught += s.cohort.students.length;
        this.addLifeLog('student', `迎来新一届学生：${s.cohort.name}（${s.cohort.students.length}人）。`, true);
      } else {
        s.cohort.gradeYear += 1;
      }

      // 9月教师节明信片
      if (s.alumni.length > 0) {
        triggerTeachersDayPostcards(s, this.rng, this.emit);
      }
    }

    if (shouldAutoEnd(s)) {
      this.triggerEnding();
      return;
    }

    s.schedule.apBudget = computeApBudget(s);
    s.schedule.allocations = {};
    s.schedule.apUsed = 0;
    if (s.meta.autoManage) {
      autoFillSchedule(s);
    }
    s.clock.phase = 'planning';
    this.refreshRoomRatings();
  }

  dispatch(cmd: EngineCommand): void {
    const s = this.state;
    if (s.clock.phase === 'ending' && cmd.type !== 'SET_SCENE') {
      return;
    }

    switch (cmd.type) {
      case 'SET_SPEED':
        s.meta.speed = cmd.speed;
        break;
      case 'SET_AUTO_MANAGE':
        s.meta.autoManage = cmd.enabled;
        break;
      case 'SET_SCENE': {
        s.activeScene = cmd.scene;
        s.teacherActor.scene = cmd.scene;
        s.teacherActor.path = [];
        s.teacherActor.targetObjectGuid = null;
        s.teacherActor.tileX = cmd.scene === 'classroom' ? 5 : 4;
        s.teacherActor.tileY = cmd.scene === 'classroom' ? 2 : 4;
        s.teacherActor.bubbleText = '';
        s.teacherActor.bubbleIcon = '';
        s.teacherActor.actionLabel = '';
        s.teacherActor.actionTimer = 0.05;
        s.teacherActor.liveState = 'walking';
        this.emit({ type: 'SCENE_CHANGED', scene: cmd.scene });
        this.emit({ type: 'SFX', sfx: 'click' });
        break;
      }
      case 'UPDATE_SCHEDULE_ALLOC':
        updateAllocation(s, cmd.activityId, cmd.delta);
        this.emit({ type: 'SFX', sfx: 'click' });
        break;
      case 'SET_STANCE':
        s.schedule.stance = cmd.stance;
        this.emit({ type: 'SFX', sfx: 'click' });
        break;
      case 'SET_HOMEWORK':
        s.schedule.homework = cmd.level;
        this.emit({ type: 'SFX', sfx: 'click' });
        break;
      case 'AUTO_FILL_SCHEDULE':
        autoFillSchedule(s);
        this.emit({ type: 'SFX', sfx: 'click' });
        break;
      case 'CLEAR_SCHEDULE':
        clearSchedule(s);
        this.emit({ type: 'SFX', sfx: 'click' });
        break;
      case 'COPY_LAST_SCHEDULE': {
        const ok = copyLastSchedule(s);
        this.emit({
          type: 'TOAST',
          text: ok ? '已沿用上期排班方案！' : '暂无可沿用的上期排班记录。',
          tone: ok ? 'success' : 'info',
        });
        this.emit({ type: 'SFX', sfx: 'click' });
        break;
      }
      case 'APPLY_SCHEDULE_PRESET':
        applySchedulePreset(s, cmd.presetId);
        this.emit({ type: 'SFX', sfx: 'click' });
        break;
      case 'START_LIVE_CYCLE':
        if (s.clock.phase === 'planning') {
          if (s.schedule.apUsed === 0) autoFillSchedule(s);
          this.startLivePhase();
        }
        break;
      case 'SKIP_LIVE_CYCLE':
        if (s.clock.phase === 'planning') {
          if (s.schedule.apUsed === 0) autoFillSchedule(s);
          this.finishLivePhase();
        } else if (s.clock.phase === 'live_campus') {
          this.finishLivePhase();
        }
        break;
      case 'USE_CLASSROOM_SKILL':
        if (s.clock.phase === 'live_campus') {
          const ok = useClassroomSkill(s, cmd.skillId, cmd.targetStudentGuid, this.rng, this.emit);
          if (ok) {
            if (!s.meta.tutorialCompleted && s.meta.tutorialStep === 2) {
              s.meta.tutorialStep = 3;
            }
            this.emit({ type: 'SFX', sfx: cmd.skillId === 'chalk_explain' ? 'chalk' : 'click' });
          }
        }
        break;
      case 'INTERVENE_STUDENT': {
        const ok = interveneStudent(s, cmd.studentGuid, cmd.action, this.rng, this.emit);
        if (ok && !s.meta.tutorialCompleted && s.meta.tutorialStep === 2) {
          s.meta.tutorialStep = 3;
        }
        break;
      }
      case 'CLICK_STUDENT':
        clickStudent(s, cmd.studentGuid, this.rng, this.emit);
        if (s.clock.phase === 'live_campus' && !s.meta.tutorialCompleted && s.meta.tutorialStep === 2) {
          s.meta.tutorialStep = 3;
        }
        break;
      case 'CLICK_SMART_OBJECT': {
        const obj = s.objects.find((o) => o.guid === cmd.objectGuid);
        if (!obj) break;
        const def = getSmartObject(obj.defId);
        if (!def || def.advertisements.length === 0) break;
        const ad = cmd.actionId
          ? def.advertisements.find((a) => a.actionId === cmd.actionId) ?? def.advertisements[0]
          : def.advertisements[0];
        if (!ad) break;
        assignActorTarget(s, s.teacherActor, obj, def, ad, { isManual: true });
        this.emit({ type: 'SFX', sfx: 'click' });
        break;
      }
      case 'SWAP_SEATS':
        swapStudentSeats(s, cmd.guidA, cmd.guidB, this.emit);
        break;
      case 'PLACE_OBJECT':
        if (placeSmartObject(s, cmd.defId, cmd.scene, cmd.tileX, cmd.tileY, this.emit)) {
          this.refreshRoomRatings();
        }
        break;
      case 'MOVE_OBJECT':
        moveSmartObject(s, cmd.objectGuid, cmd.tileX, cmd.tileY, this.emit);
        break;
      case 'REMOVE_OBJECT':
        if (removeSmartObject(s, cmd.objectGuid, this.emit)) {
          this.refreshRoomRatings();
        }
        break;
      case 'CHOOSE_STORYLET':
        resolveStoryletChoice(s, cmd.choiceId, this.rng, this.emit);
        break;
      case 'DISMISS_STORYLET_RESOLUTION':
        s.lastStoryletResolution = null;
        this.advanceFromEventsIfReady();
        break;
      case 'REPLY_WECHAT':
        replyToWeChat(s, cmd.threadGuid, cmd.choiceId, this.rng, this.emit);
        break;
      case 'MARK_WECHAT_READ':
        markThreadRead(s, cmd.threadGuid);
        break;
      case 'PLAY_CARD':
        playDuelCard(s, cmd.cardIndex, this.rng, this.emit);
        break;
      case 'END_DUEL_TURN':
        endDuelTurn(s, this.rng, this.emit);
        break;
      case 'CLOSE_DUEL':
        if (s.activeDuel) {
          if (!s.activeDuel.finished) {
            finishDuel(s, this.rng, this.emit);
          }
          s.activeDuel = null;
          this.advanceFromEventsIfReady();
        }
        break;
      case 'DISMISS_EXAM_REPORT': {
        const rep = s.pendingExamReport;
        s.pendingExamReport = null;
        if (rep?.isGraduation) {
          graduateCohort(s, this.rng, this.emit);
          this.pendingGraduationExam = true;
        }
        this.advanceFromEventsIfReady();
        break;
      }
      case 'FINISH_SUMMARY_NEXT_CYCLE':
        if (s.clock.phase === 'summary') {
          this.finishSummaryNextCycle();
        }
        break;
      case 'APPLY_PROMOTION': {
        applyPromotion(s, this.rng, this.emit);
        break;
      }
      case 'TRANSFER_CAREER':
        transferCareer(s, cmd, this.rng, this.emit);
        break;
      case 'UPGRADE_HOUSING':
        if (upgradeHousing(s, cmd.target, this.emit)) {
          this.refreshRoomRatings();
        }
        break;
      case 'PURCHASE_LIFE_GOAL':
        purchaseLifeGoal(s, cmd.goal, this.emit);
        break;
      case 'TOGGLE_HOMEROOM':
        toggleHomeroom(s, this.emit);
        break;
      case 'INTERACT_NPC':
        interactWithNpc(s, cmd.npcGuid, cmd.kind, this.rng, this.emit);
        break;
      case 'PRINCIPAL_ACTION':
        if (s.principal) {
          applyPrincipalAction(s, cmd.action, this.rng, this.emit);
        }
        break;
      case 'ADVANCE_TUTORIAL':
        if (cmd.done) {
          s.meta.tutorialCompleted = true;
          s.meta.tutorialStep = 4;
        } else if (typeof cmd.step === 'number') {
          s.meta.tutorialStep = finiteClamp(Math.trunc(cmd.step), 0, 4, 0);
        } else {
          s.meta.tutorialStep = Math.min(4, s.meta.tutorialStep + 1);
          if (s.meta.tutorialStep >= 4) s.meta.tutorialCompleted = true;
        }
        break;
      case 'REQUEST_OPEN_DUEL':
        if (!s.activeDuel) {
          startCardDuel(s, cmd.duelType, this.rng, this.emit);
        }
        break;
      case 'RETIRE_EARLY':
        this.triggerEnding();
        return;
    }

    this.notifyStateChanged(`cmd:${cmd.type}`);
  }

  /**
   * 实时推进驱动（仅在 live_campus 阶段消耗仿真时间与推动 AI）。
   */
  tick(dtSec: number): void {
    const s = this.state;
    const rawDt = finiteClamp(dtSec, 0, 0.25, 0);
    if (rawDt <= 0 || s.clock.phase === 'ending') return;

    // 即使在规划阶段，若有弹窗打开则暂停校园时间流动
    if (s.meta.speed === 0 || s.activeStorylet || s.activeDuel || s.pendingExamReport) {
      return;
    }

    const scaledDt = rawDt * s.meta.speed;

    // 推动所有可见角色闲逛/交互
    tickActorAI(s, s.teacherActor, scaledDt, this.rng, this.emit);
    for (const col of s.colleagueActors) {
      tickActorAI(s, col, scaledDt, this.rng, this.emit);
    }

    if (s.clock.phase !== 'live_campus' || !s.liveClass.active) {
      return;
    }

    // 新手教程第 2 步期间暂停课堂倒计时，让玩家从容体验技能或干预学生
    if (!s.meta.autoManage && !s.meta.tutorialCompleted && s.meta.tutorialStep === 2) {
      return;
    }

    s.liveClass.elapsedSec += scaledDt;
    const ratio = finiteClamp(s.liveClass.elapsedSec / Math.max(1, s.liveClass.durationSec), 0, 1, 0);
    s.liveClass.progressPct = Number((ratio * 100).toFixed(1));
    s.clock.dayProgress = ratio;
    s.clock.timeOfDay = getTimeOfDayForProgress(ratio);
    s.liveClass.phaseLabel = getPhaseLabelForProgress(ratio);

    if (!isHolidayCycle(s.clock.termIndex)) {
      tickLiveClass(s, scaledDt, this.rng, this.emit);
    }

    if (ratio >= 1) {
      this.finishLivePhase();
      this.notifyStateChanged('live_cycle_complete');
    }
  }

  /**
   * 快进并完整执行一个周期（用于全自动托管与 Monte Carlo 1000 局稳定性压测）。
   */
  runFastForwardCycle(): void {
    const s = this.state;
    if (s.clock.phase === 'ending') return;

    let guard = 0;
    while (guard < 25) {
      if (this.state.clock.phase === 'ending') break;
      guard++;

      if (s.activeDuel) {
        let duelGuard = 0;
        while (s.activeDuel && !s.activeDuel.finished && duelGuard < 20) {
          duelGuard++;
          if (s.activeDuel.hand.length > 0 && s.activeDuel.energy > 0) {
            const played = playDuelCard(s, 0, this.rng, this.emit);
            if (!played) endDuelTurn(s, this.rng, this.emit);
          } else {
            endDuelTurn(s, this.rng, this.emit);
          }
        }
        if (s.activeDuel && !s.activeDuel.finished) finishDuel(s, this.rng, this.emit);
        s.activeDuel = null;
        this.advanceFromEventsIfReady();
        continue;
      }

      if (s.activeStorylet) {
        const eligible = s.activeStorylet.choices.find(
          (c) =>
            (!c.requireSkill || s.player.skills[c.requireSkill.skill] >= c.requireSkill.min) &&
            (c.requireMoney === undefined || s.player.money >= c.requireMoney),
        );
        const choiceId = eligible?.id ?? s.activeStorylet.choices[0]?.id;
        if (choiceId) {
          resolveStoryletChoice(s, choiceId, this.rng, this.emit);
        } else {
          s.activeStorylet = null;
        }
        continue;
      }

      if (s.lastStoryletResolution) {
        s.lastStoryletResolution = null;
        this.advanceFromEventsIfReady();
        continue;
      }

      if (s.pendingExamReport) {
        const rep = s.pendingExamReport;
        s.pendingExamReport = null;
        if (rep.isGraduation) {
          graduateCohort(s, this.rng, this.emit);
          this.pendingGraduationExam = true;
        }
        this.advanceFromEventsIfReady();
        continue;
      }

      if (s.clock.phase === 'planning') {
        autoFillSchedule(s);
        this.finishLivePhase();
        continue;
      }

      if (s.clock.phase === 'live_campus') {
        this.finishLivePhase();
        continue;
      }

      if (s.clock.phase === 'events') {
        this.advanceFromEventsIfReady();
        continue;
      }

      if (s.clock.phase === 'summary') {
        this.finishSummaryNextCycle();
        break;
      }
    }

    // 处理托管状态下未回复的家长红包微信（默认拒绝）
    if (s.meta.autoManage) {
      for (const th of s.wechatThreads) {
        if (!th.resolved && th.choices && th.choices.length > 0) {
          const safeChoice =
            th.choices.find((c) => c.ethicsFlag === 'refused_bribe') ?? th.choices[0];
          if (safeChoice) {
            replyToWeChat(s, th.guid, safeChoice.id, this.rng, this.emit);
          }
        }
      }
    }

    this.notifyStateChanged('fast_forward_cycle');
  }
}
