/**
 * Scheduling Engine — real-availability calculation (Constitution §I).
 *
 * Free study time = awake time
 *                   − routine blocks (fixed and flexible, weekly and date-specific)
 *                   − calendar events (except zero-length deadlines)
 *                   − break buffers after each commitment
 *                   − slivers shorter than `minSlotMinutes`.
 *
 * Pure and side-effect free: all inputs are plain data, so the same engine can
 * serve the web app, API consumers, and the future AI planner.
 */
import { expandOccurrences } from '@/lib/recurrence';
import {
  addDays,
  clipIntervals,
  eachDate,
  localDayInterval,
  localToUtc,
  mergeIntervals,
  MINUTE_MS,
  overlaps,
  parseTimeToMinutes,
  subtractIntervals,
  toLocalDate,
  totalMinutes,
  weekdayOf,
  type Interval,
} from '@/lib/timezone';

export interface RoutineInput {
  wakeTime: string; // HH:MM local
  sleepTime: string; // HH:MM local; earlier than wakeTime means sleeping past midnight
}

export interface RoutineBlockInput {
  id: string;
  title: string;
  category: string;
  flexibility: 'fixed' | 'flexible';
  dayOfWeek: number | null; // 0 = Sunday
  specificDate: string | null; // YYYY-MM-DD local
  startTime: string; // HH:MM local
  endTime: string; // HH:MM local; earlier than startTime means it runs past midnight
}

export interface CalendarEventInput {
  id: string;
  title: string;
  eventType: string;
  flexibility: 'fixed' | 'flexible';
  start: number; // epoch ms
  end: number;
  rrule?: string | null;
}

export interface AvailabilityInput {
  timezone: string;
  range: Interval;
  routine: RoutineInput | null;
  blocks: readonly RoutineBlockInput[];
  events?: readonly CalendarEventInput[];
  breakBufferMinutes: number;
  /** Free gaps shorter than this are not offered as study time. Default 15. */
  minSlotMinutes?: number;
}

export type ProtectedKind = 'sleep' | 'fixed' | 'flexible' | 'break_buffer';

export interface ProtectedInterval extends Interval {
  kind: ProtectedKind;
  label: string;
  source: 'routine' | 'routine_block' | 'calendar_event';
  sourceId?: string;
  category?: string;
}

export interface DailyAvailability {
  date: string;
  availableMinutes: number;
  awakeMinutes: number;
}

export interface AvailabilityResult {
  windows: Interval[];
  protected: ProtectedInterval[];
  totalAvailableMinutes: number;
  byDate: DailyAvailability[];
}

export const DEFAULT_MIN_SLOT_MINUTES = 15;

/** Awake intervals: from each day's wake time to its (possibly next-day) sleep time. */
export function awakeIntervals(
  routine: RoutineInput | null,
  dates: string[],
  tz: string,
): Interval[] {
  if (!routine) {
    // No routine configured yet: treat whole days as awake (nothing is protected as sleep).
    return dates.map((d) => localDayInterval(d, tz));
  }
  const wake = parseTimeToMinutes(routine.wakeTime);
  const sleep = parseTimeToMinutes(routine.sleepTime);
  const wraps = sleep <= wake; // e.g. wake 09:00, sleep 02:00
  return dates.map((d) => ({
    start: localToUtc(d, routine.wakeTime, tz),
    end: localToUtc(d, routine.sleepTime, tz, wraps ? 1 : 0),
  }));
}

/** Concrete occurrences of routine blocks on the given local dates. */
export function expandRoutineBlocks(
  blocks: readonly RoutineBlockInput[],
  dates: string[],
  tz: string,
): Array<Interval & { block: RoutineBlockInput; date: string }> {
  const out: Array<Interval & { block: RoutineBlockInput; date: string }> = [];
  for (const date of dates) {
    const weekday = weekdayOf(date);
    for (const block of blocks) {
      const applies =
        block.specificDate != null ? block.specificDate === date : block.dayOfWeek === weekday;
      if (!applies) continue;
      const wraps = parseTimeToMinutes(block.endTime) <= parseTimeToMinutes(block.startTime);
      out.push({
        start: localToUtc(date, block.startTime, tz),
        end: localToUtc(date, block.endTime, tz, wraps ? 1 : 0),
        block,
        date,
      });
    }
  }
  return out;
}

/** Local dates whose occurrences could touch `range` (one day of slack for overnight items). */
function datesCovering(range: Interval, tz: string): string[] {
  return eachDate(addDays(toLocalDate(range.start, tz), -1), toLocalDate(range.end, tz));
}

