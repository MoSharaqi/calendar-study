-- =============================================================================
-- 0002: guest (anonymous) accounts
--
-- Sign-up/login are switched off for now; every visitor gets a Supabase anonymous
-- user. Those users have no email, so the display name needs a fallback.
-- Safe to re-run.
-- =============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tz text := coalesce(new.raw_user_meta_data ->> 'timezone', 'UTC');
begin
  if not public.is_valid_timezone(v_tz) then
    v_tz := 'UTC';
  end if;

  insert into public.profiles (id, display_name, timezone)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Student'
    ),
    v_tz
  )
  on conflict (id) do nothing;

  insert into public.routines (user_id, wake_time, sleep_time)
  select new.id, '07:00', '23:00'
  where not exists (select 1 from public.routines r where r.user_id = new.id and r.is_active);

  return new;
end;
$$;
