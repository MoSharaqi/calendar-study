# Feature Specification: AI Priority Management, Study Schedule Generation & Automatic Rescheduling

**Feature Branch**: `003-ai-scheduling-and-rescheduling`  
**Created**: 2026-12-03  
**Status**: Draft  
**Input**: Smart Study Planner PRD — Sections 7, 8, 9, 10, 11.2, 16.4, and 24 (Phase 3: Intelligent Planning)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Academic Priority Tiering & Manual Overrides with Trade-Off Explanations (Priority: P1)

The AI Priority Engine ranks upcoming work across three tiers—Priority 1 (Preparation Before Lectures), Priority 2 (Exam Preparation with the Seven-Day Rule), and Priority 3 (Long-Term Goals)—while allowing the student to manually raise or lower task priorities and explaining resulting deadline trade-offs.

**Why this priority**: Accurate priority scoring drives both initial scheduling and automatic rescheduling; without enforcing lecture-prep and 7-day exam rules, the planner behaves like an ordinary to-do list.

**Independent Test**: Seed a course with an upcoming Wednesday lecture topic, an exam 10 days away, and a book goal; run priority evaluation, override a book task above a lecture topic, and verify the AI explanation flags the lecture-preparation risk.

**Acceptance Scenarios**:

1. **Given** a student has an upcoming lecture mapped to an unstudied topic, an exam with uncovered topics, and long-term book/personal goals, **When** the Priority Engine evaluates tasks, **Then** Priority 1 ranks lecture preparation ahead of its lecture timestamp, Priority 2 targets exam topics 7 days before the exam, and Priority 3 allocates remaining capacity to books/goals.
2. **Given** a student manually raises or lowers a task's priority, **When** priorities recalculate, **Then** the manual override is respected, visually badged as `Manual Priority` (distinct from `AI Priority`), and any displaced deadline or lecture risk is surfaced with a plain-language trade-off explanation.

---

### User Story 2 - Intelligent Study Schedule Proposal & Approval Workflow (Priority: P1)

The Scheduling Engine proposes daily/weekly study sessions inside genuine available time slots using configurable session duration modes (AI-estimated, standard templates, or manual selection), presenting the full proposal for student edits and explicit approval before activating it.

**Why this priority**: "Suggest, don't impose" (PRD §2.2, §9) is a foundational product principle.

**Independent Test**: Generate a weekly schedule proposal, verify zero overlaps with sleep/fixed commitments/breaks, edit one session's duration and move another, approve the proposal, and verify an `ai_plan_versions` snapshot is recorded and sessions become active.

**Acceptance Scenarios**:

1. **Given** available time windows, topic difficulties, lecture dates, exam deadlines, and student duration preferences (AI-estimated, configurable standard template e.g. 50/10, or manual), **When** the student requests a study plan, **Then** the system produces a `proposed` plan version where every session specifies course/goal, topic/task, start/end time, estimated duration, priority, expected outcome, and relevant deadline.
2. **Given** a `proposed` schedule, **When** the student reviews, adjusts session times/durations/priorities, and clicks "Approve Plan", **Then** the plan transitions to `approved`, writes/updates `study_sessions`, and preserves the proposal + approval diff in `ai_plan_versions`.
3. **Given** the student rejects or discards a `proposed` schedule, **When** they cancel review, **Then** their existing active calendar remains completely unchanged.

---

### User Story 3 - Preparation Before Lectures & Seven-Day Exam Rule Enforcement (Priority: P1)

The planner automatically schedules lecture preparation before each lecture and structures exam preparation so all exam-covered topics finish at least 7 days prior to the exam, reserving the final 7 days for practice exercises, past papers, mistake review, and weak-area strengthening.

**Why this priority**: PRD §7.1 and §7.2 define these two rules as core planning laws, not optional reminders.

**Independent Test**: Create a Wednesday lecture covering "Integration" and an exam 14 days out covering 5 topics; generate a plan and verify "Integration" is scheduled before Wednesday, all 5 topics finish >= 7 days before the exam, and the final 7 days contain practice/review sessions.

**Acceptance Scenarios**:

1. **Given** an upcoming lecture on Wednesday 10:00 covering Topic X, **When** the schedule is generated, **Then** Topic X preparation is placed in available slots before Wednesday 10:00; if insufficient time exists, an urgent "Preparation at Risk" alert is raised.
2. **Given** an exam 14 days away with 5 covered topics, **When** the schedule is generated, **Then** initial topic study completes on or before `exam_at - 7 days`, and sessions within `[exam_at - 7 days, exam_at)` focus on practice exercises, past papers, mistake review, and weak areas.
3. **Given** an exam is less than 7 days away or total remaining workload exceeds realistic available hours, **When** the planner runs, **Then** it warns the student early, states the exact shortfall in hours, and proposes a realistic recovery plan rather than claiming an impossible deadline is achievable.

