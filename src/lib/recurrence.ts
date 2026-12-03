/**
 * Minimal RFC 5545 RRULE expansion for calendar events.
 *
 * Supported: FREQ=DAILY|WEEKLY, INTERVAL, COUNT, UNTIL, BYDAY (weekly only).
 * Occurrences are anchored to the event's *local* wall-clock start time in the
 * user's zone, so a 09:00 weekly lecture stays at 09:00 across DST changes.
 */
import { DateTime } from 'luxon';
import type { Interval } from './timezone';

export interface RecurrenceRule {
  freq: 'DAILY' | 'WEEKLY';
  interval: number;
  count?: number;
  until?: number; // epoch ms
  byDay?: number[]; // 0 = Sunday .. 6 = Saturday
}

const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;
const MAX_OCCURRENCES = 2000;

export class RecurrenceError extends Error {}

export function parseRRule(rule: string): RecurrenceRule {
  const body = rule.trim().replace(/^RRULE:/i, '');
  const parts = new Map<string, string>();
  for (const part of body.split(';')) {
    if (!part) continue;
    const [k, v] = part.split('=');
    if (!k || v === undefined) throw new RecurrenceError(`Malformed RRULE part: ${part}`);
    parts.set(k.toUpperCase(), v.toUpperCase());
  }

  const freq = parts.get('FREQ');
  if (freq !== 'DAILY' && freq !== 'WEEKLY') {
    throw new RecurrenceError('Only FREQ=DAILY or FREQ=WEEKLY is supported');
  }
  const interval = parts.has('INTERVAL') ? Number(parts.get('INTERVAL')) : 1;
  if (!Number.isInteger(interval) || interval < 1 || interval > 52) {
    throw new RecurrenceError('INTERVAL must be an integer between 1 and 52');
  }

  const out: RecurrenceRule = { freq, interval };

  if (parts.has('COUNT')) {
    const count = Number(parts.get('COUNT'));
    if (!Number.isInteger(count) || count < 1 || count > MAX_OCCURRENCES) {
      throw new RecurrenceError(`COUNT must be between 1 and ${MAX_OCCURRENCES}`);
    }
    out.count = count;
  }
  if (parts.has('UNTIL')) {
    const raw = parts.get('UNTIL') ?? '';
    const dt = /^\d{8}$/.test(raw)
      ? DateTime.fromFormat(raw, 'yyyyMMdd', { zone: 'UTC' }).endOf('day')
      : DateTime.fromFormat(raw, "yyyyMMdd'T'HHmmss'Z'", { zone: 'UTC' });
    if (!dt.isValid) throw new RecurrenceError('UNTIL must be YYYYMMDD or YYYYMMDDTHHMMSSZ');
    out.until = dt.toMillis();
  }
  if (parts.has('BYDAY')) {
    if (freq !== 'WEEKLY') throw new RecurrenceError('BYDAY is only supported with FREQ=WEEKLY');
    const days = (parts.get('BYDAY') ?? '').split(',').map((code) => {
      const idx = DAY_CODES.indexOf(code as (typeof DAY_CODES)[number]);
      if (idx < 0) throw new RecurrenceError(`Unsupported BYDAY value: ${code}`);
      return idx;
    });
    out.byDay = [...new Set(days)].sort((a, b) => a - b);
  }
  return out;
}

/** True if `rule` parses; used by request validation. */
export function isValidRRule(rule: string): boolean {
  try {
    parseRRule(rule);
    return true;
  } catch {
    return false;
  }
}

/**
 * Expand a (possibly recurring) event into concrete occurrences overlapping `range`.
 * Non-recurring events return themselves if they overlap.
 */
export function expandOccurrences(
  event: { start: number; end: number; rrule?: string | null },
  range: Interval,
  tz: string,
): Interval[] {
  const duration = event.end - event.start;
  const hits = (i: Interval) =>
    duration === 0
      ? i.start >= range.start && i.start < range.end
      : i.start < range.end && i.end > range.start;

  if (!event.rrule) {
    const single = { start: event.start, end: event.end };
    return hits(single) ? [single] : [];
  }

  const rule = parseRRule(event.rrule);
  const anchor = DateTime.fromMillis(event.start, { zone: tz });
  const out: Interval[] = [];
  let emitted = 0;

  // Candidate local days are generated in order; weekly rules walk week by week.
  const weekStart = anchor.minus({ days: anchor.weekday % 7 }).startOf('day'); // Sunday
  const byDay = rule.byDay ?? [anchor.weekday % 7];

  // Without COUNT, earlier occurrences need not be counted, so jump close to the range.
  const periodMs = (rule.freq === 'DAILY' ? 1 : 7) * rule.interval * 86_400_000;
  const firstStep =
    rule.count === undefined
      ? Math.max(0, Math.floor((range.start - duration - event.start) / periodMs) - 1)
      : 0;

  for (let step = firstStep; step < firstStep + MAX_OCCURRENCES * 7; step++) {
    const candidates: DateTime[] =
      rule.freq === 'DAILY'
        ? [anchor.plus({ days: step * rule.interval })]
        : byDay.map((d) =>
            weekStart.plus({ weeks: step * rule.interval, days: d }).set({
              hour: anchor.hour,
              minute: anchor.minute,
              second: anchor.second,
              millisecond: 0,
            }),
          );

    let pastEnd = false;
    for (const c of candidates) {
      const start = c.toMillis();
      if (start < event.start) continue; // BYDAY days before the anchor in the first week
      if (rule.until !== undefined && start > rule.until) {
        pastEnd = true;
        break;
      }
      if (rule.count !== undefined && emitted >= rule.count) {
        pastEnd = true;
        break;
      }
      emitted++;
      if (start >= range.end) {
        pastEnd = true;
        break;
      }
      const occ = { start, end: start + duration };
      if (hits(occ)) out.push(occ);
    }
    if (pastEnd) break;
  }
  return out;
}
