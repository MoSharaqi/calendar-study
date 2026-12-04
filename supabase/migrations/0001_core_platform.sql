-- =============================================================================
-- 0001_core_platform.sql
-- Feature 001: Core Platform, Accounts, Routines, Goals & Manual Calendar
--
-- Isolation model (Constitution §V):
--   * Every table carries user_id -> auth.users(id) ON DELETE CASCADE.
--   * RLS is enabled on every table with auth.uid() = user_id for
--     SELECT / INSERT / UPDATE / DELETE.
--   * Parent tables expose UNIQUE (id, user_id) and children reference parents
--     through composite (parent_id, user_id) foreign keys, so a row can never
--     point at a parent owned by a different user, even if RLS were bypassed.
--
-- Time model (Constitution §VII):
--   * One-off instants are timestamptz (stored in UTC).
--   * Recurring routine templates are wall-clock `time` interpreted in
--     profiles.timezone (IANA), so they stay anchored to local time across DST
--     and time-zone changes.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Shared helpers
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.is_valid_timezone(tz text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from pg_catalog.pg_timezone_names where name = tz);
$$;

-- -----------------------------------------------------------------------------
-- 1. profiles
-- -----------------------------------------------------------------------------
create table public.profiles (
  id                       uuid primary key references auth.users (id) on delete cascade,
  display_name             text not null check (char_length(display_name) between 1 and 100),
  timezone                 text not null default 'UTC'
                           check (public.is_valid_timezone(timezone)),
  default_session_minutes  integer not null default 50 check (default_session_minutes between 10 and 240),
  break_buffer_minutes     integer not null default 10 check (break_buffer_minutes between 0 and 120),
  active_semester          text check (char_length(active_semester) <= 100),
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

-- Create the profile (and a default routine) when an auth user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tz text := coalesce(new.raw_user_meta_data ->> 'timezone', 'UTC');
begin
  -- Fall back to UTC if the client sent an unknown zone.
  if not public.is_valid_timezone(v_tz) then
    v_tz := 'UTC';
  end if;

  insert into public.profiles (id, display_name, timezone)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'Student'),
    v_tz
  );

  insert into public.routines (user_id, wake_time, sleep_time)
  values (new.id, '07:00', '23:00');

  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. routines (one active routine per user)
-- -----------------------------------------------------------------------------
create table public.routines (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null default 'Default Routine',
  wake_time   time not null,
  sleep_time  time not null,           -- may be earlier than wake_time (midnight wrap)
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, user_id),
  check (wake_time <> sleep_time)
);
create unique index routines_one_active_per_user on public.routines (user_id) where is_active;

-- -----------------------------------------------------------------------------
-- 3. routine_blocks
-- -----------------------------------------------------------------------------
create table public.routine_blocks (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  routine_id     uuid not null,
  title          text not null check (char_length(title) between 1 and 200),
  category       text not null check (category in ('class', 'commute', 'meal', 'exercise', 'break', 'other')),
  flexibility    text not null check (flexibility in ('fixed', 'flexible')),
  day_of_week    smallint check (day_of_week between 0 and 6),   -- 0 = Sunday
  specific_date  date,
  start_time     time not null,
  end_time       time not null,         -- may be earlier than start_time (overnight block)
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  foreign key (routine_id, user_id) references public.routines (id, user_id) on delete cascade,
  -- Exactly one of weekly recurrence or a specific date.
  check ((day_of_week is null) <> (specific_date is null)),
  check (start_time <> end_time)
);

