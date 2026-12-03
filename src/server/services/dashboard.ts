import 'server-only';

import { formatDateTime } from '@/lib/format';
import { localDayInterval, todayIn, toIso, type Interval } from '@/lib/timezone';
import type { Db } from '../db/client';
import type { GoalTaskRow, StudySessionRow, TopicRow } from '../db/types';
import { findConflicts } from '../engines/scheduling/availability';
import { rows } from './_db';
import { loadAvailability } from './availability';
import { listBooks } from './books';
import { listSessions } from './calendar';
import { listCourses } from './courses';
import { listGoals } from './goals';
import { getProfile } from './profile';

export type AlertSeverity = 'critical' | 'warning' | 'info';

export interface AlertDto {
  id: string;
  kind:
    | 'overdue_task'
    | 'overdue_topic'
    | 'missed_session'
    | 'conflict'
    | 'reading_behind'
    | 'goal_overdue';
  severity: AlertSeverity;
  title: string;
  detail: string;
  href: string;
}

export interface TopPriorityDto {
  kind: 'session' | 'goal_task' | 'topic';
  id: string;
  title: string;
  reason: string;
  start_at: string | null;
  href: string;
}

const isOpen = (s: StudySessionRow) => s.status === 'planned' || s.status === 'in_progress';

export async function getDashboard(db: Db, userId: string, date?: string, now = Date.now()) {
  const profile = await getProfile(db, userId);
  const tz = profile.timezone;
  const day = date ?? todayIn(tz, now);
  const range: Interval = localDayInterval(day, tz);
  const endOfDayIso = toIso(range.end);

  const [{ result: availability }, sessions, courses, books, goals, dueTasksRes, dueTopicsRes] =
    await Promise.all([
      loadAvailability(db, userId, range, { profile }),
      listSessions(db, userId, range),
      listCourses(db, userId),
      listBooks(db, userId, tz, day),
      listGoals(db, userId),
      db
        .from('goal_tasks')
        .select('id, goal_id, title, due_at')
        .eq('user_id', userId)
        .eq('is_completed', false)
        .lt('due_at', endOfDayIso)
        .order('due_at', { ascending: true })
        .limit(50),
      db
        .from('topics')
        .select('id, course_id, title, due_at, workflow_status')
        .eq('user_id', userId)
        .neq('workflow_status', 'confirmed')
        .lt('due_at', endOfDayIso)
        .order('due_at', { ascending: true })
        .limit(50),
    ]);

  const dueTasks = rows<Pick<GoalTaskRow, 'id' | 'goal_id' | 'title' | 'due_at'>>(dueTasksRes);
  const dueTopics = rows<Pick<TopicRow, 'id' | 'course_id' | 'title' | 'due_at'>>(dueTopicsRes);

  const active = sessions.filter((s) => s.status !== 'cancelled');
  const open = active.filter(isOpen);
  const completed = active.filter((s) => s.status === 'completed');
  const plannedMinutes = active.reduce((n, s) => n + s.planned_minutes, 0);
  const remainingPlannedMinutes = open.reduce((n, s) => n + s.planned_minutes, 0);

  // ------------------------------------------------------------------ alerts
  const alerts: AlertDto[] = [];
  for (const t of dueTasks) {
    if (t.due_at && Date.parse(t.due_at) < now) {
      alerts.push({
        id: `task-${t.id}`,
        kind: 'overdue_task',
        severity: 'critical',
        title: `Overdue: ${t.title}`,
        detail: `Was due ${formatDateTime(t.due_at, tz)}`,
        href: `/goals#goal-${t.goal_id}`,
      });
    }
  }
  for (const t of dueTopics) {
    if (t.due_at && Date.parse(t.due_at) < now) {
      alerts.push({
        id: `topic-${t.id}`,
        kind: 'overdue_topic',
        severity: 'critical',
        title: `Topic overdue: ${t.title}`,
        detail: `Was due ${formatDateTime(t.due_at, tz)}`,
        href: `/courses#course-${t.course_id}`,
      });
    }
  }
  for (const s of open) {
    if (Date.parse(s.planned_end_at) < now && s.status === 'planned') {
      alerts.push({
        id: `missed-${s.id}`,
        kind: 'missed_session',
        severity: 'warning',
        title: `Not logged: ${s.title}`,
        detail: 'Mark it completed or missed so progress stays accurate.',
        href: `/calendar?date=${day}&session=${s.id}`,
      });
    }
  }
  for (const s of open) {
    const hits = findConflicts(
      { start: Date.parse(s.planned_start_at), end: Date.parse(s.planned_end_at) },
      availability.protected,
    ).filter((c) => c.severity === 'blocking');
    if (hits.length > 0) {
      alerts.push({
        id: `conflict-${s.id}`,
        kind: 'conflict',
        severity: 'warning',
        title: `Conflict: ${s.title}`,
        detail: `Overlaps ${hits.map((h) => h.label).join(', ')}`,
        href: `/calendar?date=${day}&session=${s.id}`,
      });
    }
  }
  for (const b of books) {
    if (b.status !== 'active') continue;
    const p = b.progress;
    if (p.pace === 'behind' || p.pace === 'overdue' || p.pace === 'due_today') {
      alerts.push({
        id: `book-${b.id}`,
        kind: 'reading_behind',
        severity: p.pace === 'overdue' ? 'critical' : 'warning',
        title: p.pace === 'overdue' ? `Reading target passed: ${b.title}` : `Behind on: ${b.title}`,
        detail: `${p.remainingUnits} ${p.unit} left · read ${p.dailyTarget} ${p.unit} today to catch up`,
        href: `/books#book-${b.id}`,
      });
    }
  }
  for (const g of goals) {
    if (g.status === 'active' && g.target_date && g.target_date < day && g.progress.percent < 100) {
      alerts.push({
        id: `goal-${g.id}`,
        kind: 'goal_overdue',
        severity: 'warning',
        title: `Goal past target date: ${g.title}`,
        detail: `${g.progress.percent}% complete`,
        href: `/goals#goal-${g.id}`,
      });
    }
  }
  const order: Record<AlertSeverity, number> = { critical: 0, warning: 1, info: 2 };
  alerts.sort((a, b) => order[a.severity] - order[b.severity]);

  // ------------------------------------------------------------------ top priority
  let topPriority: TopPriorityDto | null = null;
  const nextSession = [...open].sort(
    (a, b) =>
      a.priority_rank - b.priority_rank || a.planned_start_at.localeCompare(b.planned_start_at),
  )[0];
  const overdueTask = dueTasks[0];
  const overdueTopic = dueTopics[0];
  if (nextSession) {
    topPriority = {
      kind: 'session',
      id: nextSession.id,
      title: nextSession.title,
      reason:
        nextSession.status === 'in_progress'
          ? 'In progress now'
          : `Priority ${nextSession.priority_rank} session today`,
      start_at: nextSession.planned_start_at,
      href: `/calendar?date=${day}&session=${nextSession.id}`,
    };
  } else if (overdueTopic) {
    topPriority = {
      kind: 'topic',
      id: overdueTopic.id,
      title: overdueTopic.title,
      reason:
        overdueTopic.due_at && Date.parse(overdueTopic.due_at) < now
          ? 'Overdue course topic'
          : 'Course topic due today',
      start_at: null,
      href: `/courses#course-${overdueTopic.course_id}`,
    };
  } else if (overdueTask) {
    topPriority = {
      kind: 'goal_task',
      id: overdueTask.id,
      title: overdueTask.title,
      reason:
        overdueTask.due_at && Date.parse(overdueTask.due_at) < now
          ? 'Overdue goal task'
          : 'Goal task due today',
      start_at: null,
      href: `/goals#goal-${overdueTask.goal_id}`,
    };
  }

  const completedTopicIds = new Set(completed.map((s) => s.topic_id).filter(Boolean));
  const dueTodayCount = dueTasks.length + dueTopics.length;

  return {
    date: day,
    timezone: tz,
    displayName: profile.display_name,
    workload: {
      availableMinutes: availability.totalAvailableMinutes,
      plannedMinutes,
      sessionCount: active.length,
      estimatedWorkloadMinutes: remainingPlannedMinutes,
      remainingTaskCount: open.length + dueTodayCount,
      overCapacity: plannedMinutes > availability.totalAvailableMinutes,
    },
    progress: {
      completedSessions: completed.length,
      remainingSessions: open.length,
      missedSessions: active.filter((s) => s.status === 'missed').length,
      actualMinutes: completed.reduce((n, s) => n + (s.actual_minutes ?? 0), 0),
      plannedMinutes,
      completedTopicsCount: completedTopicIds.size,
    },
    alerts,
    goals: {
      courses: courses
        .filter((c) => c.status === 'active')
        .map((c) => ({
          id: c.id,
          title: c.name,
          percent: c.progress.percent,
          detail: `${c.progress.completedTopics}/${c.progress.totalTopics} topics`,
        })),
      books: books
        .filter((b) => b.status === 'active')
        .map((b) => ({
          id: b.id,
          title: b.title,
          percent: b.progress.percent,
          pace: b.progress.pace,
          detail:
            b.progress.dailyTarget != null
              ? `${b.progress.dailyTarget} ${b.progress.unit}/day · ${b.progress.remainingUnits} left`
              : `${b.progress.remainingUnits} ${b.progress.unit} left`,
        })),
      achievements: goals
        .filter((g) => g.status === 'active')
        .map((g) => ({
          id: g.id,
          title: g.title,
          percent: g.progress.percent,
          detail: `${g.progress.completedTasks}/${g.progress.totalTasks} tasks`,
        })),
    },
    topPriority,
    sessions: active.map((s) => ({
      id: s.id,
      title: s.title,
      status: s.status,
      planned_start_at: s.planned_start_at,
      planned_end_at: s.planned_end_at,
      planned_minutes: s.planned_minutes,
      priority_rank: s.priority_rank,
    })),
  };
}

export type DashboardDto = Awaited<ReturnType<typeof getDashboard>>;
