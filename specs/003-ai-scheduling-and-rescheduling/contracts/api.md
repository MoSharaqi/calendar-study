# API Contracts: AI Priority Management, Study Schedule Generation & Automatic Rescheduling

**Feature**: `003-ai-scheduling-and-rescheduling`  
**Base Path**: `/api`

---

## 1. Planning Preferences & Priority Overrides
- `GET /api/planning-preferences` / `PUT /api/planning-preferences` — Read or update duration mode (`ai_estimated | template | manual | hybrid`), template lengths, `max_daily_study_minutes`, and `allow_move_flexible_blocks`.
- `POST /api/priorities/override` — `{ targetType, targetId, manualPriorityRank, reason }` -> persists manual override, computes AI baseline rank for comparison, and returns any `tradeoffWarning` if higher-tier lecture/exam deadlines are displaced.
- `DELETE /api/priorities/override` — Clear manual override and revert task to AI-managed priority.

## 2. Schedule Generation & Rescheduling
- `POST /api/plans/generate` — `{ horizonStartAt, horizonEndAt, durationMode?, manualDurationMinutes? }`:
  - Computes Priority 1/2/3 backlog, protects sleep/fixed/break blocks, applies 7-day exam rule and pre-lecture placement, generates `ai_plan_versions` (`status: 'proposed'`) with `conflicts_and_risks` and `ai_explanations`.
- `POST /api/plans/reschedule` — `{ triggerReason, horizonEndAt? }`:
  - Holistically recalculates remaining unfinished tasks + missed sessions + updated availability/lectures/exams into a new `proposed` `ai_plan_versions` record with structured `changes_summary` (preserved, moved, postponed, at-risk).
- `POST /api/plans/[id]/approve` — `{ editedSessions? }`:
  - Validates edited sessions against user ownership and bounds, marks plan `approved`, supersedes active future AI sessions in the horizon (preserving completed/locked sessions), inserts approved `study_sessions`, and stores `approved_sessions`.
- `POST /api/plans/[id]/reject` — Marks `ai_plan_versions` row `rejected` without touching active `study_sessions`.
- `GET /api/plans/history` — Returns historical `ai_plan_versions` for audit and comparison.
