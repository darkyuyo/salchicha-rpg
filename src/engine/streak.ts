import type { Streak } from './types';

/** Free days in a row that do not break the streak: a whole weekend. */
export const REST_DAYS = 2;
const KIBBLE_PER_DAY = 5;
const MAX_BONUS_DAYS = 5;

export const emptyStreak = (): Streak => ({ days: 0, best: 0, last: '' });
export const streakKibble = (days: number): number => KIBBLE_PER_DAY * Math.min(days, MAX_BONUS_DAYS);

const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const isDate = (text: string): boolean => DATE.test(text) && Number.isFinite(Date.parse(text));
/** Dates without time are read as UTC, so daylight saving never makes a day shorter. */
const daysBetween = (from: string, to: string): number => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** Days of the streak as seen today; zero once it is broken. */
export const currentStreak = ({ days, last }: Streak, today: string): number =>
  last !== '' && daysBetween(last, today) <= REST_DAYS + 1 ? days : 0;

/** The streak after working today, or null if today already counted. */
export function extendStreak(streak: Streak, today: string): { streak: Streak; paid: boolean } | null {
  if (streak.last === today) return null;
  // The clock went back: follow it without paying, or the streak would wait for a day that may be years away.
  if (streak.last !== '' && daysBetween(streak.last, today) < 0) return { streak: { ...streak, last: today }, paid: false };
  const days = currentStreak(streak, today) + 1;
  return { streak: { days, best: Math.max(days, streak.best), last: today }, paid: true };
}
