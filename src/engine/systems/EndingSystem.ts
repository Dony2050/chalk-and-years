import { ENDINGS } from '../../data';
import type {
  EndingDef,
  EndingSummary,
  LegacyMeta,
  TitleRank,
  WorldState,
} from '../types';

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

const FALLBACK_ENDING: EndingDef = {
  id: 'ordinary_guardian',
  title: '平凡而伟大的守望者',
  subtitle: '没有惊天动地的头衔，却点亮了无数普通孩子的晨光',
  category: 'warm',
  badgeColor: '#5B8E7D',
  priority: 1,
  epitaph: '三尺讲台三十余载，粉笔灰落满双肩，最珍贵的勋章藏在每一声“老师好”里。',
  legacyPoints: 35,
  requirements: {},
};

const TITLE_SCORE: Record<TitleRank, number> = {
  level3: 100,
  level2: 200,
  level1: 360,
  senior: 600,
  master: 920,
};

function matchesRequirements(state: WorldState, ending: EndingDef): boolean {
  const req = ending.requirements;
  if (req.tracks && req.tracks.length > 0 && !req.tracks.includes(state.career.track)) {
    return false;
  }
  if (req.titles && req.titles.length > 0 && !req.titles.includes(state.career.titleRank)) {
    return false;
  }
  if (req.minReputation !== undefined && state.player.reputation < req.minReputation) {
    return false;
  }
  if (req.maxHealth !== undefined && state.player.motives.health > req.maxHealth) {
    return false;
  }
  if (req.maxEthics !== undefined && state.player.ethics > req.maxEthics) {
    return false;
  }
  if (req.minAwards !== undefined && state.career.awards < req.minAwards) {
    return false;
  }
  if (req.minAlumni !== undefined && state.alumni.length < req.minAlumni) {
    return false;
  }
  if (req.minEliteAdmits !== undefined && state.stats.eliteAdmits < req.minEliteAdmits) {
    return false;
  }
  if (req.minRuralYears !== undefined && state.career.yearsRural < req.minRuralYears) {
    return false;
  }
  if (req.minPapers !== undefined && state.career.papers < req.minPapers) {
    return false;
  }
  if (req.minMoney !== undefined && state.player.money < req.minMoney) {
    return false;
  }
  if (req.minTeachingYears !== undefined && state.career.yearsTeaching < req.minTeachingYears) {
    return false;
  }
  if (req.isPrincipal !== undefined && Boolean(state.principal) !== req.isPrincipal) {
    return false;
  }
  if (req.hasBook !== undefined && state.career.bookPublished !== req.hasBook) {
    return false;
  }
  if (
    req.hasScholarship !== undefined &&
    state.career.scholarshipEstablished !== req.hasScholarship
  ) {
    return false;
  }
  if (req.hasRuralLibrary !== undefined && state.career.ruralLibraryBuilt !== req.hasRuralLibrary) {
    return false;
  }
  if (req.hasPartner !== undefined && state.player.hasPartner !== req.hasPartner) {
    return false;
  }
  if (req.hasChild !== undefined && state.player.hasChild !== req.hasChild) {
    return false;
  }
  if (req.requiredFlags && req.requiredFlags.length > 0) {
    for (const flag of req.requiredFlags) {
      if (!state.flags.includes(flag)) return false;
    }
  }
  return true;
}

export function evaluateEnding(state: WorldState): EndingDef {
  const candidates = ENDINGS.filter((e) => matchesRequirements(state, e));
  if (candidates.length === 0) {
    return FALLBACK_ENDING;
  }
  candidates.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return b.legacyPoints - a.legacyPoints;
  });
  return candidates[0] ?? FALLBACK_ENDING;
}

export function shouldAutoEnd(state: WorldState): boolean {
  // 任何模式下：师德归零或重度过劳事故达到致命阈值均终止生涯
  if (state.player.ethics <= 0) return true;
  if (state.player.motives.health <= 0 || state.player.healthIncidents >= 3) return true;

  if (state.meta.mode === 'sandbox') {
    return false;
  }
  if (state.meta.mode === 'condensed_12y') {
    return (
      state.clock.totalCycles >= 120 ||
      state.career.yearsTeaching >= 12 ||
      state.player.age >= 60
    );
  }
  // standard_38y
  return state.player.age >= 60 || state.clock.totalCycles >= 380;
}

