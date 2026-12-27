import {
  getClassroomSkill,
  getSchoolTemplate,
  getSmartObject,
  getTrait,
  GRADUATION_DESTINATIONS,
  STUDENT_GIVEN_F,
  STUDENT_GIVEN_M,
  STUDENT_SURNAMES,
  STUDENT_TRAITS,
} from '../../data';
import type { EmitFn } from '../core/EventBus';
import type { SeededRNG } from '../core/SeededRNG';
import type {
  ClassroomSkillId,
  ExamReport,
  SceneId,
  StudentEntity,
  StudentFamilyType,
  StudentLiveState,
  WorldState,
} from '../types';

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

// 与 engine-core SmartObjects.ts 教室 12×10 课桌预留区对齐 (x: 2..8, y: 3..7)
const SEAT_TILE_X = [2, 3, 5, 7, 8] as const;
const SEAT_TILE_Y = [3, 4, 6, 7] as const;

function getSeatTile(seatRow: number, seatCol: number): { x: number; y: number } {
  const x = SEAT_TILE_X[Math.max(0, Math.min(SEAT_TILE_X.length - 1, seatCol))] ?? 5;
  const y = SEAT_TILE_Y[Math.max(0, Math.min(SEAT_TILE_Y.length - 1, seatRow))] ?? 4;
  return { x, y };
}

export function pushLiveLog(state: WorldState, text: string): void {
  if (!Array.isArray(state.liveClass.liveLogs)) {
    state.liveClass.liveLogs = [];
  }
  state.liveClass.liveLogs.unshift(text);
  if (state.liveClass.liveLogs.length > 8) {
    state.liveClass.liveLogs.length = 8;
  }
}

function pushLog(
  state: WorldState,
  category: 'student' | 'career' | 'milestone',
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

function pickFamilyType(tier: WorldState['career']['schoolTier'], rng: SeededRNG): StudentFamilyType {
  const r = rng.next();
  if (tier === 'rural') {
    if (r < 0.38) return 'left_behind';
    if (r < 0.65) return 'low_income';
    if (r < 0.78) return 'single_parent';
    if (r < 0.9) return 'scholarly';
    return 'busy_business';
  }
  if (tier === 'key_elite') {
    if (r < 0.34) return 'scholarly';
    if (r < 0.62) return 'tiger_parent';
    if (r < 0.78) return 'busy_business';
    if (r < 0.88) return 'wealthy_lax';
    if (r < 0.95) return 'single_parent';
    return 'low_income';
  }
  if (tier === 'private_super') {
    if (r < 0.32) return 'wealthy_lax';
    if (r < 0.58) return 'busy_business';
    if (r < 0.82) return 'tiger_parent';
    if (r < 0.93) return 'scholarly';
    return 'single_parent';
  }
  // public_normal
  if (r < 0.22) return 'scholarly';
  if (r < 0.42) return 'tiger_parent';
  if (r < 0.56) return 'busy_business';
  if (r < 0.7) return 'single_parent';
  if (r < 0.82) return 'low_income';
  if (r < 0.92) return 'left_behind';
  return 'wealthy_lax';
}

function getTeacherTraitMods(state: WorldState): {
  examScoreBonus: number;
  studentTrustMult: number;
  studentStressMult: number;
  voiceDrainMult: number;
} {
  let examScoreBonus = 0;
  let studentTrustMult = 1;
  let studentStressMult = 1;
  let voiceDrainMult = 1;

  for (const tid of state.player.traitIds) {
    const def = getTrait(tid);
    if (!def) continue;
    if (def.examScoreBonus) examScoreBonus += def.examScoreBonus;
    if (def.studentTrustMult) studentTrustMult *= def.studentTrustMult;
    if (def.studentStressMult) studentStressMult *= def.studentStressMult;
    if (def.voiceDrainMult) voiceDrainMult *= def.voiceDrainMult;
  }

  return {
    examScoreBonus: clamp(examScoreBonus, -10, 15),
    studentTrustMult: clamp(studentTrustMult, 0.6, 1.8),
    studentStressMult: clamp(studentStressMult, 0.6, 1.8),
    voiceDrainMult: clamp(voiceDrainMult, 0.45, 1.8),
  };
}

function getMoodletTeachingBonus(state: WorldState): number {
  let total = 0;
  for (const m of state.player.moodlets) {
    if (typeof m.teachingBonus === 'number' && Number.isFinite(m.teachingBonus)) {
      total += m.teachingBonus;
    }
  }
  return clamp(total, -0.4, 0.4);
}

export function generateCohort(state: WorldState, rng: SeededRNG): WorldState['cohort'] {
  const school = getSchoolTemplate(state.career.schoolId);
  const count = Math.max(16, Math.min(20, Math.round(school?.baseStudents ?? 18)));
  const mean = school?.studentBaselineMean ?? 62;
  const std = school?.studentBaselineStd ?? 13;
  const parentPressure = school?.parentPressure ?? 55;

  const classNum = rng.int(1, 6);
  const stagePrefix =
    state.career.stage === 'primary'
      ? '三年级'
      : state.career.stage === 'middle'
        ? '初一'
        : '高一';
  const cohortId = `cohort_${state.clock.year}_${classNum}_${rng.int(100, 999)}`;
  const cohortName = `${state.clock.year}级${stagePrefix}(${classNum})班`;

  // 4×5 座位网格
  const seatCoords: Array<{ row: number; col: number }> = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 5; c++) {
      seatCoords.push({ row: r, col: c });
    }
  }

  const usedNames = new Set<string>();
  const students: StudentEntity[] = [];

  for (let i = 0; i < count; i++) {
    const gender: 'M' | 'F' = rng.chance(0.5) ? 'M' : 'F';
    let name = '';
    for (let tries = 0; tries < 25; tries++) {
      const sur = rng.pick(STUDENT_SURNAMES);
      const giv = gender === 'M' ? rng.pick(STUDENT_GIVEN_M) : rng.pick(STUDENT_GIVEN_F);
      const candidate = `${sur}${giv}`;
      if (!usedNames.has(candidate)) {
        name = candidate;
        usedNames.add(candidate);
        break;
      }
    }
    if (!name) name = `学生${i + 1}`;

    const seat = seatCoords[i] ?? { row: Math.floor(i / 5), col: i % 5 };
    const familyType = pickFamilyType(state.career.schoolTier, rng);

    // 每位学生分配 1~2 个不重复特质
    const traitCount = rng.chance(0.55) ? 2 : 1;
    const pickedTraits: string[] = [];
    const shuffledTraits = rng.shuffle(STUDENT_TRAITS);
    for (let t = 0; t < traitCount && t < shuffledTraits.length; t++) {
      const td = shuffledTraits[t];
      if (td) pickedTraits.push(td.name);
    }

    let familyBias = 0;
    let stressBias = 0;
    if (familyType === 'scholarly') {
      familyBias = 6;
      stressBias = -4;
    } else if (familyType === 'tiger_parent') {
      familyBias = 4;
      stressBias = 15;
    } else if (familyType === 'left_behind') {
      familyBias = -5;
      stressBias = 6;
    } else if (familyType === 'low_income') {
      familyBias = -3;
      stressBias = 8;
    } else if (familyType === 'wealthy_lax') {
      familyBias = -2;
      stressBias = -6;
    } else if (familyType === 'single_parent') {
      stressBias = 7;
    }

    const baseline = Math.round(clamp(rng.gaussian(mean + familyBias, std), 24, 92));
    const frontRowBoost = seat.row === 0 ? 7 : seat.row === 1 ? 3 : seat.row === 3 ? -6 : 0;

    students.push({
      guid: `stu_${cohortId}_${i}`,
      name,
      gender,
      appearanceSeed: rng.int(1000, 999999),
      seatRow: seat.row,
      seatCol: seat.col,
      familyType,
      traits: pickedTraits,
      mastery: baseline,
      baseline,
      focus: Math.round(clamp(58 + frontRowBoost + rng.range(-12, 14), 30, 92)),
      confidence: Math.round(clamp(48 + (baseline - 55) * 0.45 + rng.range(-10, 12), 25, 92)),
      stress: Math.round(clamp(parentPressure * 0.36 + stressBias + rng.range(-8, 10), 10, 72)),
      trust: Math.round(clamp(46 + (familyType === 'scholarly' ? 6 : 0) + rng.range(-8, 12), 25, 85)),
      respect: Math.round(clamp(50 + rng.range(-8, 12), 25, 85)),
      liveState: 'listening',
      stateTimer: rng.range(2.5, 6.5),
      pendingTalk: false,
      enrolledYear: state.clock.year,
      cohortId,
      scoreHistory: [],
      notes: [`入班摸底基础：${baseline} 分`],
    });
  }

  return {
    id: cohortId,
    name: cohortName,
    gradeYear: 1,
    maxGradeYears: 3, // 小/初/高均为 3 学年周期，确保单局生涯能送走多届充满回忆的毕业生
    students,
  };
}

