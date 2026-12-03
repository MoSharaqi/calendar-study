/**
 * Row types mirroring supabase/migrations/0001_core_platform.sql.
 * Timestamps are ISO-8601 strings (UTC), dates are `YYYY-MM-DD`, times are `HH:MM:SS`.
 */

export type Flexibility = 'fixed' | 'flexible';
export type RoutineCategory = 'class' | 'commute' | 'meal' | 'exercise' | 'break' | 'other';
export type GoalStatus = 'active' | 'completed' | 'archived';
export type TopicWorkflowStatus =
  'not_started' | 'studying' | 'practice_in_progress' | 'practice_completed' | 'confirmed';
export type TopicSource = 'manual' | 'uploaded_syllabus' | 'ai_generated';
export type GoalCategory = 'skill' | 'project' | 'certification' | 'other';
export type CalendarEventType = 'class' | 'personal' | 'break' | 'blocked' | 'deadline';
export type StudyTargetType = 'course_topic' | 'book' | 'goal_task';
export type StudySessionStatus = 'planned' | 'in_progress' | 'completed' | 'missed' | 'cancelled';

interface Timestamps {
  created_at: string;
  updated_at: string;
}

export interface ProfileRow extends Timestamps {
  id: string;
  display_name: string;
  timezone: string;
  default_session_minutes: number;
  break_buffer_minutes: number;
  active_semester: string | null;
}

export interface RoutineRow extends Timestamps {
  id: string;
  user_id: string;
  name: string;
  wake_time: string;
  sleep_time: string;
  is_active: boolean;
}

export interface RoutineBlockRow extends Timestamps {
  id: string;
  user_id: string;
  routine_id: string;
  title: string;
  category: RoutineCategory;
  flexibility: Flexibility;
  day_of_week: number | null;
  specific_date: string | null;
  start_time: string;
  end_time: string;
}

export interface CourseRow extends Timestamps {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  semester: string | null;
  instructor_name: string | null;
  color_token: string | null;
  status: GoalStatus;
}

export interface TopicRow extends Timestamps {
  id: string;
  user_id: string;
  course_id: string;
  parent_topic_id: string | null;
  title: string;
  description: string | null;
  order_index: number;
  estimated_minutes: number;
  difficulty: number;
  workflow_status: TopicWorkflowStatus;
  source: TopicSource;
  due_at: string | null;
}

export interface BookRow extends Timestamps {
  id: string;
  user_id: string;
  title: string;
  author: string | null;
  total_pages: number;
  completed_pages: number;
  estimated_reading_minutes: number | null;
  target_completion_date: string | null;
  status: GoalStatus;
}

export interface BookChapterRow extends Timestamps {
  id: string;
  user_id: string;
  book_id: string;
  title: string;
  order_index: number;
  page_start: number | null;
  page_end: number | null;
  is_completed: boolean;
  completed_at: string | null;
}

export interface GoalRow extends Timestamps {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  category: GoalCategory;
  target_date: string | null;
  status: GoalStatus;
}

export interface GoalMilestoneRow extends Timestamps {
  id: string;
  user_id: string;
  goal_id: string;
  title: string;
  order_index: number;
  due_date: string | null;
  is_completed: boolean;
}

export interface GoalTaskRow extends Timestamps {
  id: string;
  user_id: string;
  goal_id: string;
  milestone_id: string | null;
  parent_task_id: string | null;
  title: string;
  estimated_minutes: number;
  due_at: string | null;
  is_completed: boolean;
  completed_at: string | null;
}

export interface CalendarEventRow extends Timestamps {
  id: string;
  user_id: string;
  title: string;
  event_type: CalendarEventType;
  flexibility: Flexibility;
  start_at: string;
  end_at: string;
  recurrence_rule: string | null;
  course_id: string | null;
}

export interface StudySessionRow extends Timestamps {
  id: string;
  user_id: string;
  target_type: StudyTargetType;
  course_id: string | null;
  topic_id: string | null;
  book_id: string | null;
  goal_id: string | null;
  goal_task_id: string | null;
  title: string;
  expected_outcome: string | null;
  priority_rank: number;
  priority_source: 'manual' | 'ai';
  planned_start_at: string;
  planned_end_at: string;
  planned_minutes: number;
  actual_start_at: string | null;
  actual_end_at: string | null;
  actual_minutes: number | null;
  status: StudySessionStatus;
  source: 'manual' | 'ai_approved';
}
