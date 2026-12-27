// ============================================================================
// 《三尺讲台：师途人生》核心数据契约 (Canonical Frozen Type Contract)
// 注意：src/engine/ 严禁 import React / DOM / PixiJS / 浏览器全局对象
// ============================================================================

export type GameMode = 'standard_38y' | 'condensed_12y' | 'sandbox';
export type SceneId = 'classroom' | 'office' | 'courtyard' | 'home';
export type SchoolTier = 'rural' | 'public_normal' | 'key_elite' | 'private_super';
export type SchoolStage = 'primary' | 'middle' | 'high';
export type SubjectId =
  | 'chinese'
  | 'math'
  | 'english'
  | 'physics'
  | 'chemistry'
  | 'history'
  | 'ethics'
  | 'pe_art';

export type TitleRank = 'level3' | 'level2' | 'level1' | 'senior' | 'master';

export type CareerTrack =
  | 'teaching_master'     // 名师教学线
  | 'homeroom_admin'      // 班主任与校长行政线
  | 'research_specialist' // 教研科研线
  | 'education_bureau'    // 遴选教育局公务员
  | 'university_transfer' // 读研读博转高校青椒
  | 'edu_creator';        // 教育自媒体 / 教辅作家 / 公益书院

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type TimeOfDay = 'dawn' | 'morning' | 'noon' | 'afternoon' | 'dusk' | 'night';
export type WeatherType = 'sunny' | 'cloudy' | 'rainy' | 'breeze' | 'snowy';
export type CyclePhase =
  | 'planning'     // 周期部署 (AP 分配)
  | 'live_campus'  // 2.5D 实时校园演绎
  | 'events'       // 动态事件与微信消息处理
  | 'summary'      // 周期结算
  | 'ending';      // 退休/转行结局

export type TeachingStance = 'inspire' | 'foundation' | 'drill' | 'gentle';
export type HomeworkLevel = 'light' | 'moderate' | 'heavy';
export type OriginId =
  | 'public_normal_uni'   // 部属公费师范生
  | 'regular_normal'      // 普通师范本科
  | 'elite_non_normal'    // 名校非师硕博
  | 'rural_special'       // 大专特岗/乡村定向
  | 'edu_family'          // [传承解锁] 教育世家
  | 'overseas_master';    // [传承解锁] 归国教育硕士

export type EraStartYear = 2005 | 2015 | 2025;
export type HousingTier = 'dorm' | 'rental_1br' | 'mortgage_2br' | 'study_3br';

export type ClassroomSkillId =
  | 'patrol'          // 巡堂走动
  | 'cold_call'       // 精准提问
  | 'chalk_explain'   // 板书拆解
  | 'fun_expand'      // 趣味拓展
  | 'schedule_talk';  // 课间约谈

export type StudentLiveState =
  | 'listening'
  | 'inspired'
  | 'sleepy'
  | 'chatting'
  | 'phone'
  | 'confused'
  | 'anxious';

export type StudentFamilyType =
  | 'scholarly'
  | 'tiger_parent'
  | 'left_behind'
  | 'low_income'
  | 'wealthy_lax'
  | 'single_parent'
  | 'busy_business';

export type ScheduleActivityCategory = 'special' | 'teaching' | 'research' | 'wellness';

export type SchedulePresetId = 'sprint' | 'research' | 'recovery' | 'balanced';

export type ScheduleActivityId =
  | 'prep_lesson'              // 精准备课
  | 'grade_homework'           // 精批作业
  | 'student_talk'             // 谈心转化
  | 'home_visit'               // 实地家访
  | 'research_paper'           // 教研/写论文
  | 'admin_work'               // 行政/德育统筹
  | 'self_study'               // 学历进修/考证
  | 'rest_voice'               // 休养护嗓
  | 'family_time'              // 陪伴家人/相亲
  | 'exercise'                 // 操场晨跑/锻炼
  | 'side_hustle'              // 合规副业/教辅写作
  | 'travel_vacation'          // 寒暑假出游解压
  // --- v2.0 本期专属动态限定行动 ---
  | 'sp_new_home_visit'        // 新生摸底家访 (term 0/5)
  | 'sp_class_rules'           // 定班规选班委 (term 0/5)
  | 'sp_midterm_review'        // 期中专题串讲 (term 1/6)
  | 'sp_decompress_meeting'    // 考前减压班会 (term 1/6)
  | 'sp_open_class_prep'       // 备战公开课/赛课 (term 2/7 -> 触发公开课卡牌对决)
  | 'sp_cross_school_observe'  // 跨校听评课观摩 (term 2/7)
  | 'sp_final_sprint'          // 期末压轴密卷冲刺 (term 3/8)
  | 'sp_warm_comments'         // 手写期末暖心评语 (term 3/8)
  | 'sp_holiday_workshop'      // 寒暑期名师研修营 (term 4/9)
  | 'sp_title_materials'       // 整理职称答辩材料 (条件触发)
  | 'sp_admin_meeting'         // 主持校务教研会 (条件触发)
  | 'sp_rural_home_teaching'   // 山区送教上门 (条件触发)
  | 'sp_deep_voice_care';      // 深度休养护嗓 (条件触发)