export function swapStudentSeats(
  state: WorldState,
  guidA: string,
  guidB: string,
  emit: EmitFn,
): void {
  if (guidA === guidB) return;
  const a = state.cohort.students.find((s) => s.guid === guidA);
  const b = state.cohort.students.find((s) => s.guid === guidB);
  if (!a || !b) return;

  const prevRowA = a.seatRow;
  const prevColA = a.seatCol;
  const prevRowB = b.seatRow;
  a.seatRow = b.seatRow;
  a.seatCol = b.seatCol;
  b.seatRow = prevRowA;
  b.seatCol = prevColA;

  // 前排专注度微调，后排略松弛减压
  const applyRowEffect = (stu: StudentEntity, oldRow: number) => {
    if (stu.seatRow < oldRow) {
      const gain = stu.seatRow === 0 ? 6 : 3;
      stu.focus = clamp(stu.focus + gain, 0, 100);
      stu.trust = clamp(stu.trust + 1, 0, 100);
    } else if (stu.seatRow > oldRow) {
      stu.focus = clamp(stu.focus - (stu.seatRow === 3 ? 4 : 2), 0, 100);
      stu.stress = clamp(stu.stress - 2, 0, 100);
    }
  };
  applyRowEffect(a, prevRowA);
  applyRowEffect(b, prevRowB);

  pushLog(state, 'student', `调整座位：【${a.name}】与【${b.name}】互换位置，前排视角更易专注。`);
  emit({ type: 'SFX', sfx: 'click' });
  emit({ type: 'TOAST', text: `已将 ${a.name} 与 ${b.name} 互换座位`, tone: 'info' });
  emit({ type: 'STATE_CHANGED', reason: 'seats_swapped' });
}

