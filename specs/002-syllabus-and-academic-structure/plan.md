# Implementation Plan: Syllabus Management, Lecture Schedules & Exam Coverage

**Branch**: `002-syllabus-and-academic-structure` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/002-syllabus-and-academic-structure/spec.md`

## Summary

Build the Academic Engine's syllabus ingestion, AI syllabus interview, lecture-to-topic scheduling, and exam coverage subsystems on top of the Phase 1 relational foundation. Uploaded PDF/DOCX/image syllabi are validated server-side, stored in private Supabase Storage, parsed into structured drafts via server-side extractors + OpenAI structured outputs, and persisted only after explicit student review and approval.

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Node.js 20+  
**Primary Dependencies**: Next.js App Router, OpenAI SDK (structured JSON schema outputs + vision for syllabus images), `pdf-parse` / `mammoth` (DOCX text extraction), Zod, Supabase Storage  
**Storage**: PostgreSQL (`syllabi`, `uploaded_files`, `lectures`, `exams`, `exam_topics`, `assignments`) + Private Supabase Storage Bucket (`academic-files`)  
**Testing**: Vitest (extraction schema validation, merge/diff logic, 7-day target date calculation), Playwright (upload/review/approval & AI interview UI flows), storage authorization tests  
**Target Platform**: Hosted HTTPS web application  
**Performance Goals**: File validation < 200ms; structured syllabus extraction < 30s; lecture/exam CRUD < 300ms  
**Constraints**: Zero OpenAI API keys in client code; minimal PII/context sent to OpenAI; private storage only (short-lived signed URLs after server ownership check)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Real-Availability & Protected-Time Planning**: Lecture occurrences sync into fixed commitment blocks so availability remains accurate.
- [x] **AI Proposes, Student Approves**: Both extracted syllabi and AI-interviewed roadmaps remain in `draft` state until explicitly approved by the student; provenance (`uploaded_syllabus` vs. `ai_generated`) is preserved and visibly badged.
- [x] **Academic Priority Hierarchy & 7-Day Rule**: Lecture-topic mappings and exam `seven_day_target_at` timestamps feed Priority 1 and Priority 2 directly.
- [x] **Evidence-Based Academic Readiness**: Topic hierarchy and exam coverage establish the exact denominators for Readiness Engine assessments.
- [x] **Server-Side Authority & RLS Data Isolation**: Private storage policies restrict object paths by `${auth.uid()}/...`; AI calls execute exclusively in server routes/jobs.
- [x] **Three-Engine & Four-Layer Boundaries**: Academic structure lives in `src/server/engines/academic/` and AI prompts/schemas live in `src/server/ai/`.
- [x] **Time-Zone Integrity & Migration Discipline**: Incremental migration `0002_academic_structure.sql`; lecture and exam timestamps stored in UTC.

## Project Structure

### Documentation (this feature)

```text
specs/002-syllabus-and-academic-structure/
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
│   │   ├── courses/[id]/
│   │   │   ├── page.tsx            # Course detail: topics, syllabus status, lectures, assignments
│   │   │   ├── syllabus-upload/page.tsx
│   │   │   └── syllabus-ai/page.tsx
│   │   └── exams/page.tsx          # Exams list, coverage mapper, 7-day target display
│   └── api/
│       ├── files/upload/route.ts
│       ├── syllabi/
│       │   ├── extract/route.ts
│       │   ├── generate/route.ts
│       │   └── [id]/approve/route.ts
│       ├── lectures/route.ts
│       ├── exams/route.ts
│       └── assignments/route.ts
├── components/
│   ├── syllabus/
│   │   ├── SyllabusUploader.tsx
│   │   ├── SyllabusReviewEditor.tsx
│   │   └── AiSyllabusInterview.tsx
│   └── exams/
│       └── ExamCoverageForm.tsx
└── server/
    ├── ai/
    │   ├── client.ts               # Server-only OpenAI client wrapper
    │   ├── syllabus-extractor.ts   # Text/image -> Zod-validated syllabus draft
    │   └── syllabus-generator.ts   # Interview answers -> structured roadmap
    ├── files/
    │   ├── validator.ts            # Magic-byte + MIME + size validation
    │   └── extractor.ts            # PDF/DOCX text extraction
    └── engines/academic/
        ├── syllabus-commit.ts      # Atomic diff/merge commit on student approval
        └── exam-targets.ts         # Seven-day target calculation & coverage helpers

supabase/
└── migrations/
    └── 0002_academic_structure.sql
```

## Complexity Tracking

No Constitution Check violations.
