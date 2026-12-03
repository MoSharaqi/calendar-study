# Tasks: Core Platform, Accounts, Routines, Goals & Manual Calendar

**Input**: Design documents from `/specs/001-core-platform-and-goals/`  
**Prerequisites**: `plan.md`, `spec.md`, `data-model.md`, `contracts/api.md`

---

## Phase 1: Setup (Shared Infrastructure)

- [ ] T001 Initialize Next.js (App Router, TypeScript strict mode) + Tailwind CSS + ESLint/Prettier project structure
- [ ] T002 [P] Configure `.env.example` with required Supabase & app environment variables (never committing `.env.local`)
- [ ] T003 [P] Set up Vitest and Playwright test harnesses in `vitest.config.ts` and `playwright.config.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T004 Author PostgreSQL migration `supabase/migrations/0001_core_platform.sql` for `profiles`, `routines`, `routine_blocks`, `courses`, `topics`, `books`, `book_chapters`, `goals`, `goal_milestones`, `goal_tasks`, `calendar_events`, `study_sessions` with indexes and RLS policies
- [ ] T005 [P] Implement server-side Supabase client helpers and auth guard middleware in `src/server/db/client.ts` and `src/middleware.ts`
- [ ] T006 [P] Implement UTC/IANA time-zone conversion and midnight-safe interval utilities in `src/lib/timezone.ts`
- [ ] T007 [P] Create shared Zod request/response validation schemas in `src/server/validation/`
- [ ] T008 Build responsive 9-route navigation shell (`src/app/(app)/layout.tsx`) with desktop sidebar, mobile drawer, and Quick Actions menu

**Checkpoint**: Database schema, RLS isolation, auth guard, time-zone utilities, and navigation shell are ready.

---

## Phase 3: User Story 1 - Account Registration, Auth & Persistence (Priority: P1)

**Goal**: Students can register, log in, reset passwords, set time zones, and keep data strictly isolated across devices.  
**Independent Test**: Register two accounts, verify cross-account RLS denial and multi-session persistence.

- [ ] T009 [P] [US1] Build register, login, and password-reset pages in `src/app/(auth)/register/page.tsx`, `login/page.tsx`, `reset-password/page.tsx`
- [ ] T010 [P] [US1] Implement `GET /api/profile` and `PATCH /api/profile` with IANA time-zone validation in `src/app/api/profile/route.ts`
- [ ] T011 [US1] Build Settings page profile & time-zone editor in `src/app/(app)/settings/page.tsx`
- [ ] T012 [US1] Write RLS isolation integration tests in `tests/integration/rls-isolation.test.ts` verifying zero cross-user data leakage

---

## Phase 4: User Story 2 - Daily Routine & Availability Management (Priority: P1)

**Goal**: Students configure sleep/wake, fixed commitments, flexible activities, and temporary blocks; system calculates real free study slots.  
**Independent Test**: Unit-test midnight wrap-around sleep, fixed vs. flexible blocks, and break protection.

- [ ] T013 [US2] Implement real-availability calculation engine in `src/server/engines/scheduling/availability.ts` (protecting sleep, fixed blocks, and breaks)
- [ ] T014 [P] [US2] Implement `GET/PUT /api/routines`, `POST/PATCH/DELETE /api/routines/blocks`, and `GET /api/availability`
- [ ] T015 [US2] Build Routine & Availability management UI inside `src/app/(app)/settings/page.tsx`
- [ ] T016 [US2] Write unit tests for availability edge cases (midnight sleep wrap, overlapping blocks, temporary overrides) in `tests/unit/availability.test.ts`

---

## Phase 5: User Story 3 - Goal Management: Courses, Books & Achievements (Priority: P1)

**Goal**: Students create and track courses (with manual topics), books (with pages/chapters & daily target), and personal achievements (with milestones & subtasks).  
**Independent Test**: CRUD each goal category and verify independent progress metrics.

- [ ] T017 [P] [US3] Implement academic progress & book daily reading target calculators in `src/server/engines/academic/progress.ts`
- [ ] T018 [P] [US3] Implement CRUD API routes for `/api/courses`, `/api/topics`, `/api/books`, and `/api/goals`
- [ ] T019 [P] [US3] Build My Courses page & manual topic hierarchy editor in `src/app/(app)/courses/page.tsx`
- [ ] T020 [P] [US3] Build My Books page with chapter/page progress and daily target indicator in `src/app/(app)/books/page.tsx`
- [ ] T021 [P] [US3] Build My Goals page with milestones and subtasks in `src/app/(app)/goals/page.tsx`
- [ ] T022 [US3] Write unit tests for course, book daily-target, and milestone progress calculations in `tests/unit/goal-progress.test.ts`

---

## Phase 6: User Story 4 - Daily & Weekly Calendar & Manual Study Sessions (Priority: P1)

**Goal**: Students inspect hour-by-hour Daily and Weekly views, manage events, and create/move/complete study sessions.  
**Independent Test**: Create, drag/move, resize, and complete a study session across views and reload.

- [ ] T023 [US4] Implement `/api/calendar-events` and `/api/study-sessions` routes with conflict/overlap detection against fixed blocks
- [ ] T024 [US4] Build Daily hour-by-hour calendar component with free-slot visualization in `src/components/calendar/DailyCalendar.tsx`
- [ ] T025 [US4] Build Weekly calendar component with workload summary and deadlines in `src/components/calendar/WeeklyCalendar.tsx`
- [ ] T026 [US4] Build Calendar page (`src/app/(app)/calendar/page.tsx`) and Study History log view (`src/app/(app)/history/page.tsx`)

---

## Phase 7: User Story 5 - Daily Dashboard & Responsive Experience (Priority: P2)

**Goal**: Post-login dashboard answers the 6 core academic status questions clearly on desktop, tablet, and mobile.  
**Independent Test**: Run Playwright E2E journey across 1440px and 375px viewports verifying all dashboard cards and MVP criteria.

- [ ] T027 [US5] Implement `GET /api/dashboard` aggregator in `src/app/api/dashboard/route.ts`
- [ ] T028 [US5] Build Daily Dashboard UI cards (Workload, Progress, Alerts, Goal Progress, Top Task) in `src/app/(app)/dashboard/page.tsx`
- [ ] T029 [US5] Implement Playwright E2E test suite covering PRD §25 MVP Acceptance Criteria in `tests/e2e/mvp-journey.spec.ts`

---

## Final Phase: Polish & Cross-Cutting Concerns

- [ ] T030 Audit WCAG AA contrast, keyboard navigation, and mobile viewport overflow across all 9 routes
- [ ] T031 Verify zero secret leakage in Next.js client bundle (`next build` inspection) and confirm Constitution Check compliance
