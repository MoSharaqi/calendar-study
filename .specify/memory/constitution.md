# Smart Study Planner Constitution

## Purpose
This constitution establishes the non-negotiable engineering, architectural, product, and security principles governing **Smart Study Planner** — an online, AI-powered academic planning web application for university students. All feature specifications (`spec.md`), implementation plans (`plan.md`), task breakdowns (`tasks.md`), and code changes MUST comply with this constitution.

---

## Core Principles

### I. Real-Availability & Protected-Time Planning
- Every scheduling and rescheduling algorithm MUST respect sleep windows, fixed university classes/lectures, commuting, meals, essential breaks, and user-marked fixed commitments.
- The planner MUST NOT treat every unoccupied minute as available study time or generate overloaded/unrealistic daily schedules.
- Flexible activities MAY be moved only when user preferences permit.

### II. AI Proposes, Student Approves (Human-in-the-Loop)
- AI-generated syllabus extractions, AI-interviewed syllabi, initial study schedules, priority recommendations, and automatic rescheduling proposals MUST be presented as reviewable proposals before becoming the authoritative active plan.
- AI-generated content and AI-assigned priorities MUST remain visually distinguishable from official instructor-provided syllabi and manual student overrides.
- When deadlines cannot realistically be met, the system MUST surface conflicts and trade-offs honestly rather than fabricating impossible schedules.

### III. Academic Priority Hierarchy & Seven-Day Rule
- Planning MUST enforce the three-tier academic priority order:
  1. **Priority 1 — Preparation Before Lectures:** Relevant course topics MUST be scheduled for study before the corresponding lecture occurs.
  2. **Priority 2 — Exam Preparation (Seven-Day Rule):** All exam-covered topics MUST be targeted for completion at least 7 days prior to the exam date, reserving the final 7 days for practice exercises, past papers, mistake review, and weak-area reinforcement.
  3. **Priority 3 — Long-Term Goals:** Remaining suitable time is allocated across books, personal achievements, skills, and ongoing courses.

### IV. Evidence-Based Academic Readiness
- Academic readiness MUST be calculated from recorded evidence (topic completion workflow stages, practice exercise accuracy, past exam performance, and unresolved weak areas) — NEVER from study hours spent alone.
- Every readiness indicator MUST be explainable, displaying contributing factors and historical changes, without claiming unvalidated exam outcome guarantees.

### V. Server-Side Authority & Strict User Data Isolation
- Authentication, authorization, ownership checks, rate limiting, and business rules MUST be enforced server-side (never solely in client UI).
- Relational data MUST enforce per-user isolation via foreign-key ownership and database Row-Level Security (RLS) policies so one student can never access another student's records or private uploaded files.
- API keys (e.g., OpenAI), database credentials, and private storage signed URLs MUST NEVER be exposed in frontend code or client bundles.
- AI integrations MUST receive only the minimum context required for the requested operation.

### VI. Clear Three-Engine & Four-Layer Boundaries
- The system MUST maintain clean architectural separation across four platform layers (Frontend, Backend, Persistent Relational Database, AI Engine) and three communicating domain engines:
  1. **Scheduling Engine** (availability, session generation, holistic rescheduling)
  2. **Academic Engine** (syllabi, topic hierarchies, lecture prep, exam coverage, deadlines)
  3. **Readiness Engine** (evidence tracking, exercise accuracy, weak-topic detection, calibration)
- Backend APIs and domain services MUST remain decoupled from web UI rendering so future mobile clients can reuse the backend without a rewrite.

### VII. Persistence, Time-Zone Integrity & Migration Discipline
- All user data, schedules, AI plan versions, uploaded file metadata, and study logs MUST persist across sessions, logouts, devices, and deployments in PostgreSQL managed exclusively via versioned schema migrations.
- All timestamps MUST be stored consistently in UTC and converted accurately to each user's configured time zone, including recurring calendar events across DST transitions.

### VIII. Quality, Accessibility & Verification
- TypeScript strict mode (`strict: true`, no implicit `any`) and schema validation (e.g., Zod) MUST be enforced at all API and form boundaries.
- UI MUST be responsive across desktop, laptop, tablet, and mobile viewports and meet WCAG AA contrast and keyboard accessibility expectations.
- Critical domain rules (priority scheduling, 7-day exam rule, holistic rescheduling, readiness calculation, RLS isolation, and auth guards) MUST have automated unit and integration tests before release.

---

## Technical Standards & Recommended Stack
- **Frontend:** Next.js (App Router, React, TypeScript) + Tailwind CSS + accessible component primitives
- **Backend:** Next.js Route Handlers / Server Actions + dedicated domain service modules (`scheduling`, `academic`, `readiness`, `ai`)
- **Database & Auth & Storage:** PostgreSQL + Supabase (Auth, RLS, Private Storage Buckets, Migrations)
- **AI Integration:** OpenAI API (server-side only, structured outputs, minimal context payload)
- **Hosting & Environments:** Public HTTPS (Vercel or equivalent), strictly separated development and production environments

---

## Governance
- **Precedence:** This constitution supersedes ad-hoc design choices or conflicting implementation shortcuts.
- **Constitution Check Gate:** Every feature `plan.md` MUST pass a Constitution Check before implementation. Any necessary deviation MUST be explicitly documented in `Complexity Tracking` with rejected simpler alternatives.
- **Amendments:** Updates to principles or non-negotiable rules require documented rationale, impact assessment across active `specs/`, and a semantic version bump (`MAJOR` for breaking rule changes, `MINOR` for new rules, `PATCH` for clarifications).

**Version:** 1.0.0 | **Ratified:** 2026-12-03 | **Last Amended:** 2026-12-03
