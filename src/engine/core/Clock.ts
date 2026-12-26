import type { Season, TimeOfDay, WeatherType, WorldState } from '../types';
import type { SeededRNG } from './SeededRNG';

export const CYCLES_PER_YEAR = 10;

export const CYCLE_LABELS: readonly string[] = [
  '上学期·开学摸底',
  '上学期·期中冲刺',
  '上学期·教研赛课',
  '上学期·期末大考',
  '寒假·休整进修',
  '下学期·春季教学',
  '下学期·期中联考',
  '下学期·开放日与家长会',
  '下学期·期末毕业考',
  '暑假·充电远行',
];

export const SHORT_CYCLE_LABELS: readonly string[] = [
  '开学摸底',
  '期中冲刺',
  '教研赛课',
  '期末大考',
  '寒假',
  '春季教学',
  '期中联考',
  '开放日',
  '期末毕业',
  '暑假',
];

export function normalizeTermIndex(termIndex: number): number {
  if (!Number.isFinite(termIndex)) return 0;
  const mod = Math.trunc(termIndex) % CYCLES_PER_YEAR;
  return mod < 0 ? mod + CYCLES_PER_YEAR : mod;
}

export function getCycleLabel(termIndex: number): string {
  const idx = normalizeTermIndex(termIndex);
  return CYCLE_LABELS[idx] ?? '上学期·开学摸底';
}

export function getShortCycleLabel(termIndex: number): string {
  const idx = normalizeTermIndex(termIndex);
  return SHORT_CYCLE_LABELS[idx] ?? '开学摸底';
}

export function isHolidayCycle(termIndex: number): boolean {
  const idx = normalizeTermIndex(termIndex);
  return idx === 4 || idx === 9;
}

export function isExamCycle(termIndex: number): boolean {
  const idx = normalizeTermIndex(termIndex);
  return idx === 3 || idx === 8;
}

/**
 * 贴合中国中小学学年节律：
 * 0-2 (9-11月): 秋；3-4 (12-1月): 冬；5-6 (2-4月): 春；7-9 (5-8月): 夏
 */
export function getSeasonForCycle(termIndex: number): Season {
  const idx = normalizeTermIndex(termIndex);
  if (idx <= 2) return 'autumn';
  if (idx <= 4) return 'winter';
  if (idx <= 6) return 'spring';
  return 'summer';
}

export function getWeatherForCycle(season: Season, rng: SeededRNG): WeatherType {
  const roll = rng.next();
  switch (season) {
    case 'spring':
      if (roll < 0.35) return 'sunny';
      if (roll < 0.62) return 'breeze';
      if (roll < 0.85) return 'rainy';
      return 'cloudy';
    case 'summer':
      if (roll < 0.5) return 'sunny';
      if (roll < 0.72) return 'cloudy';
      if (roll < 0.88) return 'rainy';
      return 'breeze';
    case 'autumn':
      if (roll < 0.45) return 'sunny';
      if (roll < 0.78) return 'breeze';
      if (roll < 0.92) return 'cloudy';
      return 'rainy';
    case 'winter':
      if (roll < 0.35) return 'sunny';
      if (roll < 0.65) return 'cloudy';
      if (roll < 0.88) return 'snowy';
      return 'breeze';
  }
}

export function getTimeOfDayForProgress(dayProgress: number): TimeOfDay {
  const p = Number.isFinite(dayProgress) ? Math.max(0, Math.min(1, dayProgress)) : 0;
  if (p < 0.14) return 'dawn';
  if (p < 0.38) return 'morning';
  if (p < 0.54) return 'noon';
  if (p < 0.74) return 'afternoon';
  if (p < 0.88) return 'dusk';
  return 'night';
}

export function getPhaseLabelForProgress(
  dayProgress: number,
): 'morning_read' | 'lecture' | 'office_break' | 'evening_home' {
  const p = Number.isFinite(dayProgress) ? Math.max(0, Math.min(1, dayProgress)) : 0;
  if (p < 0.22) return 'morning_read';
  if (p < 0.62) return 'lecture';
  if (p < 0.84) return 'office_break';
  return 'evening_home';
}

/**
 * 推进一个教学/假期周期，并在 9 -> 0 跨学年时更新年份与季节天气。
 */
export function advanceClockCycle(
  state: WorldState,
  rng: SeededRNG,
): { yearRolled: boolean; newYear: number; termIndex: number } {
  state.clock.totalCycles = Math.max(0, Math.trunc(state.clock.totalCycles) + 1);
  const nextTerm = (normalizeTermIndex(state.clock.termIndex) + 1) % CYCLES_PER_YEAR;
  const yearRolled = nextTerm === 0;
  if (yearRolled) {
    state.clock.year = Math.trunc(state.clock.year) + 1;
  }
  state.clock.termIndex = nextTerm;
  state.clock.season = getSeasonForCycle(nextTerm);
  state.clock.weather = getWeatherForCycle(state.clock.season, rng);
  state.clock.dayProgress = 0;
  state.clock.timeOfDay = isHolidayCycle(nextTerm) ? 'morning' : 'dawn';
  return {
    yearRolled,
    newYear: state.clock.year,
    termIndex: nextTerm,
  };
}
