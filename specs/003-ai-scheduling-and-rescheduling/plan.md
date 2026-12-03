# Implementation Plan: AI Priority Management, Study Schedule Generation & Automatic Rescheduling

**Branch**: `003-ai-scheduling-and-rescheduling` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/003-ai-scheduling-and-rescheduling/spec.md`

## Summary

Implement the core Scheduling Engine and AI Priority Management layer using a **hybrid deterministic solver + AI advisor** architecture: a deterministic, constraint-safe TypeScript scheduler enforces hard invariants (sleep, fixed blocks, breaks, daily load caps, lecture-before-class deadlines, 7-day exam cutoff) while OpenAI enriches duration estimates, session expected outcomes, and human-readable trade-off/rescheduling explanations. All outputs persist in `ai_plan_versions` as `proposed` until the student reviews and approves them.

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Node.js 20+  
**Primary Dependencies**: Next.js App Router, Zod, OpenAI SDK (structured explanations & duration estimation), `@supabase/supabase-js`  
**Storage**: PostgreSQL (`ai_plan_versions`, `priority_overrides`, `planning_preferences`, `study_sessions`)  
**Testing**: Vitest (exhaustive deterministic solver unit tests: 7-day rule, lecture-prep invariant, holistic reschedule, infeasible overload handling), Playwright (proposal review, edit, approve, and reschedule diff E2E)  
**Target Platform**: Hosted HTTPS web application  
**Performance Goals**: Deterministic schedule solve < 200ms; full AI-enriched proposal < 8s p95  
**Constraints**: Hard constraints MUST NEVER be delegated solely to LLM generation; deterministic solver guarantees zero sleep/fixed-block violations even if AI explanation fails

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Real-Availability & Protected-Time Planning**: Deterministic slot allocator consumes Phase 1 `availability.ts` free windows and enforces daily study-hour caps and break buffers.
- [x] **AI Proposes, Student Approves**: Proposals write to `ai_plan_versions(status='proposed')` and only materialize into `study_sessions` upon explicit `POST /api/plans/[id]/approve`.
- [x] **Academic Priority Hierarchy & 7-Day Rule**: Solver sorts and reserves slots strictly in Tier 1 (Pre-Lecture) -> Tier 2 (Exam 7-Day Rule) -> Tier 3 (Long-Term Goals) order, respecting manual overrides while emitting risk warnings.
- [x] **Evidence-Based Academic Readiness**: Final-7-day exam sessions query Readiness Engine weak-topic weights when available (defaulting evenly until Phase 4 data exists).
- [x] **Server-Side Authority & RLS Data Isolation**: All plan generation, approval transactions, and overrides execute server-side under authenticated `user_id` with RLS.
- [x] **Three-Engine & Four-Layer Boundaries**: Scheduling solver lives in `src/server/engines/scheduling/` (`priority-scorer.ts`, `slot-allocator.ts`, `rescheduler.ts`); AI prompt helpers live in `src/server/ai/planning-advisor.ts`.
- [x] **Time-Zone Integrity & Migration Discipline**: Incremental migration `0003_ai_scheduling.sql`; daily load caps and day boundaries computed in the student's configured IANA time zone.

## Project Structure

### Documentation (this feature)

```text
specs/003-ai-scheduling-and-rescheduling/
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
│   │   ├── calendar/page.tsx       # Trigger "Generate Plan" / "Recalculate" + Review Drawer
│   │   ├── dashboard/page.tsx      # Reschedule prompts & Priority 1/2 alerts
│   │   └── settings/page.tsx       # Planning preferences (duration template, daily cap, flexibility)
│   └── api/
│       ├── planning-preferences/route.ts
│       ├── priorities/
│       │   └── override/route.ts
│       └── plans/
│           ├── generate/route.ts
│           ├── reschedule/route.ts
│           ├── history/route.ts
│           └── [id]/
│               ├── approve/route.ts
│               └── reject/route.ts
├── components/
│   └── planning/
│       ├── PlanProposalModal.tsx   # Side-by-side diff, session edits, trade-off warnings, Approve/Reject
│       ├── PriorityBadge.tsx       # Distinguishes AI Priority vs. Manual Override
│       └── PlanHistoryList.tsx
└── server/
    ├── engines/scheduling/
    │   ├── priority-scorer.ts      # Tier 1 / Tier 2 / Tier 3 scoring + manual override & conflict detection
    │   ├── duration-estimator.ts   # Hybrid AI-estimated / template / manual session sizing
    │   ├── slot-allocator.ts       # Constraint-safe interval packer + 7-day exam splitter
    │   └── rescheduler.ts          # Holistic recalculation + change-diff builder
    └── ai/
        └── planning-advisor.ts     # Structured outcomes, trade-off & reschedule explanations

supabase/
└── migrations/
    └── 0003_ai_scheduling.sql
```

## Complexity Tracking

No Constitution Check violations. Using a deterministic solver paired with AI explanations avoids hallucinated time overlaps while preserving rich natural-language guidance.
