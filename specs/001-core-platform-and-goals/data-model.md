# Data Model: Core Platform, Accounts, Routines, Goals & Manual Calendar

**Feature**: `001-core-platform-and-goals`  
**Database**: PostgreSQL (Supabase) with Row-Level Security (RLS)

---

## Tables & Relationships

### 1. `profiles`
Stores user preferences and time-zone settings linked 1:1 to `auth.users`.
- `id` (`uuid`, PK, FK -> `auth.users.id` ON DELETE CASCADE)
- `display_name` (`text`, NOT NULL)
- `timezone` (`text`, NOT NULL, default `'UTC'`) — valid IANA time zone
- `default_session_minutes` (`integer`, NOT NULL, default `50`)
- `break_buffer_minutes` (`integer`, NOT NULL, default `10`)
- `active_semester` (`text`, nullable)
- `created_at`, `updated_at` (`timestamptz`, NOT NULL)

### 2. `routines`
Stores a student's baseline sleep/wake configuration (one active routine per user).
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `auth.users.id` ON DELETE CASCADE, NOT NULL)
- `name` (`text`, NOT NULL, default `'Default Routine'`)
- `wake_time` (`time`, NOT NULL) — local wall-clock time
- `sleep_time` (`time`, NOT NULL) — local wall-clock time (supports midnight wrap-around)
- `is_active` (`boolean`, NOT NULL, default `true`)
- `created_at`, `updated_at` (`timestamptz`)

### 3. `routine_blocks`
Recurring weekly or date-specific commitments and flexible activities.
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `auth.users.id` ON DELETE CASCADE, NOT NULL)
- `routine_id` (`uuid`, FK -> `routines.id` ON DELETE CASCADE, NOT NULL)
- `title` (`text`, NOT NULL)
- `category` (`text`, NOT NULL) — `'class' | 'commute' | 'meal' | 'exercise' | 'break' | 'other'`
- `flexibility` (`text`, NOT NULL) — `'fixed' | 'flexible'`
- `day_of_week` (`smallint`, nullable, `0..6`) — for weekly recurring blocks
- `specific_date` (`date`, nullable) — for temporary/unexpected blocks
- `start_time` (`time`, NOT NULL)
- `end_time` (`time`, NOT NULL)
- `created_at`, `updated_at` (`timestamptz`)

### 4. `courses`
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `auth.users.id` ON DELETE CASCADE, NOT NULL)
- `name` (`text`, NOT NULL)
- `description` (`text`, nullable)
- `semester` (`text`, nullable)
- `instructor_name` (`text`, nullable)
- `color_token` (`text`, nullable)
- `status` (`text`, NOT NULL, default `'active'`) — `'active' | 'completed' | 'archived'`
- `created_at`, `updated_at` (`timestamptz`)

### 5. `topics`
Hierarchical topics and subtopics inside a course (shared foundation for Phase 2 syllabi).
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `auth.users.id` ON DELETE CASCADE, NOT NULL)
- `course_id` (`uuid`, FK -> `courses.id` ON DELETE CASCADE, NOT NULL)
- `parent_topic_id` (`uuid`, FK -> `topics.id` ON DELETE CASCADE, nullable)
- `title` (`text`, NOT NULL)
- `description` (`text`, nullable)
- `order_index` (`integer`, NOT NULL, default `0`)
- `estimated_minutes` (`integer`, NOT NULL, default `60`)
- `difficulty` (`smallint`, NOT NULL, default `3`, `1..5`)
- `workflow_status` (`text`, NOT NULL, default `'not_started'`) — `'not_started' | 'studying' | 'practice_in_progress' | 'practice_completed' | 'confirmed'`
- `source` (`text`, NOT NULL, default `'manual'`) — `'manual' | 'uploaded_syllabus' | 'ai_generated'`
- `due_at` (`timestamptz`, nullable)
- `created_at`, `updated_at` (`timestamptz`)

