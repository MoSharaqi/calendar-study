# Data Model: Notifications, Privacy Controls, Data Export/Deletion & Production Readiness

**Feature**: `005-notifications-privacy-and-production`  
**Database**: PostgreSQL (Supabase) with Row-Level Security (RLS)

---

## Tables & Relationships

### 1. `notification_preferences`
1:1 per user configuration.
- `user_id` (`uuid`, PK, FK -> `auth.users.id` ON DELETE CASCADE)
- `in_app_enabled` (`boolean`, NOT NULL, default `true`)
- `email_enabled` (`boolean`, NOT NULL, default `true`)
- `quiet_hours_start` (`time`, nullable) — e.g., `23:00`
- `quiet_hours_end` (`time`, nullable) — e.g., `07:00`
- `enabled_types` (`jsonb`, NOT NULL) — per-type toggle & lead-time minutes for:
  - `upcoming_study_session`
  - `upcoming_lecture`
  - `unfinished_lecture_prep`
  - `exam_deadline`
  - `seven_day_exam_milestone`
  - `overdue_task`
  - `schedule_change`
- `updated_at` (`timestamptz`, NOT NULL)

### 2. `notifications`
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `auth.users.id` ON DELETE CASCADE, NOT NULL)
- `notification_type` (`text`, NOT NULL)
- `channel` (`text`, NOT NULL) — `'in_app' | 'email'`
- `title` (`text`, NOT NULL)
- `body` (`text`, NOT NULL)
- `action_url` (`text`, nullable)
- `idempotency_key` (`text`, NOT NULL) — e.g., `seven_day_exam:{examId}:{date}`
- `scheduled_for` (`timestamptz`, NOT NULL)
- `delivered_at` (`timestamptz`, nullable)
- `read_at` (`timestamptz`, nullable)
- `status` (`text`, NOT NULL, default `'pending'`) — `'pending' | 'delivered' | 'failed' | 'dismissed'`
- `created_at` (`timestamptz`, NOT NULL)
- Unique constraint: `(user_id, channel, idempotency_key)`

---

## Cascading Deletion Verification
All user-owned tables across Phases 1–5 MUST carry `ON DELETE CASCADE` from `auth.users(id)` so deleting the auth user atomically removes all relational data after storage objects in `academic-files/{userId}/` are purged.
