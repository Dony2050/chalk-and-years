import type { SaveSnapshotV1, ScheduleActivityId, WorldState } from '../types';
import { clampMotives, finite, finiteClamp } from '../systems/MotiveSystem';

export const CURRENT_SCHEMA_VERSION = 1;

function safeDeepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

function sanitizeSkills(skills: WorldState['player']['skills']): void {
  skills.subject = finiteClamp(skills.subject, 0, 1000, 100);
  skills.pedagogy = finiteClamp(skills.pedagogy, 0, 1000, 100);
  skills.classMgmt = finiteClamp(skills.classMgmt, 0, 1000, 100);
  skills.communication = finiteClamp(skills.communication, 0, 1000, 100);
  skills.research = finiteClamp(skills.research, 0, 1000, 80);
  skills.leadership = finiteClamp(skills.leadership, 0, 1000, 60);
}

function migrateAndSanitizeState(rawState: Partial<WorldState>): WorldState {
  const s = safeDeepClone(rawState) as WorldState;

  if (!s.meta) {
    s.meta = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: Date.now(),
      mode: 'standard_38y',
      rngSeed: 2025,
      rngState: 2025,
      autoManage: false,
      speed: 1,
      tutorialCompleted: true,
      tutorialStep: 4,
    };
  }
  s.meta.schemaVersion = CURRENT_SCHEMA_VERSION;
  if (![0, 1, 2, 4].includes(s.meta.speed)) s.meta.speed = 1;
  s.meta.rngSeed = Math.trunc(finite(s.meta.rngSeed, 2025));
  s.meta.rngState = Math.trunc(finite(s.meta.rngState, s.meta.rngSeed)) >>> 0;

  if (s.player) {
    clampMotives(s.player.motives);
    sanitizeSkills(s.player.skills);
    s.player.money = Math.round(finite(s.player.money, 10000));
    s.player.debt = Math.max(0, Math.round(finite(s.player.debt, 0)));
    s.player.ethics = finiteClamp(s.player.ethics, 0, 100, 85);
    s.player.reputation = Math.max(0, Math.round(finite(s.player.reputation, 10)));
    s.player.age = finiteClamp(Math.trunc(finite(s.player.age, 22)), 18, 95, 22);
    s.player.parentsHealth = finiteClamp(s.player.parentsHealth, 0, 100, 80);
    s.player.moodlets = Array.isArray(s.player.moodlets) ? s.player.moodlets.slice(0, 8) : [];
    s.player.traitIds = Array.isArray(s.player.traitIds) ? s.player.traitIds : [];
  }

  if (s.career) {
    s.career.classFund = Math.max(0, Math.round(finite(s.career.classFund, 2000)));
    s.career.lastEvalMult = finiteClamp(s.career.lastEvalMult, 0.5, 2.0, 1.0);
    s.career.transferHistory = Array.isArray(s.career.transferHistory) ? s.career.transferHistory : [];
    s.career.policyModifiers = {
      drillPenalty: finite(s.career.policyModifiers?.drillPenalty, 0),
      afterSchoolBonus: finite(s.career.policyModifiers?.afterSchoolBonus, 0),
      researchBoost: finite(s.career.policyModifiers?.researchBoost, 0),
      parentPressureMod: finite(s.career.policyModifiers?.parentPressureMod, 0),
    };
  }

  s.objects = Array.isArray(s.objects) ? s.objects : [];
  s.colleagueActors = Array.isArray(s.colleagueActors) ? s.colleagueActors : [];

  const sanitizeCooldowns = (raw: unknown): Record<string, number> => {
    const out: Record<string, number> = {};
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
        const n = finite(v, 0);
        if (n > 0) out[k] = finiteClamp(n, 0, 60, 0);
      }
    }
    return out;
  };
  if (s.teacherActor) {
    s.teacherActor.objectCooldowns = sanitizeCooldowns(s.teacherActor.objectCooldowns);
  }
  for (const col of s.colleagueActors) {
    col.objectCooldowns = sanitizeCooldowns(col.objectCooldowns);
  }

  if (s.schedule) {
    s.schedule.allocations =
      s.schedule.allocations && typeof s.schedule.allocations === 'object' ? s.schedule.allocations : {};
    s.schedule.lastAllocations =
      s.schedule.lastAllocations && typeof s.schedule.lastAllocations === 'object'
        ? s.schedule.lastAllocations
        : {};
  }

  if (s.liveClass) {
    s.liveClass.liveLogs = Array.isArray(s.liveClass.liveLogs)
      ? s.liveClass.liveLogs.filter((item): item is string => typeof item === 'string').slice(0, 8)
      : [];
    s.liveClass.executedActivityIds = Array.isArray(s.liveClass.executedActivityIds)
      ? s.liveClass.executedActivityIds.filter((item): item is ScheduleActivityId => typeof item === 'string')
      : [];
  }
  s.alumni = Array.isArray(s.alumni) ? s.alumni : [];
  s.npcs = Array.isArray(s.npcs) ? s.npcs : [];
  s.wechatThreads = Array.isArray(s.wechatThreads) ? s.wechatThreads : [];
  s.unreadWeChatCount = s.wechatThreads.filter((t) => t.unread).length;
  s.pendingStoryletQueue = Array.isArray(s.pendingStoryletQueue) ? s.pendingStoryletQueue : [];
  s.salaryHistory = Array.isArray(s.salaryHistory) ? s.salaryHistory : [];
  s.storyletTriggers = s.storyletTriggers ?? {};
  s.wechatCooldowns = s.wechatCooldowns ?? {};
  s.flags = Array.isArray(s.flags) ? s.flags : [];
  s.eraEventsSeen = Array.isArray(s.eraEventsSeen) ? s.eraEventsSeen : [];
  s.lifeLog = Array.isArray(s.lifeLog) ? s.lifeLog : [];
  s.timeline = Array.isArray(s.timeline) ? s.timeline : [];

  if (!s.stats) {
    s.stats = {
      totalStudentsTaught: s.cohort?.students?.length ?? 0,
      eliteAdmits: 0,
      crisisSurvived: 0,
      openClassesWon: 0,
      bribesRefused: 0,
      ruralStudentsHelped: 0,
      roomRatings: { classroom: 50, office: 50, courtyard: 50, home: 50 },
    };
  }
  s.stats.roomRatings = {
    classroom: finiteClamp(s.stats.roomRatings?.classroom, 0, 100, 50),
    office: finiteClamp(s.stats.roomRatings?.office, 0, 100, 50),
    courtyard: finiteClamp(s.stats.roomRatings?.courtyard, 0, 100, 50),
    home: finiteClamp(s.stats.roomRatings?.home, 0, 100, 50),
  };

  if (s.clock) {
    s.clock.dayProgress = finiteClamp(s.clock.dayProgress, 0, 1, 0);
    s.clock.termIndex = finiteClamp(Math.trunc(finite(s.clock.termIndex, 0)), 0, 9, 0);
  }

  return s;
}

