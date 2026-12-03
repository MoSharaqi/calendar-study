# Tasks: Syllabus Management, Lecture Schedules & Exam Coverage

**Input**: Design documents from `/specs/002-syllabus-and-academic-structure/`  
**Prerequisites**: Phase 1 (`001-core-platform-and-goals`) complete; `plan.md`, `spec.md`, `data-model.md`, `contracts/api.md`

---

## Phase 1: Setup & Dependencies

- [ ] T001 Install server-side document parsing and AI SDK dependencies (`openai`, `pdf-parse`, `mammoth`, `file-type`)
- [ ] T002 [P] Configure server-only OpenAI client wrapper in `src/server/ai/client.ts` with runtime assertion preventing client import

---

## Phase 2: Foundational (Database & Storage Security)

**CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T003 Create migration `supabase/migrations/0002_academic_structure.sql` for `uploaded_files`, `syllabi`, `lectures`, `lecture_topics`, `exams`, `exam_topics`, `assignments`, and `topics` extensions with RLS policies
- [ ] T004 [P] Provision private Supabase Storage bucket `academic-files` and RLS object path policies (`{userId}/...`)
- [ ] T005 [P] Implement magic-byte file validator and PDF/DOCX text extractor in `src/server/files/validator.ts` and `src/server/files/extractor.ts`

**Checkpoint**: Private storage, schema, RLS, and file validators are operational.

---

## Phase 3: User Story 1 - Upload & AI-Extract Existing Syllabus (Priority: P1)

**Goal**: Students upload PDF/DOCX/image syllabi, inspect AI-extracted structure, edit freely, and approve into active course records.  
**Independent Test**: Upload sample PDF & image, edit extracted draft, approve, and verify provenance & storage isolation.

- [ ] T006 [US1] Implement OpenAI structured syllabus extractor (text + vision fallback) with Zod output schema in `src/server/ai/syllabus-extractor.ts`
- [ ] T007 [US1] Implement atomic syllabus approval/merge engine (preserving completed topics) in `src/server/engines/academic/syllabus-commit.ts`
- [ ] T008 [P] [US1] Implement `/api/files/upload`, `/api/syllabi/extract`, `PATCH /api/syllabi/[id]`, and `POST /api/syllabi/[id]/approve`
- [ ] T009 [US1] Build Syllabus Uploader & interactive Review/Edit/Approve UI in `src/components/syllabus/SyllabusUploader.tsx` and `SyllabusReviewEditor.tsx`
- [ ] T010 [US1] Write unit tests for file validation, extraction schema coercion, and progress-preserving syllabus merge in `tests/unit/syllabus-commit.test.ts`

---

## Phase 4: User Story 2 - AI-Guided Syllabus Generation (Priority: P1)

**Goal**: Students without an official syllabus answer a structured interview and approve an AI-generated roadmap clearly marked as AI-generated.  
**Independent Test**: Complete interview flow, edit roadmap, approve, and verify `ai_generated` visual distinction.

- [ ] T011 [US2] Implement AI syllabus interview generator in `src/server/ai/syllabus-generator.ts`
- [ ] T012 [P] [US2] Implement `POST /api/syllabi/generate` route handler
- [ ] T013 [US2] Build guided interview & roadmap editor UI in `src/components/syllabus/AiSyllabusInterview.tsx` and `src/app/(app)/courses/[id]/syllabus-ai/page.tsx`

---

## Phase 5: User Story 3 - Lecture Timetable & Topic Mapping (Priority: P1)

**Goal**: Students manage recurring/individual lectures and bind upcoming lectures to course topics.  
**Independent Test**: Create lecture timetable, assign topics, reschedule a lecture, and verify calendar sync.

- [ ] T014 [US3] Implement `/api/lectures` CRUD + fixed `calendar_events` synchronization
- [ ] T015 [US3] Build Course Detail lecture timetable & topic-mapping UI in `src/app/(app)/courses/[id]/page.tsx`

---

## Phase 6: User Story 4 - Exams, Coverage & Assignments (Priority: P2)

**Goal**: Students track exams, covered topics, 7-day preparation target dates, study materials, and assignments.  
**Independent Test**: Create midterm/final exams with topic coverage and verify 7-day target dates on Exams page and Weekly Calendar.

- [ ] T016 [P] [US4] Implement 7-day target and exam coverage helpers in `src/server/engines/academic/exam-targets.ts`
- [ ] T017 [P] [US4] Implement `/api/exams` and `/api/assignments` routes
- [ ] T018 [US4] Build Exams management & topic-coverage UI in `src/app/(app)/exams/page.tsx` and `src/components/exams/ExamCoverageForm.tsx`

---

## Final Phase: Polish & Cross-Cutting Concerns

- [ ] T019 Write Playwright E2E tests for syllabus upload/review, AI syllabus interview, lecture mapping, and exam coverage in `tests/e2e/academic-structure.spec.ts`
- [ ] T020 Audit storage security: verify unauthenticated and cross-user file/signed-URL requests fail
