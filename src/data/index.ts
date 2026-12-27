import type {
  OriginDef,
  OriginId,
  TraitDef,
  SmartObjectDef,
  TeachingCardDef,
  TitleRankDef,
  TitleRank,
  CareerTrackDef,
  CareerTrack,
  HousingDef,
  HousingTier,
  EndingDef,
  SchoolDef,
  SubjectId,
  ScheduleActivityId,
  ScheduleSpecialDef,
  ClassroomSkillId,
} from '../engine/types';

import { ORIGINS, TRAITS, HEIRLOOMS, type HeirloomDef } from './originsAndTraits';
import {
  SCHOOL_TEMPLATES,
  SUBJECTS,
  TITLE_RANKS,
  CAREER_TRACKS,
  HOUSING_TIERS,
  SCHEDULE_ACTIVITIES,
  DYNAMIC_SCHEDULE_SPECIALS,
  SCHEDULE_PRESETS,
  CLASSROOM_SKILLS,
  type SubjectDef,
  type ScheduleActivityDef,
  type ClassroomSkillDef,
} from './schoolsAndCareers';
import { SMART_OBJECTS } from './smartObjects';
import { TEACHING_CARDS } from './teachingCards';
import {
  STUDENT_SURNAMES,
  STUDENT_GIVEN_M,
  STUDENT_GIVEN_F,
  STUDENT_TRAITS,
  FAMILY_TYPE_LABELS,
  NPC_NAME_POOL,
  GRADUATION_DESTINATIONS,
  ALUMNI_CAREER_UPDATES,
  type StudentTraitDef,
} from './studentNamesAndTemplates';
import { WECHAT_SCRIPTS } from './wechatScripts';
import {
  ALL_STORYLETS,
  CAMPUS_DAILY_STORYLETS,
  STUDENT_ARCS_STORYLETS,
  PARENT_HOME_SCHOOL_STORYLETS,
  CAREER_PROMOTION_STORYLETS,
  ERA_POLICIES_STORYLETS,
  PERSONAL_FAMILY_STORYLETS,
  ALUMNI_AND_TRANSFERS_STORYLETS,
} from './storylets';
import { ENDINGS } from './endings';

export {
  ORIGINS,
  TRAITS,
  HEIRLOOMS,
  SCHOOL_TEMPLATES,
  SUBJECTS,
  TITLE_RANKS,
  CAREER_TRACKS,
  HOUSING_TIERS,
  SCHEDULE_ACTIVITIES,
  DYNAMIC_SCHEDULE_SPECIALS,
  SCHEDULE_PRESETS,
  CLASSROOM_SKILLS,
  SMART_OBJECTS,
  TEACHING_CARDS,
  STUDENT_SURNAMES,
  STUDENT_GIVEN_M,
  STUDENT_GIVEN_F,
  STUDENT_TRAITS,
  FAMILY_TYPE_LABELS,
  NPC_NAME_POOL,
  GRADUATION_DESTINATIONS,
  ALUMNI_CAREER_UPDATES,
  WECHAT_SCRIPTS,
  ALL_STORYLETS,
  CAMPUS_DAILY_STORYLETS,
  STUDENT_ARCS_STORYLETS,
  PARENT_HOME_SCHOOL_STORYLETS,
  CAREER_PROMOTION_STORYLETS,
  ERA_POLICIES_STORYLETS,
  PERSONAL_FAMILY_STORYLETS,
  ALUMNI_AND_TRANSFERS_STORYLETS,
  ENDINGS,
};

export type { HeirloomDef, SubjectDef, ScheduleActivityDef, ClassroomSkillDef, StudentTraitDef };

export const CONTENT_COUNTS = {
  origins: ORIGINS.length,
  traits: TRAITS.length,
  heirlooms: HEIRLOOMS.length,
  schools: SCHOOL_TEMPLATES.length,
  subjects: SUBJECTS.length,
  titleRanks: TITLE_RANKS.length,
  careerTracks: CAREER_TRACKS.length,
  housingTiers: HOUSING_TIERS.length,
  scheduleActivities: SCHEDULE_ACTIVITIES.length,
  classroomSkills: CLASSROOM_SKILLS.length,
  smartObjects: SMART_OBJECTS.length,
  teachingCards: TEACHING_CARDS.length,
  studentTraits: STUDENT_TRAITS.length,
  alumniUpdates: ALUMNI_CAREER_UPDATES.length,
  wechatScripts: WECHAT_SCRIPTS.length,
  storylets: ALL_STORYLETS.length,
  endings: ENDINGS.length,
} as const;

export function getOrigin(id: OriginId): OriginDef {
  return ORIGINS.find((o) => o.id === id) ?? ORIGINS[0]!;
}

export function getTrait(id: string): TraitDef | undefined {
  return TRAITS.find((t) => t.id === id);
}

export function getHeirloom(id: string): HeirloomDef | undefined {
  return HEIRLOOMS.find((h) => h.id === id);
}

export function getSmartObject(id: string): SmartObjectDef | undefined {
  return SMART_OBJECTS.find((obj) => obj.id === id);
}

export function getCard(id: string): TeachingCardDef | undefined {
  return TEACHING_CARDS.find((c) => c.id === id);
}

export function getTitleRank(id: TitleRank): TitleRankDef {
  return TITLE_RANKS.find((t) => t.id === id) ?? TITLE_RANKS[0]!;
}

export function getCareerTrack(id: CareerTrack): CareerTrackDef {
  return CAREER_TRACKS.find((c) => c.id === id) ?? CAREER_TRACKS[0]!;
}

export function getHousing(id: HousingTier): HousingDef {
  return HOUSING_TIERS.find((h) => h.id === id) ?? HOUSING_TIERS[0]!;
}

export function getEnding(id: string): EndingDef | undefined {
  return ENDINGS.find((e) => e.id === id);
}

export function getSchoolTemplate(id: string): SchoolDef {
  return SCHOOL_TEMPLATES.find((s) => s.id === id) ?? SCHOOL_TEMPLATES[0]!;
}

export function getSubject(id: SubjectId): SubjectDef {
  return SUBJECTS.find((s) => s.id === id) ?? SUBJECTS[0]!;
}

export function getScheduleSpecial(id: ScheduleActivityId): ScheduleSpecialDef | undefined {
  return DYNAMIC_SCHEDULE_SPECIALS.find((s) => s.id === id);
}

export function getScheduleActivity(id: ScheduleActivityId): ScheduleActivityDef {
  const base = SCHEDULE_ACTIVITIES.find((a) => a.id === id);
  if (base) return base;
  const sp = DYNAMIC_SCHEDULE_SPECIALS.find((s) => s.id === id);
  if (sp) {
    return {
      id: sp.id,
      label: sp.label,
      desc: sp.desc,
      apCost: sp.apCost,
      icon: sp.icon,
      isTeaching: !sp.isHoliday,
      isHoliday: Boolean(sp.isHoliday || sp.condition === 'low_energy' || sp.condition === 'title_ready'),
      accentColor: sp.accentColor,
      category: 'special',
      effectBadges: sp.effectBadges,
      badgeText: sp.badgeText,
      triggersDuel: sp.triggersDuel,
    };
  }
  return SCHEDULE_ACTIVITIES[0]!;
}

export function getClassroomSkill(id: ClassroomSkillId): ClassroomSkillDef {
  return CLASSROOM_SKILLS.find((s) => s.id === id) ?? CLASSROOM_SKILLS[0]!;
}
