import { describe, expect, it } from 'vitest';
import {
  computeAvailability,
  findConflicts,
  type AvailabilityInput,
  type RoutineBlockInput,
} from '@/server/engines/scheduling/availability';
import {
  localDayInterval,
  localToUtc,
  MINUTE_MS,
  toLocalTime,
  type Interval,
} from '@/lib/timezone';

const TZ = 'Africa/Cairo';
const MON = '2026-12-07'; // Monday
const TUE = '2026-12-08';
const THU = '2026-12-10';

const at = (date: string, time: string, tz = TZ) => localToUtc(date, time, tz);
const fmt = (ws: Interval[], tz = TZ) =>
  ws.map((w) => `${toLocalTime(w.start, tz)}-${toLocalTime(w.end, tz)}`);

function block(
  partial: Partial<RoutineBlockInput> & Pick<RoutineBlockInput, 'startTime' | 'endTime'>,
): RoutineBlockInput {
  return {
    id: partial.id ?? `b-${partial.startTime}`,
    title: partial.title ?? 'Block',
    category: partial.category ?? 'class',
    flexibility: partial.flexibility ?? 'fixed',
    dayOfWeek: partial.dayOfWeek ?? null,
    specificDate: partial.specificDate ?? null,
    startTime: partial.startTime,
    endTime: partial.endTime,
  };
}

function run(overrides: Partial<AvailabilityInput> & { date?: string }) {
  const { date = MON, ...rest } = overrides;
  return computeAvailability({
    timezone: TZ,
    range: localDayInterval(date, TZ),
    routine: { wakeTime: '07:00', sleepTime: '23:00' },
    blocks: [],
    breakBufferMinutes: 0,
    ...rest,
  });
}

describe('sleep protection', () => {
  it('excludes time outside wake..sleep', () => {
    const r = run({});
    expect(fmt(r.windows)).toEqual(['07:00-23:00']);
    expect(r.totalAvailableMinutes).toBe(16 * 60);
    const sleep = r.protected.filter((p) => p.kind === 'sleep');
    expect(fmt(sleep)).toEqual(['00:00-07:00', '23:00-00:00']);
  });

  it('handles midnight wrap-around (sleep 02:00, wake 09:00) without negative durations', () => {
    const r = run({ routine: { wakeTime: '09:00', sleepTime: '02:00' } });
    // Monday: still awake from Sunday until 02:00, asleep 02:00-09:00, awake 09:00-24:00.
    expect(fmt(r.windows)).toEqual(['00:00-02:00', '09:00-00:00']);
    expect(r.totalAvailableMinutes).toBe(2 * 60 + 15 * 60);
    expect(r.protected.every((p) => p.end > p.start)).toBe(true);
    expect(fmt(r.protected.filter((p) => p.kind === 'sleep'))).toEqual(['02:00-09:00']);
  });

  it('treats the whole day as awake when no routine is configured', () => {
    const r = run({ routine: null });
    expect(r.totalAvailableMinutes).toBe(24 * 60);
  });
});