export function computeRoomRating(
  state: WorldState,
  scene: SceneId,
): {
  score: number;
  grade: 'C' | 'B' | 'A' | 'S';
  focusBonus: number;
  stressRelief: number;
  prepEfficiency: number;
  sleepQuality: number;
  openClassBonus: number;
  voiceRecovery: number;
  familyHappiness: number;
} {
  let rawScore = 0;
  let rawFocus = 0;
  let rawStress = 0;
  let rawPrep = 0;
  let rawSleep = 0;
  let rawOpen = 0;
  let rawVoice = 0;
  let rawFamily = 0;

  for (const inst of state.objects) {
    if (inst.scene !== scene) continue;
    const def = getSmartObject(inst.defId);
    if (!def) continue;
    const condMult = clamp(inst.condition / 100, 0.5, 1.0);
    rawScore += def.roomScore * condMult;
    const b = def.passiveBonuses;
    if (b) {
      rawFocus += (b.focusBonus ?? 0) * condMult;
      rawStress += (b.stressRelief ?? 0) * condMult;
      rawPrep += (b.prepEfficiency ?? 0) * condMult;
      rawSleep += (b.sleepQuality ?? 0) * condMult;
      rawOpen += (b.openClassBonus ?? 0) * condMult;
      rawVoice += (b.voiceRecovery ?? 0) * condMult;
      rawFamily += (b.familyHappiness ?? 0) * condMult;
    }
  }

  // 家居档次额外加成
  if (scene === 'home') {
    const tierScore =
      state.player.housing === 'study_3br'
        ? 34
        : state.player.housing === 'mortgage_2br'
          ? 20
          : state.player.housing === 'rental_1br'
            ? 8
            : 0;
    rawScore += tierScore;
    rawSleep += tierScore * 0.4;
    rawPrep += tierScore * 0.45;
    rawFamily += tierScore * 0.5;
  }

  const score = Math.round(clamp(rawScore, 0, 120));
  const grade: 'C' | 'B' | 'A' | 'S' =
    score >= 85 ? 'S' : score >= 58 ? 'A' : score >= 32 ? 'B' : 'C';

  state.stats.roomRatings[scene] = score;

  // prepEfficiency / voiceRecovery 归一化到适合 ScheduleSystem 乘法/加法公式的区间
  return {
    score,
    grade,
    focusBonus: Number(clamp(rawFocus * 0.45, 0, 18).toFixed(1)),
    stressRelief: Number(clamp(rawStress * 0.4, 0, 14).toFixed(1)),
    prepEfficiency: Number(clamp(rawPrep * 0.02, 0, 1.0).toFixed(2)),
    sleepQuality: Number(clamp(rawSleep * 0.02, 0, 1.0).toFixed(2)),
    openClassBonus: Number(clamp(rawOpen * 0.5, 0, 18).toFixed(1)),
    voiceRecovery: Number(clamp(rawVoice * 0.04, 0, 1.5).toFixed(2)),
    familyHappiness: Number(clamp(rawFamily * 0.4, 0, 16).toFixed(1)),
  };
}

export function applyScheduleToClass(
  state: WorldState,
  rng: SeededRNG,
  emit: EmitFn,
): void {
  const room = computeRoomRating(state, 'classroom');
  const teacherMods = getTeacherTraitMods(state);
  const moodletBonus = getMoodletTeachingBonus(state);
  const skillFactor =
    1 +
    clamp(state.player.skills.pedagogy, 0, 1000) / 1400 +
    clamp(state.player.skills.subject, 0, 1000) / 1800;

  let masteryDelta = 0;
  let focusDelta = 0;
  let confidenceDelta = 0;
  let stressDelta = 0;
  let trustDelta = 0;
  let voiceCost = 4;

  // 教学姿态核心权衡
  switch (state.schedule.stance) {
    case 'inspire':
      masteryDelta = 2.6;
      focusDelta = 4.5;
      confidenceDelta = 3.8;
      stressDelta = 1.0;
      trustDelta = 3.0;
      voiceCost = 5;
      break;
    case 'foundation':
      masteryDelta = 3.4;
      focusDelta = 2.0;
      confidenceDelta = 1.8;
      stressDelta = 3.5;
      trustDelta = 0.8;
      voiceCost = 6;
      break;
    case 'drill':
      masteryDelta = 5.4;
      focusDelta = -1.2;
      confidenceDelta = -1.8;
      stressDelta = 11.5; // 过度题海刷分迅速推高焦虑
      trustDelta = -2.2;
      voiceCost = 7;
      break;
    case 'gentle':
      masteryDelta = 1.6;
      focusDelta = 1.8;
      confidenceDelta = 4.2;
      stressDelta = -7.5;
      trustDelta = 4.4;
      voiceCost = 3;
      break;
  }

  // 作业量叠加（防止盲目堆题量）
  switch (state.schedule.homework) {
    case 'light':
      masteryDelta += 0.2;
      stressDelta -= 4.0;
      trustDelta += 1.6;
      break;
    case 'moderate':
      masteryDelta += 1.6;
      stressDelta += 2.2;
      break;
    case 'heavy':
      masteryDelta += 3.0;
      stressDelta += 9.5;
      confidenceDelta -= 1.2;
      trustDelta -= 1.8;
      break;
  }

  // 政策修正（双减 / 校长作息）
  const drillPenalty = state.career.policyModifiers.drillPenalty;
  if (state.schedule.stance === 'drill' && drillPenalty > 0) {
    stressDelta += drillPenalty * 14;
    masteryDelta -= drillPenalty * 4;
  } else if (drillPenalty < 0) {
    stressDelta += drillPenalty * 10;
  }

  const effectiveMult = clamp(skillFactor * (1 + moodletBonus), 0.55, 2.2);
  let highStressCount = 0;

  for (const s of state.cohort.students) {
    let localMastery = masteryDelta * effectiveMult;
    let localFocus = focusDelta + room.focusBonus * 0.25 + (s.seatRow === 0 ? 1.5 : 0);
    let localConf = confidenceDelta;
    let localStress = (stressDelta - room.stressRelief * 0.25) * teacherMods.studentStressMult;
    let localTrust = trustDelta * teacherMods.studentTrustMult;

    if (s.traits.includes('默默卷王') || s.traits.includes('好胜尖子生')) {
      localMastery += 0.8;
      localStress += 2.0;
    }
    if (s.traits.includes('厚积薄发') && state.cohort.gradeYear >= 2) {
      localMastery += 1.4;
    }
    if (s.traits.includes('玻璃心') && state.schedule.stance === 'drill') {
      localStress += 4.0;
      localConf -= 1.8;
    }
    if (s.traits.includes('沉迷手游') && state.schedule.homework === 'light') {
      localFocus -= 2.2;
    }
    if (s.familyType === 'tiger_parent' && state.schedule.homework === 'heavy') {
      localStress += 2.5;
    }

    // 压力 > 75 明显削弱吸收率（真实防刷题机制）
    if (s.stress > 75) {
      localMastery *= 0.45;
      localConf -= 2.2;
    }

    s.mastery = clamp(s.mastery + localMastery + rng.range(-0.6, 1.0), 5, 100);
    s.focus = clamp(s.focus + localFocus + rng.range(-2, 2), 10, 100);
    s.confidence = clamp(s.confidence + localConf + rng.range(-1.5, 1.5), 10, 100);
    s.stress = clamp(s.stress + localStress + rng.range(-1.5, 2.0), 5, 100);
    s.trust = clamp(s.trust + localTrust + rng.range(-0.8, 1.2), 5, 100);
    s.respect = clamp(
      s.respect + (state.schedule.stance === 'foundation' || state.schedule.stance === 'inspire' ? 0.8 : 0.2),
      10,
      100,
    );

    if (s.stress >= 75) highStressCount += 1;
  }

  state.player.motives.health = clamp(
    state.player.motives.health - voiceCost * teacherMods.voiceDrainMult,
    0,
    100,
  );

  if (highStressCount >= Math.ceil(state.cohort.students.length * 0.4)) {
    pushLog(
      state,
      'student',
      `预警：全班有 ${highStressCount} 名学生压力突破 75，题海或重作业可能引发考场失常！`,
    );
    emit({
      type: 'TOAST',
      text: `注意！${highStressCount} 名学生压力偏高，建议适度减负`,
      tone: 'warning',
    });
  }
}

