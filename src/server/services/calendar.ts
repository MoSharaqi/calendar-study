import 'server-only';

import { z } from 'zod';
import { expandOccurrences } from '@/lib/recurrence';
import {
  localDateRangeInterval,
  MINUTE_MS,
  toIso,
  toLocalDate,
  type Interval,
} from '@/lib/timezone';
import type { Db } from '../db/client';
import type {
  BookRow,
  CalendarEventRow,
  GoalRow,
  GoalTaskRow,
  StudySessionRow,
  TopicRow,
} from '../db/types';
import { findConflicts, type Conflict } from '../engines/scheduling/availability';
import { badRequest } from '../http';
import type {
  calendarEventCreateSchema,
  calendarEventUpdateSchema,
  studySessionCreateSchema,
  studySessionUpdateSchema,
} from '../validation/calendar';
import { one, rows } from './_db';
import { loadAvailability, loadEventsTouching } from './availability';
import { getProfile } from './profile';

// ----------------------------------------------------------------------------- Events

export interface EventOccurrenceDto {
  event_id: string;
  title: string;
  event_type: CalendarEventRow['event_type'];
  flexibility: CalendarEventRow['flexibility'];
  start_at: string;
  end_at: string;
  is_recurring: boolean;
  recurrence_rule: string | null;
  course_id: string | null;
  /** The series' own start/end (for editing). */
  series_start_at: string;
  series_end_at: string;
}

export function expandEvents(
  events: CalendarEventRow[],
  range: Interval,
  tz: string,
): EventOccurrenceDto[] {
  const out: EventOccurrenceDto[] = [];
  for (const e of events) {
    const occ = expandOccurrences(
      { start: Date.parse(e.start_at), end: Date.parse(e.end_at), rrule: e.recurrence_rule },
      range,
      tz,
    );
    for (const o of occ) {
      out.push({
        event_id: e.id,
        title: e.title,
        event_type: e.event_type,
        flexibility: e.flexibility,
        start_at: toIso(o.start),
        end_at: toIso(o.end),
        is_recurring: !!e.recurrence_rule,
        recurrence_rule: e.recurrence_rule,
        course_id: e.course_id,
        series_start_at: e.start_at,
        series_end_at: e.end_at,
      });
    }
  }
  return out.sort((a, b) => a.start_at.localeCompare(b.start_at));
}

export interface DeadlineDto {
  kind: 'event' | 'topic' | 'goal_task' | 'book' | 'goal';
  id: string;
  title: string;
  /** Local date the deadline falls on. */
  date: string;
  at: string | null;
}

/** Everything due within `range`: deadline events, topic/task due dates, book/goal targets. */
export async function listDeadlines(
  db: Db,
  userId: string,
  range: Interval,
  tz: string,
  occurrences?: EventOccurrenceDto[],
): Promise<DeadlineDto[]> {
  const fromIso = toIso(range.start);
  const toIsoStr = toIso(range.end);
  const fromDate = toLocalDate(range.start, tz);
  const toDate = toLocalDate(range.end - 1, tz);

  const [topics, tasks, books, goals] = await Promise.all([
    db
      .from('topics')
      .select('id, title, due_at, workflow_status')
      .eq('user_id', userId)
      .gte('due_at', fromIso)
      .lt('due_at', toIsoStr)
      .neq('workflow_status', 'confirmed'),
    db
      .from('goal_tasks')
      .select('id, title, due_at')
      .eq('user_id', userId)
      .gte('due_at', fromIso)
      .lt('due_at', toIsoStr)
      .eq('is_completed', false),
    db
      .from('books')
      .select('id, title, target_completion_date')
      .eq('user_id', userId)
      .eq('status', 'active')
      .gte('target_completion_date', fromDate)
      .lte('target_completion_date', toDate),
    db
      .from('goals')
      .select('id, title, target_date')
      .eq('user_id', userId)
      .eq('status', 'active')
      .gte('target_date', fromDate)
      .lte('target_date', toDate),
  ]);

  const out: DeadlineDto[] = [];
  for (const e of occurrences ?? []) {
    if (e.event_type === 'deadline') {
      out.push({
        kind: 'event',
        id: e.event_id,
        title: e.title,
        date: toLocalDate(e.start_at, tz),
        at: e.start_at,
      });
    }
  }
  for (const t of rows<Pick<TopicRow, 'id' | 'title' | 'due_at'>>(topics)) {
    out.push({
      kind: 'topic',
      id: t.id,
      title: t.title,
      date: toLocalDate(t.due_at!, tz),
      at: t.due_at,
    });
  }
  for (const t of rows<Pick<GoalTaskRow, 'id' | 'title' | 'due_at'>>(tasks)) {
    out.push({
      kind: 'goal_task',
      id: t.id,
      title: t.title,
      date: toLocalDate(t.due_at!, tz),
      at: t.due_at,
    });
  }
  for (const b of rows<Pick<BookRow, 'id' | 'title' | 'target_completion_date'>>(books)) {
    out.push({
      kind: 'book',
      id: b.id,
      title: `Finish “${b.title}”`,
      date: b.target_completion_date!,
      at: null,
    });
  }
  for (const g of rows<Pick<GoalRow, 'id' | 'title' | 'target_date'>>(goals)) {
    out.push({ kind: 'goal', id: g.id, title: g.title, date: g.target_date!, at: null });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.at ?? '').localeCompare(b.at ?? ''));
}

