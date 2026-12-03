# Data Model: Syllabus Management, Lecture Schedules & Exam Coverage

**Feature**: `002-syllabus-and-academic-structure`  
**Database**: PostgreSQL (Supabase) + Private Supabase Storage (`academic-files`)

---

## Tables & Relationships

### 1. `uploaded_files`
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `auth.users.id` ON DELETE CASCADE, NOT NULL)
- `course_id` (`uuid`, FK nullable -> `courses.id` ON DELETE SET NULL)
- `storage_bucket` (`text`, NOT NULL, default `'academic-files'`)
- `storage_path` (`text`, NOT NULL) — prefixed with `{user_id}/{file_id}/{filename}`
- `original_filename` (`text`, NOT NULL)
- `mime_type` (`text`, NOT NULL)
- `byte_size` (`bigint`, NOT NULL)
- `processing_status` (`text`, NOT NULL, default `'pending'`) — `'pending' | 'extracting' | 'ready' | 'failed'`
- `extracted_text` (`text`, nullable)
- `error_message` (`text`, nullable)
- `created_at`, `updated_at` (`timestamptz`)

### 2. `syllabi`
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `auth.users.id` ON DELETE CASCADE, NOT NULL)
- `course_id` (`uuid`, FK -> `courses.id` ON DELETE CASCADE, NOT NULL)
- `uploaded_file_id` (`uuid`, FK nullable -> `uploaded_files.id` ON DELETE SET NULL)
- `source_type` (`text`, NOT NULL) — `'uploaded_syllabus' | 'ai_generated' | 'manual'`
- `status` (`text`, NOT NULL, default `'draft'`) — `'draft' | 'approved' | 'archived'`
- `interview_context` (`jsonb`, nullable) — stores student's answers for AI-generated syllabi
- `draft_payload` (`jsonb`, nullable) — editable hierarchical structure prior to approval
- `approved_at` (`timestamptz`, nullable)
- `created_at`, `updated_at` (`timestamptz`)

### 3. `topics` (Extensions from Phase 1)
Existing table `topics` adds:
- `syllabus_id` (`uuid`, FK nullable -> `syllabi.id` ON DELETE SET NULL)
- `learning_outcomes` (`text[]`, NOT NULL, default `'{}'`)
- `is_official` (`boolean`, NOT NULL, default `true`) — `false` when `source = 'ai_generated'`

### 4. `lectures`
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `auth.users.id` ON DELETE CASCADE, NOT NULL)
- `course_id` (`uuid`, FK -> `courses.id` ON DELETE CASCADE, NOT NULL)
- `title` (`text`, NOT NULL)
- `scheduled_start_at` (`timestamptz`, NOT NULL)
- `scheduled_end_at` (`timestamptz`, NOT NULL)
- `location` (`text`, nullable)
- `calendar_event_id` (`uuid`, FK nullable -> `calendar_events.id` ON DELETE SET NULL)
- `status` (`text`, NOT NULL, default `'upcoming'`) — `'upcoming' | 'attended' | 'missed' | 'cancelled'`
- `created_at`, `updated_at` (`timestamptz`)

### 5. `lecture_topics`
Many-to-many mapping between `lectures` and `topics` (a lecture can cover multiple topics/subtopics).
- `lecture_id` (`uuid`, FK -> `lectures.id` ON DELETE CASCADE)
- `topic_id` (`uuid`, FK -> `topics.id` ON DELETE CASCADE)
- `user_id` (`uuid`, FK -> `auth.users.id` ON DELETE CASCADE, NOT NULL)
- Primary Key: `(lecture_id, topic_id)`

### 6. `exams`
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `auth.users.id` ON DELETE CASCADE, NOT NULL)
- `course_id` (`uuid`, FK -> `courses.id` ON DELETE CASCADE, NOT NULL)
- `title` (`text`, NOT NULL)
- `exam_type` (`text`, NOT NULL) — `'midterm' | 'final' | 'quiz' | 'practical' | 'other'`
- `exam_at` (`timestamptz`, NOT NULL)
- `duration_minutes` (`integer`, nullable)
- `seven_day_target_at` (`timestamptz`, GENERATED or computed `exam_at - interval '7 days'`)
- `study_materials` (`text`, nullable)
- `has_past_papers` (`boolean`, NOT NULL, default `false`)
- `created_at`, `updated_at` (`timestamptz`)

### 7. `exam_topics`
- `exam_id` (`uuid`, FK -> `exams.id` ON DELETE CASCADE)
- `topic_id` (`uuid`, FK -> `topics.id` ON DELETE CASCADE)
- `user_id` (`uuid`, FK -> `auth.users.id` ON DELETE CASCADE, NOT NULL)
- `weight_percent` (`numeric(5,2)`, nullable)
- Primary Key: `(exam_id, topic_id)`

### 8. `assignments`
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `auth.users.id` ON DELETE CASCADE, NOT NULL)
- `course_id` (`uuid`, FK -> `courses.id` ON DELETE CASCADE, NOT NULL)
- `topic_id` (`uuid`, FK nullable -> `topics.id` ON DELETE SET NULL)
- `title` (`text`, NOT NULL)
- `description` (`text`, nullable)
- `due_at` (`timestamptz`, NOT NULL)
- `estimated_minutes` (`integer`, NOT NULL, default `90`)
- `status` (`text`, NOT NULL, default `'pending'`) — `'pending' | 'in_progress' | 'submitted'`
- `created_at`, `updated_at` (`timestamptz`)

---

## Private Storage Policies (`academic-files`)
- Bucket MUST be `public = false`.
- `SELECT`, `INSERT`, `UPDATE`, `DELETE` allowed only when `(storage.foldername(name))[1] = auth.uid()::text`.
