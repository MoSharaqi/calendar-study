# Implementation Plan: Notifications, Privacy Controls, Data Export/Deletion & Production Readiness

**Branch**: `005-notifications-privacy-and-production` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/005-notifications-privacy-and-production/spec.md`

## Summary

Complete production readiness across notifications/reminders, self-service data export and account/storage deletion, server-side rate limiting and AI payload minimization, security headers, structured error monitoring, CI/CD migrations, and documented backup/recovery procedures.

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Node.js 20+  
**Primary Dependencies**: Next.js App Router, Supabase (Auth Admin API for account deletion, Storage, PostgreSQL), Upstash/Redis or DB-backed rate limiter, transactional email provider (e.g., Resend), Sentry/structured logger  
**Storage**: PostgreSQL (`notification_preferences`, `notifications`, `rate_limit_buckets`), Private Supabase Storage  
**Testing**: Vitest (idempotent notification scheduling, quiet-hour deferral, AI PII sanitizer), Playwright (in-app notifications, data export download, account deletion flow), security header & rate-limit integration tests  
**Target Platform**: Public HTTPS hosting (Vercel + Supabase, separate dev & prod projects)  
**Performance Goals**: `/api/health` < 100ms; data export < 5s; notification dispatcher batch < 30s  
**Constraints**: Service-role Supabase admin key strictly isolated to server-only deletion/cron handlers; never exposed to client

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Real-Availability & Protected-Time Planning**: Notifications surface schedule risks and quiet hours without mutating user schedules automatically.
- [x] **AI Proposes, Student Approves**: Notification alerts link to proposals/reviews rather than bypassing student approval.
- [x] **Academic Priority Hierarchy & 7-Day Rule**: Dedicated triggers for `unfinished_lecture_prep` and `seven_day_exam_milestone`.
- [x] **Evidence-Based Academic Readiness**: Alerts reference actual unfinished topics/weaknesses rather than misleading guarantees.
- [x] **Server-Side Authority & RLS Data Isolation**: Export, deletion, rate limiting, and cron dispatch execute server-side with strict auth/secret verification.
- [x] **Three-Engine & Four-Layer Boundaries**: Clean REST/JSON APIs (`/api/notifications`, `/api/account/export`, `/api/account`) remain reusable by future mobile push clients.
- [x] **Time-Zone Integrity & Migration Discipline**: Incremental migration `0005_notifications_and_ops.sql`; quiet hours and notification lead times evaluated in the student's IANA time zone.

## Project Structure

### Documentation (this feature)

```text
specs/005-notifications-privacy-and-production/
├── spec.md
├── plan.md
├── tasks.md
├── data-model.md
├── contracts/
│   └── api.md
└── runbooks/
    └── backup-and-recovery.md
```

### Source Code (repository root)

```text
src/
├── app/
│   ├── (app)/
│   │   ├── settings/page.tsx       # Notification preferences, Privacy notice, Export & Delete Account
│   │   └── layout.tsx              # In-app Notification bell & unread popover
│   ├── privacy/page.tsx            # Public privacy & AI data handling disclosure
│   └── api/
│       ├── health/route.ts
│       ├── notifications/
│       │   ├── route.ts            # List & mark read
│       │   ├── preferences/route.ts
│       │   └── dispatch/route.ts   # Authenticated cron endpoint
│       └── account/
│           ├── export/route.ts
│           └── route.ts            # DELETE account + storage + cascade
├── server/
│   ├── notifications/
│   │   ├── evaluator.ts            # Idempotent trigger evaluation + quiet-hours logic
│   │   └── email.ts                # Transactional email sender
│   ├── security/
│   │   ├── rate-limit.ts
│   │   └── ai-sanitizer.ts         # Strips PII before AI API calls
│   └── ops/
│       └── logger.ts               # Structured JSON logger / Sentry hook

supabase/
└── migrations/
    └── 0005_notifications_and_ops.sql
```

## Complexity Tracking

No Constitution Check violations.
