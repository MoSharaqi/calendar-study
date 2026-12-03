# Implementation Plan: Core Platform, Accounts, Routines, Goals & Manual Calendar

**Branch**: `001-core-platform-and-goals` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/001-core-platform-and-goals/spec.md`

## Summary

Establish the full-stack Next.js + PostgreSQL (Supabase) foundation for Smart Study Planner: authenticated personal accounts with IANA time-zone handling, strict Row-Level Security (RLS) isolation, routine and real-availability calculation, CRUD for University Courses, Books, and Personal Achievements, interactive Daily/Weekly calendars with manual study sessions, and the responsive Daily Dashboard + 9-route navigation shell.

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Node.js 20+  
**Primary Dependencies**: Next.js (App Router), React 19, Tailwind CSS, accessible UI primitives (e.g., Radix/shadcn), Zod, `@supabase/supabase-js` & `@supabase/ssr`, `date-fns` / `luxon` (IANA time-zone math)  
**Storage**: PostgreSQL via Supabase with SQL migrations and Row-Level Security (RLS)  
**Testing**: Vitest (unit/domain logic), Playwright (E2E auth, calendar, multi-viewport responsiveness), PostgreSQL RLS policy integration tests  
**Target Platform**: Hosted HTTPS web application (Vercel + Supabase), responsive across desktop, laptop, tablet, mobile  
**Performance Goals**: Dashboard and Calendar initial data load < 500ms p95; availability computation < 50ms per week  
**Constraints**: All auth and ownership checks enforced server-side; secrets never exposed to client bundles; all timestamps persisted in UTC

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Real-Availability & Protected-Time Planning**: Availability service explicitly excludes sleep windows, fixed blocks, and break buffers before exposing free study slots.
- [x] **AI Proposes, Student Approves**: Manual foundation only in Phase 1; establishes clear manual vs. future AI provenance fields (`source: 'manual' | 'ai'`).
- [x] **Academic Priority Hierarchy & 7-Day Rule**: Schema includes priority and deadline fields ready for Phase 2/3 priority engine without schema rewrites.
- [x] **Evidence-Based Academic Readiness**: Topic workflow status (`not_started`, `studying`, `practice_in_progress`, `practice_completed`, `confirmed`) modeled from day one.
- [x] **Server-Side Authority & RLS Data Isolation**: Every table carries `user_id` referencing `auth.users(id)` with `ENABLE ROW LEVEL SECURITY` and `auth.uid() = user_id` policies; Next.js server handlers validate session before queries.
- [x] **Three-Engine & Four-Layer Boundaries**: Domain logic isolated in `src/server/engines/scheduling/` (availability), `src/server/engines/academic/` (goals/courses/books), and `src/server/services/` so mobile/API consumers can reuse them.
- [x] **Time-Zone Integrity & Migration Discipline**: Managed SQL migrations under `supabase/migrations/`; UTC `timestamptz` for events/sessions and wall-clock `time` + IANA zone for recurring routine templates.

## Project Structure

### Documentation (this feature)

```text
specs/001-core-platform-and-goals/
├── spec.md
├── plan.md
├── tasks.md
├── data-model.md
└── contracts/
    └── api.md
```

### Source Code (repository root)

```text
src/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   ├── register/page.tsx
│   │   └── reset-password/page.tsx
│   ├── (app)/
│   │   ├── layout.tsx              # Responsive 9-item navigation shell + quick actions
│   │   ├── dashboard/page.tsx      # Daily Dashboard (first page after login)
│   │   ├── calendar/page.tsx       # Daily & Weekly Calendar views
│   │   ├── courses/page.tsx        # My Courses & manual topics
│   │   ├── books/page.tsx          # My Books & reading targets
│   │   ├── goals/page.tsx          # My Goals (Personal Achievements)
│   │   ├── exams/page.tsx          # Placeholder/empty state ready for Phase 2
│   │   ├── readiness/page.tsx      # Placeholder/empty state ready for Phase 4
│   │   ├── history/page.tsx        # Study History view
│   │   └── settings/page.tsx       # Profile, time zone, daily routine & availability
│   └── api/
│       ├── auth/                   # Session & callback handlers
│       ├── profile/route.ts
│       ├── routines/route.ts
│       ├── availability/route.ts
│       ├── courses/route.ts
│       ├── books/route.ts
│       ├── goals/route.ts
│       ├── calendar-events/route.ts
│       ├── study-sessions/route.ts
│       └── dashboard/route.ts
├── components/
│   ├── ui/                         # Accessible shared primitives
│   ├── layout/                     # Sidebar, mobile drawer, quick-action modal
│   ├── dashboard/                  # Workload, Progress, Alerts, Goal Progress cards
│   ├── calendar/                   # Hour-by-hour Daily & Weekly grid + drag/edit
│   └── goals/                      # Course, Book, Achievement forms & progress bars
├── server/
│   ├── db/                         # Supabase server client & typed query helpers
│   ├── engines/
│   │   ├── scheduling/availability.ts
│   │   └── academic/progress.ts
│   └── validation/                 # Zod schemas shared with API routes
└── lib/
    └── timezone.ts                 # UTC <-> user IANA time-zone utilities

supabase/
└── migrations/
    └── 0001_core_platform.sql

tests/
├── unit/
│   ├── availability.test.ts
│   └── goal-progress.test.ts
├── integration/
│   └── rls-isolation.test.ts
└── e2e/
    └── mvp-journey.spec.ts
```

## Complexity Tracking

No Constitution Check violations. All patterns adhere directly to the recommended layered architecture.
