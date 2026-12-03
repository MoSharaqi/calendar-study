/**
 * Academic Engine — goal progress calculators (courses, books, personal achievements).
 *
 * These measure *coverage* progress only. Academic readiness is a separate,
 * evidence-based calculation (Constitution §IV) and must not be derived from here.
 */
import { daysBetween, toLocalDate } from '@/lib/timezone';
import type { TopicWorkflowStatus } from '@/server/db/types';

// ---------------------------------------------------------------------------- Courses

export interface TopicLike {
  id: string;
  parent_topic_id: string | null;
  estimated_minutes: number;
  workflow_status: TopicWorkflowStatus;
}

export interface CourseProgress {
  totalTopics: number;
  completedTopics: number;
  remainingTopics: number;
  totalMinutes: number;
  completedMinutes: number;
  remainingMinutes: number;
  percent: number;
  byStatus: Record<TopicWorkflowStatus, number>;
}

/** A topic counts as complete only once the student confirms completion. */
export const TOPIC_DONE: TopicWorkflowStatus = 'confirmed';

/**
 * Progress over *leaf* topics: a parent topic with subtopics is a container whose
 * work is its children, so counting both would double-count.
 */
export function courseProgress(topics: readonly TopicLike[]): CourseProgress {
  const parents = new Set(topics.map((t) => t.parent_topic_id).filter((id): id is string => !!id));
  const leaves = topics.filter((t) => !parents.has(t.id));

  const byStatus: Record<TopicWorkflowStatus, number> = {
    not_started: 0,
    studying: 0,
    practice_in_progress: 0,
    practice_completed: 0,
    confirmed: 0,
  };
  let totalMinutes = 0;
  let completedMinutes = 0;
  let completedTopics = 0;
  for (const t of leaves) {
    byStatus[t.workflow_status]++;
    totalMinutes += t.estimated_minutes;
    if (t.workflow_status === TOPIC_DONE) {
      completedTopics++;
      completedMinutes += t.estimated_minutes;
    }
  }

  // Weight by estimated effort when estimates exist; otherwise by topic count.
  const percent =
    totalMinutes > 0
      ? pct(completedMinutes, totalMinutes)
      : leaves.length > 0
        ? pct(completedTopics, leaves.length)
        : 0;

  return {
    totalTopics: leaves.length,
    completedTopics,
    remainingTopics: leaves.length - completedTopics,
    totalMinutes,
    completedMinutes,
    remainingMinutes: totalMinutes - completedMinutes,
    percent,
    byStatus,
  };
}

// ---------------------------------------------------------------------------- Books

export interface BookLike {
  total_pages: number;
  completed_pages: number;
  estimated_reading_minutes: number | null;
  target_completion_date: string | null;
  created_at: string;
}

export interface ChapterLike {
  page_start: number | null;
  page_end: number | null;
  is_completed: boolean;
}

export type ReadingPace =
  'completed' | 'no_target' | 'on_track' | 'behind' | 'due_today' | 'overdue';

export interface BookProgress {
  unit: 'pages' | 'chapters';
  totalUnits: number;
  completedUnits: number;
  remainingUnits: number;
  percent: number;
  chaptersTotal: number;
  chaptersCompleted: number;
  remainingMinutes: number;
  /** Units to read per day (including today) to finish by the target date; null without a target. */
  dailyTarget: number | null;
  dailyTargetMinutes: number | null;
  /** Days left including today; 0 when the target date has passed. */
  daysLeft: number | null;
  pace: ReadingPace;
}

/** Assumed reading speed when the student has not estimated total reading time. */
export const DEFAULT_MINUTES_PER_PAGE = 2;
export const DEFAULT_MINUTES_PER_CHAPTER = 30;

