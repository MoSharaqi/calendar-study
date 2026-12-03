import { describe, expect, it } from 'vitest';
import {
  daysBetween,
  isValidTimeZone,
  localDayInterval,
  localToUtc,
  mergeIntervals,
  subtractIntervals,
  toIso,
  toLocalDate,
  toLocalTime,
  weekRange,
  weekdayOf,
  HOUR_MS,
} from '@/lib/timezone';
import { expandOccurrences, isValidRRule } from '@/lib/recurrence';

describe('time-zone conversion', () => {
  it('validates IANA zones', () => {
    expect(isValidTimeZone('Africa/Cairo')).toBe(true);
    expect(isValidTimeZone('UTC')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
    expect(isValidTimeZone('+02:00')).toBe(false);
    expect(isValidTimeZone('')).toBe(false);
  });

  it('round-trips local wall-clock time through UTC', () => {
    const ms = localToUtc('2026-12-07', '09:30', 'Africa/Cairo');
    expect(toIso(ms)).toBe('2026-12-07T07:30:00.000Z');
    expect(toLocalTime(ms, 'Africa/Cairo')).toBe('09:30');
    expect(toLocalTime(ms, 'Asia/Tokyo')).toBe('16:30');
  });

  it('re-renders the same UTC instant on a different local date after a zone change', () => {
    const ms = Date.parse('2026-12-07T23:30:00Z');
    expect(toLocalDate(ms, 'UTC')).toBe('2026-12-07');
    expect(toLocalDate(ms, 'Africa/Cairo')).toBe('2026-12-08');
  });

  it('produces 23h and 25h days across DST transitions', () => {
    const spring = localDayInterval('2026-03-08', 'America/New_York');
    const fall = localDayInterval('2026-11-01', 'America/New_York');
    expect(spring.end - spring.start).toBe(23 * HOUR_MS);
    expect(fall.end - fall.start).toBe(25 * HOUR_MS);
  });

  it('shifts a nonexistent spring-forward time forward', () => {
    const ms = localToUtc('2026-03-08', '02:30', 'America/New_York');
    expect(toLocalTime(ms, 'America/New_York')).toBe('03:30');
  });

  it('computes weekdays, weeks and day differences', () => {
    expect(weekdayOf('2026-12-06')).toBe(0); // Sunday
    expect(weekRange('2026-12-10')).toEqual({ start: '2026-12-07', end: '2026-12-13' });
    expect(weekRange('2026-12-13')).toEqual({ start: '2026-12-07', end: '2026-12-13' });
    expect(daysBetween('2026-12-03', '2026-12-12')).toBe(9);
    expect(daysBetween('2026-12-12', '2026-12-03')).toBe(-9);
  });
});

describe('interval algebra', () => {
  it('merges and subtracts', () => {
    expect(
      mergeIntervals([
        { start: 5, end: 8 },
        { start: 0, end: 3 },
        { start: 3, end: 4 },
      ]),
    ).toEqual([
      { start: 0, end: 4 },
      { start: 5, end: 8 },
    ]);
    expect(
      subtractIntervals(
        [{ start: 0, end: 10 }],
        [
          { start: 2, end: 3 },
          { start: 8, end: 12 },
        ],
      ),
    ).toEqual([
      { start: 0, end: 2 },
      { start: 3, end: 8 },
    ]);
  });
});

describe('recurrence', () => {
  const tz = 'America/New_York';
  const start = localToUtc('2026-10-26', '09:00', tz); // Monday, EDT
  const ev = { start, end: start + HOUR_MS };
  const range = { start, end: localToUtc('2026-11-15', '00:00', tz) };

  it('validates rules', () => {
    expect(isValidRRule('FREQ=WEEKLY;BYDAY=MO,WE')).toBe(true);
    expect(isValidRRule('FREQ=MONTHLY')).toBe(false);
    expect(isValidRRule('FREQ=DAILY;BYDAY=MO')).toBe(false);
  });

  it('keeps weekly occurrences at the same local time across DST', () => {
    const occ = expandOccurrences({ ...ev, rrule: 'FREQ=WEEKLY;BYDAY=MO,WE' }, range, tz);
    expect(occ.map((o) => `${toLocalDate(o.start, tz)} ${toLocalTime(o.start, tz)}`)).toEqual([
      '2026-10-26 09:00',
      '2026-10-28 09:00',
      '2026-11-02 09:00',
      '2026-11-04 09:00',
      '2026-11-09 09:00',
      '2026-11-11 09:00',
    ]);
  });

  it('honours COUNT, UNTIL and INTERVAL', () => {
    expect(expandOccurrences({ ...ev, rrule: 'FREQ=DAILY;COUNT=3' }, range, tz)).toHaveLength(3);
    expect(
      expandOccurrences({ ...ev, rrule: 'FREQ=DAILY;UNTIL=20261028' }, range, tz),
    ).toHaveLength(3);
    expect(expandOccurrences({ ...ev, rrule: 'FREQ=WEEKLY;INTERVAL=2' }, range, tz)).toHaveLength(
      2,
    );
  });

  it('finds occurrences of a rule that started long before the range', () => {
    const old = localToUtc('2020-01-06', '09:00', tz);
    const occ = expandOccurrences(
      { start: old, end: old + HOUR_MS, rrule: 'FREQ=DAILY' },
      range,
      tz,
    );
    expect(occ).toHaveLength(20);
  });
});
