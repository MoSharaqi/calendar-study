# Tasks: AI Priority Management, Study Schedule Generation & Automatic Rescheduling

**Input**: Design documents from `/specs/003-ai-scheduling-and-rescheduling/`  
**Prerequisites**: Phases 1 & 2 complete; `plan.md`, `spec.md`, `data-model.md`, `contracts/api.md`

---

## Phase 1: Foundational Schema & Preferences

**CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T001 Create migration `supabase/migrations/0003_ai_scheduling.sql` for `planning_preferences`, `priority_overrides`, `ai_plan_versions`, and `study_sessions` extensions with RLS policies
- [ ] T002 [P] Implement `/api/planning-preferences` route handler and Settings UI controls (`src/app/(app)/settings/page.tsx`)

---

## Phase 2: User Story 1 - Academic Priority Tiering & Manual Overrides (Priority: P1)

**Goal**: Rank tasks across Tier 1 (pre-lecture), Tier 2 (exam 7-day rule), and Tier 3 (long-term goals), supporting manual overrides with trade-off warnings.  
**Independent Test**: Unit-test priority scoring and override displacement warnings.

- [ ] T003 [US1] Implement three-tier priority scorer & manual override conflict detector in `src/server/engines/scheduling/priority-scorer.ts`
- [ ] T004 [P] [US1] Implement `POST/DELETE /api/priorities/override` route handlers
- [ ] T005 [US1] Build `PriorityBadge` & inline priority adjustment controls distinguishing manual vs. AI priorities in `src/components/planning/PriorityBadge.tsx`
- [ ] T006 [US1] Write unit tests for Tier 1/2/3 ranking and override trade-off detection in `tests/unit/priority-scorer.test.ts`

---

## Phase 3: User Stories 2 & 3 - Schedule Proposal, Pre-Lecture Rule, 7-Day Exam Rule & Approval (Priority: P1)

**Goal**: Generate constraint-safe, priority-aware study schedules with 3 duration modes and explicit student approval.  
**Independent Test**: Verify sleep/fixed protection, pre-lecture scheduling, 7-day exam split, overload warnings, and approval/rejection state transitions.

- [ ] T007 [US2] Implement session duration estimator (AI-estimated, template, manual) in `src/server/engines/scheduling/duration-estimator.ts`
- [ ] T008 [US3] Implement constraint-safe slot allocator enforcing pre-lecture deadlines, 7-day exam topic cutoff, final-7-day practice/review split, and daily max caps in `src/server/engines/scheduling/slot-allocator.ts`
- [ ] T009 [P] [US2] Implement OpenAI planning advisor (expected outcomes + trade-off explanations with deterministic fallback) in `src/server/ai/planning-advisor.ts`
- [ ] T010 [US2] Implement `POST /api/plans/generate`, `POST /api/plans/[id]/approve`, `POST /api/plans/[id]/reject`, and `GET /api/plans/history`
- [ ] T011 [US2] Build interactive Plan Proposal Review & Approval modal (`src/components/planning/PlanProposalModal.tsx`) allowing session edits before approval
- [ ] T012 [US3] Write comprehensive scheduler unit tests (7-day rule, lecture-prep invariant, impossible-deadline recovery warnings) in `tests/unit/slot-allocator.test.ts`

---

## Phase 4: User Story 4 - Holistic Automatic Rescheduling (Priority: P1)

**Goal**: Recalculate the remaining schedule holistically when sessions are missed or commitments/lectures change, explaining changes and awaiting approval.  
**Independent Test**: Trigger missed-session & new-block recalculation and verify high-priority preservation and diff accuracy.

- [ ] T013 [US4] Implement holistic rescheduler & diff generator in `src/server/engines/scheduling/rescheduler.ts`
- [ ] T014 [P] [US4] Implement `POST /api/plans/reschedule` route handler and automatic trigger hooks on missed session / lecture change / new fixed block
- [ ] T015 [US4] Extend `PlanProposalModal.tsx` with side-by-side reschedule diff (preserved, moved, postponed, at-risk) and explanations
- [ ] T016 [US4] Write unit tests for holistic rescheduling (anti-cascade, daily load cap, preserved Tier 1/2 tasks) in `tests/unit/rescheduler.test.ts`

---

## Final Phase: Polish & Verification

- [ ] T017 Write Playwright E2E tests covering plan generation, manual session edit & approval, priority override warning, and missed-session recalculation in `tests/e2e/ai-scheduling.spec.ts`
- [ ] T018 Verify Constitution Check gates: zero client OpenAI key exposure, zero unapproved AI schedule mutations
