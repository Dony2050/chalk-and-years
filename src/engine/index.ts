export * from './types';

export { SeededRNG } from './core/SeededRNG';
export { EventBus, type EmitFn, type EventListener } from './core/EventBus';
export {
  CYCLES_PER_YEAR,
  CYCLE_LABELS,
  SHORT_CYCLE_LABELS,
  getCycleLabel,
  getShortCycleLabel,
  isHolidayCycle,
  isExamCycle,
  getSeasonForCycle,
  getWeatherForCycle,
  getTimeOfDayForProgress,
  getPhaseLabelForProgress,
  advanceClockCycle,
} from './core/Clock';
export { SimulationEngine, createInitialState } from './core/SimulationEngine';

export {
  SCENE_DIMENSIONS,
  getSceneSize,
  isInsideBounds,
  buildWalkableGrid,
  findNearestWalkable,
  findPath,
  type GridPoint,
} from './ai/AStarGrid';
export {
  buildDefaultSmartObjects,
  canPlaceObject,
  placeSmartObject,
  moveSmartObject,
  removeSmartObject,
  getPlaceableDefsForScene,
} from './ai/SmartObjects';
export {
  computeMotiveUrgency,
  isEmergencyNeed,
  scoreAdvertisement,
  pickNextActorAction,
  assignActorTarget,
  tickActorAI,
} from './ai/UtilityAI';

export {
  CURRENT_SCHEMA_VERSION,
  serializeSnapshot,
  deserializeSnapshot,
} from './save/SaveCodec';

export {
  MAX_MOODLETS,
  finite,
  finiteClamp,
  clampMotives,
  applyMotiveDeltas,
  addMoodlet,
  tickMoodletsCycle,
  getTeachingBonusFromMoodlets,
  checkCrisisMoodlets,
} from './systems/MotiveSystem';
export {
  computeApBudget,
  recalcApUsed,
  updateAllocation,
  autoFillSchedule,
  clearSchedule,
  copyLastSchedule,
  applySchedulePreset,
  getActiveScheduleSpecials,
  executeSchedule,
} from './systems/ScheduleSystem';
export {
  getStoryletById,
  evaluatePrerequisites,
  applyStoryEffects,
  triggerStorylet,
  pickNextStorylet,
  resolveStoryletChoice,
} from './systems/QBNDirector';
export {
  initNPCs,
  dispatchWelcomeWeChat,
  dispatchWeChatForCycle,
  replyToWeChat,
  markThreadRead,
} from './systems/SocialSystem';

// Re-export balance/domain systems for unified `@/engine` access
export {
  generateCohort,
  swapStudentSeats,
  computeRoomRating,
  applyScheduleToClass,
  tickLiveClass,
  useClassroomSkill,
  interveneStudent,
  clickStudent,
  conductExam,
} from './systems/ClassSystem';
export {
  startCardDuel,
  playDuelCard,
  endDuelTurn,
  finishDuel,
} from './systems/CardDuelSystem';
export {
  getPromotionEligibility,
  applyPromotion,
  getAvailableTransfers,
  transferCareer,
  toggleHomeroom,
  updateAnnualCareer,
} from './systems/CareerSystem';
export {
  initPrincipalState,
  applyPrincipalAction,
  tickPrincipalYearly,
} from './systems/PrincipalSystem';
export {
  computeSalarySlip,
  applyCycleEconomy,
  upgradeHousing,
  purchaseLifeGoal,
  chargeObjectCost,
} from './systems/EconomySystem';
export {
  tickFamilyCycle,
  tickFamilyYear,
  interactWithNpc,
} from './systems/FamilyLifeSystem';
export {
  graduateCohort,
  tickAlumniYearly,
  triggerTeachersDayPostcards,
} from './systems/AlumniSystem';
export {
  evaluateEnding,
  buildEndingSummary,
  shouldAutoEnd,
  updateLegacyMeta,
} from './systems/EndingSystem';
