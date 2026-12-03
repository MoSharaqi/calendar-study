# Feature Specification: Academic Readiness Engine & Daily Review Continuous Improvement

**Feature Branch**: `004-readiness-and-daily-review`  
**Created**: 2026-12-03  
**Status**: Draft  
**Input**: Smart Study Planner PRD — Sections 13, 14, 16.4, 24 (Phase 4: Progress and Readiness), and 26 (Engine Communication)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - 5-Stage Topic Workflow & Practice/Past-Exam Evidence Logging (Priority: P1)

A student progresses topics through five explicit mastery stages (`Not started`, `Studying material`, `Practice in progress`, `Practice completed`, `Completion confirmed`) and records exercise attempts and past-exam scores so mastery reflects demonstrated performance rather than hours logged.

**Why this priority**: PRD §13 explicitly prohibits equating time spent with topic mastery.

**Independent Test**: Log 4 hours of study on "Integration" without practice (verify it does not reach `Completion confirmed` or high readiness), then record exercise attempts at 55% accuracy and past-paper results; verify weak-topic detection triggers.

**Acceptance Scenarios**:

1. **Given** a course topic, **When** the student updates its workflow state or logs an exercise/past-paper attempt (questions attempted, correct count, score %, notes, difficulty), **Then** `exercise_attempts` and topic status persist and immediately trigger Readiness Engine recalculation.
2. **Given** a topic where the student spent 100% of estimated study hours but scored < 65% on practice exercises (or has zero practice recorded), **When** readiness is evaluated, **Then** the topic cannot be marked mastered automatically and is flagged as needing practice or weak-area review.

---

### User Story 2 - Explainable Course & Exam Academic Readiness Indicators (Priority: P1)

A student inspects the Academic Readiness view for every course and upcoming exam, seeing an explainable breakdown—syllabus coverage %, practice exercises %, past exam questions %, weak topics addressed %, and historical readiness trend—without claiming guaranteed exam scores.

**Why this priority**: Students need honest, actionable diagnostics showing *why* readiness is at a given level and what closes the gap.

**Independent Test**: Seed a course and exam with mixed topic stages, exercise accuracies, and past paper attempts; verify the breakdown matches PRD §13's example metrics, stores a historical snapshot in `readiness_assessments`, and includes clear calibration disclaimers.

**Acceptance Scenarios**:

1. **Given** an exam or course with topics, exercises, and past papers, **When** the Academic Readiness page or Daily Dashboard loads, **Then** it displays the overall readiness indicator alongside contributing factors (syllabus coverage %, practice completion & accuracy %, past exam performance %, weak topics addressed %) and a historical trend chart.
2. **Given** any readiness score displayed in the UI, **When** a student views factor details, **Then** the UI explains how each factor contributed, highlights unresolved weak topics, and clearly notes that readiness reflects recorded study evidence rather than a guaranteed exam grade.

---

### User Story 3 - End-of-Day Review & Continuous Calibration (Priority: P1)

At the end of each day (or whenever initiated), a student reviews planned vs. actual sessions, records missed sessions, actual durations, completed topics, practice results, and unexpected changes—and the system calibrates future duration estimates, flags difficult topics, updates readiness, and proposes tomorrow's schedule.

**Why this priority**: Closing the daily feedback loop (PRD §14) makes the planner progressively smarter and supports honest tracking without punishing missed sessions.

**Independent Test**: Complete a Daily Review with 1 completed session (took 90m vs. 60m planned) and 1 missed session; verify topic difficulty/duration calibration updates, readiness refreshes, and tomorrow's proposed schedule accounts for the missed task without punitive UX.

**Acceptance Scenarios**:

1. **Given** a student opening Daily Review for today, **When** they compare planned vs. actual sessions, confirm completed/missed statuses, adjust actual durations, log completed topics/practice, and note unexpected disruptions, **Then** a `study_logs` daily review record persists.
2. **Given** repeated sessions on a topic/course taking significantly longer than estimated (e.g., 1.5x planned) or low exercise accuracy, **When** calibration runs, **Then** future duration estimates for similar/remaining topics in that course adjust upward and weak topics are fed to the Academic & Scheduling Engines.
3. **Given** Daily Review completion, **When** the student clicks "Propose Tomorrow's Schedule", **Then** the Scheduling Engine generates a `daily_next` proposal incorporating unfinished tasks, updated readiness priorities, and calibrated durations for student approval.

