# Feature Specification: Notifications, Privacy Controls, Data Export/Deletion & Production Readiness

**Feature Branch**: `005-notifications-privacy-and-production`  
**Created**: 2026-12-03  
**Status**: Draft  
**Input**: Smart Study Planner PRD — Sections 3, 19, 20, 21, 23, and 24 (Phase 5: Production Readiness)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Configurable Academic Notifications & Reminders (Priority: P1)

A student configures notification preferences and delivery channels (in-app, email, optional web push) for upcoming study sessions, upcoming lectures, unfinished lecture preparation, exam deadlines, 7-day exam milestones, overdue tasks, and important schedule changes—receiving timely, non-excessive alerts.

**Why this priority**: Timely alerts keep students ahead of lectures and 7-day exam milestones without alert fatigue (PRD §19).

**Independent Test**: Enable in-app + email reminders for `unfinished_lecture_prep` and `seven_day_exam_milestone` while disabling `upcoming_study_session`; run the reminder dispatcher and verify only opted-in notifications are queued/sent without duplicates.

**Acceptance Scenarios**:

1. **Given** a student in Settings -> Notifications, **When** they toggle each notification type, lead times, quiet hours, and delivery channels (in-app, email), **Then** preferences persist and are respected by the scheduler/dispatcher.
2. **Given** an upcoming lecture in 4 hours whose mapped topic is still `not_started`, **When** the reminder dispatcher runs, **Then** an `unfinished_lecture_prep` notification is created once (idempotent per event) and delivered outside quiet hours unless marked urgent.
3. **Given** an exam crossing the 7-day threshold, **When** topics remain incomplete, **Then** a `seven_day_exam_milestone` notification highlights remaining topics and links directly to the recovery plan.

---

### User Story 2 - User Data Export & Account/Data Deletion (Priority: P1)

A student can export all of their academic data (profile, routines, courses, syllabi, topics, books, goals, exams, study sessions, readiness assessments, study logs) in a portable format and can request full account and data deletion including private uploaded files.

**Why this priority**: PRD §3 and §20 require user data export and account/data deletion for privacy compliance and user trust.

**Independent Test**: Trigger data export on a populated account and verify complete JSON export; trigger account deletion with re-authentication confirmation and verify user auth record, relational rows, and private storage files are permanently purged.

**Acceptance Scenarios**:

1. **Given** an authenticated student in Settings -> Privacy & Data, **When** they click "Export My Data", **Then** the server generates and streams a structured JSON archive containing all user-owned records (excluding internal secrets/other users' data).
2. **Given** an authenticated student requesting account deletion, **When** they confirm with re-authentication / explicit confirmation phrase, **Then** the server deletes all private storage objects in `academic-files/{userId}/`, removes all database rows via cascading deletes, and deletes the auth account, invalidating active sessions.

---

### User Story 3 - Privacy Transparency, Rate Limiting & Security Hardening (Priority: P1)

Sensitive endpoints (auth, file upload, AI generation/extraction, data export/deletion) enforce server-side rate limiting, strict input validation, security headers, minimal-context AI payloads, and transparent privacy disclosure.

**Why this priority**: Production public HTTPS deployment (PRD §20–21) requires defense against abuse, credential leaks, and common web vulnerabilities.

**Independent Test**: Exceed rate limit on `/api/syllabi/extract` and verify `429 Too Many Requests`; inspect security headers (`CSP`, `HSTS`, `X-Frame-Options`, `X-Content-Type-Options`) and privacy notice; verify AI payload sanitizer strips unnecessary PII.

**Acceptance Scenarios**:

1. **Given** repeated burst requests to AI or auth endpoints, **When** the configured rate limit threshold is exceeded, **Then** the server returns `429 Too Many Requests` with `Retry-After` without executing OpenAI calls.
2. **Given** any AI request (syllabus extraction, generation, or scheduling advice), **When** the server constructs the OpenAI payload, **Then** it strips account email/auth identifiers and sends only the minimal academic context required.

---

### User Story 4 - Production Hosting, Monitoring, Backups & Recovery Verification (Priority: P2)

The platform runs in separated development and production environments over public HTTPS with automated database migrations, structured error logging, health checks, verified backup/restore procedures, and cross-device/responsive QA.

**Why this priority**: PRD §21 & §24 Phase 5 require operational reliability, monitoring, and documented recovery before launch.

**Independent Test**: Hit `/api/health` in staging/production, simulate a controlled server exception to confirm sanitized user error + structured telemetry capture, and execute the documented backup-restore drill on a staging database.

**Acceptance Scenarios**:

1. **Given** a production deployment over HTTPS, **When** `/api/health` is queried, **Then** it verifies application and database connectivity without exposing secrets or stack traces.
2. **Given** a documented database and storage recovery runbook, **When** tested against a staging snapshot, **Then** relational tables, RLS policies, and migration history restore cleanly within target RTO.

---

### Edge Cases

- What happens if a notification trigger fires while the student is inside configured quiet hours? Non-critical reminders MUST defer until quiet hours end, while duplicate notifications for the same event/window MUST be prevented via idempotency keys.
- What happens if a file storage deletion fails partway during account deletion? Account deletion MUST run idempotently or queue cleanup retries so orphaned private files cannot remain accessible or leak.
- What happens if a client invokes `/api/export` repeatedly in rapid succession? Rate limiting MUST throttle export generation to protect server/database resources.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST support configurable notification preferences (`upcoming_study_session`, `upcoming_lecture`, `unfinished_lecture_prep`, `exam_deadline`, `seven_day_exam_milestone`, `overdue_task`, `schedule_change`), lead times, quiet hours, and delivery channels (`in_app`, `email`).
- **FR-002**: System MUST prevent excessive/duplicate notifications using idempotency keys and quiet-hour rules.
- **FR-003**: System MUST provide authenticated self-service full user data export in machine-readable JSON format.
- **FR-004**: System MUST provide authenticated account and data deletion that purges database records and private uploaded files.
- **FR-005**: System MUST enforce rate limiting on sensitive endpoints (auth, uploads, AI endpoints, export/deletion) and sanitize AI request context to exclude unnecessary PII.
- **FR-006**: System MUST enforce HTTPS, secure HTTP headers (CSP, HSTS, X-Content-Type-Options, Referrer-Policy), and strict dev/prod environment separation.
- **FR-007**: System MUST provide structured server error logging, monitoring hooks, health check endpoint (`/api/health`), automated migration/deployment workflow, and a verified backup/recovery runbook.

### Key Entities *(include if feature involves data)*

- **NotificationPreference**: Per-user channel settings, quiet hours, and enabled reminder categories + lead minutes.
- **Notification**: Scheduled/delivered alert (`type`, `channel`, `title`, `body`, `action_url`, `scheduled_for`, `delivered_at`, `read_at`, `status`, `idempotency_key`).
- **AuditDeletionLog** *(anonymized/non-PII operational record if required)* or deletion job status for verifying storage cleanup.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 0 duplicate notifications generated for identical event triggers across repeated cron/dispatcher runs.
- **SC-002**: Data export generates a complete, schema-valid JSON archive for an active semester account in under 5 seconds; account deletion leaves 0 remaining user rows or storage objects.
- **SC-003**: Rate limiting blocks excess requests with `429`, security headers pass automated verification, and backup-restore drill succeeds end-to-end before production release.
