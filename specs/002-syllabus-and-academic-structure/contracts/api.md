# API Contracts: Syllabus Management, Lecture Schedules & Exam Coverage

**Feature**: `002-syllabus-and-academic-structure`  
**Base Path**: `/api`

---

## 1. File Upload & Syllabus Extraction
- `POST /api/files/upload` — Multipart upload (`file`, `courseId`). Validates MIME/magic bytes (PDF, DOCX, PNG, JPG, WEBP) and size (<= 15 MB), stores in private bucket under `{userId}/`, inserts `uploaded_files` row.
- `POST /api/syllabi/extract` — `{ uploadedFileId, courseId }` -> runs text/vision extraction and OpenAI structured parsing; creates `syllabi` row with `status = 'draft'` and returns editable `draft_payload`.
- `POST /api/syllabi/generate` — `{ courseId, subjectName, learningObjectives, currentLevel, resources, targetCompletionDate, expectations }` -> generates AI syllabus draft (`source_type = 'ai_generated'`, `status = 'draft'`).
- `PATCH /api/syllabi/[id]` — Autosaves student edits to `draft_payload` before approval.
- `POST /api/syllabi/[id]/approve` — Validates edited structure, atomically creates/merges `topics`, `lectures`, `exams`, and `assignments`, marks `syllabi.status = 'approved'`, archives prior approved syllabus while preserving completed topic progress if `mergeMode = 'preserve_progress'`.

## 2. Lectures & Upcoming Topic Mappings
- `GET /api/lectures?courseId=...&from=...&to=...` — List lectures with mapped topics.
- `POST /api/lectures` — Create single or recurring lecture timetable entries (also creates corresponding fixed `calendar_events`) and attach `topicIds[]`.
- `PATCH /api/lectures/[id]` — Reschedule lecture or update mapped `topicIds[]` / attendance status.
- `DELETE /api/lectures/[id]` — Delete lecture and linked calendar event.

## 3. Exams & Assignments
- `GET /api/exams?courseId=...` — List exams with covered topics and computed `seven_day_target_at`.
- `POST /api/exams` / `PATCH /api/exams/[id]` / `DELETE /api/exams/[id]` — Manage exams and `topicIds[]` coverage.
- `GET /api/assignments?courseId=...` / `POST /api/assignments` / `PATCH /api/assignments/[id]` / `DELETE /api/assignments/[id]` — Manage course assignments and deadlines.
