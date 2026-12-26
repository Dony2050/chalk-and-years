import { ALUMNI_CAREER_UPDATES, GRADUATION_DESTINATIONS } from '../../data';
import type { EmitFn } from '../core/EventBus';
import type { SeededRNG } from '../core/SeededRNG';
import type { StudentFamilyType, WeChatThread, WorldState } from '../types';

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function pushLog(
  state: WorldState,
  category: 'student' | 'milestone' | 'life',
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

function pushAlumniWeChat(
  state: WorldState,
  senderName: string,
  senderRole: string,
  title: string,
  text: string,
  emit: EmitFn,
): void {
  const thread: WeChatThread = {
    guid: `wc_alumni_${state.clock.year}_${state.clock.totalCycles}_${state.wechatThreads.length}`,
    scriptId: 'dynamic_alumni_note',
    channel: 'alumni_dm',
    senderName,
    senderRole,
    title,
    messages: [
      {
        sender: senderName,
        text,
        timeLabel: `${state.clock.year}年`,
      },
    ],
    resolved: true,
    unread: true,
    cycleCreated: state.clock.totalCycles,
    yearCreated: state.clock.year,
  };
  state.wechatThreads.unshift(thread);
  if (state.wechatThreads.length > 48) {
    state.wechatThreads.pop();
  }
  state.unreadWeChatCount = state.wechatThreads.filter((t) => t.unread).length;
  emit({ type: 'WECHAT_RECEIVED', threadGuid: thread.guid, channel: 'alumni_dm' });
}

export function graduateCohort(
  state: WorldState,
  rng: SeededRNG,
  emit: EmitFn,
): Array<{ name: string; destination: string; score: number; familyType: StudentFamilyType }> {
  const stage = state.career.stage;
  const destPool = GRADUATION_DESTINATIONS[stage];
  const results: Array<{ name: string; destination: string; score: number; familyType: StudentFamilyType }> = [];

  let eliteCount = 0;
  let scoreSum = 0;
  let deltaSum = 0;

  for (const stu of state.cohort.students) {
    const finalScore = Math.round(clamp(stu.lastScore ?? stu.mastery, 0, 100));
    scoreSum += finalScore;
    deltaSum += finalScore - stu.baseline;

    const bucket =
      finalScore >= 86
        ? destPool.elite
        : finalScore >= 74
          ? destPool.high
          : finalScore >= 60
            ? destPool.mid
            : destPool.base;
    const destination = rng.pick(bucket);

    if (finalScore >= 85) {
      eliteCount += 1;
    }
    const gratitude = Math.round(
      clamp(
        45 + stu.trust * 0.48 + (finalScore > stu.baseline ? (finalScore - stu.baseline) * 0.9 : 0),
        35,
        100,
      ),
    );

    const graduatedRecord = {
      ...stu,
      graduated: {
        year: state.clock.year,
        stage,
        destination,
        revisitedCount: 0,
        bestScore: finalScore,
        baselineScore: Math.round(stu.baseline),
        gratitude,
      },
    };
    state.alumni.push(graduatedRecord);
    results.push({
      name: stu.name,
      destination,
      score: finalScore,
      familyType: stu.familyType,
    });
  }

  // 限制本地存储桃李档案上限，但统计总数完整累计
  if (state.alumni.length > 260) {
    state.alumni.splice(0, state.alumni.length - 260);
  }

  const n = Math.max(1, results.length);
  const avgScore = scoreSum / n;
  const avgDelta = deltaSum / n;

  state.stats.totalStudentsTaught = Math.max(state.stats.totalStudentsTaught, state.alumni.length);
  state.stats.eliteAdmits += eliteCount;
  if (state.career.schoolTier === 'rural') {
    state.stats.ruralStudentsHelped += results.length;
  }

  let repBonus = 6 + Math.min(10, Math.round(eliteCount * 0.6));
  if (avgScore >= 80 || avgDelta >= 15) {
    state.career.awards += 1;
    repBonus += 8;
  }
  state.player.reputation = clamp(state.player.reputation + repBonus, 0, 99999);
  state.player.motives.mood = clamp(state.player.motives.mood + 18, 0, 100);
  state.player.motives.stress = clamp(state.player.motives.stress - 14, 0, 100);

  state.timeline.push({
    year: state.clock.year,
    age: state.player.age,
    title: `送走${state.cohort.name}`,
    detail: `共毕业 ${results.length} 名学生，重点/优异去向 ${eliteCount} 人，均分 ${avgScore.toFixed(1)}。`,
    icon: '🎓',
  });
  pushLog(
    state,
    'milestone',
    `毕业典礼合唱响起：送走【${state.cohort.name}】${results.length}名学子，收录进《桃李录》（声望 +${repBonus}）！`,
    true,
  );
  emit({ type: 'SFX', sfx: 'graduate' });
  emit({
    type: 'TOAST',
    text: `${state.cohort.name} 圆满毕业！重点/优秀去向 ${eliteCount} 人`,
    tone: 'success',
  });
  return results;
}

export function tickAlumniYearly(
  state: WorldState,
  rng: SeededRNG,
  emit: EmitFn,
): void {
  if (state.alumni.length === 0) return;

  const eligibleUpdates = state.alumni.filter(
    (s) => s.graduated && state.clock.year - s.graduated.year >= 3 && !s.graduated.careerUpdate,
  );

  if (eligibleUpdates.length > 0) {
    const picks = rng.shuffle(eligibleUpdates).slice(0, Math.min(3, eligibleUpdates.length));
    for (const s of picks) {
      if (!s.graduated) continue;
      if (rng.chance(0.55)) {
        const update = rng.pick(ALUMNI_CAREER_UPDATES);
        s.graduated.careerUpdate = update;
      }
    }
  }

  // 跨时空温情回访
  const matureAlumni = state.alumni.filter(
    (s) => s.graduated && state.clock.year - s.graduated.year >= 4 && s.graduated.careerUpdate,
  );
  if (matureAlumni.length > 0 && rng.chance(0.32)) {
    const visitor = rng.pick(matureAlumni);
    if (visitor.graduated) {
      visitor.graduated.revisitedCount += 1;
      visitor.graduated.gratitude = clamp(visitor.graduated.gratitude + 6, 0, 100);
      const yrs = state.clock.year - visitor.graduated.year;
      pushLog(
        state,
        'life',
        `${yrs}年前毕业的【${visitor.name}】回校看望你：${visitor.graduated.careerUpdate}`,
        true,
      );
      pushAlumniWeChat(
        state,
        visitor.name,
        `${visitor.graduated.year}届毕业生`,
        '老学生回访报喜',
        `老师您好呀，转眼毕业 ${yrs} 年了！我现在${visitor.graduated.careerUpdate} 有空我想带束花回校门外看看您！`,
        emit,
      );
      state.player.motives.mood = clamp(state.player.motives.mood + 10, 0, 100);
      state.player.reputation = clamp(state.player.reputation + 3, 0, 99999);
    }
  }
}

export function triggerTeachersDayPostcards(
  state: WorldState,
  rng: SeededRNG,
  emit: EmitFn,
): void {
  if (state.alumni.length === 0) return;

  const sorted = state.alumni
    .filter((s) => Boolean(s.graduated))
    .slice()
    .sort((a, b) => (b.graduated?.gratitude ?? 0) - (a.graduated?.gratitude ?? 0));

  const picked = sorted.slice(0, 6);
  const chosen = rng.shuffle(picked).slice(0, Math.min(3, picked.length));
  if (chosen.length === 0) return;

  const lines = chosen.map((s) => {
    const g = s.graduated;
    const status = g?.careerUpdate ? `如今${g.careerUpdate}` : `正在“${g?.destination ?? '远方'}”努力前行`;
    return `· ${s.name}（${g?.year ?? ''}届）：老师节日快乐！${status}`;
  });

  pushAlumniWeChat(
    state,
    '教师节明信片汇总',
    '《桃李录》校友信箱',
    `${state.clock.year}年 教师节祝福`,
    `今天收到了几张带着墨香的明信片：\n${lines.join('\n')}\n愿您保重嗓音，岁岁常安。`,
    emit,
  );
  state.player.motives.mood = clamp(state.player.motives.mood + 12, 0, 100);
  state.player.motives.stress = clamp(state.player.motives.stress - 10, 0, 100);
  pushLog(state, 'life', `教师节收到来自 ${chosen.map((s) => s.name).join('、')} 等毕业生的祝福明信片。`, true);
  emit({ type: 'SFX', sfx: 'wechat' });
  emit({ type: 'TOAST', text: '教师节收到老学生手写明信片！心情 +12', tone: 'success' });
}