-- -----------------------------------------------------------------------------
-- 4. courses
-- -----------------------------------------------------------------------------
create table public.courses (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  name             text not null check (char_length(name) between 1 and 200),
  description      text check (char_length(description) <= 5000),
  semester         text check (char_length(semester) <= 100),
  instructor_name  text check (char_length(instructor_name) <= 200),
  color_token      text check (char_length(color_token) <= 32),
  status           text not null default 'active' check (status in ('active', 'completed', 'archived')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (id, user_id)
);

-- -----------------------------------------------------------------------------
-- 5. topics (hierarchical)
-- -----------------------------------------------------------------------------
create table public.topics (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users (id) on delete cascade,
  course_id          uuid not null,
  parent_topic_id    uuid,
  title              text not null check (char_length(title) between 1 and 300),
  description        text check (char_length(description) <= 5000),
  order_index        integer not null default 0,
  estimated_minutes  integer not null default 60 check (estimated_minutes between 0 and 10000),
  difficulty         smallint not null default 3 check (difficulty between 1 and 5),
  workflow_status    text not null default 'not_started'
                     check (workflow_status in ('not_started', 'studying', 'practice_in_progress', 'practice_completed', 'confirmed')),
  source             text not null default 'manual' check (source in ('manual', 'uploaded_syllabus', 'ai_generated')),
  due_at             timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (id, user_id),
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade,
  foreign key (parent_topic_id, user_id) references public.topics (id, user_id) on delete cascade,
  check (parent_topic_id is distinct from id)
);

-- -----------------------------------------------------------------------------
-- 6. books & book_chapters
-- -----------------------------------------------------------------------------
create table public.books (
  id                         uuid primary key default gen_random_uuid(),
  user_id                    uuid not null references auth.users (id) on delete cascade,
  title                      text not null check (char_length(title) between 1 and 300),
  author                     text check (char_length(author) <= 200),
  total_pages                integer not null default 0 check (total_pages >= 0),
  completed_pages            integer not null default 0 check (completed_pages >= 0),
  estimated_reading_minutes  integer check (estimated_reading_minutes >= 0),
  target_completion_date     date,
  status                     text not null default 'active' check (status in ('active', 'completed', 'archived')),
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now(),
  unique (id, user_id),
  check (completed_pages <= total_pages)
);

create table public.book_chapters (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  book_id       uuid not null,
  title         text not null check (char_length(title) between 1 and 300),
  order_index   integer not null default 0,
  page_start    integer check (page_start >= 1),
  page_end      integer check (page_end >= 1),
  is_completed  boolean not null default false,
  completed_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  foreign key (book_id, user_id) references public.books (id, user_id) on delete cascade,
  check (page_start is null or page_end is null or page_end >= page_start)
);

-- -----------------------------------------------------------------------------
-- 7. goals, goal_milestones & goal_tasks
-- -----------------------------------------------------------------------------
create table public.goals (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 300),
  description  text check (char_length(description) <= 5000),
  category     text not null default 'other' check (category in ('skill', 'project', 'certification', 'other')),
  target_date  date,
  status       text not null default 'active' check (status in ('active', 'completed', 'archived')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (id, user_id)
);

create table public.goal_milestones (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  goal_id       uuid not null,
  title         text not null check (char_length(title) between 1 and 300),
  order_index   integer not null default 0,
  due_date      date,
  is_completed  boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, user_id),
  unique (id, goal_id),
  foreign key (goal_id, user_id) references public.goals (id, user_id) on delete cascade
);

create table public.goal_tasks (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users (id) on delete cascade,
  goal_id            uuid not null,
  milestone_id       uuid,
  parent_task_id     uuid,
  title              text not null check (char_length(title) between 1 and 300),
  estimated_minutes  integer not null default 30 check (estimated_minutes between 0 and 10000),
  due_at             timestamptz,
  is_completed       boolean not null default false,
  completed_at       timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (id, user_id),
  unique (id, goal_id),
  foreign key (goal_id, user_id) references public.goals (id, user_id) on delete cascade,
  -- The milestone and parent task must belong to the same goal (and therefore the same user).
  foreign key (milestone_id, goal_id) references public.goal_milestones (id, goal_id) on delete set null (milestone_id),
  foreign key (parent_task_id, goal_id) references public.goal_tasks (id, goal_id) on delete cascade,
  check (parent_task_id is distinct from id)
);

-- -----------------------------------------------------------------------------
-- 8. calendar_events
-- -----------------------------------------------------------------------------
create table public.calendar_events (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  title            text not null check (char_length(title) between 1 and 300),
  event_type       text not null check (event_type in ('class', 'personal', 'break', 'blocked', 'deadline')),
  flexibility      text not null default 'fixed' check (flexibility in ('fixed', 'flexible')),
  start_at         timestamptz not null,
  end_at           timestamptz not null,
  recurrence_rule  text check (char_length(recurrence_rule) <= 500),   -- RFC 5545 RRULE
  course_id        uuid,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete set null (course_id),
  check (end_at >= start_at)
);

-- -----------------------------------------------------------------------------
-- 9. study_sessions
-- -----------------------------------------------------------------------------
create table public.study_sessions (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  target_type       text not null check (target_type in ('course_topic', 'book', 'goal_task')),
  course_id         uuid,
  topic_id          uuid,
  book_id           uuid,
  goal_id           uuid,
  goal_task_id      uuid,
  title             text not null check (char_length(title) between 1 and 300),
  expected_outcome  text check (char_length(expected_outcome) <= 2000),
  priority_rank     smallint not null default 3 check (priority_rank between 1 and 5),
  priority_source   text not null default 'manual' check (priority_source in ('manual', 'ai')),
  planned_start_at  timestamptz not null,
  planned_end_at    timestamptz not null,
  planned_minutes   integer not null check (planned_minutes > 0),
  actual_start_at   timestamptz,
  actual_end_at     timestamptz,
  actual_minutes    integer check (actual_minutes >= 0),
  status            text not null default 'planned'
                    check (status in ('planned', 'in_progress', 'completed', 'missed', 'cancelled')),
  source            text not null default 'manual' check (source in ('manual', 'ai_approved')),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  foreign key (course_id, user_id)    references public.courses (id, user_id)    on delete set null (course_id),
  foreign key (topic_id, user_id)     references public.topics (id, user_id)     on delete set null (topic_id),
  foreign key (book_id, user_id)      references public.books (id, user_id)      on delete set null (book_id),
  foreign key (goal_id, user_id)      references public.goals (id, user_id)      on delete set null (goal_id),
  foreign key (goal_task_id, user_id) references public.goal_tasks (id, user_id) on delete set null (goal_task_id),
  check (planned_end_at > planned_start_at),
  check (actual_end_at is null or actual_start_at is null or actual_end_at >= actual_start_at)
);