export function tickLiveClass(
  state: WorldState,
  dtSec: number,
  rng: SeededRNG,
  emit: EmitFn,
): void {
  const safeDt = clamp(dtSec, 0, 0.5);
  if (safeDt <= 0) return;

  // 冷却倒计时始终更新
  const cds = state.liveClass.activeSkillCooldowns;
  const skillKeys: ClassroomSkillId[] = [
    'patrol',
    'cold_call',
    'chalk_explain',
    'fun_expand',
    'schedule_talk',
  ];
  for (const k of skillKeys) {
    if (cds[k] > 0) {
      cds[k] = Math.max(0, cds[k] - safeDt);
    }
  }

  const students = state.cohort.students;
  if (students.length === 0) return;

  const isLecture =
    state.liveClass.active &&
    (state.liveClass.phaseLabel === 'morning_read' || state.liveClass.phaseLabel === 'lecture');
  const roomBonus = (state.stats.roomRatings.classroom ?? 0) * 0.08;

  let sumFocus = 0;
  let sumComp = 0;
  let sumDisc = 0;

  for (const s of students) {
    s.stateTimer -= safeDt;
    if (s.stateTimer <= 0) {
      s.stateTimer = rng.range(3.2, 6.8);
      if (isLecture) {
        const distractBias = clamp((68 - s.focus + (s.seatRow === 3 ? 8 : 0)) / 100, 0.08, 0.62);
        const anxietyBias = clamp((s.stress - 66) / 60, 0, 0.42);
        // 压低常驻 inspired 比例（<=15%），把视觉焦点留给需要点击干预的异常学生
        const inspireBias = clamp((s.focus + s.confidence - 130) / 220 + roomBonus / 220, 0.04, 0.15);
        const roll = rng.next();

        let nextState: StudentLiveState = 'listening';
        if (roll < anxietyBias) {
          nextState = 'anxious';
        } else if (roll < anxietyBias + distractBias * 0.35) {
          nextState = s.traits.includes('午后睡神') ? 'sleepy' : rng.chance(0.55) ? 'sleepy' : 'chatting';
        } else if (roll < anxietyBias + distractBias * 0.65) {
          nextState =
            s.traits.includes('沉迷手游') || (state.career.stage !== 'primary' && rng.chance(0.45))
              ? 'phone'
              : 'chatting';
        } else if (roll < anxietyBias + distractBias * 0.92) {
          nextState = 'confused';
        } else if (roll < anxietyBias + distractBias * 0.92 + inspireBias) {
          nextState = 'inspired';
        } else {
          nextState = 'listening';
        }

        const changed = nextState !== s.liveState;
        s.liveState = nextState;

        if (changed && rng.chance(0.28)) {
          const pos = getSeatTile(s.seatRow, s.seatCol);
          if (nextState === 'inspired') {
            emit({ type: 'PARTICLE', scene: 'classroom', kind: 'bulb', tileX: pos.x, tileY: pos.y });
          } else if (nextState === 'sleepy') {
            emit({ type: 'PARTICLE', scene: 'classroom', kind: 'zzz', tileX: pos.x, tileY: pos.y });
          }
        }
      } else {
        // 非授课时段（课间/晚间/结算）保持安静 listening，杜绝满屏亮灯泡
        s.liveState = 'listening';
      }
    }

    // 轻量实时吸收与波动
    if (isLecture) {
      if (s.liveState === 'inspired') {
        s.mastery = clamp(s.mastery + safeDt * 0.25, 0, 100);
        s.focus = clamp(s.focus + safeDt * 0.2, 0, 100);
      } else if (s.liveState === 'listening') {
        s.mastery = clamp(s.mastery + safeDt * 0.14, 0, 100);
      } else if (s.liveState === 'sleepy' || s.liveState === 'phone' || s.liveState === 'chatting') {
        s.focus = clamp(s.focus - safeDt * 0.22, 10, 100);
      }
    }

    sumFocus += s.focus;
    const compContrib =
      s.liveState === 'inspired'
        ? 95
        : s.liveState === 'listening'
          ? 78
          : s.liveState === 'confused'
            ? 42
            : s.liveState === 'anxious'
              ? 48
              : 28;
    sumComp += compContrib;
    const discContrib =
      s.liveState === 'chatting' || s.liveState === 'phone'
        ? 35
        : s.liveState === 'sleepy'
          ? 60
          : 92;
    sumDisc += discContrib;
  }

  const n = students.length;
  state.liveClass.avgFocus = Math.round(clamp(sumFocus / n, 0, 100));
  state.liveClass.comprehension = Math.round(clamp(sumComp / n, 0, 100));
  state.liveClass.discipline = Math.round(clamp(sumDisc / n, 0, 100));
}

