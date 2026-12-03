# Tasks: Academic Readiness Engine & Daily Review Continuous Improvement

**Input**: Design documents from `/specs/004-readiness-and-daily-review/`  
**Prerequisites**: Phases 1–3 complete; `plan.md`, `spec.md`, `data-model.md`, `contracts/api.md`

---

## Phase 1: Foundational Schema

**CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T001 Create migration `supabase/migrations/0004_readiness_and_review.sql` for `exercise_attempts`, `readiness_assessments`, `study_logs`, and calibration columns on `courses` / `topics` with RLS policies

---

## Phase 2: User Story 1 & 2 - Evidence Logging & Explainable Academic Readiness (Priority: P1)

**Goal**: Students track 5-stage topic mastery and exercise/past-paper accuracy, viewing explainable course/exam readiness breakdowns and trends.  
**Independent Test**: Verify hours-only study cannot inflate readiness, weak topics surface accurately, and factor breakdowns match evidence.

- [ ] T002 [US1] Implement weak-topic & unresolved-gap detector in `src/server/engines/readiness/weak-topics.ts`
- [ ] T003 [US2] Implement explainable calibrated Readiness calculator in `src/server/engines/readiness/calculator.ts`
- [ ] T004 [P] [US1] Implement `/api/exercises` CRUD + topic workflow enforcement
- [ ] T005 [P] [US2] Implement `/api/readiness` and `POST /api/readiness/recalculate`
- [ ] T006 [US2] Build Academic Readiness page (`src/app/(app)/readiness/page.tsx`) with `ReadinessBreakdownCard`, `ReadinessTrendChart`, and `ExerciseAttemptModal`
- [ ] T007 [US1] Write unit tests confirming zero mastery inflation from study hours alone and accurate weak-topic flagging in `tests/unit/readiness.test.ts`

---

## Phase 3: User Story 3 - End-of-Day Review & Continuous Calibration (Priority: P1)

**Goal**: Students compare planned vs. actual daily performance, calibrate duration estimates, and trigger tomorrow's schedule proposal.  
**Independent Test**: Submit Daily Review with mixed completed/missed sessions and confirm pace calibration + `daily_next` proposal generation.

- [ ] T008 [US3] Implement outlier-resistant duration calibrator in `src/server/engines/readiness/calibrator.ts`
- [ ] T009 [P] [US3] Implement `GET/POST /api/daily-review` route handler orchestrating `study_logs`, calibration, readiness update, and next-day scheduling
- [ ] T010 [US3] Build `DailyReviewWizard.tsx` and integrate into Dashboard (`dashboard/page.tsx`) and Study History (`history/page.tsx`)
- [ ] T011 [US3] Write unit tests for pace calibration and outlier protection in `tests/unit/calibrator.test.ts`

---

## Phase 4: User Story 4 - Cross-Engine Weak-Topic Feedback Loop (Priority: P2)

**Goal**: Weak topics detected by Readiness Engine automatically elevate exam/lecture review priority in Scheduling Engine.  
**Independent Test**: Verify weak exam topic triggers `weak_area_review` scheduling priority in `priority-scorer.ts`.

- [ ] T012 [US4] Connect `weak-topics.ts` signals into `src/server/engines/scheduling/priority-scorer.ts` and `slot-allocator.ts`
- [ ] T013 [US4] Write integration test verifying Readiness -> Academic -> Scheduling weak-topic propagation in `tests/unit/cross-engine-loop.test.ts`

---

## Final Phase: Polish & Verification

- [ ] T014 Write Playwright E2E test covering exercise logging, readiness explainability UI, Daily Review submission, and next-day plan proposal in `tests/e2e/readiness-review.spec.ts`