---

### User Story 4 - Cross-Engine Feedback Loop (Readiness -> Academic -> Scheduling) (Priority: P2)

When the Readiness Engine detects a weak topic, the Academic Engine checks its relevance to upcoming lectures and exams, and the Scheduling Engine automatically elevates its priority and allocates targeted review/practice sessions.

**Why this priority**: PRD §26 explicitly mandates that the Scheduling, Academic, and Readiness engines communicate in a closed loop.

**Independent Test**: Record a failing practice score (45%) on "Integration" when a Calculus midterm covering "Integration" is 6 days away; regenerate the schedule and verify "Integration" weak-area review sessions are prioritized in the final-7-day exam window.

**Acceptance Scenarios**:

1. **Given** a weak topic identified by Readiness Engine (`accuracy < threshold` or marked weak by student), **When** that topic belongs to an exam within 14 days (especially inside the 7-day window) or an upcoming lecture, **Then** the Academic Engine weights its exam/lecture impact and the Scheduling Engine schedules targeted `weak_area_review` / `exam_practice` sessions.

---

### Edge Cases

- What happens when a course has no practice exercises or past papers logged yet? Readiness MUST clearly report `"No practice evidence yet"` for those components and cap readiness conservatively instead of inflating the score from syllabus reading alone.
- What happens when a student misses multiple days due to illness and completes a review later? Daily Review MUST support non-judgmental catch-up, avoid guilt/failure framing, and trigger holistic rescheduling via Phase 3.
- What happens if a single outlier session took 4 hours because the student forgot to stop a timer? Calibration MUST use robust/winsorized ratios (or ask confirmation on extreme outliers) so one stray timer doesn't distort every future estimate.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST enforce the 5-stage topic workflow (`not_started`, `studying`, `practice_in_progress`, `practice_completed`, `confirmed`) and never mark a topic mastered from study hours alone.
- **FR-002**: System MUST allow students to record practice exercise attempts and past-exam results (`exercise_attempts`) linked to topics and exams, including accuracy and weak-topic flags.
- **FR-003**: System MUST compute an explainable, calibrated Academic Readiness indicator per course and per exam from syllabus coverage, practice completion/accuracy, past-exam performance, and weak-topic resolution.
- **FR-004**: System MUST persist historical `readiness_assessments` snapshots so readiness changes over time are inspectable.
- **FR-005**: System MUST provide a Daily Review workflow comparing planned vs. actual sessions, capturing actual durations, missed sessions, completed topics, practice results, and unexpected disruptions in `study_logs`.
- **FR-006**: System MUST use historical `study_logs` and `exercise_attempts` to calibrate future topic duration estimates (with outlier protection), identify difficult/weak topics, update readiness, and generate the next day's proposed schedule (`daily_next`) for approval.
- **FR-007**: System MUST propagate weak-topic signals from Readiness Engine -> Academic Engine -> Scheduling Engine so weak exam-relevant topics receive prioritized review sessions.

### Key Entities *(include if feature involves data)*

- **ExerciseAttempt**: Recorded practice or past-paper session (`topic_id`, `exam_id?`, `attempt_type: exercise | past_paper | quiz`, `total_questions`, `correct_questions`, `accuracy_percent`, `duration_minutes`, `notes`, `attempted_at`).
- **ReadinessAssessment**: Timestamped explainable snapshot (`course_id`, `exam_id?`, `overall_score`, `syllabus_coverage_pct`, `practice_pct`, `past_exam_pct`, `weak_topics_addressed_pct`, `weak_topic_ids`, `factors_breakdown`, `assessed_at`).
- **StudyLog**: End-of-day review record (`review_date`, `planned_sessions_count`, `completed_sessions_count`, `missed_sessions_count`, `planned_minutes`, `actual_minutes`, `disruption_notes`, `calibration_applied`, `created_at`).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Logging an exercise attempt or updating topic stage updates the course/exam readiness score and factor breakdown within 500ms.
- **SC-002**: In automated calibration tests, topics consistently taking 1.5x estimated duration over 3+ sessions adjust future AI duration estimates within +/-15% of observed pace while ignoring single >3x timer outliers.
- **SC-003**: Weak topics linked to an upcoming exam automatically appear in the next generated/rescheduled `ai_plan_versions` proposal with `weak_area_review` focus.
