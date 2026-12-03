import { z } from 'zod';
import { optionalText, shortText, timeZone } from './common';

export const profileUpdateSchema = z
  .object({
    display_name: shortText(100),
    timezone: timeZone,
    default_session_minutes: z.number().int().min(10).max(240),
    break_buffer_minutes: z.number().int().min(0).max(120),
    active_semester: optionalText(100),
  })
  .partial()
  .strict()
  .refine((o) => Object.keys(o).length > 0, 'No fields to update');

export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters');

export const registerSchema = z.object({
  email: z.email().max(320),
  password: passwordSchema,
  display_name: shortText(100),
  timezone: timeZone.optional(),
});

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1, 'Password is required'),
});
