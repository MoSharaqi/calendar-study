/**
 * UTC <-> IANA time-zone utilities (Constitution §VII).
 *
 * Conventions used across the app:
 *  - Instants are epoch milliseconds (number) or ISO-8601 UTC strings.
 *  - Calendar dates are `YYYY-MM-DD` strings in the user's zone ("local dates").
 *  - Wall-clock times are `HH:MM` or `HH:MM:SS` strings in the user's zone.
 *  - Weekdays are 0 = Sunday .. 6 = Saturday (matches `routine_blocks.day_of_week`).
 *
 * All conversions go through Luxon so DST gaps/overlaps are handled consistently:
 * a wall-clock time that does not exist (spring-forward gap) is shifted forward,
 * an ambiguous one (fall-back overlap) resolves to the earlier offset.
 */
import { DateTime, IANAZone } from 'luxon';

export const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

/** A half-open time interval [start, end) in epoch milliseconds. */
export interface Interval {
  start: number;
  end: number;
}

let supportedZones: Set<string> | null = null;

/** True if `tz` is a valid IANA zone name (e.g. `Africa/Cairo`). */
export function isValidTimeZone(tz: string): boolean {
  if (typeof tz !== 'string' || tz.length === 0 || tz.length > 64) return false;
  if (tz === 'UTC') return true;
  if (!supportedZones && typeof Intl.supportedValuesOf === 'function') {
    supportedZones = new Set(Intl.supportedValuesOf('timeZone'));
  }
  if (supportedZones?.has(tz)) return true;
  // Intl's list omits some valid aliases (e.g. `Etc/GMT+2`); fall back to Luxon.
  return IANAZone.isValidZone(tz) && !/^[+-]|^UTC[+-]/i.test(tz);
}

/** Sorted list of IANA zones for selectors. */
export function listTimeZones(): string[] {
  const zones =
    typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  return zones.includes('UTC') ? [...zones] : ['UTC', ...zones];
}

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Parse `HH:MM[:SS]` into minutes since midnight. Throws on invalid input. */
export function parseTimeToMinutes(time: string): number {
  const m = TIME_RE.exec(time);
  if (!m) throw new Error(`Invalid wall-clock time: ${time}`);
  return Number(m[1]) * 60 + Number(m[2]);
}