export interface ScheduleEffectBadge {
  label: string;
  tone: 'good' | 'cost' | 'warn' | 'special';
}

export interface ScheduleSpecialDef {
  id: ScheduleActivityId;
  label: string;
  desc: string;
  apCost: number;
  icon: string;
  accentColor: string;
  badgeText: string;
  effectBadges: ScheduleEffectBadge[];
  termIndices?: number[];
  isHoliday?: boolean;
  triggersDuel?: CardDuelType;
  condition?: 'title_ready' | 'admin_role' | 'rural_school' | 'low_energy';
}

export interface SchedulePresetDef {
  id: SchedulePresetId;
  label: string;
  shortDesc: string;
  accentColor: string;
}

export type WeChatChannel =
  | 'parent_group'
  | 'work_group'
  | 'colleague_dm'
  | 'family_dm'
  | 'alumni_dm'
  | 'edu_news';

export type CardCategory =
  | 'engage'    // 导入/氛围
  | 'mastery'   // 讲解/提分
  | 'control'   // 控场/纪律
  | 'empathy'   // 共情/沟通
  | 'authority' // 政策/数据
  | 'recovery'; // 护嗓/灵感

export type CardDuelType =
  | 'open_class'        // 公开课/示范课
  | 'teaching_contest'  // 赛课评比
  | 'parent_meeting'    // 家长会博弈
  | 'title_defense'     // 职称评审答辩
  | 'crisis_hearing';   // 舆情/投诉听证

export type StoryletCategory =
  | 'campus'
  | 'student'
  | 'parent'
  | 'career'
  | 'era'
  | 'family'
  | 'transfer'
  | 'alumni';

export type StoryletPriority = 'emergency' | 'milestone' | 'chain' | 'ambient';

export interface Motives {
  energy: number;   // 0..100 精力
  health: number;   // 0..100 健康/嗓音
  mood: number;     // 0..100 心态/心情
  stress: number;   // 0..100 压力 (反向)
  social: number;   // 0..100 社交归属
}

export interface ProfessionalSkills {
  subject: number;        // 0..1000 学科功底
  pedagogy: number;       // 0..1000 教学艺术
  classMgmt: number;      // 0..1000 班级管理
  communication: number;  // 0..1000 家校沟通
  research: number;       // 0..1000 教研科研
  leadership: number;     // 0..1000 行政领导
}

export interface Moodlet {
  id: string;
  label: string;
  description: string;
  kind: 'positive' | 'negative' | 'neutral';
  remainingCycles: number;
  deltas: Partial<Motives>;
  teachingBonus?: number; // e.g. +0.12 or -0.20
  icon: string;
}

export interface AppearanceConfig {
  gender: 'M' | 'F';
  skinTone: string;
  hairStyle: number; // 0..4
  hairColor: string;
  glasses: boolean;
  outfitStyle: number; // 0..4
  outfitColor: string;
}

export interface TraitDef {
  id: string;
  name: string;
  description: string;
  kind: 'positive' | 'mixed' | 'negative' | 'acquired';
  congenital: boolean;
  voiceDrainMult?: number;
  studentTrustMult?: number;
  examScoreBonus?: number;
  studentStressMult?: number;
  researchMult?: number;
  socialGainMult?: number;
  complaintStressMult?: number;
  energyGainMult?: number;
  skillBonuses?: Partial<ProfessionalSkills>;
  motiveWeights?: Partial<Motives>;
  icon: string;
}