export function buildEndingSummary(state: WorldState): EndingSummary {
  const ending = evaluateEnding(state);
  const titleScore = TITLE_SCORE[state.career.titleRank];

  const rawScore =
    titleScore +
    Math.min(1800, state.player.reputation * 0.65) +
    state.career.yearsTeaching * 25 +
    Math.min(1200, state.stats.totalStudentsTaught * 4.5) +
    Math.min(1100, state.stats.eliteAdmits * 18) +
    Math.min(900, state.career.awards * 50) +
    Math.min(700, state.career.papers * 45) +
    Math.min(600, state.career.projects * 60) +
    state.player.ethics * 8 +
    (state.career.bookPublished ? 220 : 0) +
    (state.career.scholarshipEstablished ? 280 : 0) +
    (state.career.ruralLibraryBuilt ? 260 : 0) +
    (state.principal ? 200 : 0) -
    (state.player.ethics <= 10 ? 900 : 0);

  const finalScore = Math.max(0, Math.round(clamp(rawScore, 0, 99999)));
  const grade: EndingSummary['grade'] =
    finalScore >= 5200
      ? 'S+'
      : finalScore >= 3600
        ? 'S'
        : finalScore >= 2400
          ? 'A'
          : finalScore >= 1400
            ? 'B'
            : 'C';

  const topAlumni = state.alumni
    .slice()
    .sort((a, b) => {
      const scoreA = (a.graduated?.bestScore ?? 0) + (a.graduated?.gratitude ?? 0) * 0.4;
      const scoreB = (b.graduated?.bestScore ?? 0) + (b.graduated?.gratitude ?? 0) * 0.4;
      return scoreB - scoreA;
    })
    .slice(0, 8)
    .map((s) => ({
      name: s.name,
      destination: s.graduated?.destination ?? '踏上人生新征程',
      careerUpdate: s.graduated?.careerUpdate,
    }));

  const legacyPointsEarned = Math.max(
    15,
    Math.round(ending.legacyPoints + Math.min(260, finalScore / 25)),
  );

  return {
    ending,
    finalAge: state.player.age,
    finalYear: state.clock.year,
    teachingYears: state.career.yearsTeaching,
    totalLessons: state.career.totalLessons,
    totalStudents: Math.max(state.stats.totalStudentsTaught, state.alumni.length),
    eliteAdmits: state.stats.eliteAdmits,
    awards: state.career.awards,
    papers: state.career.papers,
    projects: state.career.projects,
    reputation: Math.round(state.player.reputation),
    money: Math.round(state.player.money),
    ethics: Math.round(state.player.ethics),
    titleRank: state.career.titleRank,
    track: state.career.track,
    roleTitle: state.career.roleTitle,
    legacyPointsEarned,
    timeline: state.timeline.slice(),
    topAlumni,
    finalScore,
    grade,
  };
}

export function updateLegacyMeta(meta: LegacyMeta, summary: EndingSummary): LegacyMeta {
  const unlockedEndingIds = meta.unlockedEndingIds.includes(summary.ending.id)
    ? meta.unlockedEndingIds.slice()
    : [...meta.unlockedEndingIds, summary.ending.id];

  return {
    totalPoints: Math.max(0, Math.round(meta.totalPoints + summary.legacyPointsEarned)),
    runsCompleted: Math.max(0, Math.round(meta.runsCompleted + 1)),
    unlockedOrigins: meta.unlockedOrigins.slice(),
    unlockedEndingIds,
    heirloomsOwned: meta.heirloomsOwned.slice(),
    bestReputation: Math.max(meta.bestReputation, Math.round(summary.reputation)),
    totalStudentsTaughtAllRuns: Math.max(
      0,
      Math.round(meta.totalStudentsTaughtAllRuns + summary.totalStudents),
    ),
  };
}
