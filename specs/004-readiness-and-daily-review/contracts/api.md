# API Contracts: Academic Readiness Engine & Daily Review Continuous Improvement

**Feature**: `004-readiness-and-daily-review`  
**Base Path**: `/api`

---

## 1. Practice Exercises & Past Exams
- `GET /api/exercises?courseId=...&topicId=...&examId=...` — List logged practice attempts and past-exam performances.
- `POST /api/exercises` — Record exercise/past-exam result, optionally advance topic `workflow_status`, update weak-topic flags, and trigger readiness recalculation.
- `DELETE /api/exercises/[id]` — Delete attempt and recompute readiness.

## 2. Academic Readiness
- `GET /api/readiness?courseId=...&examId=...` — Return latest explainable readiness breakdown, weak topics, unresolved gaps, and time-series history from `readiness_assessments`.
- `POST /api/readiness/recalculate` — Force recalculation for a course or all active courses/exams and persist a snapshot if metrics changed.

## 3. Daily Review & Calibration
- `GET /api/daily-review?date=YYYY-MM-DD` — Fetch planned vs. actual sessions for `date`, topics touched, exercises completed, and existing `study_logs` record if reviewed.
- `POST /api/daily-review` — Save daily review outcomes (`sessionUpdates[]`, `completedTopicIds[]`, `unexpectedChangesNote`, `generateNextDayPlan: boolean`):
  - Updates `study_sessions` (`completed` / `missed` / `actual_minutes`),
  - Runs `calibrator.ts` to update `courses.pace_multiplier` and `topics.calibrated_minutes`,
  - Refreshes `readiness_assessments`,
  - Optionally triggers Scheduling Engine to produce a `daily_next` `ai_plan_versions` proposal for tomorrow.