export function useClassroomSkill(
  state: WorldState,
  skillId: ClassroomSkillId,
  targetStudentGuid: string | undefined,
  rng: SeededRNG,
  emit: EmitFn,
): boolean {
  const def = getClassroomSkill(skillId);
  const cd = state.liveClass.activeSkillCooldowns[skillId];
  if (cd > 0) {
    emit({ type: 'TOAST', text: `${def?.label ?? skillId}冷却中（${Math.ceil(cd)}秒）`, tone: 'info' });
    return false;
  }

  const energyCost = def?.energyCost ?? 5;
  const healthCost = def?.healthCost ?? 1;
  const teacherMods = getTeacherTraitMods(state);

  if (state.player.motives.energy < energyCost) {
    emit({ type: 'TOAST', text: '精力不足，无法施展此课堂动作。', tone: 'warning' });
    return false;
  }

  state.player.motives.energy = clamp(state.player.motives.energy - energyCost, 0, 100);
  state.player.motives.health = clamp(
    state.player.motives.health - healthCost * teacherMods.voiceDrainMult,
    0,
    100,
  );
  state.liveClass.activeSkillCooldowns[skillId] = def?.cooldownSec ?? 6;
  state.liveClass.interventionsCount += 1;

  const students = state.cohort.students;
  const target =
    (targetStudentGuid ? students.find((s) => s.guid === targetStudentGuid) : undefined) ??
    students.find((s) => s.liveState !== 'listening' && s.liveState !== 'inspired') ??
    students[0];

  switch (skillId) {
    case 'patrol': {
      let recovered = 0;
      for (const s of students) {
        if (s.liveState === 'chatting' || s.liveState === 'phone' || s.liveState === 'sleepy') {
          s.liveState = 'listening';
          s.stateTimer = rng.range(4, 7);
          s.focus = clamp(s.focus + 10, 0, 100);
          s.respect = clamp(s.respect + 2, 0, 100);
          recovered += 1;
        } else {
          s.focus = clamp(s.focus + 3, 0, 100);
        }
      }
      state.player.skills.classMgmt = clamp(state.player.skills.classMgmt + 3, 0, 1000);
      emit({
        type: 'FLOATING_TEXT',
        scene: 'classroom',
        tileX: 5,
        tileY: 4,
        text: recovered > 0 ? `巡堂收心 ×${recovered}` : '纪律稳固',
        color: '#2E7D32',
      });
      pushLiveLog(state, recovered > 0 ? `巡堂走动：唤醒 ${recovered} 名分心学生，纪律回升` : '巡堂走动：全班专注稳固，纪律小幅提升');
      emit({ type: 'SFX', sfx: 'click' });
      break;
    }
    case 'cold_call': {
      if (target) {
        target.liveState = 'listening';
        target.stateTimer = 7;
        target.focus = clamp(target.focus + 16, 0, 100);
        target.mastery = clamp(target.mastery + 2.2, 0, 100);
        target.respect = clamp(target.respect + 3, 0, 100);
        const pos = getSeatTile(target.seatRow, target.seatCol);
        emit({ type: 'PARTICLE', scene: 'classroom', kind: 'spark', tileX: pos.x, tileY: pos.y });
        emit({
          type: 'FLOATING_TEXT',
          scene: 'classroom',
          tileX: pos.x,
          tileY: pos.y,
          text: `${target.name} 专注+16`,
          color: '#1E4D3B',
        });
        pushLiveLog(state, `精准提问：${target.name} 专注+16、掌握+2.2`);
      }
      state.player.skills.pedagogy = clamp(state.player.skills.pedagogy + 3, 0, 1000);
      emit({ type: 'SFX', sfx: 'click' });
      break;
    }
    case 'chalk_explain': {
      for (const s of students) {
        if (s.liveState === 'confused') s.liveState = 'inspired';
        else if (s.liveState === 'sleepy') s.liveState = 'listening';
        s.mastery = clamp(s.mastery + 1.4, 0, 100);
        s.focus = clamp(s.focus + 4, 0, 100);
      }
      state.player.skills.subject = clamp(state.player.skills.subject + 3, 0, 1000);
      emit({ type: 'PARTICLE', scene: 'classroom', kind: 'chalk', tileX: 5, tileY: 1 });
      emit({
        type: 'FLOATING_TEXT',
        scene: 'classroom',
        tileX: 5,
        tileY: 1,
        text: '板书拆解 全班听懂↑',
        color: '#F5C451',
      });
      pushLiveLog(state, '板书拆解：化解难点卡壳，全班掌握+1.4');
      emit({ type: 'SFX', sfx: 'chalk' });
      break;
    }
    case 'fun_expand': {
      let sparked = 0;
      for (const s of students) {
        if (rng.chance(0.45) || s.liveState === 'sleepy') {
          s.liveState = 'inspired';
          s.stateTimer = 7.5;
          sparked += 1;
        }
        s.stress = clamp(s.stress - 5, 0, 100);
        s.confidence = clamp(s.confidence + 3, 0, 100);
        s.trust = clamp(s.trust + 2, 0, 100);
      }
      state.player.skills.pedagogy = clamp(state.player.skills.pedagogy + 4, 0, 1000);
      state.player.motives.mood = clamp(state.player.motives.mood + 3, 0, 100);
      emit({ type: 'PARTICLE', scene: 'classroom', kind: 'bulb', tileX: 5, tileY: 3 });
      emit({
        type: 'FLOATING_TEXT',
        scene: 'classroom',
        tileX: 5,
        tileY: 3,
        text: `趣味拓展 顿悟×${sparked}`,
        color: '#D97706',
      });
      pushLiveLog(state, `趣味拓展：点亮 ${sparked} 名学生灵感，全班压力-5`);
      emit({ type: 'SFX', sfx: 'fanfare' });
      break;
    }
    case 'schedule_talk': {
      const talkTarget =
        (targetStudentGuid ? students.find((s) => s.guid === targetStudentGuid) : undefined) ??
        students.slice().sort((a, b) => b.stress - a.stress)[0];
      if (talkTarget) {
        talkTarget.pendingTalk = true;
        talkTarget.trust = clamp(talkTarget.trust + 8, 0, 100);
        talkTarget.stress = clamp(talkTarget.stress - 9, 0, 100);
        talkTarget.confidence = clamp(talkTarget.confidence + 6, 0, 100);
        if (talkTarget.liveState === 'anxious' || talkTarget.liveState === 'confused') {
          talkTarget.liveState = 'listening';
        }
        const pos = getSeatTile(talkTarget.seatRow, talkTarget.seatCol);
        emit({ type: 'PARTICLE', scene: 'classroom', kind: 'heart', tileX: pos.x, tileY: pos.y });
        emit({
          type: 'FLOATING_TEXT',
          scene: 'classroom',
          tileX: pos.x,
          tileY: pos.y,
          text: `约谈 ${talkTarget.name} 压力-9`,
          color: '#D64545',
        });
        pushLiveLog(state, `课间约谈：轻声鼓励 ${talkTarget.name}（压力-9、信任+8）`);
      }
      state.player.skills.communication = clamp(state.player.skills.communication + 4, 0, 1000);
      emit({ type: 'SFX', sfx: 'click' });
      break;
    }
  }

  emit({ type: 'STATE_CHANGED', reason: 'classroom_skill_used' });
  return true;
}

