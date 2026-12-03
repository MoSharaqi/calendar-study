# Feature Specification: Syllabus Management, Lecture Schedules & Exam Coverage

**Feature Branch**: `002-syllabus-and-academic-structure`  
**Created**: 2026-12-03  
**Status**: Draft  
**Input**: Smart Study Planner PRD — Sections 4.1, 6, 16.4, 18, and 24 (Phase 2: Academic Management)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Upload & AI-Extract Existing Syllabus with Student Review (Priority: P1)

A student uploads a course syllabus (PDF, Word `.docx`, or image of a course outline), the server securely stores it in private storage, extracts text and structured academic information (chapters, topics, subtopics, lecture sequence, exam coverage, deadlines, learning outcomes), and presents the draft for student editing and approval before saving it as the course's authoritative structure.

**Why this priority**: Most university courses provide an official syllabus; automating ingestion while keeping the student in control prevents tedious manual data entry without trusting imperfect AI extraction blindly.

**Independent Test**: Upload a multi-week PDF syllabus and a course-outline image; verify private storage, structured draft extraction, user edits (renaming/reordering/adjusting durations), and atomic persistence only after explicit approval.

**Acceptance Scenarios**:

1. **Given** an authenticated student on a course page, **When** they upload a valid PDF, DOCX, or image file within size limits, **Then** the server validates MIME type and size, verifies course ownership, stores the file in a private bucket, and tracks an `uploaded_files` processing job.
2. **Given** text extraction and AI structuring complete, **When** the student opens the review screen, **Then** they see extracted chapters, topics, subtopics, estimated study durations, lecture sequence, exam coverage hints, deadlines, and learning outcomes clearly labeled as draft pending approval.
3. **Given** the student edits, splits, deletes, or adds topics in the draft review UI, **When** they click "Approve Syllabus", **Then** the approved structure is saved to `topics`, `lectures`, `assignments`, and `exams` with provenance `uploaded_syllabus`, leaving unapproved drafts isolated from active plans.

---

### User Story 2 - AI-Guided Syllabus Generation via Structured Interview (Priority: P1)

When no official syllabus exists (e.g., self-study or incomplete course outline), the AI interviews the student about the subject, learning objectives, current knowledge level, available textbooks/resources, target completion date, and exam expectations, then proposes an editable learning roadmap clearly marked as AI-generated.

**Why this priority**: Students studying independently or lacking detailed syllabi need the same structured topic hierarchy to unlock intelligent scheduling.

**Independent Test**: Complete the 6-question AI syllabus interview for a new subject, modify the proposed roadmap topics and durations, approve it, and verify the resulting topics are visually distinguishable from instructor-provided syllabi.

**Acceptance Scenarios**:

1. **Given** a student selecting "Generate Syllabus with AI" on a course, **When** they answer the guided prompts (subject name, learning objectives, current knowledge level, textbooks/resources, target completion date, course/exam expectations), **Then** the AI engine proposes an ordered roadmap of topics, subtopics, learning outcomes, and estimated durations.
2. **Given** the generated roadmap, **When** the student edits topics/durations and approves, **Then** the saved syllabus and its `topics` carry provenance `ai_generated` and render with an explicit "AI-Generated Roadmap" badge distinguishing them from official uploaded syllabi.

---

### User Story 3 - Lecture Timetable & Upcoming Lecture Topic Mapping (Priority: P1)

A student defines a course's recurring lecture schedule and maps upcoming lecture dates to specific syllabus topics so the planner knows what must be studied before each lecture.

**Why this priority**: Priority 1 scheduling ("Prepare before lectures") requires an explicit link between calendar lecture occurrences and course topics.

**Independent Test**: Configure a course's Tue/Thu lecture timetable, link upcoming topics to next week's lectures, change a lecture date, and verify upcoming lecture topic bindings update accurately.

**Acceptance Scenarios**:

1. **Given** a course with topics, **When** the student enters lecture timetable slots (day, time, location) and assigns topics to upcoming lectures, **Then** the `lectures` table persists scheduled occurrences linked to `topics` and syncs them with the student's calendar as fixed commitments.
2. **Given** an instructor reschedules a lecture or shifts a topic to next week, **When** the student updates the lecture date or topic mapping, **Then** the upcoming lecture dependency updates immediately and flags any preparation deadline change.

---

