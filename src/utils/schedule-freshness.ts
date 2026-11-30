import { calendarDayKeyInJST } from './schedule';

export type ScheduleDaySlot = {
  dayKey: string;
  label: string;
};

/** 暦日キー（YYYY-MM-DD）が今日以降なら true（JST） */
export function isScheduleDayUpcoming(
  dayKey: string,
  todayKey = calendarDayKeyInJST(),
): boolean {
  return dayKey >= todayKey;
}

/** 昇順で並んだ公演枠のうち、最初の「今日以降」 */
export function pickNextScheduleSlot(
  slots: ScheduleDaySlot[],
  todayKey = calendarDayKeyInJST(),
): ScheduleDaySlot | undefined {
  const sorted = [...slots].sort((a, b) => a.dayKey.localeCompare(b.dayKey));
  return sorted.find((slot) => isScheduleDayUpcoming(slot.dayKey, todayKey));
}

export function hasAnyUpcomingScheduleDay(
  dayKeys: string[],
  todayKey = calendarDayKeyInJST(),
): boolean {
  return dayKeys.some((key) => isScheduleDayUpcoming(key, todayKey));
}