export interface OriginDef {
  id: OriginId;
  name: string;
  tagline: string;
  description: string;
  initialMoney: number;
  initialTitle: TitleRank;
  degree: 'associate' | 'bachelor' | 'master' | 'phd';
  bondYears: number;
  allowedTiers: SchoolTier[];
  skillBonuses: Partial<ProfessionalSkills>;
  ruralBonus?: boolean;
  legacyUnlockCost?: number; // 0 or undefined = default unlocked
  defaultFlags?: string[];
  highlights: string[];
}

export interface SchoolDef {
  id: string;
  name: string;
  tier: SchoolTier;
  stage: SchoolStage;
  salaryMult: number;
  baseStudents: number;
  parentPressure: number; // 0..100
  studentBaselineMean: number;
  studentBaselineStd: number;
  hasTenure: boolean;
  ruralSubsidy: number;
  afterSchoolPay: number;
  hasSeniorQuotaBonus: boolean;
  description: string;
}

export interface TitleRankDef {
  id: TitleRank;
  name: string;
  gradeRange: string;
  salaryFactor: number;
  basePostSalary: number;
  minYearsInPrev: number;
  minYearsMaster?: number;
  minPedagogy: number;
  minSubject: number;
  minResearch: number;
  minAwardsOrPapers: number;
  minHomeroomYears: number;
  ruralRelaxFactor: number;
  quotaDifficulty: number; // 0..1
}

export interface CareerTrackDef {
  id: CareerTrack;
  name: string;
  shortName: string;
  description: string;
  color: string;
  roles: string[]; // 阶梯职位名称
  unlockRequirements?: {
    minAge?: number;
    minYearsTeaching?: number;
    minSkill?: { skill: keyof ProfessionalSkills; value: number };
    minReputation?: number;
    minDegree?: 'associate' | 'bachelor' | 'master' | 'phd';
    minMoney?: number;
    minAwards?: number;
  };
  salaryMultiplier: number;
}

export interface HousingDef {
  id: HousingTier;
  name: string;
  description: string;
  purchasePrice: number;
  downPayment: number;
  monthlyRent: number;
  monthlyMortgage: number;
  roomBonusSleep: number;
  roomBonusPrep: number;
  roomBonusMood: number;
  sizeLabel: string;
}

export interface Advertisement {
  actionId: string;
  label: string;
  targetRole: 'teacher' | 'student' | 'colleague' | 'any';
  motiveDeltas: Partial<Motives>;
  skillDeltas?: Partial<ProfessionalSkills>;
  durationSec: number;
  energyCost?: number;
  moodletId?: string;
}

export interface SmartObjectDef {
  id: string;
  name: string;
  scene: SceneId;
  category: 'teaching' | 'comfort' | 'study' | 'decor' | 'wellness' | 'social';
  cost: number;
  costSource: 'class_fund' | 'school_budget' | 'personal';
  minReputation?: number;
  widthTiles: number;
  heightTiles: number;
  spriteType: string;
  accentColor: string;
  description: string;
  roomScore: number; // 1..20 贡献教室/家居评级
  passiveBonuses?: {
    focusBonus?: number;
    stressRelief?: number;
    prepEfficiency?: number;
    sleepQuality?: number;
    openClassBonus?: number;
    voiceRecovery?: number;
    familyHappiness?: number;
  };
  advertisements: Advertisement[];
  placeable: boolean;
  defaultPlaced?: boolean;
}

export interface SmartObjectInstance {
  guid: string;
  defId: string;
  scene: SceneId;
  tileX: number;
  tileY: number;
  rotation: 0 | 1 | 2 | 3;
  occupiedByGuid: string | null;
  condition: number; // 0..100
}

export interface TeachingCardDef {
  id: string;
  name: string;
  category: CardCategory;
  cost: number; // energy cost during duel
  rarity: 'common' | 'rare' | 'signature';
  description: string;
  flavor: string;
  scoreGain: number;
  focusGain: number;
  controlGain: number;
  empathyGain: number;
  voiceCost?: number;
  drawCards?: number;
  synergyTag?: string;
  synergyBonus?: number;
  unlockSkill?: { skill: keyof ProfessionalSkills; min: number };
  applicableDuels: CardDuelType[] | 'all';
}

export interface CardInstance {
  defId: string;
  level: 1 | 2 | 3; // 磨课升级
  masteryXp: number;
}

