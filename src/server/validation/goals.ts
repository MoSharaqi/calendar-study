import { z } from 'zod';
import { goalStatus, instant, localDate, optionalText, shortText, uuid } from './common';

// ---------------------------------------------------------------- Courses & topics
export const courseCreateSchema = z
  .object({
    name: shortText(200),
    description: optionalText(),
    semester: optionalText(100),
    instructor_name: optionalText(200),
    color_token: optionalText(32),
    status: goalStatus.optional(),
  })
  .strict();
export const courseUpdateSchema = courseCreateSchema
  .partial()
  .refine((o) => Object.keys(o).length > 0, 'No fields to update');

export const topicWorkflowStatus = z.enum([
  'not_started',
  'studying',
  'practice_in_progress',
  'practice_completed',
  'confirmed',
]);

const topicFields = z.object({
  title: shortText(300),
  description: optionalText(),
  parent_topic_id: uuid.nullable().optional(),
  order_index: z.number().int().min(0).max(100_000).optional(),
  estimated_minutes: z.number().int().min(0).max(10_000).optional(),
  difficulty: z.number().int().min(1).max(5).optional(),
  workflow_status: topicWorkflowStatus.optional(),
  due_at: instant.nullable().optional(),
});
export const topicCreateSchema = topicFields.strict();
export const topicUpdateSchema = topicFields
  .partial()
  .strict()
  .refine((o) => Object.keys(o).length > 0, 'No fields to update');

// ---------------------------------------------------------------- Books & chapters
const bookFields = z.object({
  title: shortText(300),
  author: optionalText(200),
  total_pages: z.number().int().min(0).max(100_000),
  completed_pages: z.number().int().min(0).max(100_000).optional(),
  estimated_reading_minutes: z.number().int().min(0).max(100_000).nullable().optional(),
  target_completion_date: localDate.nullable().optional(),
  status: goalStatus.optional(),
});

export const chapterCreateSchema = z
  .object({
    title: shortText(300),
    order_index: z.number().int().min(0).max(100_000).optional(),
    page_start: z.number().int().min(1).nullable().optional(),
    page_end: z.number().int().min(1).nullable().optional(),
    is_completed: z.boolean().optional(),
  })
  .strict()
  .refine(
    (c) => c.page_start == null || c.page_end == null || c.page_end >= c.page_start,
    'page_end must be >= page_start',
  );
export const chapterUpdateSchema = z
  .object({
    title: shortText(300),
    order_index: z.number().int().min(0).max(100_000),
    page_start: z.number().int().min(1).nullable(),
    page_end: z.number().int().min(1).nullable(),
    is_completed: z.boolean(),
  })
  .partial()
  .strict()
  .refine((o) => Object.keys(o).length > 0, 'No fields to update');

const pagesWithinTotal = (b: { total_pages?: number; completed_pages?: number }) =>
  b.total_pages === undefined ||
  b.completed_pages === undefined ||
  b.completed_pages <= b.total_pages;

export const bookCreateSchema = bookFields
  .extend({ chapters: z.array(chapterCreateSchema).max(500).optional() })
  .strict()
  .refine(pagesWithinTotal, 'completed_pages cannot exceed total_pages');
export const bookUpdateSchema = bookFields
  .partial()
  .strict()
  .refine((o) => Object.keys(o).length > 0, 'No fields to update')
  .refine(pagesWithinTotal, 'completed_pages cannot exceed total_pages');

// ---------------------------------------------------------------- Goals
export const goalCategory = z.enum(['skill', 'project', 'certification', 'other']);

const goalFields = z.object({
  title: shortText(300),
  description: optionalText(),
  category: goalCategory.optional(),
  target_date: localDate.nullable().optional(),
  status: goalStatus.optional(),
});

export const milestoneCreateSchema = z
  .object({
    title: shortText(300),
    order_index: z.number().int().min(0).max(100_000).optional(),
    due_date: localDate.nullable().optional(),
    is_completed: z.boolean().optional(),
  })
  .strict();
export const milestoneUpdateSchema = milestoneCreateSchema
  .partial()
  .refine((o) => Object.keys(o).length > 0, 'No fields to update');

export const goalTaskCreateSchema = z
  .object({
    title: shortText(300),
    milestone_id: uuid.nullable().optional(),
    parent_task_id: uuid.nullable().optional(),
    estimated_minutes: z.number().int().min(0).max(10_000).optional(),
    due_at: instant.nullable().optional(),
    is_completed: z.boolean().optional(),
  })
  .strict();
export const goalTaskUpdateSchema = goalTaskCreateSchema
  .partial()
  .refine((o) => Object.keys(o).length > 0, 'No fields to update');

export const goalCreateSchema = goalFields
  .extend({
    milestones: z
      .array(
        milestoneCreateSchema.extend({
          tasks: z
            .array(goalTaskCreateSchema.omit({ milestone_id: true, parent_task_id: true }))
            .max(200)
            .optional(),
        }),
      )
      .max(100)
      .optional(),
  })
  .strict();
export const goalUpdateSchema = goalFields
  .partial()
  .strict()
  .refine((o) => Object.keys(o).length > 0, 'No fields to update');
