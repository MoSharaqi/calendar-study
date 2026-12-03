import { z } from 'zod';
import { isValidTimeZone } from '@/lib/timezone';
import { isValidRRule } from '@/lib/recurrence';

export const uuid = z.uuid();

/** `HH:MM` or `HH:MM:SS` wall-clock time, normalized to `HH:MM`. */
export const wallTime = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Expected HH:MM')
  .transform((t) => t.slice(0, 5));

export const localDate = z.iso.date();
/** ISO-8601 instant with explicit offset or `Z`; stored as UTC. */
export const instant = z.iso.datetime({ offset: true });

export const timeZone = z.string().refine(isValidTimeZone, 'Unknown IANA time zone');
export const rrule = z.string().max(500).refine(isValidRRule, 'Unsupported recurrence rule');

export const flexibility = z.enum(['fixed', 'flexible']);
export const goalStatus = z.enum(['active', 'completed', 'archived']);

export const shortText = (max = 200) => z.string().trim().min(1).max(max);
export const optionalText = (max = 5000) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

/** Query `?from=ISO&to=ISO` with a sane maximum span. */
export const rangeQuery = z
  .object({ from: instant, to: instant })
  .refine((r) => Date.parse(r.to) > Date.parse(r.from), 'to must be after from')
  .refine(
    (r) => Date.parse(r.to) - Date.parse(r.from) <= 62 * 86_400_000,
    'Range may not exceed 62 days',
  );

/** Reject PATCH bodies that change nothing. */
export function nonEmpty<T extends z.ZodObject>(schema: T) {
  return schema.refine((o) => Object.keys(o).length > 0, 'No fields to update');
}
