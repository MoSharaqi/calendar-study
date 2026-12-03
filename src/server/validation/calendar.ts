import { z } from 'zod';
import { flexibility, instant, optionalText, rrule, shortText, uuid } from './common';

export const calendarEventType = z.enum(['class', 'personal', 'break', 'blocked', 'deadline']);

const eventFields = z.object({
  title: shortText(300),
  event_type: calendarEventType,
  flexibility: flexibility.optional(),
  start_at: instant,
  end_at: instant,
  recurrence_rule: rrule.nullable().optional(),
  course_id: uuid.nullable().optional(),
});

const endNotBeforeStart = (e: { start_at?: string; end_at?: string }) =>
  !e.start_at || !e.end_at || Date.parse(e.end_at) >= Date.parse(e.start_at);

export const calendarEventCreateSchema = eventFields
  .strict()
  .refine(endNotBeforeStart, 'end_at must not be before start_at');
export const calendarEventUpdateSchema = eventFields
  .partial()
  .strict()
  .refine((o) => Object.keys(o).length > 0, 'No fields to update')
  .refine(endNotBeforeStart, 'end_at must not be before start_at');

export const studyTargetType = z.enum(['course_topic', 'book', 'goal_task']);
export const studySessionStatus = z.enum([
  'planned',
  'in_progress',
  'completed',
  'missed',
  'cancelled',
]);

const MAX_SESSION_MS = 12 * 3_600_000;

const sessionFields = z.object({
  target_type: studyTargetType,
  course_id: uuid.nullable().optional(),
  topic_id: uuid.nullable().optional(),
  book_id: uuid.nullable().optional(),
  goal_id: uuid.nullable().optional(),
  goal_task_id: uuid.nullable().optional(),
  title: shortText(300),
  expected_outcome: optionalText(2000),
  priority_rank: z.number().int().min(1).max(5).optional(),
  planned_start_at: instant,
  planned_end_at: instant,
  status: studySessionStatus.optional(),
  actual_start_at: instant.nullable().optional(),
  actual_end_at: instant.nullable().optional(),
  actual_minutes: z
    .number()
    .int()
    .min(0)
    .max(24 * 60)
    .nullable()
    .optional(),
});

type SessionShape = Partial<z.infer<typeof sessionFields>>;

const validWindow = (s: SessionShape) =>
  !s.planned_start_at ||
  !s.planned_end_at ||
  (Date.parse(s.planned_end_at) > Date.parse(s.planned_start_at) &&
    Date.parse(s.planned_end_at) - Date.parse(s.planned_start_at) <= MAX_SESSION_MS);

const validActual = (s: SessionShape) =>
  !s.actual_start_at ||
  !s.actual_end_at ||
  Date.parse(s.actual_end_at) >= Date.parse(s.actual_start_at);

/** Each target type needs its own link (course_topic -> course_id, book -> book_id, goal_task -> goal_id). */
const hasTargetLink = (s: SessionShape) => {
  switch (s.target_type) {
    case 'course_topic':
      return !!s.course_id;
    case 'book':
      return !!s.book_id;
    case 'goal_task':
      return !!s.goal_id;
    default:
      return true;
  }
};

export const studySessionCreateSchema = sessionFields
  .strict()
  .refine(validWindow, 'planned_end_at must be after planned_start_at and within 12 hours')
  .refine(validActual, 'actual_end_at must not be before actual_start_at')
  .refine(hasTargetLink, 'Link the session to a course, book, or goal matching target_type');

export const studySessionUpdateSchema = sessionFields
  .partial()
  .strict()
  .refine((o) => Object.keys(o).length > 0, 'No fields to update')
  .refine(validWindow, 'planned_end_at must be after planned_start_at and within 12 hours')
  .refine(validActual, 'actual_end_at must not be before actual_start_at');

export const dashboardQuerySchema = z.object({ date: z.iso.date().optional() });
