# Implementation Plan: Academic Readiness Engine & Daily Review Continuous Improvement

**Branch**: `004-readiness-and-daily-review` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/004-readiness-and-daily-review/spec.md`

## Summary

Implement the **Readiness Engine** and **Daily Review Continuous Improvement** loop, wiring together Readiness -> Academic -> Scheduling communication. Readiness scores are computed deterministically from weighted, explainable evidence (`syllabus coverage`, `practice completion & accuracy`, `past-exam performance`, and `weak-topic resolution`), while historical `study_logs` feed a robust duration-calibration service that tunes future estimates and triggers next-day schedule proposals.

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Node.js 20+  
**Primary Dependencies**: Next.js App Router, Zod, Tailwind CSS, lightweight accessible SVG/chart components (e.g., Recharts or custom accessible SVG)  
**Storage**: PostgreSQL (`exercise_attempts`, `readiness_assessments`, `study_logs`, `topics` calibration metadata)  
**Testing**: Vitest (readiness formula & anti-hours-only invariants, outlier-resistant calibration math, cross-engine weak-topic propagation), Playwright (readiness UI, exercise logging, Daily Review E2E)  
**Target Platform**: Hosted HTTPS web application  
**Performance Goals**: Readiness recalculation < 150ms; Daily Review submission + next-day proposal < 6s  
**Constraints**: Readiness formula MUST be transparent, deterministic, and never claim unvalidated exam grade guarantees

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Real-Availability & Protected-Time Planning**: Next-day schedule proposals generated after Daily Review obey all Phase 1 & 3 availability protections.
- [x] **AI Proposes, Student Approves**: Next-day proposals generated from Daily Review remain `proposed` until student review/approval.
- [x] **Academic Priority Hierarchy & 7-Day Rule**: Weak-topic signals feed Tier 1/Tier 2 weights in `priority-scorer.ts`, targeting final-7-day exam review slots.
- [x] **Evidence-Based Academic Readiness**: Score calculation strictly combines topic workflow stage + exercise accuracy + past papers + weak-topic resolution; time spent alone yields 0% mastery credit.
- [x] **Server-Side Authority & RLS Data Isolation**: All `exercise_attempts`, `readiness_assessments`, and `study_logs` enforce `auth.uid() = user_id` RLS and server validation.
- [x] **Three-Engine & Four-Layer Boundaries**: Readiness logic lives in `src/server/engines/readiness/` (`calculator.ts`, `weak-topics.ts`, `calibrator.ts`) and communicates via clean TypeScript interfaces with `academic` and `scheduling`.
- [x] **Time-Zone Integrity & Migration Discipline**: Incremental migration `0004_readiness_and_review.sql`; `review_date` anchored to the user's configured IANA time zone.

## Project Structure

### Documentation (this feature)

```text
specs/004-readiness-and-daily-review/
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
│   ├── (app)/
│   │   ├── readiness/page.tsx      # Course & Exam Academic Readiness dashboard + history chart
│   │   ├── history/page.tsx        # Daily Reviews, Study Logs, planned vs. actual analytics
│   │   └── dashboard/page.tsx      # Daily Review prompt & readiness summary widget
│   └── api/
│       ├── exercises/route.ts      # Log practice exercises & past exam attempts
│       ├── readiness/route.ts      # Fetch & recompute explainable readiness
│       └── daily-review/route.ts   # Submit daily review, calibrate, & trigger next-day proposal
├── components/
│   ├── readiness/
│   │   ├── ReadinessBreakdownCard.tsx
│   │   ├── ReadinessTrendChart.tsx
│   │   └── ExerciseAttemptModal.tsx
│   └── review/
│       └── DailyReviewWizard.tsx
└── server/
    └── engines/readiness/
        ├── calculator.ts           # Deterministic explainable readiness scoring
        ├── weak-topics.ts          # Weak-topic & unresolved-gap detector
        └── calibrator.ts           # Outlier-resistant duration calibration factor

supabase/
└── migrations/
    └── 0004_readiness_and_review.sql
```

## Complexity Tracking

No Constitution Check violations.