### 6. `books` & `book_chapters`
- **`books`**: `id`, `user_id`, `title`, `author`, `total_pages`, `completed_pages`, `estimated_reading_minutes`, `target_completion_date` (`date`), `status`, `created_at`, `updated_at`.
- **`book_chapters`**: `id`, `user_id`, `book_id` (FK -> `books.id`), `title`, `order_index`, `page_start`, `page_end`, `is_completed` (`boolean`), `completed_at` (`timestamptz`).

### 7. `goals`, `goal_milestones` & `goal_tasks`
- **`goals`**: `id`, `user_id`, `title`, `description`, `category` (`text`), `target_date` (`date`), `status`, `created_at`, `updated_at`.
- **`goal_milestones`**: `id`, `user_id`, `goal_id` (FK -> `goals.id`), `title`, `order_index`, `due_date` (`date`), `is_completed` (`boolean`).
- **`goal_tasks`**: `id`, `user_id`, `goal_id` (FK -> `goals.id`), `milestone_id` (FK nullable -> `goal_milestones.id`), `parent_task_id` (FK nullable -> `goal_tasks.id`), `title`, `estimated_minutes`, `due_at` (`timestamptz`), `is_completed` (`boolean`), `completed_at` (`timestamptz`).

### 8. `calendar_events`
One-off or recurring calendar events stored in UTC.
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `auth.users.id` ON DELETE CASCADE, NOT NULL)
- `title` (`text`, NOT NULL)
- `event_type` (`text`, NOT NULL) — `'class' | 'personal' | 'break' | 'blocked' | 'deadline'`
- `flexibility` (`text`, NOT NULL, default `'fixed'`) — `'fixed' | 'flexible'`
- `start_at` (`timestamptz`, NOT NULL)
- `end_at` (`timestamptz`, NOT NULL)
- `recurrence_rule` (`text`, nullable) — RFC 5545 RRULE string
- `course_id` (`uuid`, FK nullable -> `courses.id`)
- `created_at`, `updated_at` (`timestamptz`)

### 9. `study_sessions`
Planned and actual study blocks linked to any goal entity.
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `auth.users.id` ON DELETE CASCADE, NOT NULL)
- `target_type` (`text`, NOT NULL) — `'course_topic' | 'book' | 'goal_task'`
- `course_id` (`uuid`, FK nullable -> `courses.id`)
- `topic_id` (`uuid`, FK nullable -> `topics.id`)
- `book_id` (`uuid`, FK nullable -> `books.id`)
- `goal_id` (`uuid`, FK nullable -> `goals.id`)
- `goal_task_id` (`uuid`, FK nullable -> `goal_tasks.id`)
- `title` (`text`, NOT NULL)
- `expected_outcome` (`text`, nullable)
- `priority_rank` (`smallint`, NOT NULL, default `3`)
- `priority_source` (`text`, NOT NULL, default `'manual'`) — `'manual' | 'ai'`
- `planned_start_at` (`timestamptz`, NOT NULL)
- `planned_end_at` (`timestamptz`, NOT NULL)
- `planned_minutes` (`integer`, NOT NULL)
- `actual_start_at` (`timestamptz`, nullable)
- `actual_end_at` (`timestamptz`, nullable)
- `actual_minutes` (`integer`, nullable)
- `status` (`text`, NOT NULL, default `'planned'`) — `'planned' | 'in_progress' | 'completed' | 'missed' | 'cancelled'`
- `source` (`text`, NOT NULL, default `'manual'`) — `'manual' | 'ai_approved'`
- `created_at`, `updated_at` (`timestamptz`)

---

## Security & Isolation Rules

Every table above MUST:
1. Enable RLS (`ALTER TABLE <table_name> ENABLE ROW LEVEL SECURITY;`).
2. Enforce `USING (auth.uid() = user_id)` and `WITH CHECK (auth.uid() = user_id)` for `SELECT`, `INSERT`, `UPDATE`, and `DELETE`.
3. Index `(user_id)` and key time-range columns (`(user_id, planned_start_at)`, `(user_id, start_at)`).