export interface StudentEntity {
  guid: string;
  name: string;
  gender: 'M' | 'F';
  appearanceSeed: number;
  seatRow: number; // 0..3 (0 = front row)
  seatCol: number; // 0..4
  familyType: StudentFamilyType;
  traits: string[];
  mastery: number;    // 0..100
  baseline: number;   // 入班初始水平
  focus: number;      // 0..100
  confidence: number; // 0..100
  stress: number;     // 0..100
  trust: number;      // 0..100
  respect: number;    // 0..100
  liveState: StudentLiveState;
  stateTimer: number;
  pendingTalk: boolean;
  enrolledYear: number;
  cohortId: string;
  lastScore?: number;
  scoreHistory: number[];
  notes: string[];
  graduated?: {
    year: number;
    stage: SchoolStage;
    destination: string;
    careerUpdate?: string;
    revisitedCount: number;
    bestScore: number;
    baselineScore: number;
    gratitude: number;
  };
}

export interface LiveActor {
  guid: string;
  role: 'teacher' | 'student' | 'colleague' | 'family';
  name: string;
  scene: SceneId;
  tileX: number;
  tileY: number;
  targetTileX: number;
  targetTileY: number;
  path: Array<{ x: number; y: number }>;
  facing: 'se' | 'sw' | 'ne' | 'nw';
  activity: string;
  actionLabel: string;
  actionTimer: number;
  targetObjectGuid: string | null;
  liveState: StudentLiveState | 'working' | 'teaching' | 'resting' | 'walking' | 'chatting_npc';
  bubbleText?: string;
  bubbleIcon?: string;
  bubbleTimer: number;
  appearanceSeed: number;
  walkPhase: number;
  objectCooldowns?: Record<string, number>;
}

export interface NPCRelation {
  guid: string;
  name: string;
  role:
    | 'principal'
    | 'vice_principal'
    | 'dept_head'
    | 'mentor'
    | 'peer_rival'
    | 'peer_friend'
    | 'researcher'
    | 'parent_rep'
    | 'partner'
    | 'mother'
    | 'father'
    | 'child';
  personality: string;
  profession: string;
  affection: number; // 0..100
  trust: number;     // 0..100
  age: number;
  metYear: number;
  lastInteractionCycle: number;
  statusNote: string;
}

export interface WeChatChoice {
  id: string;
  label: string;
  effects: StoryEffects;
  replyBubble: string;
  followUpSender?: string;
  followUpText?: string;
  ethicsFlag?: 'refused_bribe' | 'accepted_bribe';
}

export interface WeChatScriptDef {
  id: string;
  channel: WeChatChannel;
  senderName: string;
  senderRole: string;
  title: string;
  messages: Array<{ sender: string; text: string; isSystem?: boolean }>;
  prerequisites?: StoryPrerequisites;
  weight?: number;
  yearRange?: [number, number];
  isHeadline?: boolean;
  headlineRuleNote?: string;
  choices?: WeChatChoice[];
  cooldownCycles?: number;
}

export interface WeChatThread {
  guid: string;
  scriptId: string;
  channel: WeChatChannel;
  senderName: string;
  senderRole: string;
  title: string;
  messages: Array<{ sender: string; text: string; timeLabel: string; isMe?: boolean; isSystem?: boolean }>;
  choices?: WeChatChoice[];
  resolved: boolean;
  unread: boolean;
  cycleCreated: number;
  yearCreated: number;
  headlineRuleNote?: string;
}

export interface StoryPrerequisites {
  yearMin?: number;
  yearMax?: number;
  ageMin?: number;
  ageMax?: number;
  teachingYearsMin?: number;
  teachingYearsMax?: number;
  schoolTiers?: SchoolTier[];
  stages?: SchoolStage[];
  subjects?: SubjectId[];
  titles?: TitleRank[];
  tracks?: CareerTrack[];
  isHomeroom?: boolean;
  hasPartner?: boolean;
  hasChild?: boolean;
  noPartner?: boolean;
  minSkill?: Partial<ProfessionalSkills>;
  minMotive?: Partial<Motives>;
  maxMotive?: Partial<Motives>;
  minStress?: number;
  minMoney?: number;
  maxMoney?: number;
  minEthics?: number;
  maxEthics?: number;
  requiredFlags?: string[];
  excludedFlags?: string[];
  requiredTraits?: string[];
  termIndices?: number[]; // 0..9
  isHoliday?: boolean;
  minAlumniCount?: number;
  minAwards?: number;
}