export function computeAvailability(input: AvailabilityInput): AvailabilityResult {
  const { timezone: tz, range } = input;
  const bufferMs = Math.max(0, input.breakBufferMinutes) * MINUTE_MS;
  const minSlotMs = (input.minSlotMinutes ?? DEFAULT_MIN_SLOT_MINUTES) * MINUTE_MS;
  const dates = datesCovering(range, tz);

  const awake = clipIntervals(mergeIntervals(awakeIntervals(input.routine, dates, tz)), range);
  const asleep = subtractIntervals([range], awake);
  const prot: ProtectedInterval[] = asleep.map((s) => ({
    ...s,
    kind: 'sleep',
    label: 'Sleep',
    source: 'routine',
  }));

  const commitments: Interval[] = [];
  const buffers: Interval[] = [];

  for (const occ of expandRoutineBlocks(input.blocks, dates, tz)) {
    const { block } = occ;
    // Explicit breaks are always protected, regardless of the flexibility flag.
    const kind: ProtectedKind = block.category === 'break' ? 'fixed' : block.flexibility;
    prot.push({
      start: occ.start,
      end: occ.end,
      kind,
      label: block.title,
      source: 'routine_block',
      sourceId: block.id,
      category: block.category,
    });
    commitments.push({ start: occ.start, end: occ.end });
    if (bufferMs > 0 && block.category !== 'break') {
      buffers.push({ start: occ.end, end: occ.end + bufferMs });
    }
  }

  const extended = { start: range.start - bufferMs, end: range.end };
  for (const ev of input.events ?? []) {
    if (ev.eventType === 'deadline' || ev.end <= ev.start) continue; // deadlines mark a moment, not busy time
    for (const occ of expandOccurrences(
      { start: ev.start, end: ev.end, rrule: ev.rrule },
      extended,
      tz,
    )) {
      const kind: ProtectedKind = ev.eventType === 'break' ? 'fixed' : ev.flexibility;
      prot.push({
        ...occ,
        kind,
        label: ev.title,
        source: 'calendar_event',
        sourceId: ev.id,
        category: ev.eventType,
      });
      commitments.push(occ);
      if (bufferMs > 0 && ev.eventType !== 'break')
        buffers.push({ start: occ.end, end: occ.end + bufferMs });
    }
  }

  // Report only the part of each buffer not already covered by a commitment or sleep.
  for (const b of subtractIntervals(clipIntervals(buffers, range), [...commitments, ...asleep])) {
    prot.push({ ...b, kind: 'break_buffer', label: 'Break', source: 'routine' });
  }

  const windows = subtractIntervals(awake, [...commitments, ...buffers]).filter(
    (w) => w.end - w.start >= minSlotMs,
  );

  const protectedInRange = prot
    .map((p) => ({ ...p, start: Math.max(p.start, range.start), end: Math.min(p.end, range.end) }))
    .filter((p) => p.end > p.start)
    .sort((a, b) => a.start - b.start || a.end - b.end);

  const byDate: DailyAvailability[] = [];
  for (const date of dates) {
    const day = clipIntervals([localDayInterval(date, tz)], range)[0];
    if (!day) continue;
    byDate.push({
      date,
      availableMinutes: Math.round(totalMinutes(clipIntervals(windows, day))),
      awakeMinutes: Math.round(totalMinutes(clipIntervals(awake, day))),
    });
  }

  return {
    windows,
    protected: protectedInRange,
    totalAvailableMinutes: Math.round(totalMinutes(windows)),
    byDate,
  };
}

export type ConflictSeverity = 'blocking' | 'warning';

export interface Conflict {
  kind: ProtectedKind | 'study_session';
  severity: ConflictSeverity;
  label: string;
  start: number;
  end: number;
  sourceId?: string;
}

/**
 * Protected time a proposed study interval collides with. Sleep and fixed commitments
 * are `blocking` (the UI must warn loudly); flexible activities, break buffers and other
 * sessions are `warning`s. Manual sessions may still be saved, but never silently.
 */
export function findConflicts(
  interval: Interval,
  protectedIntervals: readonly ProtectedInterval[],
  otherSessions: ReadonlyArray<Interval & { id: string; title: string }> = [],
): Conflict[] {
  const out: Conflict[] = [];
  for (const p of protectedIntervals) {
    if (!overlaps(interval, p)) continue;
    out.push({
      kind: p.kind,
      severity: p.kind === 'sleep' || p.kind === 'fixed' ? 'blocking' : 'warning',
      label: p.label,
      start: Math.max(p.start, interval.start),
      end: Math.min(p.end, interval.end),
      sourceId: p.sourceId,
    });
  }
  for (const s of otherSessions) {
    if (!overlaps(interval, s)) continue;
    out.push({
      kind: 'study_session',
      severity: 'warning',
      label: s.title,
      start: Math.max(s.start, interval.start),
      end: Math.min(s.end, interval.end),
      sourceId: s.id,
    });
  }
  return out;
}
