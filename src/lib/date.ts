import { addDays, format, parseISO } from 'date-fns';
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

export function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Today as `yyyy-MM-dd` in the given timezone. */
export const dayKey = (instant: Date | string | number, tz: string) =>
  formatInTimeZone(instant, tz, 'yyyy-MM-dd');

/** Wall-clock `yyyy-MM-ddTHH:mm` of an instant in the given timezone. */
export const toWall = (instant: Date | string | number, tz: string) =>
  formatInTimeZone(instant, tz, "yyyy-MM-dd'T'HH:mm");

/** The instant at which the clock in `tz` shows `wall`. */
export const fromWall = (wall: string, tz: string): Date => fromZonedTime(wall, tz);

export const addDaysKey = (key: string, days: number) =>
  format(addDays(parseISO(key), days), 'yyyy-MM-dd');

export const formatKey = (key: string, pattern = 'EEE, d MMM yyyy') =>
  format(parseISO(key), pattern);

export function formatClock(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export const formatInstant = (iso: string, tz: string, pattern = 'EEE, d MMM, h:mm a') =>
  formatInTimeZone(iso, tz, pattern);
