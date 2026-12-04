-- =============================================================================
-- 0003: table privileges for signed-in users (including guests)
--
-- Newer Supabase projects do not grant the `authenticated` role access to new
-- tables automatically, so every query failed with 42501 (permission denied).
-- These grants only allow the attempt; Row Level Security still limits every
-- row to its owner. Safe to re-run.
-- =============================================================================
grant usage on schema public to authenticated;

grant select, insert, update, delete on table
  public.profiles,
  public.routines,
  public.routine_blocks,
  public.courses,
  public.topics,
  public.books,
  public.book_chapters,
  public.goals,
  public.goal_milestones,
  public.goal_tasks,
  public.calendar_events,
  public.study_sessions
to authenticated;

-- Used by the profiles.timezone check constraint.
grant execute on function public.is_valid_timezone(text) to authenticated;

-- Visitors without a session get nothing.
revoke all on all tables in schema public from anon;