export interface StoryEffects {
  motives?: Partial<Motives>;
  skills?: Partial<ProfessionalSkills>;
  money?: number;
  reputation?: number;
  ethics?: number;
  classFocus?: number;
  classMastery?: number;
  classStress?: number;
  classTrust?: number;
  classFund?: number;
  schoolBudget?: number;
  papersDelta?: number;
  awardsDelta?: number;
  projectsDelta?: number;
  addFlags?: string[];
  removeFlags?: string[];
  addTrait?: string;
  addMoodlet?: Omit<Moodlet, 'id'> & { id: string };
  npcAffection?: { role: NPCRelation['role']; delta: number };
  triggerDuel?: CardDuelType;
  unlockCard?: string;
  upgradeRandomCard?: boolean;
  marryPartner?: boolean;
  haveChild?: boolean;
  publishBook?: boolean;
  setScholarship?: boolean;
  ruralLibrary?: boolean;
  logText?: string;
}

export interface StoryletChoice {
  id: string;
  text: string;
  hint?: string;
  requireSkill?: { skill: keyof ProfessionalSkills; min: number };
  requireMoney?: number;
  skillCheck?: { skill: keyof ProfessionalSkills; target: number; failEffects?: StoryEffects; failText?: string };
  effects: StoryEffects;
  resultText: string;
}

export interface QBNStorylet {
  id: string;
  title: string;
  category: StoryletCategory;
  priority: StoryletPriority;
  prerequisites: StoryPrerequisites;
  weight: number;
  cooldownCycles: number;
  maxTriggers: number;
  body: string;
  choices: StoryletChoice[];
  chainNextId?: string;
}

export interface EndingDef {
  id: string;
  title: string;
  subtitle: string;
  category: 'legend' | 'career' | 'cross' | 'warm' | 'warning' | 'hidden';
  badgeColor: string;
  priority: number; // higher wins when multiple match
  epitaph: string;
  legacyPoints: number;
  requirements: {
    tracks?: CareerTrack[];
    titles?: TitleRank[];
    minReputation?: number;
    maxHealth?: number;
    maxEthics?: number;
    minAwards?: number;
    minAlumni?: number;
    minEliteAdmits?: number;
    minRuralYears?: number;
    minPapers?: number;
    minMoney?: number;
    minTeachingYears?: number;
    isPrincipal?: boolean;
    hasBook?: boolean;
    hasScholarship?: boolean;
    hasRuralLibrary?: boolean;
    hasPartner?: boolean;
    hasChild?: boolean;
    requiredFlags?: string[];
  };
}

export interface ExamReport {
  id: string;
  title: string; // e.g. "2026学年上学期 期末大考"
  year: number;
  termIndex: number;
  isGraduation: boolean;
  classAverage: number;
  prevAverage: number;
  passRate: number;
  excellentRate: number;
  valueAddedScore: number; // 增值评价平均提升
  schoolRankLabel: string;
  topStudents: Array<{ name: string; score: number; delta: number }>;
  warningStudents: Array<{ name: string; score: number; stress: number; reason: string }>;
  improvedStars: Array<{ name: string; baseline: number; score: number; delta: number }>;
  graduationDestinations?: Array<{ name: string; destination: string; score: number; familyType: StudentFamilyType }>;
  reputationDelta: number;
  bonusMoney: number;
  comment: string;
}

export interface SalarySlip {
  year: number;
  cycle: number;
  basePost: number;
  seniority: number;
  perfBase: number;
  evalMult: number;
  schoolMult: number;
  homeroomAllowance: number;
  ruralSubsidy: number;
  afterSchoolPay: number;
  sideIncome: number;
  grossIncome: number;
  livingExpense: number;
  housingCost: number;
  familyExpense: number;
  medicalOrCare: number;
  taxAndInsurance: number;
  netChange: number;
  breakdownNote: string;
}

export interface CardDuelState {
  id: string;
  type: CardDuelType;
  title: string;
  subtitle: string;
  turn: number;
  maxTurns: number;
  energy: number;
  maxEnergy: number;
  score: number;
  targetScore: number;
  focus: number;     // 0..100
  control: number;   // 0..100
  empathy: number;   // 0..100
  drawPile: string[];
  hand: string[];
  discardPile: string[];
  playedThisDuel: string[];
  lastTag: string | null;
  log: string[];
  finished: boolean;
  resultTier?: 'fail' | 'pass' | 'good' | 'excellent' | 'legendary';
  rewardSummary?: string;
}

