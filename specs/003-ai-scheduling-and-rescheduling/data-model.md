# Data Model: AI Priority Management, Study Schedule Generation & Automatic Rescheduling

**Feature**: `003-ai-scheduling-and-rescheduling`  
**Database**: PostgreSQL (Supabase) with Row-Level Security (RLS)

---

## Tables & Relationships

### 1. `planning_preferences`
1:1 per user configuration for the Scheduling Engine.
- `user_id` (`uuid`, PK, FK -> `auth.users.id` ON DELETE CASCADE)
- `duration_mode` (`text`, NOT NULL, default `'hybrid'`) — `'ai_estimated' | 'template' | 'manual' | 'hybrid'`
- `template_study_minutes` (`integer`, NOT NULL, default `50`)
- `template_break_minutes` (`integer`, NOT NULL, default `10`)
- `max_daily_study_minutes` (`integer`, NOT NULL, default `360`)
- `allow_move_flexible_blocks` (`boolean`, NOT NULL, default `false`)
- `preferred_study_windows` (`jsonb`, NOT NULL, default `'[]'`)
- `updated_at` (`timestamptz`, NOT NULL)

### 2. `priority_overrides`
Tracks explicit student priority changes independently of AI recommendations.
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `auth.users.id` ON DELETE CASCADE, NOT NULL)
- `target_type` (`text`, NOT NULL) — `'topic' | 'book' | 'goal_task' | 'assignment'`
- `target_id` (`uuid`, NOT NULL)
- `manual_priority_rank` (`smallint`, NOT NULL, `1..5`) — `1` = highest
- `ai_recommended_rank` (`smallint`, nullable)
- `reason` (`text`, nullable)
- `tradeoff_warning` (`text`, nullable)
- `created_at`, `updated_at` (`timestamptz`)
- Unique constraint: `(user_id, target_type, target_id)`

### 3. `ai_plan_versions`
Audit log of every generated or recalculated schedule and its student approval state.
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `auth.users.id` ON DELETE CASCADE, NOT NULL)
- `plan_type` (`text`, NOT NULL) — `'initial' | 'reschedule' | 'daily_next'`
- `trigger_reason` (`text`, NOT NULL) — e.g. `'user_requested' | 'missed_session' | 'new_calendar_block' | 'lecture_rescheduled'`
- `horizon_start_at` (`timestamptz`, NOT NULL)
- `horizon_end_at` (`timestamptz`, NOT NULL)
- `status` (`text`, NOT NULL, default `'proposed'`) — `'proposed' | 'approved' | 'rejected' | 'superseded'`
- `proposed_sessions` (`jsonb`, NOT NULL) — array of candidate sessions with metadata, outcome, priority, deadline
- `approved_sessions` (`jsonb`, nullable) — final student-edited sessions at approval time
- `changes_summary` (`jsonb`, nullable) — added, moved, postponed, preserved task diffs
- `conflicts_and_risks` (`jsonb`, NOT NULL, default `'[]'`) — impossible deadlines, lecture risks, overload shortfalls
- `ai_explanations` (`jsonb`, NOT NULL, default `'{}'`)
- `created_at` (`timestamptz`, NOT NULL)
- `resolved_at` (`timestamptz`, nullable)

### 4. `study_sessions` (Extensions from Phase 1)
- `plan_version_id` (`uuid`, FK nullable -> `ai_plan_versions.id` ON DELETE SET NULL)
- `priority_tier` (`smallint`, NOT NULL, default `3`) — `1 = Lecture Prep`, `2 = Exam Prep`, `3 = Long-Term Goal`
- `session_focus` (`text`, NOT NULL, default `'study'`) — `'study' | 'lecture_prep' | 'exam_practice' | 'past_papers' | 'weak_area_review'`
- `deadline_at` (`timestamptz`, nullable)
- `is_locked` (`boolean`, NOT NULL, default `false`) — prevents automatic moving unless user overrides