### User Story 4 - Exams, Exam Coverage & Assignment Deadlines (Priority: P2)

A student records midterm/final exams (date, exam type, study materials, past papers/practice sets) and maps exact covered topics/chapters, alongside course assignments and deadlines.

**Why this priority**: Priority 2 scheduling (7-day exam rule) and Academic Readiness depend on accurate exam dates and topic coverage mappings.

**Independent Test**: Create a Midterm and Final exam on a course, attach covered topics/chapters and study materials, add an assignment deadline, and verify they appear on the Exams page and Weekly Calendar.

**Acceptance Scenarios**:

1. **Given** a student on the Exams page or course detail view, **When** they add an exam (course, exam type such as midterm/final/quiz, UTC date/time, covered topics/chapters, study materials), **Then** the exam and its `exam_topics` coverage map persist and compute the 7-day target completion date.
2. **Given** a student viewing a course, **When** they add assignments/deadlines linked to topics, **Then** deadlines appear on the Weekly Calendar and Course detail view.

---

### Edge Cases

- What happens when an uploaded PDF is scanned (image-only) or corrupt, or exceeds size/page limits? The upload validator MUST reject oversized/unsupported files immediately and route scanned PDFs/images through OCR/vision extraction or report a clear recoverable error prompting manual/AI-interview fallback.
- What happens if a student uploads a revised syllabus mid-semester when some existing topics already have completed study sessions? Re-approval MUST preserve completed topic history or offer a merge/replace diff rather than silently wiping recorded progress.
- What happens if another user attempts to fetch a signed URL or file metadata for a syllabus they do not own? Server authorization and storage RLS MUST deny access (`403`/`404`).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST accept syllabus uploads in PDF, Word (`.docx`), and image (`png`, `jpg`, `webp`) formats, validating file type (magic bytes + extension) and size server-side before storage.
- **FR-002**: System MUST store uploaded academic documents in private object storage with strict per-user access control and zero public URLs.
- **FR-003**: System MUST extract text and structured syllabus elements (chapters, topics, subtopics, lecture sequence, exam coverage, deadlines, learning outcomes) via server-side AI/document processing.
- **FR-004**: System MUST present extracted syllabus structures for student review and editing before committing them to active course records.
- **FR-005**: System MUST provide an AI-guided syllabus interview workflow collecting subject, objectives, current level, textbooks/resources, target date, and expectations, producing an editable roadmap.
- **FR-006**: System MUST distinguish official/uploaded syllabus content (`uploaded_syllabus`) from AI-generated roadmaps (`ai_generated`) and manual entries (`manual`) in storage and UI.
- **FR-007**: System MUST support multi-level topic/subtopic hierarchies with estimated study durations, difficulty ratings, learning outcomes, and ordering.
- **FR-008**: System MUST manage course lecture schedules (`lectures`) and link upcoming lectures to specific syllabus topics.
- **FR-009**: System MUST support creating and managing exams (`midterm`, `final`, `quiz`, `other`), exam topic coverage (`exam_topics`), study materials, and course assignments/deadlines.

### Key Entities *(include if feature involves data)*

- **UploadedFile**: Private storage metadata (`bucket`, `object_path`, `mime_type`, `byte_size`, `processing_status`, `error_message`).
- **Syllabus**: Versioned syllabus record (`course_id`, `source_type`, `status: draft | approved | archived`, `raw_extracted_json`, `approved_at`).
- **Lecture**: Course lecture occurrence (`course_id`, `title`, `scheduled_start_at`, `scheduled_end_at`, `topic_id`, `is_completed`).
- **Exam & ExamTopic**: Exam metadata (`course_id`, `title`, `exam_type`, `exam_at`, `seven_day_target_at`, `materials_notes`) and many-to-many topic coverage.
- **Assignment**: Course deadline (`course_id`, `title`, `due_at`, `estimated_minutes`, `related_topic_id`, `status`).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Valid PDF/DOCX/image syllabi up to configured limit (e.g., 15 MB) upload, extract, and present an editable draft within 30 seconds on standard connections.
- **SC-002**: 100% of uploaded syllabus files are inaccessible via unauthenticated or cross-user requests (verified by storage RLS & signed-URL tests).
- **SC-003**: Approved syllabi accurately populate course topics, lecture mappings, and exam coverage without requiring re-entry, preserving existing completed study history on syllabus updates.