describe('fixed vs flexible blocks', () => {
  it('removes both fixed and flexible blocks from free time but labels them distinctly', () => {
    const r = run({
      blocks: [
        block({ title: 'Lecture', dayOfWeek: 1, startTime: '10:00', endTime: '12:00' }),
        block({
          title: 'Gym',
          category: 'exercise',
          flexibility: 'flexible',
          dayOfWeek: 1,
          startTime: '18:00',
          endTime: '19:00',
        }),
      ],
    });
    expect(fmt(r.windows)).toEqual(['07:00-10:00', '12:00-18:00', '19:00-23:00']);
    expect(r.protected.find((p) => p.label === 'Lecture')?.kind).toBe('fixed');
    expect(r.protected.find((p) => p.label === 'Gym')?.kind).toBe('flexible');
  });

  it('applies weekly blocks only on their weekday', () => {
    const blocks = [
      block({ title: 'Lecture', dayOfWeek: 1, startTime: '10:00', endTime: '12:00' }),
    ];
    expect(run({ blocks, date: MON }).totalAvailableMinutes).toBe(14 * 60);
    expect(run({ blocks, date: TUE }).totalAvailableMinutes).toBe(16 * 60);
  });

  it('merges overlapping blocks without double-subtracting', () => {
    const r = run({
      blocks: [
        block({ id: 'a', dayOfWeek: 1, startTime: '10:00', endTime: '12:00' }),
        block({ id: 'b', dayOfWeek: 1, startTime: '11:00', endTime: '13:00' }),
        block({ id: 'c', dayOfWeek: 1, startTime: '11:30', endTime: '11:45' }),
      ],
    });
    expect(fmt(r.windows)).toEqual(['07:00-10:00', '13:00-23:00']);
    expect(r.totalAvailableMinutes).toBe(13 * 60);
  });

  it('handles a block that runs past midnight', () => {
    const r = run({
      routine: { wakeTime: '07:00', sleepTime: '02:00' },
      blocks: [block({ title: 'Night shift', dayOfWeek: 0, startTime: '22:00', endTime: '01:00' })],
    });
    // Sunday's 22:00-01:00 block eats Monday 00:00-01:00.
    expect(fmt(r.windows)[0]).toBe('01:00-02:00');
  });
});

describe('break protection', () => {
  it('adds a buffer after each commitment', () => {
    const r = run({
      breakBufferMinutes: 15,
      blocks: [block({ title: 'Lecture', dayOfWeek: 1, startTime: '10:00', endTime: '12:00' })],
    });
    expect(fmt(r.windows)).toEqual(['07:00-10:00', '12:15-23:00']);
    expect(fmt(r.protected.filter((p) => p.kind === 'break_buffer'))).toEqual(['12:00-12:15']);
  });

  it('treats break blocks as protected even when marked flexible', () => {
    const r = run({
      breakBufferMinutes: 10,
      blocks: [
        block({
          title: 'Lunch',
          category: 'break',
          flexibility: 'flexible',
          dayOfWeek: 1,
          startTime: '13:00',
          endTime: '14:00',
        }),
      ],
    });
    expect(r.protected.find((p) => p.label === 'Lunch')?.kind).toBe('fixed');
    // No extra buffer after an explicit break.
    expect(fmt(r.windows)).toEqual(['07:00-13:00', '14:00-23:00']);
  });

  it('drops free slivers shorter than the minimum slot', () => {
    const r = run({
      blocks: [
        block({ id: 'a', dayOfWeek: 1, startTime: '09:00', endTime: '10:00' }),
        block({ id: 'b', dayOfWeek: 1, startTime: '10:10', endTime: '11:00' }),
      ],
    });
    expect(fmt(r.windows)).toEqual(['07:00-09:00', '11:00-23:00']);
  });
});

describe('temporary overrides', () => {
  const weekly = block({ title: 'Lecture', dayOfWeek: 4, startTime: '09:00', endTime: '11:00' });
  const errand = block({
    id: 'tmp',
    title: 'Family errand',
    category: 'other',
    specificDate: THU,
    startTime: '16:00',
    endTime: '18:00',
  });

  it('reduces availability only on the specific date', () => {
    const thu = run({ date: THU, blocks: [weekly, errand] });
    expect(thu.totalAvailableMinutes).toBe(16 * 60 - 2 * 60 - 2 * 60);
    const nextThu = run({ date: '2026-12-17', blocks: [weekly, errand] });
    expect(nextThu.totalAvailableMinutes).toBe(16 * 60 - 2 * 60);
  });

  it('subtracts one-off calendar events but ignores deadlines', () => {
    const r = run({
      events: [
        {
          id: 'e1',
          title: 'Doctor',
          eventType: 'personal',
          flexibility: 'fixed',
          start: at(MON, '15:00'),
          end: at(MON, '16:00'),
        },
        {
          id: 'e2',
          title: 'Essay due',
          eventType: 'deadline',
          flexibility: 'fixed',
          start: at(MON, '17:00'),
          end: at(MON, '17:00'),
        },
      ],
    });
    expect(fmt(r.windows)).toEqual(['07:00-15:00', '16:00-23:00']);
  });

  it('expands recurring calendar events', () => {
    const r = run({
      date: TUE,
      events: [
        {
          id: 'e',
          title: 'Lab',
          eventType: 'class',
          flexibility: 'fixed',
          start: at('2026-12-01', '10:00'),
          end: at('2026-12-01', '12:00'),
          rrule: 'FREQ=WEEKLY;BYDAY=TU',
        },
      ],
    });
    expect(fmt(r.windows)).toEqual(['07:00-10:00', '12:00-23:00']);
  });
});