export async function getCalendar(db: Db, userId: string, range: Interval) {
  const profile = await getProfile(db, userId);
  const events = await loadEventsTouching(db, userId, range);
  const [{ result }, occurrences] = await Promise.all([
    loadAvailability(db, userId, range, { profile, events }),
    Promise.resolve(expandEvents(events, range, profile.timezone)),
  ]);
  const deadlines = await listDeadlines(db, userId, range, profile.timezone, occurrences);

  // Routine occurrences: sleep, routine blocks and break buffers (calendar events are listed separately).
  const routine = result.protected
    .filter((p) => p.source !== 'calendar_event')
    .map((p) => ({
      start_at: toIso(p.start),
      end_at: toIso(p.end),
      kind: p.kind,
      label: p.label,
      source: p.source,
      block_id: p.source === 'routine_block' ? (p.sourceId ?? null) : null,
      category: p.category ?? null,
    }));

  return {
    timezone: profile.timezone,
    events: occurrences,
    routine,
    available: result.windows.map((w) => ({ start_at: toIso(w.start), end_at: toIso(w.end) })),
    byDate: result.byDate,
    deadlines,
  };
}

export type CalendarDto = Awaited<ReturnType<typeof getCalendar>>;

export async function createEvent(
  db: Db,
  userId: string,
  input: z.output<typeof calendarEventCreateSchema>,
): Promise<CalendarEventRow> {
  return one<CalendarEventRow>(
    await db
      .from('calendar_events')
      .insert({ ...input, user_id: userId })
      .select('*')
      .single(),
  );
}

export async function updateEvent(
  db: Db,
  userId: string,
  id: string,
  patch: z.output<typeof calendarEventUpdateSchema>,
): Promise<CalendarEventRow> {
  if ((patch.start_at && !patch.end_at) || (!patch.start_at && patch.end_at)) {
    const cur = one<CalendarEventRow>(
      await db.from('calendar_events').select('*').eq('id', id).eq('user_id', userId).single(),
      'Event',
    );
    const start = Date.parse(patch.start_at ?? cur.start_at);
    const end = Date.parse(patch.end_at ?? cur.end_at);
    if (end < start) throw badRequest('end_at must not be before start_at');
  }
  return one<CalendarEventRow>(
    await db
      .from('calendar_events')
      .update(patch)
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single(),
    'Event',
  );
}

export async function deleteEvent(db: Db, userId: string, id: string): Promise<void> {
  one(
    await db
      .from('calendar_events')
      .delete()
      .eq('id', id)
      .eq('user_id', userId)
      .select('id')
      .single(),
    'Event',
  );
}

// ----------------------------------------------------------------------------- Sessions

export interface ConflictDto {
  kind: Conflict['kind'];
  severity: Conflict['severity'];
  label: string;
  start_at: string;
  end_at: string;
}

const serializeConflict = (c: Conflict): ConflictDto => ({
  kind: c.kind,
  severity: c.severity,
  label: c.label,
  start_at: toIso(c.start),
  end_at: toIso(c.end),
});

export async function listSessions(
  db: Db,
  userId: string,
  range: Interval,
): Promise<StudySessionRow[]> {
  return rows<StudySessionRow>(
    await db
      .from('study_sessions')
      .select('*')
      .eq('user_id', userId)
      .lt('planned_start_at', toIso(range.end))
      .gt('planned_end_at', toIso(range.start))
      .order('planned_start_at', { ascending: true }),
  );
}

/** Sleep / fixed / flexible / break / other-session collisions for a proposed interval. */
export async function sessionConflicts(
  db: Db,
  userId: string,
  interval: Interval,
  excludeSessionId?: string,
): Promise<ConflictDto[]> {
  const [{ result }, others] = await Promise.all([
    loadAvailability(db, userId, interval),
    listSessions(db, userId, interval),
  ]);
  const otherSessions = others
    .filter((s) => s.id !== excludeSessionId && s.status !== 'cancelled')
    .map((s) => ({
      id: s.id,
      title: s.title,
      start: Date.parse(s.planned_start_at),
      end: Date.parse(s.planned_end_at),
    }));
  return findConflicts(interval, result.protected, otherSessions).map(serializeConflict);
}

type SessionCreate = z.output<typeof studySessionCreateSchema>;
type SessionUpdate = z.output<typeof studySessionUpdateSchema>;