export function interveneStudent(
  state: WorldState,
  studentGuid: string,
  action: 'wake' | 'coach' | 'calm',
  rng: SeededRNG,
  emit: EmitFn,
): boolean {
  const s = state.cohort.students.find((x) => x.guid === studentGuid);
  if (!s) return false;

  const energyCost = action === 'coach' ? 3 : 2;
  if (state.player.motives.energy < energyCost) {
    emit({ type: 'TOAST', text: '精力不足，暂无法发起课堂个别干预。', tone: 'warning' });
    return false;
  }

  state.player.motives.energy = clamp(state.player.motives.energy - energyCost, 0, 100);
  state.liveClass.interventionsCount += 1;
  const pos = getSeatTile(s.seatRow, s.seatCol);

  if (action === 'wake') {
    s.liveState = 'listening';
    s.stateTimer = rng.range(6, 9);
    s.focus = clamp(s.focus + 14, 0, 100);
    s.respect = clamp(s.respect + 3, 0, 100);
    state.player.skills.classMgmt = clamp(state.player.skills.classMgmt + 1, 0, 1000);
    emit({ type: 'PARTICLE', scene: 'classroom', kind: 'spark', tileX: pos.x, tileY: pos.y });
    emit({
      type: 'FLOATING_TEXT',
      scene: 'classroom',
      tileX: pos.x,
      tileY: pos.y,
      text: `${s.name} 专注+14`,
      color: '#15803D',
    });
    pushLiveLog(state, `唤醒提问：${s.name} 恢复专注（专注+14、尊敬+3）`);
  } else if (action === 'coach') {
    s.liveState = 'inspired';
    s.stateTimer = rng.range(6, 9);
    s.mastery = clamp(s.mastery + 1.8, 0, 100);
    s.focus = clamp(s.focus + 10, 0, 100);
    state.player.skills.pedagogy = clamp(state.player.skills.pedagogy + 1, 0, 1000);
    emit({ type: 'PARTICLE', scene: 'classroom', kind: 'bulb', tileX: pos.x, tileY: pos.y });
    emit({
      type: 'FLOATING_TEXT',
      scene: 'classroom',
      tileX: pos.x,
      tileY: pos.y,
      text: `${s.name} 听懂+1.8`,
      color: '#15803D',
    });
    pushLiveLog(state, `单独点拨：${s.name} 豁然开朗（掌握+1.8、专注+10）`);
  } else {
    s.liveState = 'listening';
    s.stateTimer = rng.range(6, 9);
    s.stress = clamp(s.stress - 10, 0, 100);
    s.trust = clamp(s.trust + 8, 0, 100);
    s.confidence = clamp(s.confidence + 6, 0, 100);
    state.player.skills.communication = clamp(state.player.skills.communication + 1, 0, 1000);
    emit({ type: 'PARTICLE', scene: 'classroom', kind: 'heart', tileX: pos.x, tileY: pos.y });
    emit({
      type: 'FLOATING_TEXT',
      scene: 'classroom',
      tileX: pos.x,
      tileY: pos.y,
      text: `${s.name} 压力-10`,
      color: '#15803D',
    });
    pushLiveLog(state, `轻声安抚：${s.name} 放松不少（压力-10、信任+8）`);
  }

  emit({ type: 'SFX', sfx: 'click' });
  emit({ type: 'STATE_CHANGED', reason: 'student_intervened' });
  return true;
}