export function bookProgress(
  book: BookLike,
  chapters: readonly ChapterLike[],
  today: string,
  tz: string,
): BookProgress {
  const chaptersCompleted = chapters.filter((c) => c.is_completed).length;
  const usePages = book.total_pages > 0 || chapters.length === 0;

  let totalUnits: number;
  let completedUnits: number;
  let minutesPerUnit: number;
  if (usePages) {
    // Completed chapters with page ranges count as read, even if the page counter lags.
    const chapterPages = chapters
      .filter((c) => c.is_completed && c.page_start != null && c.page_end != null)
      .reduce((sum, c) => sum + ((c.page_end ?? 0) - (c.page_start ?? 0) + 1), 0);
    totalUnits = book.total_pages;
    completedUnits = Math.min(totalUnits, Math.max(book.completed_pages, chapterPages));
    minutesPerUnit =
      book.estimated_reading_minutes && book.total_pages > 0
        ? book.estimated_reading_minutes / book.total_pages
        : DEFAULT_MINUTES_PER_PAGE;
  } else {
    totalUnits = chapters.length;
    completedUnits = chaptersCompleted;
    minutesPerUnit = book.estimated_reading_minutes
      ? book.estimated_reading_minutes / chapters.length
      : DEFAULT_MINUTES_PER_CHAPTER;
  }

  const remainingUnits = Math.max(0, totalUnits - completedUnits);
  const base = {
    unit: usePages ? ('pages' as const) : ('chapters' as const),
    totalUnits,
    completedUnits,
    remainingUnits,
    percent: totalUnits > 0 ? pct(completedUnits, totalUnits) : 0,
    chaptersTotal: chapters.length,
    chaptersCompleted,
    remainingMinutes: Math.ceil(remainingUnits * minutesPerUnit),
  };

  const daily = (units: number) => ({
    dailyTarget: units,
    dailyTargetMinutes: Math.ceil(units * minutesPerUnit),
  });

  if (totalUnits > 0 && remainingUnits === 0) {
    return { ...base, dailyTarget: 0, dailyTargetMinutes: 0, daysLeft: null, pace: 'completed' };
  }
  if (!book.target_completion_date) {
    return {
      ...base,
      dailyTarget: null,
      dailyTargetMinutes: null,
      daysLeft: null,
      pace: 'no_target',
    };
  }

  const daysUntil = daysBetween(today, book.target_completion_date);
  if (daysUntil < 0) {
    // Past the target: never divide by zero; everything left is due now.
    return { ...base, ...daily(remainingUnits), daysLeft: 0, pace: 'overdue' };
  }
  if (daysUntil === 0) {
    return { ...base, ...daily(remainingUnits), daysLeft: 1, pace: 'due_today' };
  }

  const daysLeft = daysUntil + 1; // today counts
  const target = Math.ceil(remainingUnits / daysLeft);

  // Behind pace if progress lags a straight line from when the book was added by more
  // than one day's worth of reading.
  const startDate = toLocalDate(book.created_at, tz);
  const planDays = Math.max(1, daysBetween(startDate, book.target_completion_date) + 1);
  const elapsedDays = Math.max(0, Math.min(planDays, daysBetween(startDate, today)));
  const expected = (totalUnits * elapsedDays) / planDays;
  const behind = completedUnits + totalUnits / planDays < expected;

  return { ...base, ...daily(target), daysLeft, pace: behind ? 'behind' : 'on_track' };
}

// ---------------------------------------------------------------------------- Goals

export interface MilestoneLike {
  id: string;
  is_completed: boolean;
}

export interface GoalTaskLike {
  id: string;
  milestone_id: string | null;
  parent_task_id: string | null;
  estimated_minutes: number;
  is_completed: boolean;
}

export interface MilestoneProgress {
  id: string;
  totalTasks: number;
  completedTasks: number;
  percent: number;
  isCompleted: boolean;
}

export interface GoalProgress {
  totalTasks: number;
  completedTasks: number;
  remainingMinutes: number;
  percent: number;
  milestonesTotal: number;
  milestonesCompleted: number;
  milestones: MilestoneProgress[];
}

/**
 * Progress over leaf tasks (a task with subtasks is measured by its subtasks).
 * Subtasks inherit their parent's milestone when they don't set their own.
 */
export function goalProgress(
  milestones: readonly MilestoneLike[],
  tasks: readonly GoalTaskLike[],
  goalStatus: 'active' | 'completed' | 'archived' = 'active',
): GoalProgress {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const parents = new Set(tasks.map((t) => t.parent_task_id).filter((id): id is string => !!id));
  const leaves = tasks.filter((t) => !parents.has(t.id));

  const milestoneOf = (t: GoalTaskLike): string | null => {
    const seen = new Set<string>();
    let cur: GoalTaskLike | undefined = t;
    while (cur && !seen.has(cur.id)) {
      if (cur.milestone_id) return cur.milestone_id;
      seen.add(cur.id);
      cur = cur.parent_task_id ? byId.get(cur.parent_task_id) : undefined;
    }
    return null;
  };

  const ms: MilestoneProgress[] = milestones.map((m) => {
    const own = leaves.filter((t) => milestoneOf(t) === m.id);
    const done = own.filter((t) => t.is_completed).length;
    const isCompleted = m.is_completed || (own.length > 0 && done === own.length);
    return {
      id: m.id,
      totalTasks: own.length,
      completedTasks: done,
      percent: own.length > 0 ? pct(done, own.length) : isCompleted ? 100 : 0,
      isCompleted,
    };
  });

  const completedTasks = leaves.filter((t) => t.is_completed).length;
  const milestonesCompleted = ms.filter((m) => m.isCompleted).length;

  let percent: number;
  if (leaves.length > 0) percent = pct(completedTasks, leaves.length);
  else if (ms.length > 0) percent = pct(milestonesCompleted, ms.length);
  else percent = goalStatus === 'completed' ? 100 : 0;

  return {
    totalTasks: leaves.length,
    completedTasks,
    remainingMinutes: leaves
      .filter((t) => !t.is_completed)
      .reduce((s, t) => s + t.estimated_minutes, 0),
    percent,
    milestonesTotal: ms.length,
    milestonesCompleted,
    milestones: ms,
  };
}

function pct(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0;
}
