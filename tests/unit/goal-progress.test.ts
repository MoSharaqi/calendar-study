import { describe, expect, it } from 'vitest';
import {
  bookProgress,
  courseProgress,
  goalProgress,
  type BookLike,
  type GoalTaskLike,
  type TopicLike,
} from '@/server/engines/academic/progress';

const TZ = 'UTC';

describe('courseProgress', () => {
  const topic = (
    id: string,
    status: TopicLike['workflow_status'],
    minutes = 60,
    parent: string | null = null,
  ): TopicLike => ({
    id,
    parent_topic_id: parent,
    estimated_minutes: minutes,
    workflow_status: status,
  });

  it('counts completed vs remaining leaf topics', () => {
    const p = courseProgress([
      topic('a', 'confirmed', 60),
      topic('b', 'studying', 60),
      topic('c', 'not_started', 120),
    ]);
    expect(p).toMatchObject({
      totalTopics: 3,
      completedTopics: 1,
      remainingTopics: 2,
      percent: 25,
    });
    expect(p.remainingMinutes).toBe(180);
    expect(p.byStatus.studying).toBe(1);
  });

  it('measures parent topics through their subtopics only', () => {
    const p = courseProgress([
      topic('parent', 'not_started', 999),
      topic('s1', 'confirmed', 30, 'parent'),
      topic('s2', 'not_started', 30, 'parent'),
    ]);
    expect(p.totalTopics).toBe(2);
    expect(p.percent).toBe(50);
  });

  it('does not treat practice in progress as complete', () => {
    expect(courseProgress([topic('a', 'practice_completed')]).completedTopics).toBe(0);
  });

  it('falls back to topic count when no estimates exist, and handles empty courses', () => {
    expect(courseProgress([topic('a', 'confirmed', 0), topic('b', 'studying', 0)]).percent).toBe(
      50,
    );
    expect(courseProgress([]).percent).toBe(0);
  });
});

describe('bookProgress daily target', () => {
  const book = (over: Partial<BookLike> = {}): BookLike => ({
    total_pages: 300,
    completed_pages: 0,
    estimated_reading_minutes: 600,
    target_completion_date: '2026-12-12',
    created_at: '2026-12-03T00:00:00Z',
    ...over,
  });

  it('spreads remaining pages over the days left, including today', () => {
    // Today 2026-12-03, target 12-12 => 10 days inclusive.
    const p = bookProgress(book(), [], '2026-12-03', TZ);
    expect(p).toMatchObject({
      unit: 'pages',
      remainingUnits: 300,
      daysLeft: 10,
      dailyTarget: 30,
      pace: 'on_track',
    });
    expect(p.dailyTargetMinutes).toBe(60); // 2 min/page
    expect(p.remainingMinutes).toBe(600);
  });

  it('flags behind pace when progress lags the plan', () => {
    const p = bookProgress(book({ completed_pages: 30 }), [], '2026-12-08', TZ);
    expect(p.pace).toBe('behind');
    expect(p.dailyTarget).toBe(Math.ceil(270 / 5));
  });

  it('never divides by zero when the target is today or in the past', () => {
    const today = bookProgress(book({ completed_pages: 250 }), [], '2026-12-12', TZ);
    expect(today).toMatchObject({ pace: 'due_today', dailyTarget: 50, daysLeft: 1 });

    const overdue = bookProgress(book({ completed_pages: 250 }), [], '2026-12-20', TZ);
    expect(overdue).toMatchObject({ pace: 'overdue', dailyTarget: 50, daysLeft: 0 });
    expect(Number.isFinite(overdue.dailyTarget)).toBe(true);
  });

  it('reports completion and missing targets', () => {
    expect(bookProgress(book({ completed_pages: 300 }), [], '2026-12-20', TZ).pace).toBe(
      'completed',
    );
    const noTarget = bookProgress(book({ target_completion_date: null }), [], '2026-12-05', TZ);
    expect(noTarget).toMatchObject({ pace: 'no_target', dailyTarget: null });
  });

  it('counts completed chapter page ranges toward progress', () => {
    const p = bookProgress(
      book({ completed_pages: 10 }),
      [
        { page_start: 1, page_end: 50, is_completed: true },
        { page_start: 51, page_end: 100, is_completed: false },
      ],
      '2026-12-03',
      TZ,
    );
    expect(p.completedUnits).toBe(50);
    expect(p.chaptersCompleted).toBe(1);
  });

  it('uses chapters as the unit when total pages are unknown', () => {
    const p = bookProgress(
      book({ total_pages: 0, estimated_reading_minutes: null }),
      [
        { page_start: null, page_end: null, is_completed: true },
        { page_start: null, page_end: null, is_completed: false },
      ],
      '2026-12-03',
      TZ,
    );
    expect(p).toMatchObject({ unit: 'chapters', percent: 50, remainingUnits: 1 });
  });
});

describe('goalProgress milestones and subtasks', () => {
  const task = (
    id: string,
    done: boolean,
    milestone: string | null,
    parent: string | null = null,
    minutes = 30,
  ): GoalTaskLike => ({
    id,
    milestone_id: milestone,
    parent_task_id: parent,
    estimated_minutes: minutes,
    is_completed: done,
  });

  it('rolls up subtask completion into milestone and overall percentages', () => {
    const milestones = [
      { id: 'm1', is_completed: false },
      { id: 'm2', is_completed: false },
    ];
    const tasks = [
      task('t1', true, 'm1'),
      task('t2', false, 'm1'),
      task('t3', true, 'm2'),
      task('t3a', true, null, 't3'), // subtask inherits m2
      task('t3b', true, null, 't3'),
    ];
    const p = goalProgress(milestones, tasks);
    // Leaves: t1, t2, t3a, t3b (t3 is a parent).
    expect(p.totalTasks).toBe(4);
    expect(p.completedTasks).toBe(3);
    expect(p.percent).toBe(75);
    expect(p.milestones.find((m) => m.id === 'm1')).toMatchObject({
      percent: 50,
      isCompleted: false,
    });
    expect(p.milestones.find((m) => m.id === 'm2')).toMatchObject({
      percent: 100,
      isCompleted: true,
      totalTasks: 2,
    });
    expect(p.milestonesCompleted).toBe(1);
    expect(p.remainingMinutes).toBe(30);
  });

  it('uses milestone completion when there are no tasks', () => {
    const p = goalProgress(
      [
        { id: 'm1', is_completed: true },
        { id: 'm2', is_completed: false },
      ],
      [],
    );
    expect(p.percent).toBe(50);
  });

  it('is 0% for an empty active goal and 100% for an empty completed goal', () => {
    expect(goalProgress([], []).percent).toBe(0);
    expect(goalProgress([], [], 'completed').percent).toBe(100);
  });

  it('survives a cyclic parent chain', () => {
    const p = goalProgress([], [task('a', false, null, 'b'), task('b', false, null, 'a')]);
    expect(p.totalTasks).toBe(0);
  });
});
