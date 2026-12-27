import { describe, expect, it } from 'vitest';
import {
  CLASSROOM_SKILLS,
  DYNAMIC_SCHEDULE_SPECIALS,
  SCHEDULE_ACTIVITIES,
  SCHEDULE_PRESETS,
  getScheduleActivity,
  getScheduleSpecial,
  getSmartObject,
} from '@/data';
import {
  SeededRNG,
  SimulationEngine,
  applySchedulePreset,
  clearSchedule,
  copyLastSchedule,
  deserializeSnapshot,
  getActiveScheduleSpecials,
  interveneStudent,
  pickNextActorAction,
  serializeSnapshot,
  tickActorAI,
  updateAllocation,
} from '@/engine';
import type { EngineEvent, NewGameConfig, SchedulePresetId } from '@/engine/types';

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

describe('v2.0 Overhaul — Data catalogs & schedule freedom', () => {
  it('keeps permanent SCHEDULE_ACTIVITIES at 12 with categories/badges and provides all 13 dynamic specials & 4 presets', () => {
    expect(SCHEDULE_ACTIVITIES.length).toBe(12);
    for (const act of SCHEDULE_ACTIVITIES) {
      expect(['teaching', 'research', 'wellness']).toContain(act.category);
      expect(act.effectBadges && act.effectBadges.length).toBeGreaterThanOrEqual(3);
    }

    expect(DYNAMIC_SCHEDULE_SPECIALS.length).toBe(13);
    for (const sp of DYNAMIC_SCHEDULE_SPECIALS) {
      expect(sp.badgeText.length).toBeGreaterThan(0);
      expect(sp.effectBadges.length).toBeGreaterThanOrEqual(3);
      expect(getScheduleSpecial(sp.id)?.id).toBe(sp.id);
      const adapted = getScheduleActivity(sp.id);
      expect(adapted.id).toBe(sp.id);
      expect(adapted.category).toBe('special');
    }

    const openClassSp = getScheduleSpecial('sp_open_class_prep');
    expect(openClassSp?.triggersDuel).toBe('open_class');
    expect(openClassSp?.effectBadges.some((b) => b.tone === 'special')).toBe(true);

    expect(SCHEDULE_PRESETS.map((p) => p.id)).toEqual(['sprint', 'research', 'recovery', 'balanced']);
    for (const sk of CLASSROOM_SKILLS) {
      expect(sk.shortEffect.trim().length).toBeGreaterThan(0);
    }
  });

  it('starts non-autoManage new games and next cycles at 0/apBudget AP', () => {
    const engine = new SimulationEngine(makeConfig(), 101);
    const state = engine.getState();
    expect(state.meta.autoManage).toBe(false);
    expect(state.schedule.apUsed).toBe(0);
    expect(Object.keys(state.schedule.allocations).length).toBe(0);

    // Manually allocate and run through summary -> next cycle
    expect(updateAllocation(state, 'prep_lesson', 1)).toBe(true);
    expect(state.schedule.apUsed).toBe(1);
    engine.dispatch({ type: 'SKIP_LIVE_CYCLE' });

    // Drain any events/exams cleanly
    let guard = 0;
    while (state.clock.phase === 'events' && guard++ < 10) {
      if (state.activeDuel) engine.dispatch({ type: 'CLOSE_DUEL' });
      else if (state.pendingExamReport) engine.dispatch({ type: 'DISMISS_EXAM_REPORT' });
      else if (state.activeStorylet) {
        engine.dispatch({ type: 'CHOOSE_STORYLET', choiceId: state.activeStorylet.choices[0]!.id });
      } else if (state.lastStoryletResolution) {
        engine.dispatch({ type: 'DISMISS_STORYLET_RESOLUTION' });
      } else break;
    }

    expect(state.clock.phase).toBe('summary');
    engine.dispatch({ type: 'FINISH_SUMMARY_NEXT_CYCLE' });
    expect(state.clock.phase).toBe('planning');
    expect(state.schedule.apUsed).toBe(0);
    expect(Object.keys(state.schedule.allocations).length).toBe(0);
  });

  it('auto-fills schedule when advancing to next cycle with autoManage enabled', () => {
    const engine = new SimulationEngine(makeConfig(), 202);
    const state = engine.getState();
    engine.dispatch({ type: 'SET_AUTO_MANAGE', enabled: true });
    engine.dispatch({ type: 'SKIP_LIVE_CYCLE' });
    while (state.clock.phase === 'events') {
      if (state.activeDuel) engine.dispatch({ type: 'CLOSE_DUEL' });
      else if (state.pendingExamReport) engine.dispatch({ type: 'DISMISS_EXAM_REPORT' });
      else if (state.activeStorylet) {
        engine.dispatch({ type: 'CHOOSE_STORYLET', choiceId: state.activeStorylet.choices[0]!.id });
      } else if (state.lastStoryletResolution) {
        engine.dispatch({ type: 'DISMISS_STORYLET_RESOLUTION' });
      } else break;
    }
    engine.dispatch({ type: 'FINISH_SUMMARY_NEXT_CYCLE' });
    expect(state.schedule.apUsed).toBe(state.schedule.apBudget);
  });

  it('supports CLEAR_SCHEDULE, COPY_LAST_SCHEDULE, and all 4 APPLY_SCHEDULE_PRESET commands', () => {
    const engine = new SimulationEngine(makeConfig(), 303);
    const state = engine.getState();

    // Copying before any history does nothing
    expect(copyLastSchedule(state)).toBe(false);

    // Apply each preset and check budget bounds + stance
    const presets: SchedulePresetId[] = ['sprint', 'research', 'recovery', 'balanced'];
    for (const p of presets) {
      engine.dispatch({ type: 'APPLY_SCHEDULE_PRESET', presetId: p });
      expect(state.schedule.apUsed).toBeGreaterThan(0);
      expect(state.schedule.apUsed).toBeLessThanOrEqual(state.schedule.apBudget);
    }
    expect(state.schedule.stance).toBe('inspire');

    engine.dispatch({ type: 'APPLY_SCHEDULE_PRESET', presetId: 'recovery' });
    expect(state.schedule.stance).toBe('gentle');
    expect(state.schedule.homework).toBe('light');

    engine.dispatch({ type: 'CLEAR_SCHEDULE' });
    expect(state.schedule.apUsed).toBe(0);
    expect(Object.keys(state.schedule.allocations).length).toBe(0);

    // Allocate & snapshot via START_LIVE_CYCLE
    expect(updateAllocation(state, 'prep_lesson', 2)).toBe(true);
    expect(updateAllocation(state, 'sp_class_rules', 1)).toBe(true);
    engine.dispatch({ type: 'START_LIVE_CYCLE' });
    expect(state.schedule.lastAllocations?.prep_lesson).toBe(2);
    expect(state.schedule.lastAllocations?.sp_class_rules).toBe(1);

    // Clear and copy back in same term
    clearSchedule(state);
    expect(copyLastSchedule(state)).toBe(true);
    expect(state.schedule.allocations.prep_lesson).toBe(2);
    expect(state.schedule.allocations.sp_class_rules).toBe(1);

    // In next term (termIndex 1), sp_class_rules is inactive and filtered out on copy
    state.clock.termIndex = 1;
    clearSchedule(state);
    expect(copyLastSchedule(state)).toBe(true);
    expect(state.schedule.allocations.prep_lesson).toBe(2);
    expect(state.schedule.allocations.sp_class_rules).toBeUndefined();
  });
});