export interface PrincipalState {
  schoolRating: number;        // 0..100
  campusMorale: number;        // 0..100
  enrollmentDemand: number;    // 0..100
  schoolBudget: number;        // 元
  teacherCount: number;
  youthTeachersMentored: number;
  facilityLevel: number;       // 1..5
  schedulePolicy: 'balanced' | 'strict_exam' | 'wellbeing' | 'innovation';
  lastInspectionResult: string;
  policiesEnacted: string[];
}

export interface LifeLogEntry {
  id: string;
  year: number;
  age: number;
  cycleLabel: string;
  category: 'career' | 'student' | 'life' | 'economy' | 'policy' | 'milestone';
  text: string;
  highlight?: boolean;
}

export interface TimelineMilestone {
  year: number;
  age: number;
  title: string;
  detail: string;
  icon: string;
}

export interface LegacyMeta {
  totalPoints: number;
  runsCompleted: number;
  unlockedOrigins: OriginId[];
  unlockedEndingIds: string[];
  heirloomsOwned: string[];
  bestReputation: number;
  totalStudentsTaughtAllRuns: number;
}

export interface NewGameConfig {
  name: string;
  mode: GameMode;
  eraStartYear: EraStartYear;
  appearance: AppearanceConfig;
  originId: OriginId;
  traitIds: string[];
  stage: SchoolStage;
  subject: SubjectId;
  schoolTier: SchoolTier;
  isHomeroom: boolean;
  useHeirloom?: string | null;
}

export interface ActiveStoryletPrompt {
  storyletId: string;
  title: string;
  category: StoryletCategory;
  priority: StoryletPriority;
  body: string;
  choices: StoryletChoice[];
}

export interface StoryletResolution {
  title: string;
  choiceText: string;
  resultText: string;
  summaryBadges: string[];
}

export interface EndingSummary {
  ending: EndingDef;
  finalAge: number;
  finalYear: number;
  teachingYears: number;
  totalLessons: number;
  totalStudents: number;
  eliteAdmits: number;
  awards: number;
  papers: number;
  projects: number;
  reputation: number;
  money: number;
  ethics: number;
  titleRank: TitleRank;
  track: CareerTrack;
  roleTitle: string;
  legacyPointsEarned: number;
  timeline: TimelineMilestone[];
  topAlumni: Array<{ name: string; destination: string; careerUpdate?: string }>;
  finalScore: number;
  grade: 'S+' | 'S' | 'A' | 'B' | 'C';
}

export interface SchedulePlan {
  allocations: Partial<Record<ScheduleActivityId, number>>;
  lastAllocations?: Partial<Record<ScheduleActivityId, number>>;
  stance: TeachingStance;
  homework: HomeworkLevel;
  apBudget: number;
  apUsed: number;
}

export interface CycleSummaryReport {
  year: number;
  termIndex: number;
  cycleLabel: string;
  motiveChanges: Partial<Motives>;
  skillChanges: Partial<ProfessionalSkills>;
  moneyDelta: number;
  reputationDelta: number;
  studentHighlights: string[];
  salarySlip: SalarySlip;
  nextHint: string;
  classRating?: 'S' | 'A' | 'B' | 'C';
  avgFocus?: number;
  comprehension?: number;
  discipline?: number;
}

export interface ClassroomLiveState {
  active: boolean;
  elapsedSec: number;
  durationSec: number;
  phaseLabel: 'morning_read' | 'lecture' | 'office_break' | 'evening_home';
  progressPct: number; // 0..100
  avgFocus: number;
  comprehension: number;
  discipline: number;
  activeSkillCooldowns: Record<ClassroomSkillId, number>;
  lessonCountThisCycle: number;
  interventionsCount: number;
  liveLogs?: string[];
  executedActivityIds?: ScheduleActivityId[];
}

