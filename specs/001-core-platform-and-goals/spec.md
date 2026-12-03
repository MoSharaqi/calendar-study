# Feature Specification: Core Platform, Accounts, Routines, Goals & Manual Calendar

**Feature Branch**: `001-core-platform-and-goals`  
**Created**: 2026-12-03  
**Status**: Draft  
**Input**: Smart Study Planner PRD — Sections 3, 4, 5, 11, 12, 15, 16, 17, 24 (Phase 1), and 25 (MVP Acceptance Criteria)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Account Registration, Authentication & Multi-Device Persistence (Priority: P1)

A university student creates a personal account, logs in, configures their profile and time zone, and expects all academic records to persist securely across sessions and devices without ever being visible to other users.

**Why this priority**: Every feature in Smart Study Planner depends on authenticated, time-zone-accurate, user-isolated persistent state.

**Independent Test**: Register two distinct student accounts, configure different time zones, create sample data in Account A, log out, log in from a separate browser/session as Account A and Account B, and verify persistence for A and strict isolation from B.

**Acceptance Scenarios**:

1. **Given** an unauthenticated visitor on the sign-up page, **When** they submit a valid email, password, and display name, **Then** a personal account and profile are created, a server-verified session is established, and they are redirected to the Daily Dashboard.
2. **Given** a registered student who forgot their password, **When** they request a password reset and complete the verification flow, **Then** they can set a new password and authenticate with it while old sessions are invalidated.
3. **Given** an authenticated student updating their time zone in Settings, **When** they save `Africa/Cairo` (or any IANA time zone), **Then** all calendar events, routine blocks, and daily dashboard boundaries reflect the updated time zone.
4. **Given** Student A owns records and Student B is authenticated, **When** Student B requests Student A's record ID via UI or direct API call, **Then** the server rejects the request with authorization failure and returns zero rows.

---

### User Story 2 - Daily Routine & Availability Management (Priority: P1)

A student defines their realistic daily routine—wake-up time, sleep time, university classes, commuting, meals, exercise, breaks, and temporary blocks—explicitly marking each as fixed or flexible so the platform identifies genuine available study time.

**Why this priority**: Real-availability calculation is a core product principle (PRD §2.1, §5); without distinguishing fixed commitments, flexible activities, and protected sleep/breaks, no realistic calendar or schedule can exist.

**Independent Test**: Configure wake/sleep times, recurring fixed classes, flexible gym sessions, and a one-off doctor appointment; verify the availability engine outputs accurate free study windows while protecting sleep, fixed commitments, and breaks.

**Acceptance Scenarios**:

1. **Given** an authenticated student in Routine Settings, **When** they configure wake-up time (07:00), sleep time (23:00), and daily meal/break buffers, **Then** hours outside wake-sleep and inside protected breaks are excluded from available study time.
2. **Given** a student adding a routine activity, **When** they classify it as `fixed` (e.g., Monday/Wednesday lecture) vs. `flexible` (e.g., evening workout), **Then** the system persists its movability flag and recurrence rule and renders it distinctly on the calendar.
3. **Given** a temporary calendar block (e.g., an unexpected family errand on Thursday 16:00–18:00), **When** added for that specific date, **Then** available study hours for Thursday decrease accordingly without altering recurring weekly templates.

---

### User Story 3 - Goal Management: Courses, Books & Personal Achievements (Priority: P1)

A student creates and tracks all three goal categories—University Courses (with manual topics), Books (with chapters and pages), and Personal Achievements (with milestones and tasks)—each with its own progress view.

**Why this priority**: Core academic entities must be manageable manually even before AI syllabus extraction or AI planning is enabled (PRD §25 MVP Acceptance Criteria).

**Independent Test**: Create one University Course with manual topics, one Book with chapters/pages and target date, and one Personal Achievement with milestones/tasks; update progress in each and confirm independent and dashboard-level progress calculations.

**Acceptance Scenarios**:

1. **Given** a student on "My Courses", **When** they create a course (name, description, semester, optional instructor) and add manual topics with estimated study durations, **Then** the course appears in their active goals list with completed vs. remaining topic counts.
2. **Given** a student on "My Books", **When** they add a book (title, author, chapters/sections, total pages, estimated reading time, target completion date), **Then** the system computes a daily reading target and remaining workload and updates them as pages/chapters are marked complete.
3. **Given** a student on "My Goals", **When** they create a personal achievement (description, deadline) with milestones and subtasks (with estimated times), **Then** completing subtasks updates milestone and overall achievement completion percentages.

---

### User Story 4 - Daily & Weekly Calendar and Manual Study Sessions (Priority: P1)

A student views their day hour-by-hour and their week as a whole, adds/edits/moves manual study sessions and calendar events, and logs session completion.

**Why this priority**: The calendar is the primary operational workspace for day-to-day execution and MVP manual planning.

**Independent Test**: Switch between Daily and Weekly calendar views, create a study session inside an available slot, drag/reschedule it, adjust its duration, mark it completed with actual time spent, and verify persistence across reload.

**Acceptance Scenarios**:

1. **Given** a student on the Daily Calendar view, **When** they inspect a date, **Then** they see an hour-by-hour timeline showing sleep bounds, university classes, personal activities, breaks, manual study sessions, unoccupied available slots, and remaining unscheduled tasks.
2. **Given** a student on the Weekly Calendar view, **When** they review the week, **Then** they see the university timetable, planned study sessions, upcoming deadlines, weekly workload summary, and goal progress indicators.
3. **Given** a planned study session linked to a course topic, book chapter, or goal task, **When** the student moves it to another time slot, edits its duration, or marks it completed, **Then** the database updates the session and recalculates daily workload and progress metrics.