describe('v2.0 Overhaul — Dynamic cycle specials & Open Class Duel trigger', () => {
  it('activates the right term specials across termIndex 0,1,2,3,4,5,9 and condition specials', () => {
    const engine = new SimulationEngine(makeConfig({ schoolTier: 'rural', originId: 'rural_special', isHomeroom: false }), 404);
    const state = engine.getState();

    const idsAt = (term: number): string[] => {
      state.clock.termIndex = term;
      return getActiveScheduleSpecials(state).map((s) => s.id);
    };

    expect(idsAt(0)).toEqual(expect.arrayContaining(['sp_new_home_visit', 'sp_class_rules', 'sp_rural_home_teaching']));
    expect(idsAt(1)).toEqual(expect.arrayContaining(['sp_midterm_review', 'sp_decompress_meeting']));
    expect(idsAt(2)).toEqual(expect.arrayContaining(['sp_open_class_prep', 'sp_cross_school_observe']));
    expect(idsAt(3)).toEqual(expect.arrayContaining(['sp_final_sprint', 'sp_warm_comments']));
    expect(idsAt(4)).toContain('sp_holiday_workshop');
    expect(idsAt(5)).toEqual(expect.arrayContaining(['sp_new_home_visit', 'sp_class_rules']));
    expect(idsAt(9)).toContain('sp_holiday_workshop');

    // Reject inactive special allocation
    state.clock.termIndex = 0;
    expect(updateAllocation(state, 'sp_open_class_prep', 1)).toBe(false);

    // Condition: low_energy
    state.player.motives.energy = 28;
    expect(idsAt(0)).toContain('sp_deep_voice_care');

    // Condition: admin_role
    state.career.track = 'homeroom_admin';
    expect(idsAt(0)).toContain('sp_admin_meeting');

    // Condition: title_ready (missing <= 1 and yearsInCurrentTitle >= 2)
    state.career.titleRank = 'level2';
    state.career.yearsInCurrentTitle = 5;
    state.career.homeroomYears = 3;
    state.career.awards = 2;
    state.player.skills.pedagogy = 300;
    state.player.skills.subject = 260;
    state.player.skills.research = 180;
    expect(idsAt(0)).toContain('sp_title_materials');
  });

  it('triggers open_class CardDuel automatically when sp_open_class_prep executes', () => {
    const engine = new SimulationEngine(makeConfig(), 505);
    const state = engine.getState();
    state.clock.termIndex = 2;
    expect(updateAllocation(state, 'sp_open_class_prep', 1)).toBe(true);
    engine.dispatch({ type: 'SKIP_LIVE_CYCLE' });

    expect(state.activeDuel).not.toBeNull();
    expect(state.activeDuel?.type).toBe('open_class');
    expect(state.clock.phase).toBe('events');
  });
});