export interface WorldState {
  meta: {
    schemaVersion: number;
    createdAt: number;
    mode: GameMode;
    rngSeed: number;
    rngState: number;
    autoManage: boolean;
    speed: 0 | 1 | 2 | 4;
    tutorialCompleted: boolean;
    tutorialStep: number; // 0..4
  };
  clock: {
    startYear: EraStartYear;
    year: number;
    termIndex: number; // 0..9 (0-3 fall, 4 winter break, 5-8 spring, 9 summer break)
    totalCycles: number;
    season: Season;
    timeOfDay: TimeOfDay;
    weather: WeatherType;
    phase: CyclePhase;
    dayProgress: number; // 0..1 inside live_campus
  };
  player: {
    name: string;
    age: number;
    appearance: AppearanceConfig;
    originId: OriginId;
    degree: 'associate' | 'bachelor' | 'master' | 'phd';
    traitIds: string[];
    motives: Motives;
    skills: ProfessionalSkills;
    moodlets: Moodlet[];
    ethics: number;      // 0..100 师德红线分
    reputation: number;  // 0..1000+ 声望
    money: number;       // 个人存款
    debt: number;        // 房贷剩余
    housing: HousingTier;
    partnerMet: boolean;
    hasPartner: boolean;
    partnerName?: string;
    partnerJob?: string;
    hasChild: boolean;
    childName?: string;
    childAge: number;
    childGrade?: string;
    parentsHealth: number; // 0..100
    healthIncidents: number;
    bribeFlags: number;
    heirloomId: string | null;
  };
  career: {
    schoolId: string;
    schoolName: string;
    schoolTier: SchoolTier;
    stage: SchoolStage;
    subject: SubjectId;
    titleRank: TitleRank;
    track: CareerTrack;
    roleLevel: number; // index inside track.roles
    roleTitle: string;
    isHomeroom: boolean;
    hasTenure: boolean;
    bondYearsLeft: number;
    yearsTeaching: number;
    yearsInCurrentTitle: number;
    yearsRural: number;
    homeroomYears: number;
    papers: number;
    projects: number;
    awards: number;
    totalLessons: number;
    bookPublished: boolean;
    scholarshipEstablished: boolean;
    ruralLibraryBuilt: boolean;
    classFund: number;
    lastEvalMult: number;
    promotionCooldown: number;
    transferHistory: string[];
    policyModifiers: {
      drillPenalty: number;
      afterSchoolBonus: number;
      researchBoost: number;
      parentPressureMod: number;
    };
  };
  principal: PrincipalState | null;
  activeScene: SceneId;
  teacherActor: LiveActor;
  colleagueActors: LiveActor[];
  objects: SmartObjectInstance[];
  cohort: {
    id: string;
    name: string; // e.g. "2025级初一(3)班"
    gradeYear: number; // 1..3 (or 1..6)
    maxGradeYears: number;
    students: StudentEntity[];
  };
  alumni: StudentEntity[];
  deck: {
    owned: CardInstance[];
    loadout: string[]; // up to 10 cards for duel
  };
  schedule: SchedulePlan;
  liveClass: ClassroomLiveState;
  npcs: NPCRelation[];
  wechatThreads: WeChatThread[];
  unreadWeChatCount: number;
  activeStorylet: ActiveStoryletPrompt | null;
  lastStoryletResolution: StoryletResolution | null;
  pendingStoryletQueue: string[];
  activeDuel: CardDuelState | null;
  pendingExamReport: ExamReport | null;
  lastCycleSummary: CycleSummaryReport | null;
  lastSalarySlip: SalarySlip | null;
  salaryHistory: SalarySlip[];
  storyletTriggers: Record<string, { count: number; lastCycle: number }>;
  wechatCooldowns: Record<string, number>;
  flags: string[];
  eraEventsSeen: string[];
  lifeLog: LifeLogEntry[];
  timeline: TimelineMilestone[];
  stats: {
    totalStudentsTaught: number;
    eliteAdmits: number;
    crisisSurvived: number;
    openClassesWon: number;
    bribesRefused: number;
    ruralStudentsHelped: number;
    roomRatings: Record<SceneId, number>;
  };
  ending: EndingSummary | null;
}

// EventBus events for Renderer / Audio / Store
export type EngineEvent =
  | { type: 'STATE_CHANGED'; reason: string }
  | { type: 'SFX'; sfx: 'bell' | 'chalk' | 'paper' | 'wechat' | 'click' | 'coin' | 'card' | 'fanfare' | 'warn' | 'promote' | 'graduate' }
  | { type: 'SCENE_CHANGED'; scene: SceneId }
  | { type: 'FLOATING_TEXT'; scene: SceneId; tileX: number; tileY: number; text: string; color: string }
  | { type: 'PARTICLE'; scene: SceneId; kind: 'bulb' | 'chalk' | 'heart' | 'zzz' | 'spark' | 'confetti'; tileX: number; tileY: number }
  | { type: 'STORYLET_OPENED'; storyletId: string }
  | { type: 'DUEL_OPENED'; duelType: CardDuelType }
  | { type: 'EXAM_READY'; report: ExamReport }
  | { type: 'WECHAT_RECEIVED'; threadGuid: string; channel: WeChatChannel }
  | { type: 'TOAST'; text: string; tone: 'info' | 'success' | 'warning' | 'danger' }
  | { type: 'ENDING_REACHED'; ending: EndingSummary };

