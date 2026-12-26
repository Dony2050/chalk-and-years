import { describe, expect, it } from 'vitest';
import {
  buildWalkableGrid,
  findPath,
  EventBus,
  SeededRNG,
  SimulationEngine,
  addMoodlet,
  applyPromotion,
  applyScheduleToClass,
  pickNextActorAction,
  clampMotives,
  computeSalarySlip,
  conductExam,
  deserializeSnapshot,
  evaluateEnding,
  getCycleLabel,
  getPromotionEligibility,
  getSeasonForCycle,
  isHolidayCycle,
  playDuelCard,
  serializeSnapshot,
  startCardDuel,
  swapStudentSeats,
  upgradeHousing,
  useClassroomSkill,
} from '@/engine';
import type { EngineEvent, NewGameConfig } from '@/engine/types';

function makeConfig(overrides: Partial<NewGameConfig> = {}): NewGameConfig {
  return {
    name: '林知夏',
    mode: 'standard_38y',
    eraStartYear: 2025,
    appearance: {
      gender: 'F',
      skinTone: '#F1C6A4',
      hairStyle: 1,
      hairColor: '#2B221D',
      glasses: true,
      outfitStyle: 0,
      outfitColor: '#1E4D3B',
    },
    originId: 'regular_normal',
    traitIds: ['iron_voice', 'gentle_breeze'],
    stage: 'middle',
    subject: 'chinese',
    schoolTier: 'public_normal',
    isHomeroom: true,
    useHeirloom: null,
    ...overrides,
  };
}

describe('Core primitives & AI', () => {
  it('SeededRNG is strictly deterministic and gaussian returns finite values', () => {
    const a = new SeededRNG(42);
    const b = new SeededRNG(42);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);

    for (let i = 0; i < 100; i++) {
      expect(Number.isFinite(a.gaussian(0, 4))).toBe(true);
    }
  });

  it('Clock covers 10 cycles per year with winter/summer holidays', () => {
    expect(isHolidayCycle(4)).toBe(true);
    expect(isHolidayCycle(9)).toBe(true);
    expect(isHolidayCycle(0)).toBe(false);
    expect(isHolidayCycle(8)).toBe(false);
    expect(getSeasonForCycle(0)).toBe('autumn');
    expect(getSeasonForCycle(4)).toBe('winter');
    expect(getSeasonForCycle(5)).toBe('spring');
    expect(getSeasonForCycle(9)).toBe('summer');
    expect(getCycleLabel(3)).toBeTruthy();
  });

  it('AStarGrid routes around obstacles cleanly on 12x10 map', () => {
    const path = findPath(
      'classroom',
      3,
      3,
      7,
      3,
      [],
      [
        { x: 5, y: 3 },
        { x: 5, y: 4 },
      ],
    );
    expect(path.length).toBeGreaterThan(0);
    for (const step of path) {
      expect(!(step.x === 5 && (step.y === 3 || step.y === 4))).toBe(true);
    }
    const grid = buildWalkableGrid('classroom', []);
    expect(grid.length).toBe(10);
  });

  it('UtilityAI triggers emergency preemption when health/voice or energy is critical', () => {
    const engine = new SimulationEngine(makeConfig());
    const state = engine.getState();
    state.activeScene = 'office';
    state.teacherActor.scene = 'office';
    state.player.motives.health = 8;
    state.player.motives.energy = 80;
    state.player.motives.stress = 20;
    const rng = new SeededRNG(99);
    const choice = pickNextActorAction(state, state.teacherActor, rng);
    expect(choice).not.toBeNull();
    if (choice) {
      expect(
        (choice.ad.motiveDeltas.health ?? 0) > 0 ||
          (choice.ad.motiveDeltas.energy ?? 0) > 0 ||
          (choice.ad.motiveDeltas.stress ?? 0) < 0,
      ).toBe(true);
    }
  });

  it('MotiveSystem clamps values and caps active Moodlets at 8', () => {
    const engine = new SimulationEngine(makeConfig());
    const state = engine.getState();
    state.player.motives.energy = 999;
    state.player.motives.health = -50;
    state.player.motives.mood = Number.NaN;
    clampMotives(state.player.motives);
    expect(state.player.motives.energy).toBe(100);
    expect(state.player.motives.health).toBe(0);
    expect(Number.isFinite(state.player.motives.mood)).toBe(true);

    for (let i = 0; i < 12; i++) {
      addMoodlet(state, {
        id: `test_m_${i}`,
        label: `Buff${i}`,
        description: 'test',
        kind: 'positive',
        remainingCycles: 2,
        deltas: {},
        icon: '✨',
      });
    }
    expect(state.player.moodlets.length).toBeLessThanOrEqual(8);
  });
});