export function clickStudent(
  state: WorldState,
  studentGuid: string,
  rng: SeededRNG,
  emit: EmitFn,
): void {
  const s = state.cohort.students.find((x) => x.guid === studentGuid);
  if (!s) return;

  const pos = getSeatTile(s.seatRow, s.seatCol);
  if (
    s.liveState === 'sleepy' ||
    s.liveState === 'chatting' ||
    s.liveState === 'phone' ||
    s.liveState === 'confused' ||
    s.liveState === 'anxious'
  ) {
    const prevState = s.liveState;
    const inspire = prevState === 'confused' || rng.chance(0.45);
    s.liveState = inspire ? 'inspired' : 'listening';
    s.stateTimer = rng.range(5, 8);
    s.focus = clamp(s.focus + 10, 0, 100);
    s.trust = clamp(s.trust + 4, 0, 100);
    s.stress = clamp(s.stress - 3, 0, 100);
    s.mastery = clamp(s.mastery + 0.8, 0, 100);
    state.player.skills.communication = clamp(state.player.skills.communication + 1, 0, 1000);
    state.liveClass.interventionsCount += 1;
    emit({
      type: 'PARTICLE',
      scene: 'classroom',
      kind: inspire ? 'bulb' : 'heart',
      tileX: pos.x,
      tileY: pos.y,
    });
    const textLabel =
      prevState === 'confused'
        ? `${s.name} 听懂+0.8`
        : prevState === 'anxious'
          ? `${s.name} 压力-3`
          : `${s.name} 专注+10`;
    emit({
      type: 'FLOATING_TEXT',
      scene: 'classroom',
      tileX: pos.x,
      tileY: pos.y,
      text: textLabel,
      color: '#15803D',
    });
    pushLiveLog(state, `课堂互动：轻点安抚 ${s.name}（${textLabel.replace(`${s.name} `, '')}）`);
  } else {
    // 简短防连刷保护：刚被鼓励过且仍专注的学生不重复叠加属性
    if (s.stateTimer > 11) {
      emit({ type: 'SFX', sfx: 'click' });
      return;
    }
    s.stateTimer = 14;
    s.trust = clamp(s.trust + 2, 0, 100);
    s.confidence = clamp(s.confidence + 2, 0, 100);
    emit({ type: 'PARTICLE', scene: 'classroom', kind: 'heart', tileX: pos.x, tileY: pos.y });
    emit({
      type: 'FLOATING_TEXT',
      scene: 'classroom',
      tileX: pos.x,
      tileY: pos.y,
      text: `点赞鼓励 +2`,
      color: '#15803D',
    });
    pushLiveLog(state, `点赞鼓励：${s.name} 自信+2、信任+2`);
  }

  emit({ type: 'SFX', sfx: 'click' });
  emit({ type: 'STATE_CHANGED', reason: 'student_clicked' });
}

