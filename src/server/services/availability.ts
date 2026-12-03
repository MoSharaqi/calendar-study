import 'server-only';

import { toIso, type Interval } from '@/lib/timezone';
import type { Db } from '../db/client';
import type { CalendarEventRow, ProfileRow } from '../db/types';
import {
  computeAvailability,
  type AvailabilityResult,
  type CalendarEventInput,
} from '../engines/scheduling/availability';
import { rows } from './_db';
import { getProfile } from './profile';
import { getRoutineWithBlocks } from './routines';

export interface AvailabilityContext {
  profile: ProfileRow;
  result: AvailabilityResult;
}

/** Calendar events that can overlap `range`: one-offs in range plus every recurring series. */
export async function loadEventsTouching(
  db: Db,
  userId: string,
  range: Interval,
): Promise<CalendarEventRow[]> {
  const [oneOff, recurring] = await Promise.all([
    db
      .from('calendar_events')
      .select('*')
      .eq('user_id', userId)
      .is('recurrence_rule', null)
      .lt('start_at', toIso(range.end))
      .gte('end_at', toIso(range.start)),
    db
      .from('calendar_events')
      .select('*')
      .eq('user_id', userId)
      .not('recurrence_rule', 'is', null)
      .lt('start_at', toIso(range.end)),
  ]);
  return [...rows<CalendarEventRow>(oneOff), ...rows<CalendarEventRow>(recurring)];
}

export function toEventInput(e: CalendarEventRow): CalendarEventInput {
  return {
    id: e.id,
    title: e.title,
    eventType: e.event_type,
    flexibility: e.flexibility,
    start: Date.parse(e.start_at),
    end: Date.parse(e.end_at),
    rrule: e.recurrence_rule,
  };
}

export async function loadAvailability(
  db: Db,
  userId: string,
  range: Interval,
  preloaded?: { profile?: ProfileRow; events?: CalendarEventRow[] },
): Promise<AvailabilityContext> {
  const [profile, routine, events] = await Promise.all([
    preloaded?.profile ?? getProfile(db, userId),
    getRoutineWithBlocks(db, userId),
    preloaded?.events ?? loadEventsTouching(db, userId, range),
  ]);

  const result = computeAvailability({
    timezone: profile.timezone,
    range,
    breakBufferMinutes: profile.break_buffer_minutes,
    routine: { wakeTime: routine.wake_time, sleepTime: routine.sleep_time },
    blocks: routine.blocks.map((b) => ({
      id: b.id,
      title: b.title,
      category: b.category,
      flexibility: b.flexibility,
      dayOfWeek: b.day_of_week,
      specificDate: b.specific_date,
      startTime: b.start_time,
      endTime: b.end_time,
    })),
    events: events.map(toEventInput),
  });
  return { profile, result };
}

/** JSON-friendly shape of an availability result. */
export function serializeAvailability(timezone: string, r: AvailabilityResult) {
  return {
    timezone,
    totalAvailableMinutes: r.totalAvailableMinutes,
    totalAvailableHours: Math.round((r.totalAvailableMinutes / 60) * 10) / 10,
    windows: r.windows.map((w) => ({ start: toIso(w.start), end: toIso(w.end) })),
    protected: r.protected.map((p) => ({
      start: toIso(p.start),
      end: toIso(p.end),
      kind: p.kind,
      label: p.label,
      source: p.source,
      sourceId: p.sourceId ?? null,
      category: p.category ?? null,
    })),
    byDate: r.byDate,
  };
}

export type AvailabilityDto = ReturnType<typeof serializeAvailability>;