// Commands from UI / Renderer -> Engine
export type EngineCommand =
  | { type: 'SET_SPEED'; speed: 0 | 1 | 2 | 4 }
  | { type: 'SET_AUTO_MANAGE'; enabled: boolean }
  | { type: 'SET_SCENE'; scene: SceneId }
  | { type: 'UPDATE_SCHEDULE_ALLOC'; activityId: ScheduleActivityId; delta: number }
  | { type: 'SET_STANCE'; stance: TeachingStance }
  | { type: 'SET_HOMEWORK'; level: HomeworkLevel }
  | { type: 'AUTO_FILL_SCHEDULE' }
  | { type: 'CLEAR_SCHEDULE' }
  | { type: 'COPY_LAST_SCHEDULE' }
  | { type: 'APPLY_SCHEDULE_PRESET'; presetId: SchedulePresetId }
  | { type: 'START_LIVE_CYCLE' }
  | { type: 'SKIP_LIVE_CYCLE' }
  | { type: 'USE_CLASSROOM_SKILL'; skillId: ClassroomSkillId; targetStudentGuid?: string }
  | { type: 'INTERVENE_STUDENT'; studentGuid: string; action: 'wake' | 'coach' | 'calm' }
  | { type: 'CLICK_STUDENT'; studentGuid: string }
  | { type: 'CLICK_SMART_OBJECT'; objectGuid: string; actionId?: string }
  | { type: 'SWAP_SEATS'; guidA: string; guidB: string }
  | { type: 'PLACE_OBJECT'; defId: string; scene: SceneId; tileX: number; tileY: number }
  | { type: 'MOVE_OBJECT'; objectGuid: string; tileX: number; tileY: number }
  | { type: 'REMOVE_OBJECT'; objectGuid: string }
  | { type: 'CHOOSE_STORYLET'; choiceId: string }
  | { type: 'DISMISS_STORYLET_RESOLUTION' }
  | { type: 'REPLY_WECHAT'; threadGuid: string; choiceId: string }
  | { type: 'MARK_WECHAT_READ'; threadGuid: string }
  | { type: 'PLAY_CARD'; cardIndex: number }
  | { type: 'END_DUEL_TURN' }
  | { type: 'CLOSE_DUEL' }
  | { type: 'DISMISS_EXAM_REPORT' }
  | { type: 'FINISH_SUMMARY_NEXT_CYCLE' }
  | { type: 'APPLY_PROMOTION' }
  | { type: 'TRANSFER_CAREER'; targetTrack?: CareerTrack; targetSchoolTier?: SchoolTier; targetStage?: SchoolStage; targetSubject?: SubjectId; studyDegree?: boolean }
  | { type: 'UPGRADE_HOUSING'; target: HousingTier }
  | { type: 'PURCHASE_LIFE_GOAL'; goal: 'publish_book' | 'scholarship' | 'rural_library' | 'health_check' | 'family_trip' }
  | { type: 'TOGGLE_HOMEROOM' }
  | { type: 'INTERACT_NPC'; npcGuid: string; kind: 'chat' | 'gift' | 'consult' }
  | { type: 'PRINCIPAL_ACTION'; action: 'policy_balanced' | 'policy_strict' | 'policy_wellbeing' | 'policy_innovation' | 'upgrade_facility' | 'hire_mentor' | 'inspect_prep' }
  | { type: 'ADVANCE_TUTORIAL'; step?: number; done?: boolean }
  | { type: 'REQUEST_OPEN_DUEL'; duelType: CardDuelType }
  | { type: 'RETIRE_EARLY' };

export interface SaveSlotMeta {
  slotId: string;
  slotName: string;
  savedAt: string;
  playerName: string;
  year: number;
  age: number;
  schoolName: string;
  titleLabel: string;
  mode: GameMode;
  money: number;
  reputation: number;
  isAuto?: boolean;
}

export interface SaveSnapshotV1 {
  schemaVersion: 1;
  savedAt: string;
  slotName: string;
  rngState: number;
  state: WorldState;
}
