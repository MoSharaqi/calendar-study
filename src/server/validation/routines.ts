import { z } from 'zod';
import { flexibility, instant, localDate, shortText, wallTime } from './common';

export const routineCategory = z.enum(['class', 'commute', 'meal', 'exercise', 'break', 'other']);

export const routineUpdateSchema = z
  .object({
    wake_time: wallTime,
    sleep_time: wallTime,
    break_buffer_minutes: z.number().int().min(0).max(120).optional(),
  })
  .strict()
  .refine((r) => r.wake_time !== r.sleep_time, 'Wake and sleep times must differ');

const blockFields = z.object({
  title: shortText(200),
  category: routineCategory,
  flexibility,
  day_of_week: z.number().int().min(0).max(6).nullable().optional(),
  specific_date: localDate.nullable().optional(),
  start_time: wallTime,
  end_time: wallTime,
});

const exactlyOneSchedule = (b: { day_of_week?: number | null; specific_date?: string | null }) =>
  (b.day_of_week == null) !== (b.specific_date == null);

export const routineBlockCreateSchema = blockFields
  .strict()
  .refine(exactlyOneSchedule, 'Set exactly one of day_of_week (weekly) or specific_date (one-off)')
  .refine((b) => b.start_time !== b.end_time, 'Start and end times must differ');

export const routineBlockUpdateSchema = blockFields
  .partial()
  .strict()
  .refine((o) => Object.keys(o).length > 0, 'No fields to update');

export const availabilityQuerySchema = z
  .object({ from: instant, to: instant })
  .refine((r) => Date.parse(r.to) > Date.parse(r.from), 'to must be after from')
  .refine(
    (r) => Date.parse(r.to) - Date.parse(r.from) <= 62 * 86_400_000,
    'Range may not exceed 62 days',
  );