/** Format minutes since midnight as `HH:MM` (wraps at 24h). */
export function minutesToTime(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Normalize a Postgres `time` value (`07:00:00`) to `HH:MM`. */
export function normalizeTime(time: string): string {
  return minutesToTime(parseTimeToMinutes(time));
}

function assertDate(date: string): void {
  if (!DATE_RE.test(date) || !DateTime.fromISO(date, { zone: 'UTC' }).isValid) {
    throw new Error(`Invalid local date: ${date}`);
  }
}

/**
 * Convert a local wall-clock date + time in `tz` into a UTC instant (epoch ms).
 * `extraDays` lets callers express "the same time on the following day" without
 * doing their own date arithmetic (used for midnight wrap-around).
 */
export function localToUtc(date: string, time: string, tz: string, extraDays = 0): number {
  assertDate(date);
  const minutes = parseTimeToMinutes(time);
  const dt = DateTime.fromISO(date, { zone: tz })
    .plus({ days: extraDays })
    .set({ hour: Math.floor(minutes / 60), minute: minutes % 60, second: 0, millisecond: 0 });
  if (!dt.isValid) throw new Error(`Cannot resolve ${date} ${time} in ${tz}`);
  return dt.toMillis();
}

/** UTC instant of local midnight at the start of `date` in `tz`. */
export function startOfLocalDay(date: string, tz: string): number {
  assertDate(date);
  return DateTime.fromISO(date, { zone: tz }).startOf('day').toMillis();
}

/** The local day `date` in `tz` as a UTC interval. Handles 23h/25h DST days. */
export function localDayInterval(date: string, tz: string): Interval {
  const start = startOfLocalDay(date, tz);
  const end = DateTime.fromMillis(start, { zone: tz }).plus({ days: 1 }).startOf('day').toMillis();
  return { start, end };
}

/** Local calendar date (`YYYY-MM-DD`) of a UTC instant in `tz`. */
export function toLocalDate(instant: number | string | Date, tz: string): string {
  return toDateTime(instant, tz).toISODate() ?? '';
}

/** Local wall-clock time (`HH:MM`) of a UTC instant in `tz`. */
export function toLocalTime(instant: number | string | Date, tz: string): string {
  return toDateTime(instant, tz).toFormat('HH:mm');
}

/** Minutes since local midnight of a UTC instant in `tz` (may be fractional). */
export function minutesSinceLocalMidnight(instant: number | string | Date, tz: string): number {
  const dt = toDateTime(instant, tz);
  return dt.diff(dt.startOf('day'), 'minutes').minutes;
}

/** Weekday of a local date, 0 = Sunday .. 6 = Saturday. */
export function weekdayOf(date: string): number {
  assertDate(date);
  return DateTime.fromISO(date, { zone: 'UTC' }).weekday % 7;
}

/** Add calendar days to a local date string. */
export function addDays(date: string, days: number): string {
  assertDate(date);
  return DateTime.fromISO(date, { zone: 'UTC' }).plus({ days }).toISODate() ?? date;
}

/** Inclusive list of local dates from `from` to `to`. */
export function eachDate(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Whole calendar days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  assertDate(from);
  assertDate(to);
  return Math.round(
    DateTime.fromISO(to, { zone: 'UTC' }).diff(DateTime.fromISO(from, { zone: 'UTC' }), 'days')
      .days,
  );
}

/** Today's local date in `tz`. */
export function todayIn(tz: string, now: number = Date.now()): string {
  return toLocalDate(now, tz);
}

/** Monday-start week containing `date`, as [monday, sunday] local dates. */
export function weekRange(date: string): { start: string; end: string } {
  const offset = (weekdayOf(date) + 6) % 7; // days since Monday
  const start = addDays(date, -offset);
  return { start, end: addDays(start, 6) };
}

/** UTC interval covering the local dates `from`..`to` inclusive. */
export function localDateRangeInterval(from: string, to: string, tz: string): Interval {
  return { start: startOfLocalDay(from, tz), end: localDayInterval(to, tz).end };
}

export function toDateTime(instant: number | string | Date, tz: string): DateTime {
  const dt =
    typeof instant === 'number'
      ? DateTime.fromMillis(instant, { zone: tz })
      : typeof instant === 'string'
        ? DateTime.fromISO(instant, { zone: tz })
        : DateTime.fromJSDate(instant, { zone: tz });
  if (!dt.isValid) throw new Error(`Invalid instant: ${String(instant)}`);
  return dt;
}

export function toIso(ms: number): string {
  return new Date(ms).toISOString();
}

// ---------------------------------------------------------------------------
// Interval algebra (all inputs/outputs are half-open [start, end) in ms)
// ---------------------------------------------------------------------------

export function intervalMinutes(i: Interval): number {
  return Math.max(0, i.end - i.start) / MINUTE_MS;
}

export function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Merge overlapping/adjacent intervals; drops empty ones. Returns a new sorted array. */
export function mergeIntervals(intervals: readonly Interval[]): Interval[] {
  const sorted = intervals.filter((i) => i.end > i.start).sort((a, b) => a.start - b.start);
  const out: Interval[] = [];
  for (const i of sorted) {
    const last = out[out.length - 1];
    if (last && i.start <= last.end) last.end = Math.max(last.end, i.end);
    else out.push({ start: i.start, end: i.end });
  }
  return out;
}

/** `base` minus every interval in `remove`. */
export function subtractIntervals(
  base: readonly Interval[],
  remove: readonly Interval[],
): Interval[] {
  const cuts = mergeIntervals(remove);
  const out: Interval[] = [];
  for (const b of mergeIntervals(base)) {
    let cursor = b.start;
    for (const c of cuts) {
      if (c.end <= cursor) continue;
      if (c.start >= b.end) break;
      if (c.start > cursor) out.push({ start: cursor, end: c.start });
      cursor = Math.max(cursor, c.end);
      if (cursor >= b.end) break;
    }
    if (cursor < b.end) out.push({ start: cursor, end: b.end });
  }
  return out;
}

/** Clip intervals to `bounds`, dropping those entirely outside. */
export function clipIntervals(intervals: readonly Interval[], bounds: Interval): Interval[] {
  return intervals
    .map((i) => ({ start: Math.max(i.start, bounds.start), end: Math.min(i.end, bounds.end) }))
    .filter((i) => i.end > i.start);
}

export function totalMinutes(intervals: readonly Interval[]): number {
  return mergeIntervals(intervals).reduce((sum, i) => sum + intervalMinutes(i), 0);
}