/** Fill in parent links from child links and check they agree (topic -> course, task -> goal). */
async function resolveLinks(
  db: Db,
  userId: string,
  s: Partial<SessionCreate>,
): Promise<Partial<SessionCreate>> {
  const out = { ...s };
  if (s.topic_id) {
    const topic = one<Pick<TopicRow, 'course_id'>>(
      await db
        .from('topics')
        .select('course_id')
        .eq('id', s.topic_id)
        .eq('user_id', userId)
        .single(),
      'Topic',
    );
    if (s.course_id && s.course_id !== topic.course_id)
      throw badRequest('Topic does not belong to that course');
    out.course_id = topic.course_id;
  }
  if (s.goal_task_id) {
    const task = one<Pick<GoalTaskRow, 'goal_id'>>(
      await db
        .from('goal_tasks')
        .select('goal_id')
        .eq('id', s.goal_task_id)
        .eq('user_id', userId)
        .single(),
      'Task',
    );
    if (s.goal_id && s.goal_id !== task.goal_id)
      throw badRequest('Task does not belong to that goal');
    out.goal_id = task.goal_id;
  }
  return out;
}

/** Fill actual timing/minutes when a session is started or completed. */
function applyStatusTiming(next: Record<string, unknown>, current?: StudySessionRow): void {
  const status = next.status as string | undefined;
  const now = new Date().toISOString();
  const actualStart =
    (next.actual_start_at as string | null | undefined) ?? current?.actual_start_at ?? null;

  if (status === 'in_progress' && !actualStart) next.actual_start_at = now;

  if (status === 'completed') {
    const actualEnd =
      (next.actual_end_at as string | null | undefined) ?? current?.actual_end_at ?? null;
    if (actualStart && !actualEnd) next.actual_end_at = now;
    const end = (next.actual_end_at as string | undefined) ?? actualEnd;
    const hasMinutes = next.actual_minutes != null || current?.actual_minutes != null;
    if (!hasMinutes && actualStart && end) {
      next.actual_minutes = Math.max(
        0,
        Math.round((Date.parse(end) - Date.parse(actualStart)) / MINUTE_MS),
      );
    }
  }
}

/** Studying a not-started topic moves it to "studying" (never further: readiness needs evidence). */
async function nudgeTopic(db: Db, userId: string, session: StudySessionRow) {
  if (!session.topic_id || (session.status !== 'in_progress' && session.status !== 'completed'))
    return;
  await db
    .from('topics')
    .update({ workflow_status: 'studying' })
    .eq('id', session.topic_id)
    .eq('user_id', userId)
    .eq('workflow_status', 'not_started');
}

export async function createSession(
  db: Db,
  userId: string,
  input: SessionCreate,
): Promise<{ session: StudySessionRow; conflicts: ConflictDto[] }> {
  const linked = await resolveLinks(db, userId, input);
  const start = Date.parse(input.planned_start_at);
  const end = Date.parse(input.planned_end_at);
  const next: Record<string, unknown> = {
    ...linked,
    user_id: userId,
    planned_minutes: Math.round((end - start) / MINUTE_MS),
    source: 'manual',
    priority_source: 'manual',
  };
  applyStatusTiming(next);

  const conflicts = await sessionConflicts(db, userId, { start, end });
  const session = one<StudySessionRow>(
    await db.from('study_sessions').insert(next).select('*').single(),
  );
  await nudgeTopic(db, userId, session);
  return { session, conflicts };
}

export async function updateSession(
  db: Db,
  userId: string,
  id: string,
  patch: SessionUpdate,
): Promise<{ session: StudySessionRow; conflicts: ConflictDto[] }> {
  const current = one<StudySessionRow>(
    await db.from('study_sessions').select('*').eq('id', id).eq('user_id', userId).single(),
    'Study session',
  );
  const linked = await resolveLinks(db, userId, patch);
  const next: Record<string, unknown> = { ...linked };

  const start = Date.parse(patch.planned_start_at ?? current.planned_start_at);
  const end = Date.parse(patch.planned_end_at ?? current.planned_end_at);
  if (end <= start) throw badRequest('planned_end_at must be after planned_start_at');
  const moved = patch.planned_start_at !== undefined || patch.planned_end_at !== undefined;
  if (moved) next.planned_minutes = Math.round((end - start) / MINUTE_MS);
  applyStatusTiming(next, current);

  const session = one<StudySessionRow>(
    await db
      .from('study_sessions')
      .update(next)
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single(),
    'Study session',
  );
  await nudgeTopic(db, userId, session);
  const conflicts = moved ? await sessionConflicts(db, userId, { start, end }, id) : [];
  return { session, conflicts };
}

export async function deleteSession(db: Db, userId: string, id: string): Promise<void> {
  one(
    await db
      .from('study_sessions')
      .delete()
      .eq('id', id)
      .eq('user_id', userId)
      .select('id')
      .single(),
    'Study session',
  );
}

/** Past sessions for the history log, newest first. */
export async function listHistory(
  db: Db,
  userId: string,
  opts: { from: string; to: string; tz: string },
): Promise<StudySessionRow[]> {
  const range = localDateRangeInterval(opts.from, opts.to, opts.tz);
  return rows<StudySessionRow>(
    await db
      .from('study_sessions')
      .select('*')
      .eq('user_id', userId)
      .gte('planned_start_at', toIso(range.start))
      .lt('planned_start_at', toIso(range.end))
      .lte('planned_start_at', new Date().toISOString())
      .order('planned_start_at', { ascending: false })
      .limit(500),
  );
}
