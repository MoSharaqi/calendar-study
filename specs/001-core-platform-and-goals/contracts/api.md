# API Contracts: Core Platform, Accounts, Routines, Goals & Manual Calendar

**Feature**: `001-core-platform-and-goals`  
**Base Path**: `/api`  
**Auth Requirement**: All endpoints (except auth registration/login/reset) require a valid server-verified session cookie or bearer token. Requests without valid auth return `401 Unauthorized`. Access to another user's resource returns `403` or `404` (RLS-enforced).

---

## 1. Profile & Settings
- `GET /api/profile` — Return authenticated user's profile (`display_name`, `timezone`, `default_session_minutes`, `break_buffer_minutes`, `active_semester`).
- `PATCH /api/profile` — Update profile fields; validates IANA `timezone` against `Intl.supportedValuesOf('timeZone')`.

## 2. Daily Routine & Availability
- `GET /api/routines` — Return active routine (`wake_time`, `sleep_time`) and all `routine_blocks`.
- `PUT /api/routines` — Update wake/sleep times and break buffers.
- `POST /api/routines/blocks` — Create a fixed or flexible routine block (weekly recurring or date-specific).
- `PATCH /api/routines/blocks/[id]` — Update block timing, category, or `fixed`/`flexible` classification.
- `DELETE /api/routines/blocks/[id]` — Remove a routine block.
- `GET /api/availability?from=ISO&to=ISO` — Compute and return available study windows, total available hours, and protected/blocked intervals in the user's configured time zone.

## 3. Goals: Courses, Books, Personal Achievements
- `GET /api/courses` / `POST /api/courses` — List or create courses.
- `GET /api/courses/[id]` / `PATCH /api/courses/[id]` / `DELETE /api/courses/[id]` — Manage a course and its topic hierarchy.
- `POST /api/courses/[id]/topics` / `PATCH /api/topics/[id]` / `DELETE /api/topics/[id]` — Manage manual topics/subtopics and workflow status.
- `GET /api/books` / `POST /api/books` / `PATCH /api/books/[id]` / `DELETE /api/books/[id]` — Manage books, chapters, page progress, and daily reading targets.
- `GET /api/goals` / `POST /api/goals` / `PATCH /api/goals/[id]` / `DELETE /api/goals/[id]` — Manage personal achievements, milestones, and subtasks.

## 4. Calendar & Manual Study Sessions
- `GET /api/calendar-events?from=ISO&to=ISO` — Return expanded calendar events and routine occurrences for the requested range.
- `POST /api/calendar-events` / `PATCH /api/calendar-events/[id]` / `DELETE /api/calendar-events/[id]` — Manage calendar events.
- `GET /api/study-sessions?from=ISO&to=ISO` — List study sessions in range.
- `POST /api/study-sessions` — Create manual study session; returns overlap warnings if colliding with fixed blocks or sleep windows.
- `PATCH /api/study-sessions/[id]` — Move, resize, or log completion (`status`, `actual_minutes`, `actual_start_at`, `actual_end_at`).
- `DELETE /api/study-sessions/[id]` — Delete a study session.

## 5. Daily Dashboard
- `GET /api/dashboard?date=YYYY-MM-DD` — Aggregated payload containing:
  - `workload`: `{ availableMinutes, plannedMinutes, sessionCount, remainingTaskCount }`
  - `progress`: `{ completedSessions, remainingSessions, actualMinutes, plannedMinutes, completedTopicsCount }`
  - `alerts`: overdue tasks, conflicts, behind-pace reading targets
  - `goals`: summary progress per active course, book, and personal achievement
  - `topPriority`: highest-priority remaining task/session for today