---

### User Story 4 - Holistic Automatic Rescheduling (Priority: P1)

When a student misses a session, adds an unexpected calendar block, or reschedules a lecture, the Scheduling Engine holistically recalculates the remaining schedule—preserving high-priority tasks, shifting flexible tasks into suitable slots, avoiding overloaded days, explaining major changes, and requesting student approval.

**Why this priority**: Real student schedules change constantly (PRD §2.6, §10); blindly pushing missed tasks onto tomorrow causes cascading overload.

**Independent Test**: Mark two today sessions as `missed` and add a 3-hour temporary block tomorrow; trigger recalculation and verify high-priority lecture prep is preserved, lower-priority book tasks shift forward without exceeding daily max load, sleep/fixed blocks remain untouched, and a diff explanation awaits approval.

**Acceptance Scenarios**:

1. **Given** a missed study session, a new fixed commitment, or a changed lecture date, **When** automatic rescheduling runs, **Then** it gathers unfinished work, recomputes remaining availability, re-evaluates upcoming lectures and exams, and builds a revised `proposed` plan rather than naively shifting everything by +1 day.
2. **Given** a revised schedule proposal, **When** displayed for approval, **Then** it shows side-by-side changes (moved, postponed, preserved), flags any tasks at risk of missing deadlines, explains significant trade-offs, and leaves sleep, fixed commitments, and essential breaks protected.

---

### Edge Cases

- What happens when total required study hours exceed total safe available hours before an exam? The engine MUST respect daily maximum study caps and protected sleep/breaks, cap scheduled hours realistically, and present explicit trade-off options (e.g., defer Priority 3 goals, move flexible activities if permitted, or prioritize high-weight exam topics).
- What happens if a student enables "allow moving flexible routine activities" during crunch weeks? Only blocks explicitly marked `flexible` may be relocated, and their proposed move MUST appear in the approval diff.
- What happens if OpenAI API latency or failure occurs during schedule generation? Deterministic constraint-solver scheduling MUST still produce a valid, priority-ordered proposal (with template explanations) so planning never hard-fails on LLM availability.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST evaluate urgency and importance across Priority 1 (lecture preparation), Priority 2 (7-day exam rule), and Priority 3 (long-term goals) using deadlines, workload, difficulty, readiness, availability, and prior performance.
- **FR-002**: System MUST allow manual task priority overrides, visually distinguish manual overrides from AI priorities, and generate trade-off explanations when overrides threaten deadlines.
- **FR-003**: System MUST schedule topic preparation before its mapped lecture time and surface early "at risk" alerts when available time is insufficient or lecture schedules change.
- **FR-004**: System MUST enforce the Seven-Day Exam Rule—targeting topic completion >= 7 days before `exam_at` and scheduling practice, past papers, mistake review, and weak-area work in the final 7 days—or issue an honest recovery proposal when behind.
- **FR-005**: System MUST support three session duration modes (AI-estimated, standard configurable templates, manual override) and populate every proposed session with course/goal, topic/task, start/end, duration, priority, expected outcome, and deadline.
- **FR-006**: System MUST keep all AI-generated schedules and reschedules in `proposed` status until explicitly edited/approved by the student, recording every version and approval in `ai_plan_versions`.
- **FR-007**: System MUST trigger holistic automatic recalculation when sessions are missed, lectures/exams change, or new blocks reduce availability—preserving high-priority tasks, postponing lower-priority tasks when needed, protecting sleep/fixed blocks/breaks, avoiding overloaded days, and explaining significant changes.

### Key Entities *(include if feature involves data)*

- **AiPlanVersion**: Immutable audit record of every proposed and approved schedule (`plan_type: initial | reschedule | daily_next`, `status: proposed | approved | rejected | superseded`, `proposed_sessions_json`, `approved_sessions_json`, `changes_summary`, `conflicts_json`, `explanations_json`, `created_at`, `approved_at`).
- **PriorityOverride**: User-specified priority adjustment (`target_type`, `target_id`, `manual_priority_rank`, `reason`, `tradeoff_warning`).
- **PlanningPreferences**: Daily max study hours cap, preferred session template (e.g., 50/10, 25/5, 90/15), flexibility permission (`allow_move_flexible_blocks`), peak focus windows.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of generated and rescheduled study sessions fall strictly outside sleep windows, fixed commitments, and essential breaks in automated scheduler verification tests.
- **SC-002**: In simulated lecture-prep and 14-day exam test scenarios, 100% of lecture-mapped topics are scheduled prior to lecture start (when feasible capacity exists) and exam topic study completes >= 7 days prior to the exam date.
- **SC-003**: Schedule generation and holistic rescheduling complete and return an editable proposal within 8 seconds for a 14-day horizon containing up to 6 courses and 60 pending topics.