describe('multi-day ranges and DST', () => {
  it('reports per-day availability across a week', () => {
    const r = computeAvailability({
      timezone: TZ,
      range: {
        start: localDayInterval(MON, TZ).start,
        end: localDayInterval('2026-12-13', TZ).end,
      },
      routine: { wakeTime: '07:00', sleepTime: '23:00' },
      blocks: [],
      breakBufferMinutes: 0,
    });
    expect(r.byDate.map((d) => d.availableMinutes)).toEqual(Array(7).fill(16 * 60));
    expect(r.totalAvailableMinutes).toBe(7 * 16 * 60);
  });

  it('keeps wall-clock routine times across a DST change', () => {
    const NY = 'America/New_York';
    const day = '2026-11-01'; // DST ends 02:00 -> 01:00
    const r = computeAvailability({
      timezone: NY,
      range: localDayInterval(day, NY),
      routine: { wakeTime: '07:00', sleepTime: '23:00' },
      blocks: [],
      breakBufferMinutes: 0,
    });
    expect(fmt(r.windows, NY)).toEqual(['07:00-23:00']);
    expect(r.totalAvailableMinutes).toBe(16 * 60);
  });
});

describe('findConflicts', () => {
  const r = run({
    breakBufferMinutes: 10,
    blocks: [
      block({ title: 'Lecture', dayOfWeek: 1, startTime: '10:00', endTime: '12:00' }),
      block({
        title: 'Gym',
        category: 'exercise',
        flexibility: 'flexible',
        dayOfWeek: 1,
        startTime: '18:00',
        endTime: '19:00',
      }),
    ],
  });

  it('flags overlap with a fixed block as blocking', () => {
    const c = findConflicts({ start: at(MON, '11:00'), end: at(MON, '12:30') }, r.protected);
    expect(c.map((x) => [x.label, x.severity])).toEqual([
      ['Lecture', 'blocking'],
      ['Break', 'warning'],
    ]);
  });

  it('flags sleep as blocking and flexible as warning', () => {
    const late = findConflicts({ start: at(MON, '22:30'), end: at(MON, '23:30') }, r.protected);
    expect(late[0]).toMatchObject({ kind: 'sleep', severity: 'blocking' });
    const gym = findConflicts({ start: at(MON, '18:30'), end: at(MON, '19:00') }, r.protected);
    expect(gym[0]).toMatchObject({ kind: 'flexible', severity: 'warning' });
  });

  it('returns nothing for a session inside a free window, and detects session overlap', () => {
    const slot = { start: at(MON, '14:00'), end: at(MON, '15:00') };
    expect(findConflicts(slot, r.protected)).toEqual([]);
    const other = [{ id: 's', title: 'Other', start: at(MON, '14:30'), end: at(MON, '15:30') }];
    expect(findConflicts(slot, r.protected, other)).toHaveLength(1);
    expect(
      findConflicts(slot, r.protected, other)[0]!.end -
        findConflicts(slot, r.protected, other)[0]!.start,
    ).toBe(30 * MINUTE_MS);
  });
});