export function serializeSnapshot(
  slotName: string,
  state: WorldState,
  rngState: number,
): SaveSnapshotV1 {
  const cloned = safeDeepClone(state);
  cloned.meta.schemaVersion = CURRENT_SCHEMA_VERSION;
  cloned.meta.rngState = Math.trunc(finite(rngState, cloned.meta.rngSeed)) >>> 0;
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    slotName: slotName.trim() || '未命名存档',
    rngState: cloned.meta.rngState,
    state: cloned,
  };
}

export function deserializeSnapshot(raw: string | unknown): SaveSnapshotV1 {
  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error('存档 JSON 解析失败，文件可能已损坏。');
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('存档格式无效：缺少根对象。');
  }

  const candidate = parsed as Partial<SaveSnapshotV1>;
  const version = finite(candidate.schemaVersion, 1);
  if (version > CURRENT_SCHEMA_VERSION) {
    throw new Error(`存档版本过高 (v${version})，当前客户端仅支持 v${CURRENT_SCHEMA_VERSION}。`);
  }
  if (!candidate.state || typeof candidate.state !== 'object') {
    throw new Error('存档格式无效：缺少 state 数据。');
  }

  const state = migrateAndSanitizeState(candidate.state);
  if (!state.player?.name || !state.clock || !state.career || !state.cohort) {
    throw new Error('存档缺少关键生涯字段，无法恢复。');
  }

  const rngState = Math.trunc(finite(candidate.rngState, state.meta.rngState)) >>> 0;
  state.meta.rngState = rngState;

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    savedAt: typeof candidate.savedAt === 'string' ? candidate.savedAt : new Date().toISOString(),
    slotName: typeof candidate.slotName === 'string' ? candidate.slotName : '导入存档',
    rngState,
    state,
  };
}
