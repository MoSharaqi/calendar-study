# Data Model: Academic Readiness Engine & Daily Review Continuous Improvement

**Feature**: `004-readiness-and-daily-review`  
**Database**: PostgreSQL (Supabase) with Row-Level Security (RLS)

---

## Tables & Relationships

### 1. `exercise_attempts`
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `auth.users.id` ON DELETE CASCADE, NOT NULL)
- `course_id` (`uuid`, FK -> `courses.id` ON DELETE CASCADE, NOT NULL)
- `topic_id` (`uuid`, FK nullable -> `topics.id` ON DELETE SET NULL)
- `exam_id` (`uuid`, FK nullable -> `exams.id` ON DELETE SET NULL)
- `attempt_type` (`text`, NOT NULL) — `'practice_exercise' | 'past_exam' | 'quiz'`
- `title` (`text`, NOT NULL)
- `total_questions` (`integer`, NOT NULL, CHECK `> 0`)
- `correct_questions` (`integer`, NOT NULL, CHECK `>= 0 AND <= total_questions`)
- `accuracy_percent` (`numeric(5,2)`, NOT NULL)
- `duration_minutes` (`integer`, nullable)
- `notes` (`text`, nullable)
- `attempted_at` (`timestamptz`, NOT NULL)
- `created_at` (`timestamptz`, NOT NULL)

### 2. `readiness_assessments`
Historical and current explainable readiness snapshots per course or exam.
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `auth.users.id` ON DELETE CASCADE, NOT NULL)
- `course_id` (`uuid`, FK -> `courses.id` ON DELETE CASCADE, NOT NULL)
- `exam_id` (`uuid`, FK nullable -> `exams.id` ON DELETE CASCADE)
- `overall_score` (`numeric(5,2)`, NOT NULL)
- `syllabus_coverage_pct` (`numeric(5,2)`, NOT NULL)
- `practice_completion_pct` (`numeric(5,2)`, NOT NULL)
- `practice_accuracy_pct` (`numeric(5,2)`, nullable)
- `past_exam_pct` (`numeric(5,2)`, nullable)
- `weak_topics_addressed_pct` (`numeric(5,2)`, NOT NULL)
- `weak_topic_ids` (`uuid[]`, NOT NULL, default `'{}'`)
- `factors_explanation` (`jsonb`, NOT NULL) — structured factor weights, evidence counts, calibration note
- `assessed_at` (`timestamptz`, NOT NULL)

### 3. `study_logs`
Daily review summary records anchored to the user's local calendar date.
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `auth.users.id` ON DELETE CASCADE, NOT NULL)
- `review_date` (`date`, NOT NULL)
- `planned_sessions_count` (`integer`, NOT NULL)
- `completed_sessions_count` (`integer`, NOT NULL)
- `missed_sessions_count` (`integer`, NOT NULL)
- `planned_minutes` (`integer`, NOT NULL)
- `actual_minutes` (`integer`, NOT NULL)
- `completed_topic_ids` (`uuid[]`, NOT NULL, default `'{}'`)
- `unexpected_changes_note` (`text`, nullable)
- `calibration_snapshot` (`jsonb`, NOT NULL, default `'{}'`)
- `next_day_plan_version_id` (`uuid`, FK nullable -> `ai_plan_versions.id` ON DELETE SET NULL)
- `created_at`, `updated_at` (`timestamptz`, NOT NULL)
- Unique constraint: `(user_id, review_date)`

### 4. `topics` & `courses` Calibration Columns
- `courses.pace_multiplier` (`numeric(4,2)`, NOT NULL, default `1.00`) — bounded e.g. `[0.60, 2.00]`
- `topics.is_weak` (`boolean`, NOT NULL, default `false`)
- `topics.weakness_reason` (`text`, nullable)
- `topics.calibrated_minutes` (`integer`, nullable)