---

### User Story 5 - Daily Dashboard & Responsive Navigation (Priority: P2)

Immediately after login, a student sees the Daily Dashboard answering: *Am I on track? What must I finish today? How much work remains? What is my most important task? Am I prepared for upcoming lectures? Am I ready for upcoming exams?*—accessible cleanly across desktop, laptop, tablet, and mobile.

**Why this priority**: The Daily Dashboard is the primary landing experience (PRD §12) tying goals, workload, alerts, and quick actions together.

**Independent Test**: Populate today's sessions, an unfinished task, and active goals; load the dashboard on desktop (1440px) and mobile (375px) viewports and verify all four dashboard panels, quick actions, and 9 navigation routes render accessibly without horizontal overflow.

**Acceptance Scenarios**:

1. **Given** an authenticated student logging in, **When** the Daily Dashboard loads, **Then** it displays Today's Workload (available hours, planned hours, session count, estimated workload, remaining tasks), Today's Progress (completed/remaining sessions, actual vs. planned time, completed topics/exercises), Academic Alerts, and Goal Progress across courses, books, and achievements.
2. **Given** a student on any screen in the 9-item navigation (Dashboard, Calendar, My Courses, My Books, My Goals, Exams, Academic Readiness, Study History, Settings), **When** they trigger Quick Actions (Add Course, Add Book, Add Goal, Add Event, Log Study Session), **Then** the corresponding creation flow opens cleanly on both desktop and mobile viewports.

---

### Edge Cases

- What happens when a student sets wake-up time later than sleep time (e.g., night owl sleeping at 02:00 and waking at 09:00)? The availability calculator MUST handle midnight wrap-around without negative durations.
- What happens when a student creates a study session overlapping a `fixed` commitment or sleep window? The UI MUST warn of the conflict and clearly indicate the overlap rather than silently hiding it.
- What happens when a book's target completion date is in the past or today with unread pages remaining? Daily reading target MUST flag the overdue/behind-pace status clearly rather than dividing by zero.
- What happens when a user switches time zones mid-semester? Stored UTC timestamps MUST re-render in the new local time zone while recurring weekly routine blocks remain anchored to local wall-clock time-of-day.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST allow students to register, log in, log out, reset passwords, and update profile preferences including IANA time zone.
- **FR-002**: System MUST enforce authentication and per-user authorization server-side and isolate every user's database records from all other users.
- **FR-003**: System MUST persist all account, routine, goal, calendar, and study session data in a relational database across logouts, restarts, and devices.
- **FR-004**: System MUST store and manage daily routines including wake/sleep times, classes/lectures, commuting, meals, exercise, breaks, recurring commitments, and temporary calendar blocks.
- **FR-005**: System MUST distinguish `fixed` commitments, `flexible` activities, and `available` study slots, protecting sleep, fixed blocks, and configured breaks from automatic encroachment.
- **FR-006**: System MUST support full CRUD for **University Courses** (name, description, semester, optional instructor, manual topics/subtopics with estimated duration and completion state).
- **FR-007**: System MUST support full CRUD for **Books** (title, author, chapters/sections, total pages, completed pages/chapters, estimated reading time, target completion date, computed daily reading target, remaining workload).
- **FR-008**: System MUST support full CRUD for **Personal Achievements** (description, milestones, tasks/subtasks, estimated time, deadlines, completion status, progress tracking).
- **FR-009**: System MUST provide **Daily** (hour-by-hour) and **Weekly** calendar views supporting event creation, editing, moving, duration adjustment, recurrence, and available-slot inspection.
- **FR-010**: System MUST allow creating, editing, starting, and completing manual **Study Sessions** linked to a course topic, book, or personal goal task, recording planned vs. actual duration and status.
- **FR-011**: System MUST render the **Daily Dashboard** as the default post-login page with Today's Workload, Today's Progress, Academic Alerts, Goal Progress, and Quick Actions.
- **FR-012**: System MUST provide a responsive, accessible UI across desktop, laptop, tablet, and mobile viewports with the main navigation structure (Dashboard, Calendar, My Courses, My Books, My Goals, Exams, Academic Readiness, Study History, Settings).

### Key Entities *(include if feature involves data)*

- **User & Profile**: Account identity, display name, IANA time zone, study session default preferences, semester context.
- **Routine & RoutineBlock**: Wake/sleep configuration and recurring or date-specific activity blocks typed as `fixed` or `flexible` (class, commute, meal, exercise, break, personal).
- **Course & Topic**: Academic course metadata (semester, instructor) and hierarchical topics/subtopics with estimated study minutes and status.
- **Book & BookChapter**: Reading goal metadata, total/completed pages, chapter/section checklist, target completion date, daily target calculation.
- **Goal, GoalMilestone & GoalTask**: Personal achievement hierarchy with deadlines, estimated durations, and completion tracking.
- **CalendarEvent & StudySession**: Scheduled time blocks (UTC start/end, recurrence rules, availability impact) and study sessions linking time blocks to academic items with planned vs. actual duration.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of API endpoints and database tables enforce server-side authentication and per-user isolation (zero cross-user data leakage in security tests).
- **SC-002**: A new student can register, configure wake/sleep + fixed routine, create one course/book/goal, and schedule a study session on the calendar in under 5 minutes.
- **SC-003**: Daily and Weekly calendar views accurately reflect availability and render within 1 second for a standard 40-event week across desktop (1440px) and mobile (375px) viewports with zero horizontal scroll.
- **SC-004**: User data modified in one browser session appears accurately after logout and login on a second device/browser with identical time-zone rendering.