describe('v2.0 Overhaul — UtilityAI water-dispenser fix & cooldowns', () => {
  it('strictly refuses non-teaching objects during live classroom lecture even at critical energy/health', () => {
    const engine = new SimulationEngine(makeConfig(), 606);
    const state = engine.getState();
    state.clock.phase = 'live_campus';
    state.activeScene = 'classroom';
    state.teacherActor.scene = 'classroom';
    state.player.motives.energy = 5;
    state.player.motives.health = 5;
    state.player.motives.stress = 98;

    const rng = new SeededRNG(606);
    for (const phaseLabel of ['morning_read', 'lecture'] as const) {
      state.liveClass.phaseLabel = phaseLabel;
      for (let i = 0; i < 15; i++) {
        const picked = pickNextActorAction(state, state.teacherActor, rng);
        expect(picked).not.toBeNull();
        expect(picked?.def.category).toBe('teaching');
        expect(picked?.def.id).not.toBe('cls_water_dispenser');
      }
    }
  });

  it('enforces a 12-second per-object autonomous cooldown and decrements it on tick', () => {
    const engine = new SimulationEngine(makeConfig(), 707);
    const state = engine.getState();
    state.clock.phase = 'live_campus';
    state.liveClass.phaseLabel = 'lecture';
    state.activeScene = 'classroom';
    state.teacherActor.scene = 'classroom';

    const teachingObjs = state.objects.filter(
      (o) => o.scene === 'classroom' && getSmartObject(o.defId)?.category === 'teaching',
    );
    expect(teachingObjs.length).toBeGreaterThanOrEqual(2);

    const rng = new SeededRNG(707);
    const first = teachingObjs[0]!;
    state.teacherActor.objectCooldowns = { [first.guid]: 12 };
    for (let i = 0; i < 10; i++) {
      const next = pickNextActorAction(state, state.teacherActor, rng);
      expect(next?.object.guid).not.toBe(first.guid);
    }

    // Put all teaching objects on cooldown -> returns null so teacher patrols lectern silently
    for (const o of teachingObjs) {
      state.teacherActor.objectCooldowns[o.guid] = 12;
    }
    expect(pickNextActorAction(state, state.teacherActor, rng)).toBeNull();

    // Ticking 12 seconds clears cooldowns (in chunks <= 2s)
    const noop = () => {};
    for (let i = 0; i < 7; i++) {
      tickActorAI(state, state.teacherActor, 2.0, rng, noop);
    }
    expect(state.teacherActor.objectCooldowns[first.guid]).toBeUndefined();
  });
});

