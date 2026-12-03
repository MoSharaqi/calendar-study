# Tasks: Notifications, Privacy Controls, Data Export/Deletion & Production Readiness

**Input**: Design documents from `/specs/005-notifications-privacy-and-production/`  
**Prerequisites**: Phases 1–4 complete; `plan.md`, `spec.md`, `data-model.md`, `contracts/api.md`

---

## Phase 1: Foundational Schema & Security Controls

**CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T001 Create migration `supabase/migrations/0005_notifications_and_ops.sql` for `notification_preferences` and `notifications` with idempotency index and RLS policies
- [ ] T002 [P] Implement server-side rate limiter (`src/server/security/rate-limit.ts`) and apply across auth, upload, AI, export, and delete routes
- [ ] T003 [P] Implement AI context PII sanitizer (`src/server/security/ai-sanitizer.ts`) and configure strict HTTP security headers in `next.config.ts`

---

## Phase 2: User Story 1 - Configurable Academic Notifications (Priority: P1)

**Goal**: Students receive timely, non-excessive reminders for lectures, unfinished prep, 7-day exam milestones, sessions, overdue tasks, and schedule changes.  
**Independent Test**: Verify idempotent dispatch, quiet-hour deferral, and channel filtering.

- [ ] T004 [US1] Implement idempotent notification evaluator & quiet-hours deferral in `src/server/notifications/evaluator.ts`
- [ ] T005 [P] [US1] Implement transactional email adapter (`src/server/notifications/email.ts`) and cron dispatcher (`POST /api/notifications/dispatch`)
- [ ] T006 [P] [US1] Implement `/api/notifications` and `/api/notifications/preferences` routes
- [ ] T007 [US1] Build in-app Notification bell popover (`src/app/(app)/layout.tsx`) and Notification Preferences UI (`src/app/(app)/settings/page.tsx`)
- [ ] T008 [US1] Write unit tests for notification idempotency and quiet-hour deferral in `tests/unit/notifications.test.ts`

---

## Phase 3: User Story 2 - User Data Export & Account Deletion (Priority: P1)

**Goal**: Students can export all personal academic data and permanently delete their account, relational data, and uploaded files.  
**Independent Test**: Export account JSON and execute full deletion verifying 0 orphaned DB rows or storage objects.

- [ ] T009 [P] [US2] Implement `GET /api/account/export` streaming full user JSON archive
- [ ] T010 [US2] Implement `DELETE /api/account` purging private storage objects and cascading user deletion via server-only admin client
- [ ] T011 [US2] Build Privacy & Data Management UI in `src/app/(app)/settings/page.tsx` and public privacy/AI disclosure page `src/app/privacy/page.tsx`

---

## Phase 4: User Stories 3 & 4 - Production Hosting, Monitoring & Recovery (Priority: P2)

**Goal**: Separate dev/prod environments over HTTPS with CI migrations, structured logging, health checks, and verified backup/recovery.  
**Independent Test**: Verify `/api/health`, rate-limit 429s, security headers, cross-device responsive QA, and backup restore drill.

- [ ] T012 [P] Implement structured error logger (`src/server/ops/logger.ts`) and `GET /api/health`
- [ ] T013 [P] Configure CI/CD workflow (`.github/workflows/deploy.yml`) running typecheck, unit/integration tests, E2E suite, and database migrations
- [ ] T014 Author and test backup & disaster recovery runbook in `specs/005-notifications-privacy-and-production/runbooks/backup-and-recovery.md`
- [ ] T015 Execute final security review, cross-device/viewport Playwright QA, and rate-limit integration tests in `tests/e2e/production-readiness.spec.ts`