-- -----------------------------------------------------------------------------
-- Signup trigger (needs profiles and routines to exist)
-- -----------------------------------------------------------------------------
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- updated_at triggers, RLS, and owner-only policies for every table
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
  owner_col text;
begin
  foreach t in array array[
    'profiles', 'routines', 'routine_blocks', 'courses', 'topics', 'books', 'book_chapters',
    'goals', 'goal_milestones', 'goal_tasks', 'calendar_events', 'study_sessions'
  ]
  loop
    owner_col := case when t = 'profiles' then 'id' else 'user_id' end;

    execute format(
      'create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
      t || '_set_updated_at', t);

    execute format('alter table public.%I enable row level security', t);

    execute format(
      'create policy %I on public.%I for select to authenticated using ((select auth.uid()) = %I)',
      t || '_select_own', t, owner_col);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = %I)',
      t || '_insert_own', t, owner_col);
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select auth.uid()) = %I) with check ((select auth.uid()) = %I)',
      t || '_update_own', t, owner_col, owner_col);
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = %I)',
      t || '_delete_own', t, owner_col);
  end loop;
end;
$$;

-- Profiles are created only by the signup trigger and removed with the auth user.
drop policy profiles_insert_own on public.profiles;
drop policy profiles_delete_own on public.profiles;

-- The anon role gets nothing.
revoke all on all tables in schema public from anon;

-- Newer Supabase projects don't grant table access automatically. RLS above still
-- limits every row to its owner; this only lets signed-in users (and guests) query.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.is_valid_timezone(text) to authenticated;

-- -----------------------------------------------------------------------------
-- Indexes (user_id first for RLS filtering, then common access paths)
-- -----------------------------------------------------------------------------
create index routine_blocks_user_idx        on public.routine_blocks (user_id, routine_id);
create index courses_user_idx               on public.courses (user_id, status);
create index topics_user_course_idx         on public.topics (user_id, course_id, order_index);
create index topics_parent_idx              on public.topics (parent_topic_id) where parent_topic_id is not null;
create index books_user_idx                 on public.books (user_id, status);
create index book_chapters_user_book_idx    on public.book_chapters (user_id, book_id, order_index);
create index goals_user_idx                 on public.goals (user_id, status);
create index goal_milestones_user_goal_idx  on public.goal_milestones (user_id, goal_id, order_index);
create index goal_tasks_user_goal_idx       on public.goal_tasks (user_id, goal_id);
create index goal_tasks_milestone_idx       on public.goal_tasks (milestone_id) where milestone_id is not null;
create index goal_tasks_parent_idx          on public.goal_tasks (parent_task_id) where parent_task_id is not null;
create index calendar_events_user_start_idx on public.calendar_events (user_id, start_at);
create index calendar_events_recurring_idx  on public.calendar_events (user_id) where recurrence_rule is not null;
create index study_sessions_user_start_idx  on public.study_sessions (user_id, planned_start_at);
create index study_sessions_user_status_idx on public.study_sessions (user_id, status);

-- -----------------------------------------------------------------------------
-- Backfill: accounts created before this migration have no profile or routine.
-- Safe to re-run.
-- -----------------------------------------------------------------------------
insert into public.profiles (id, display_name, timezone)
select
  u.id,
  coalesce(nullif(trim(u.raw_user_meta_data ->> 'display_name'), ''), nullif(split_part(coalesce(u.email, ''), '@', 1), ''), 'Student'),
  case
    when public.is_valid_timezone(coalesce(u.raw_user_meta_data ->> 'timezone', 'UTC'))
      then coalesce(u.raw_user_meta_data ->> 'timezone', 'UTC')
    else 'UTC'
  end
from auth.users u
on conflict (id) do nothing;

insert into public.routines (user_id, wake_time, sleep_time)
select u.id, '07:00', '23:00'
from auth.users u
where not exists (select 1 from public.routines r where r.user_id = u.id and r.is_active);