describe('v2.0 Overhaul — Interventions, Tutorial pause, Summary rating & SaveCodec', () => {
  it('supports INTERVENE_STUDENT wake/coach/calm and records liveLogs', () => {
    const engine = new SimulationEngine(makeConfig(), 808);
    const state = engine.getState();
    const events: EngineEvent[] = [];
    const emit = (e: EngineEvent) => events.push(e);
    const rng = new SeededRNG(808);

    const st0 = state.cohort.students[0]!;
    const st1 = state.cohort.students[1]!;
    const st2 = state.cohort.students[2]!;
    st0.liveState = 'sleepy';
    st1.liveState = 'confused';
    st2.liveState = 'anxious';
    const focus0 = st0.focus;
    const mastery1 = st1.mastery;
    const stress2 = st2.stress;

    expect(interveneStudent(state, st0.guid, 'wake', rng, emit)).toBe(true);
    expect(st0.liveState).toBe('listening');
    expect(st0.focus).toBeGreaterThan(focus0);

    expect(interveneStudent(state, st1.guid, 'coach', rng, emit)).toBe(true);
    expect(st1.liveState).toBe('inspired');
    expect(st1.mastery).toBeGreaterThan(mastery1);

    expect(interveneStudent(state, st2.guid, 'calm', rng, emit)).toBe(true);
    expect(st2.liveState).toBe('listening');
    expect(st2.stress).toBeLessThan(stress2);

    expect(state.liveClass.liveLogs?.length).toBeGreaterThanOrEqual(3);
  });

  it('auto-advances tutorial to step 2 on START_LIVE_CYCLE, pauses elapsedSec, seeds abnormal students, and advances to 3 on intervention', () => {
    const engine = new SimulationEngine(makeConfig(), 909);
    const state = engine.getState();
    expect(state.meta.tutorialCompleted).toBe(false);
    expect(state.meta.tutorialStep).toBe(0);

    engine.dispatch({ type: 'START_LIVE_CYCLE' });
    expect(state.clock.phase).toBe('live_campus');
    expect(state.meta.tutorialStep).toBe(2);

    const abnormalCount = state.cohort.students.filter((st) =>
      ['sleepy', 'confused', 'chatting', 'phone', 'anxious'].includes(st.liveState),
    ).length;
    expect(abnormalCount).toBeGreaterThanOrEqual(2);

    // Timer stays paused at step 2
    engine.tick(0.2);
    engine.tick(0.2);
    expect(state.liveClass.elapsedSec).toBe(0);

    // Intervention advances tutorial to step 3 and unpauses live timer
    const target = state.cohort.students.find((st) => st.liveState === 'sleepy') ?? state.cohort.students[0]!;
    engine.dispatch({ type: 'INTERVENE_STUDENT', studentGuid: target.guid, action: 'wake' });
    expect(state.meta.tutorialStep).toBe(3);

    engine.tick(0.2);
    expect(state.liveClass.elapsedSec).toBeGreaterThan(0);
  });

  it('populates classRating, avgFocus, comprehension, discipline on CycleSummaryReport and sanitizes v1 saves', () => {
    const engine = new SimulationEngine(makeConfig(), 1010);
    const state = engine.getState();
    state.liveClass.avgFocus = 86;
    state.liveClass.comprehension = 82;
    state.liveClass.discipline = 88;
    engine.dispatch({ type: 'SKIP_LIVE_CYCLE' });

    const sum = state.lastCycleSummary;
    expect(sum).not.toBeNull();
    expect(['S', 'A', 'B', 'C']).toContain(sum?.classRating);
    expect(sum?.avgFocus).toBe(86);
    expect(sum?.comprehension).toBe(82);
    expect(sum?.discipline).toBe(88);

    // Backward-compatible v1 save lacking v2 optional fields
    const snap = serializeSnapshot('v1-compat', state, state.meta.rngState);
    delete snap.state.schedule.lastAllocations;
    delete snap.state.liveClass.liveLogs;
    delete snap.state.liveClass.executedActivityIds;
    delete snap.state.teacherActor.objectCooldowns;

    const restored = deserializeSnapshot(JSON.stringify(snap));
    expect(restored.state.schedule.lastAllocations).toEqual({});
    expect(restored.state.liveClass.liveLogs).toEqual([]);
    expect(restored.state.liveClass.executedActivityIds).toEqual([]);
    expect(restored.state.teacherActor.objectCooldowns).toEqual({});
  });
});