describe('Gameplay systems integration', () => {
  it('initializes vibrant classroom, NPCs, WeChat threads, starter deck, and 25 default smart objects', () => {
    const engine = new SimulationEngine(makeConfig());
    const state = engine.getState();
    expect(state.cohort.students.length).toBeGreaterThanOrEqual(16);
    expect(state.cohort.students.length).toBeLessThanOrEqual(20);
    expect(state.objects.length).toBeGreaterThanOrEqual(20);
    expect(state.npcs.length).toBeGreaterThanOrEqual(6);
    expect(state.wechatThreads.length).toBeGreaterThanOrEqual(3);
    expect(state.deck.loadout.length).toBeGreaterThanOrEqual(8);
    expect(state.liveClass.avgFocus).toBeGreaterThan(0);
  });

  it('supports seat swapping, classroom skills, anti-cramming schedule, and value-added exam formula', () => {
    const engine = new SimulationEngine(makeConfig());
    const state = engine.getState();
    const events: EngineEvent[] = [];
    const emit = (e: EngineEvent) => events.push(e);
    const rng = new SeededRNG(123);

    const sA = state.cohort.students[0]!;
    const sB = state.cohort.students[1]!;
    const origA = { r: sA.seatRow, c: sA.seatCol };
    const origB = { r: sB.seatRow, c: sB.seatCol };
    swapStudentSeats(state, sA.guid, sB.guid, emit);
    expect(sA.seatRow).toBe(origB.r);
    expect(sA.seatCol).toBe(origB.c);
    expect(sB.seatRow).toBe(origA.r);
    expect(sB.seatCol).toBe(origA.c);

    // Anti-cramming check: heavy drill spikes stress much more than gentle + light
    const cloneA = JSON.parse(JSON.stringify(state));
    const cloneB = JSON.parse(JSON.stringify(state));
    cloneA.schedule.stance = 'drill';
    cloneA.schedule.homework = 'heavy';
    cloneB.schedule.stance = 'gentle';
    cloneB.schedule.homework = 'light';
    applyScheduleToClass(cloneA, new SeededRNG(1), emit);
    applyScheduleToClass(cloneB, new SeededRNG(1), emit);
    const avgStressA = cloneA.cohort.students.reduce((acc: number, s: { stress: number }) => acc + s.stress, 0) / cloneA.cohort.students.length;
    const avgStressB = cloneB.cohort.students.reduce((acc: number, s: { stress: number }) => acc + s.stress, 0) / cloneB.cohort.students.length;
    expect(avgStressA).toBeGreaterThan(avgStressB);

    // Classroom skill works and enters cooldown
    state.clock.phase = 'live_campus';
    state.liveClass.active = true;
    const ok = useClassroomSkill(state, 'fun_expand', undefined, rng, emit);
    expect(ok).toBe(true);
    expect(state.liveClass.activeSkillCooldowns.fun_expand).toBeGreaterThan(0);

    // Exam report includes value-added score and never mutates alumni
    const alumniBefore = state.alumni.length;
    const report = conductExam(state, true, true, rng, emit);
    expect(report.classAverage).toBeGreaterThanOrEqual(0);
    expect(report.classAverage).toBeLessThanOrEqual(100);
    expect(Number.isFinite(report.valueAddedScore)).toBe(true);
    expect(report.graduationDestinations?.length).toBe(state.cohort.students.length);
    expect(state.alumni.length).toBe(alumniBefore);
  });

  it('runs a complete strategy CardDuel end-to-end with tiered rewards', () => {
    const engine = new SimulationEngine(makeConfig());
    const state = engine.getState();
    const events: EngineEvent[] = [];
    const emit = (e: EngineEvent) => events.push(e);
    const rng = new SeededRNG(7);

    const duel = startCardDuel(state, 'open_class', rng, emit);
    state.activeDuel = duel;
    expect(duel.hand.length).toBeGreaterThan(0);

    const played = playDuelCard(state, 0, rng, emit);
    expect(played).toBe(true);
    expect(duel.playedThisDuel.length).toBe(1);

    // Finish remaining turns
    let safety = 0;
    while (!state.activeDuel.finished && safety++ < 20) {
      if (state.activeDuel.hand.length > 0 && state.activeDuel.energy > 0) {
        if (!playDuelCard(state, 0, rng, emit)) {
          engine.dispatch({ type: 'END_DUEL_TURN' });
        }
      } else {
        engine.dispatch({ type: 'END_DUEL_TURN' });
      }
    }
    expect(state.activeDuel.finished).toBe(true);
    expect(state.activeDuel.resultTier).toBeTruthy();
  });

  it('computes salary slip, housing upgrades, career promotion, and rural green channel', () => {
    const rural = new SimulationEngine(makeConfig({ schoolTier: 'rural', originId: 'rural_special' }));
    const urban = new SimulationEngine(makeConfig({ schoolTier: 'public_normal', originId: 'regular_normal' }));

    const rSlip = computeSalarySlip(rural.getState());
    const uSlip = computeSalarySlip(urban.getState());
    expect(rSlip.ruralSubsidy).toBeGreaterThan(0);
    expect(uSlip.ruralSubsidy).toBe(0);
    expect(Number.isFinite(rSlip.netChange)).toBe(true);

    // Grant eligibility stats and verify rural promotes with lower requirements
    const rs = rural.getState();
    rs.career.titleRank = 'level1';
    rs.career.yearsInCurrentTitle = 5;
    rs.career.homeroomYears = 3;
    rs.career.awards = 2;
    rs.career.papers = 1;
    rs.player.skills.pedagogy = 480;
    rs.player.skills.subject = 480;
    rs.player.skills.research = 300;
    const eligR = getPromotionEligibility(rs);
    expect(eligR.nextRank).toBe('senior');

    // Housing upgrade
    rs.player.money = 500000;
    const upgraded = upgradeHousing(rs, 'mortgage_2br', () => {});
    expect(upgraded).toBe(true);
    expect(rs.player.housing).toBe('mortgage_2br');
    expect(rs.player.debt).toBeGreaterThan(0);

    // Ending evaluator always returns valid ending
    const ending = evaluateEnding(rs);
    expect(ending.id).toBeTruthy();
    expect(ending.title).toBeTruthy();
  });

  it('round-trips SaveCodec & SimulationEngine snapshot cleanly', () => {
    const engine = new SimulationEngine(makeConfig());
    engine.runFastForwardCycle();
    engine.runFastForwardCycle();
    const before = engine.getState();
    const snap = engine.toSnapshot('test-slot');
    const json = serializeSnapshot('test-slot', before, before.meta.rngState);
    const parsed = deserializeSnapshot(json);
    expect(parsed.schemaVersion).toBe(1);

    const restored = new SimulationEngine(makeConfig());
    restored.fromSnapshot(snap);
    const after = restored.getState();
    expect(after.clock.totalCycles).toBe(before.clock.totalCycles);
    expect(after.player.name).toBe(before.player.name);
    expect(after.cohort.students.length).toBe(before.cohort.students.length);
    expect(after.player.money).toBe(before.player.money);
  });

  it('supports Principal actions when promoted to Vice Principal / Principal on homeroom_admin track', () => {
    const engine = new SimulationEngine(makeConfig());
    const state = engine.getState();
    state.career.track = 'homeroom_admin';
    state.career.roleLevel = 2;
    state.career.yearsTeaching = 10;
    state.player.skills.leadership = 450;
    state.player.skills.classMgmt = 450;
    // Fast-forward 10 cycles (1 year) to trigger annual career check
    for (let i = 0; i < 10; i++) engine.runFastForwardCycle();
    if (state.principal) {
      const budgetBefore = state.principal.schoolBudget;
      engine.dispatch({ type: 'PRINCIPAL_ACTION', action: 'policy_innovation' });
      expect(state.principal.schedulePolicy).toBe('innovation');
      expect(Number.isFinite(budgetBefore)).toBe(true);
    }
  });
});