export function conductExam(
  state: WorldState,
  isFinal: boolean,
  isGraduation: boolean,
  rng: SeededRNG,
  emit: EmitFn,
): ExamReport {
  const students = state.cohort.students;
  const teacherMods = getTeacherTraitMods(state);
  const room = computeRoomRating(state, 'classroom');
  const classAura = clamp(
    room.focusBonus * 0.28 + state.player.skills.pedagogy * 0.008 + teacherMods.examScoreBonus * 0.35,
    0,
    12,
  );

  let prevSum = 0;
  let prevCount = 0;
  let scoreSum = 0;
  let passCount = 0;
  let excCount = 0;
  let deltaSum = 0;

  const scored: Array<{ student: StudentEntity; score: number; delta: number }> = [];

  for (const s of students) {
    if (s.lastScore !== undefined) {
      prevSum += s.lastScore;
      prevCount += 1;
    } else {
      prevSum += s.baseline;
      prevCount += 1;
    }

    // 严格遵守 GDD 成绩公式
    const raw =
      s.mastery * 0.72 +
      s.confidence * 0.14 -
      Math.max(0, s.stress - 70) * 0.45 +
      classAura +
      rng.gaussian(0, 4);
    const score = Math.round(clamp(raw, 0, 100));
    const delta = Math.round(score - s.baseline);

    s.lastScore = score;
    s.scoreHistory.push(score);
    if (s.scoreHistory.length > 12) s.scoreHistory.shift();

    scoreSum += score;
    deltaSum += delta;
    if (score >= 60) passCount += 1;
    if (score >= 85) excCount += 1;
    scored.push({ student: s, score, delta });
  }

  const n = Math.max(1, students.length);
  const classAverage = Number((scoreSum / n).toFixed(1));
  const prevAverage = Number((prevSum / Math.max(1, prevCount)).toFixed(1));
  const passRate = Math.round((passCount / n) * 100);
  const excellentRate = Math.round((excCount / n) * 100);
  const valueAddedScore = Number((deltaSum / n).toFixed(1));

  const schoolRankLabel =
    classAverage >= 84 || valueAddedScore >= 14
      ? '年级前列（第1梯队）'
      : classAverage >= 72 || valueAddedScore >= 8
        ? '中上稳健（第2梯队）'
        : classAverage >= 60
          ? '居中达标（第3梯队）'
          : '亟待补弱（预警梯队）';

  const topStudents = scored
    .slice()
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => ({ name: x.student.name, score: x.score, delta: x.delta }));

  const improvedStars = scored
    .slice()
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 3)
    .map((x) => ({
      name: x.student.name,
      baseline: Math.round(x.student.baseline),
      score: x.score,
      delta: x.delta,
    }));

  const warningStudents = scored
    .filter((x) => x.score < 60 || x.student.stress >= 76)
    .sort((a, b) => a.score - b.score)
    .slice(0, 4)
    .map((x) => ({
      name: x.student.name,
      score: x.score,
      stress: Math.round(x.student.stress),
      reason:
        x.student.stress >= 76 && x.score < 65
          ? '高压焦虑引发考场失常'
          : x.student.stress >= 76
            ? '成绩尚可但心理弦绷得太紧'
            : '基础薄弱需要分层辅导',
    }));

  // 综合表现奖励与考核系数更新（兼具绝对分与增值评价，控制全生涯声望曲线稳健合理）
  const perfBonus = (classAverage - 62) * 0.6 + valueAddedScore * 1.4;
  const bonusMoney = Math.max(0, Math.round((isFinal ? 1200 : 600) + Math.max(0, perfBonus * 85)));
  const reputationDelta = Math.round(
    clamp(1 + valueAddedScore * 0.22 + (excellentRate >= 40 ? 3 : 0) + (isGraduation ? 6 : 0), -4, 14),
  );

  state.player.money = clamp(state.player.money + bonusMoney, -200000, 99999999);
  state.player.reputation = clamp(state.player.reputation + reputationDelta, 0, 99999);
  state.career.lastEvalMult = Number(
    clamp(0.85 + Math.max(0, classAverage - 50) * 0.008 + Math.max(0, valueAddedScore) * 0.012, 0.78, 1.45).toFixed(2),
  );

  let graduationDestinations: ExamReport['graduationDestinations'];
  if (isGraduation) {
    // 仅预览填充升学去向，不在此处写入 state.alumni；实际毕业入档由 DISMISS_EXAM_REPORT 调用 graduateCohort 执行，避免重复毕业
    const destPool = GRADUATION_DESTINATIONS[state.career.stage];
    graduationDestinations = scored.map(({ student, score }) => {
      const bucket =
        score >= 86
          ? destPool.elite
          : score >= 74
            ? destPool.high
            : score >= 60
              ? destPool.mid
              : destPool.base;
      return {
        name: student.name,
        destination: rng.pick(bucket),
        score,
        familyType: student.familyType,
      };
    });
  }

  const termLabel = state.clock.termIndex <= 4 ? '上学期' : '下学期';
  const title = isGraduation
    ? `${state.clock.year}届 ${state.cohort.name} 毕业大考`
    : `${state.clock.year}学年${termLabel} ${isFinal ? '期末大考' : '阶段联考'}`;

  const comment =
    valueAddedScore >= 12
      ? '惊艳的增值评价！哪怕起点参差，你仍托起了整班孩子的向上弧线。'
      : warningStudents.some((w) => w.stress >= 76)
        ? '班内部分学生压力过高拖累发挥，建议下周期适度放缓节奏、加强谈心。'
        : classAverage >= 76
          ? '稳扎稳打、及格与优秀率双佳，教研组长在会上点名表扬。'
          : '基础盘仍在爬坡，不妨结合座次调整与分层辅导稳步提质。';

  const report: ExamReport = {
    id: `exam_${state.clock.year}_${state.clock.termIndex}_${rng.int(100, 999)}`,
    title,
    year: state.clock.year,
    termIndex: state.clock.termIndex,
    isGraduation,
    classAverage,
    prevAverage,
    passRate,
    excellentRate,
    valueAddedScore,
    schoolRankLabel,
    topStudents,
    warningStudents,
    improvedStars,
    graduationDestinations,
    reputationDelta,
    bonusMoney,
    comment,
  };

  state.pendingExamReport = report;
  pushLog(
    state,
    isGraduation ? 'milestone' : 'student',
    `${title}：均分 ${classAverage}（增值 ${valueAddedScore >= 0 ? '+' : ''}${valueAddedScore}），奖金 ¥${bonusMoney}。`,
    isGraduation || valueAddedScore >= 12,
  );
  emit({ type: 'EXAM_READY', report });
  emit({ type: 'SFX', sfx: isGraduation ? 'graduate' : 'fanfare' });
  emit({ type: 'STATE_CHANGED', reason: 'exam_conducted' });
  return report;
}
