# Smart Study Planner

An AI-powered academic planning web application that helps university students organize their time, prepare for lectures, stay ahead of exams, and make measurable progress toward their learning goals.

> **Product principle:** Don't measure productivity only by hours studied. Measure meaningful academic progress and readiness for what comes next.

## Table of Contents

- [Overview](#overview)
- [Core Features](#core-features)
- [Planning Rules](#planning-rules)
- [Academic Readiness](#academic-readiness)
- [User Experience](#user-experience)
- [Technical Architecture](#technical-architecture)
- [Suggested Technology Stack](#suggested-technology-stack)
- [Data Model](#data-model)
- [Security and Privacy](#security-and-privacy)
- [Development Roadmap](#development-roadmap)
- [MVP Acceptance Criteria](#mvp-acceptance-criteria)
- [Project Documentation](#project-documentation)

## Overview

Smart Study Planner is designed to work as a personal AI academic assistant. It uses a student's routine, availability, courses, syllabi, books, goals, deadlines, and study history to propose realistic daily and weekly study plans.

The student remains in control: AI-generated schedules are suggestions that the student reviews and approves.

The application will be hosted online. Each user will have a secure account and a persistent database-backed workspace, accessible across sessions and devices.

## Core Features

### 1. Personal Schedule and Availability

Students can enter and update:

- Wake-up and sleeping times.
- University classes and lecture times.
- Commuting, meals, exercise, and breaks.
- Recurring commitments.
- Temporary events and unavailable time blocks.

The planner distinguishes fixed commitments, flexible activities, and available study time. Sleep, fixed commitments, and reasonable breaks must be protected.

### 2. Goal Management

The application supports three goal types:

**University courses**

- Course details and semester.
- Syllabus, topics, and subtopics.
- Lecture timetable and upcoming lecture topics.
- Assignments, deadlines, and exams.
- Exam coverage and practice progress.

**Books**

- Title, author, chapters, and sections.
- Reading progress and estimated time.
- Target completion date.

**Personal achievements**

- Skills, projects, certifications, and other learning objectives.
- Milestones, tasks, estimates, and deadlines.

Each goal has its own progress view.

### 3. Syllabus Management

Students can either:

- Upload an existing syllabus as a supported document or image.
- Ask AI to help build a syllabus when no official syllabus is available.

The system extracts or generates topics, subtopics, learning objectives, and estimated study durations. Students must be able to review, correct, and approve the resulting structure before it becomes their active course plan.

### 4. AI Study Planning

The AI proposes study sessions using:

- Available time.
- Topic difficulty and estimated workload.
- Lecture schedules.
- Exam dates and coverage.
- Student preferences.
- Previous study performance.
- Remaining goal workload.

Session duration can be AI-estimated, selected from configurable templates, or entered manually.

Each proposed session includes its goal or course, topic, start and end time, duration, priority, expected outcome, and relevant deadline.

The student reviews and approves the proposed plan before it becomes active.

### 5. Daily and Weekly Calendar

The calendar provides:

- **Daily view:** Hour-by-hour activities, classes, study sessions, breaks, free time, and remaining tasks.
- **Weekly view:** Classes, study sessions, exams, deadlines, and weekly workload.

Students can add and edit events, move sessions, change durations, and add recurring commitments.

### 6. Automatic Rescheduling

When a study session is missed or the student's availability changes, the AI recalculates the remaining schedule.

The rescheduling process should:

1. Identify unfinished tasks.
2. Recalculate remaining available time.
3. Reassess lecture and exam deadlines.
4. Preserve the most important tasks.
5. Move flexible tasks where appropriate.
6. Postpone lower-priority tasks when necessary.
7. Avoid unrealistic workloads.
8. Explain important changes.
9. Present the revised schedule for student approval.

The system must not blindly push every unfinished task into the next day. If deadlines cannot realistically be met, it should explain the conflict and suggest trade-offs.

### 7. Exam Preparation

Each exam records its date, type, covered topics, and available study resources.

**Seven-day preparation target:** The student should aim to complete all topics covered by an exam at least seven days before the exam.

The final seven days should focus primarily on:

- Practice exercises.
- Past examination questions.
- Reviewing difficult topics.
- Revisiting mistakes.
- Strengthening weak areas.

AI decides how to distribute this work based on the student's performance, weaknesses, and available time.

The planner should start exam preparation early enough to make the seven-day target realistic and warn the student when they are at risk of falling behind.

### 8. Preparation Before Lectures

The student should study the relevant topic before attending its university lecture.

The planner identifies upcoming lecture topics, estimates preparation time, and schedules the necessary study sessions before the lecture. Unfinished or at-risk preparation should be highlighted.

### 9. Academic Readiness

Academic readiness is separate from syllabus coverage.

It should consider:

- Topics studied.
- Practice exercises completed.
- Exercise accuracy.
- Past exam performance.
- Weak topics and unresolved gaps.

The application should explain the factors behind readiness assessments. It must not claim that a student has mastered a topic merely because they spent a certain amount of time studying it.

A topic workflow can distinguish:

- Not started.
- Studying material.
- Practice in progress.
- Practice completed.
- Completion confirmed.

Readiness indicators are estimates based on recorded evidence, not guaranteed exam results.

### 10. Daily Dashboard and Review

The dashboard should help the student answer:

1. Am I on track?
2. What must I finish today?
3. How much work remains?
4. What is my most important task?
5. Am I prepared for my upcoming lectures?
6. Am I ready for my upcoming exams?

It should show today's workload, planned and actual study time, completed and remaining tasks, academic alerts, goal progress, and readiness.

At the end of the day, the application compares the plan with actual performance and uses the results to improve future estimates and planning.

## Planning Rules

The AI priority system considers:

- Upcoming deadlines.
- Exam dates and exam coverage.
- Preparation required before lectures.
- Remaining workload.
- Topic difficulty.
- Academic readiness.
- Available study time.
- Student preferences and previous performance.

Students can manually adjust task priorities. The application should respect those adjustments while explaining meaningful trade-offs.

The main priority layers are:

1. Preparation before upcoming lectures.
2. Exam preparation and the seven-day completion target.
3. Long-term goals such as books, projects, and skills.

The exact ordering should account for urgency, importance, workload, and the student's manual priority choices.

## User Experience

Suggested main navigation:

1. Dashboard
2. Calendar
3. My Courses
4. My Books
5. My Goals
6. Exams
7. Academic Readiness
8. Study History
9. Settings

The interface should be responsive and work on desktop, laptop, tablet, and mobile screens. Use clear forms, readable typography, accessible colors, interactive calendars, and useful progress visualizations.

## Technical Architecture

The application has four main components.

### Frontend

Responsible for:

- Responsive user interface and navigation.
- Dashboards and calendars.
- Forms and input feedback.
- File upload interactions.
- Schedule review and approval.
- Progress and readiness visualizations.

### Backend

Responsible for:

- Authentication and authorization.
- User and academic data operations.
- Scheduling and rescheduling logic.
- AI integrations.
- File processing.
- Notifications.
- Server-side validation and access control.

### Persistent Database

A relational database stores user profiles, routines, courses, syllabi, topics, books, goals, exams, calendar events, study sessions, study performance, readiness assessments, uploaded-file metadata, AI plan history, and notifications.

Data must persist across sessions, logouts, devices, and application restarts.

### AI Engine

The AI engine uses authorized student information to generate syllabus structures, study schedules, duration estimates, priority recommendations, exam preparation strategies, rescheduling proposals, explanations, and readiness assessments.

The AI should use stored information as context rather than repeatedly asking for details already provided.

## Suggested Technology Stack

The following is a proposed stack and can be changed as implementation needs become clearer.

| Layer            | Suggested technology                                 | Purpose                                             |
| ---------------- | ---------------------------------------------------- | --------------------------------------------------- |
| Frontend         | [Next.js](https://nextjs.org/) with React            | Responsive web application                          |
| Styling          | Tailwind CSS and an accessible component library     | Consistent interface                                |
| Database         | [PostgreSQL](https://www.postgresql.org/)            | Persistent relational data                          |
| Backend services | [Supabase](https://supabase.com/)                    | Database, authentication, storage, server functions |
| Hosting          | [Vercel](https://vercel.com/) or comparable provider | Online deployment                                   |
| AI               | [OpenAI API](https://platform.openai.com/)           | Syllabus analysis and intelligent planning          |
| File storage     | Private object storage                               | Uploaded academic documents                         |

Keep AI API keys and other secrets on the backend. Apply database access policies so users can access only their own records.

## Data Model

Suggested relational tables:

- `users`
- `profiles`
- `routines`
- `routine_blocks`
- `courses`
- `lectures`
- `syllabi`
- `topics`
- `books`
- `book_chapters`
- `goals`
- `goal_milestones`
- `goal_tasks`
- `exams`
- `exam_topics`
- `study_sessions`
- `calendar_events`
- `exercise_attempts`
- `study_logs`
- `readiness_assessments`
- `uploaded_files`
- `ai_plan_versions`
- `notifications`

Use stable identifiers, foreign-key relationships, database constraints, and migrations. Support multiple semesters and historical records. Store timestamps consistently and account for each user's time zone.

## Security and Privacy

Required safeguards:

- Secure authentication.
- Server-side authorization.
- Per-user data isolation.
- HTTPS.
- Secure secret and environment-variable management.
- Private file storage.
- Database access restrictions, including row-level security where supported.
- Input validation and protection against common web vulnerabilities.
- Appropriate rate limits for sensitive endpoints.
- User data export and deletion.
- Backup and recovery procedures.
- Monitoring and error logging.

AI integrations should receive only the information needed for the requested operation. Private academic documents must not be publicly exposed.

## Development Roadmap

### Phase 1 — Functional Foundation

- Responsive interface.
- Registration, login, and account management.
- Database and user profiles.
- Daily routines and availability.
- Courses, books, and goals.
- Manual calendar and study planning.
- Persistent data storage.

### Phase 2 — Academic Management

- Syllabus uploads.
- Syllabus extraction and approval.
- AI-generated syllabi.
- Topic hierarchy.
- Lecture schedules.
- Exam dates and exam coverage.

### Phase 3 — Intelligent Planning

- AI study-session suggestions.
- Student approval workflow.
- Preparation-before-lecture rule.
- Seven-day exam preparation target.
- Priority management.
- Automatic schedule recalculation.

### Phase 4 — Progress and Readiness

- Study logs.
- Exercise tracking.
- Academic readiness.
- Weak-topic identification.
- Daily review.
- Performance-based duration estimates.

### Phase 5 — Production Readiness

- Security review.
- Cross-device and responsive testing.
- Backup and recovery testing.
- Monitoring and error logging.
- Production deployment.
- User data export and deletion.

## MVP Acceptance Criteria

The first usable release should allow a student to:

- Register, log in, and securely access a personal account.
- Enter wake-up and sleep times and add fixed commitments.
- Create courses, books, and personal goals.
- Add course topics manually, even without a syllabus.
- Add lectures, exams, and deadlines.
- View daily and weekly calendars.
- Create and track study sessions.
- Access saved information after logging out and on another device.
- Be prevented from accessing another user's records.
- Review progress and unfinished tasks.

AI scheduling, syllabus extraction, and academic readiness can be delivered incrementally after the core data and calendar foundation is reliable.

## Project Documentation

The full product requirements document should be maintained in the repository, for example:

```text
docs/PRD.md
```

This README provides the GitHub project overview. The PRD should contain the detailed functional and technical requirements and be updated as implementation decisions are finalized.

---

## License

Choose and add a license before making the repository open source. Do not imply that the project has a particular license until one has been selected.
