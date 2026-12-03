/**
 * T012: Row Level Security isolation against a real Supabase stack.
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY
 * (e.g. from `supabase start`, in .env.test.local). Skipped when they are missing.
 *
 * Two throwaway users are created with the service role. User A seeds one row in every
 * table; user B (an ordinary authenticated client) must not be able to see, change,
 * delete, or reference any of it.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const enabled = !!(URL && ANON && SERVICE);

const OWNED_TABLES = [
  'routines',
  'routine_blocks',
  'courses',
  'topics',
  'books',
  'book_chapters',
  'goals',
  'goal_milestones',
  'goal_tasks',
  'calendar_events',
  'study_sessions',
] as const;
type OwnedTable = (typeof OWNED_TABLES)[number];

const clientOpts = { auth: { persistSession: false, autoRefreshToken: false } };

interface TestUser {
  id: string;
  db: SupabaseClient;
}

async function makeUser(admin: SupabaseClient, label: string): Promise<TestUser> {
  const email = `rls-${label}-${randomUUID()}@example.test`;
  const password = `Pw-${randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: `RLS ${label}`, timezone: 'Africa/Cairo' },
  });
  if (error || !data.user) throw error ?? new Error('createUser failed');
  const db = createClient(URL!, ANON!, clientOpts);
  const signIn = await db.auth.signInWithPassword({ email, password });
  if (signIn.error) throw signIn.error;
  return { id: data.user.id, db };
}

async function insert<T = { id: string }>(
  db: SupabaseClient,
  table: string,
  row: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await db.from(table).insert(row).select('*').single();
  if (error) throw new Error(`${table}: ${error.message}`);
  return data as T;
}

describe.skipIf(!enabled)('RLS isolation between users', () => {
  let admin: SupabaseClient;
  let a: TestUser;
  let b: TestUser;
  const ids = {} as Record<OwnedTable, string>;

  beforeAll(async () => {
    admin = createClient(URL!, SERVICE!, clientOpts);
    a = await makeUser(admin, 'a');
    b = await makeUser(admin, 'b');

    // The signup trigger creates the profile and an active routine.
    const routine = await a.db.from('routines').select('id').eq('is_active', true).single();
    if (routine.error) throw routine.error;
    ids.routines = routine.data.id;

    const uid = a.id;
    ids.routine_blocks = (
      await insert(a.db, 'routine_blocks', {
        user_id: uid,
        routine_id: ids.routines,
        title: 'Lecture',
        category: 'class',
        flexibility: 'fixed',
        day_of_week: 1,
        start_time: '10:00',
        end_time: '12:00',
      })
    ).id;
    ids.courses = (await insert(a.db, 'courses', { user_id: uid, name: 'Secret course' })).id;
    ids.topics = (
      await insert(a.db, 'topics', { user_id: uid, course_id: ids.courses, title: 'Secret topic' })
    ).id;
    ids.books = (
      await insert(a.db, 'books', { user_id: uid, title: 'Secret book', total_pages: 100 })
    ).id;
    ids.book_chapters = (
      await insert(a.db, 'book_chapters', { user_id: uid, book_id: ids.books, title: 'Ch 1' })
    ).id;
    ids.goals = (await insert(a.db, 'goals', { user_id: uid, title: 'Secret goal' })).id;
    ids.goal_milestones = (
      await insert(a.db, 'goal_milestones', { user_id: uid, goal_id: ids.goals, title: 'M1' })
    ).id;
    ids.goal_tasks = (
      await insert(a.db, 'goal_tasks', {
        user_id: uid,
        goal_id: ids.goals,
        milestone_id: ids.goal_milestones,
        title: 'T1',
      })
    ).id;
    ids.calendar_events = (
      await insert(a.db, 'calendar_events', {
        user_id: uid,
        title: 'Private appointment',
        event_type: 'personal',
        start_at: '2026-12-07T08:00:00Z',
        end_at: '2026-12-07T09:00:00Z',
      })
    ).id;
    ids.study_sessions = (
      await insert(a.db, 'study_sessions', {
        user_id: uid,
        target_type: 'course_topic',
        course_id: ids.courses,
        topic_id: ids.topics,
        title: 'Study',
        planned_start_at: '2026-12-07T10:00:00Z',
        planned_end_at: '2026-12-07T11:00:00Z',
        planned_minutes: 60,
      })
    ).id;
  });

  afterAll(async () => {
    // Deleting the auth users cascades to every owned row.
    if (a) await admin.auth.admin.deleteUser(a.id);
    if (b) await admin.auth.admin.deleteUser(b.id);
  });

  it('owner can read their own rows', async () => {
    for (const table of OWNED_TABLES) {
      const { data, error } = await a.db.from(table).select('id').eq('id', ids[table]);
      expect(error, table).toBeNull();
      expect(data, table).toHaveLength(1);
    }
  });

  it('another user cannot read any of them, by id or by listing', async () => {
    for (const table of OWNED_TABLES) {
      const byId = await b.db.from(table).select('*').eq('id', ids[table]);
      expect(byId.error, table).toBeNull();
      expect(byId.data, table).toEqual([]);

      const all = await b.db.from(table).select('id, user_id');
      expect(all.error, table).toBeNull();
      expect(
        all.data!.every((r) => r.user_id === b.id),
        `${table} leaked rows`,
      ).toBe(true);
    }
    const profiles = await b.db.from('profiles').select('id');
    expect(profiles.data!.map((p) => p.id)).toEqual([b.id]);
  });

  it('another user cannot update or delete them', async () => {
    const upd = await b.db
      .from('courses')
      .update({ name: 'pwned' })
      .eq('id', ids.courses)
      .select('id');
    expect(upd.data ?? []).toEqual([]);
    const profileUpd = await b.db
      .from('profiles')
      .update({ display_name: 'pwned' })
      .eq('id', a.id)
      .select('id');
    expect(profileUpd.data ?? []).toEqual([]);

    for (const table of OWNED_TABLES) {
      const del = await b.db.from(table).delete().eq('id', ids[table]).select('id');
      expect(del.data ?? [], table).toEqual([]);
    }

    // Still intact for the owner.
    const course = await a.db.from('courses').select('name').eq('id', ids.courses).single();
    expect(course.data?.name).toBe('Secret course');
    const profile = await a.db.from('profiles').select('display_name').eq('id', a.id).single();
    expect(profile.data?.display_name).toBe('RLS a');
    for (const table of OWNED_TABLES) {
      const { data } = await a.db.from(table).select('id').eq('id', ids[table]);
      expect(data, table).toHaveLength(1);
    }
  });

  it('another user cannot write rows owned by someone else', async () => {
    const forged = await b.db
      .from('courses')
      .insert({ user_id: a.id, name: 'Forged' })
      .select('id');
    expect(forged.error).not.toBeNull();

    const moved = await b.db
      .from('courses')
      .update({ user_id: b.id })
      .eq('id', ids.courses)
      .select('id');
    expect(moved.data ?? []).toEqual([]);
  });

  it('another user cannot link their own rows to someone else’s parents', async () => {
    const topic = await b.db
      .from('topics')
      .insert({ user_id: b.id, course_id: ids.courses, title: 'Sneaky' })
      .select('id');
    expect(topic.error).not.toBeNull();

    const chapter = await b.db
      .from('book_chapters')
      .insert({ user_id: b.id, book_id: ids.books, title: 'Sneaky' })
      .select('id');
    expect(chapter.error).not.toBeNull();

    const session = await b.db
      .from('study_sessions')
      .insert({
        user_id: b.id,
        target_type: 'course_topic',
        course_id: ids.courses,
        topic_id: ids.topics,
        title: 'Sneaky',
        planned_start_at: '2026-12-07T10:00:00Z',
        planned_end_at: '2026-12-07T11:00:00Z',
        planned_minutes: 60,
      })
      .select('id');
    expect(session.error).not.toBeNull();

    const task = await b.db
      .from('goal_tasks')
      .insert({ user_id: b.id, goal_id: ids.goals, title: 'Sneaky' })
      .select('id');
    expect(task.error).not.toBeNull();
  });

  it('unauthenticated clients see nothing', async () => {
    const anon = createClient(URL!, ANON!, clientOpts);
    for (const table of ['profiles', ...OWNED_TABLES]) {
      const { data } = await anon.from(table).select('id').limit(1);
      expect(data ?? [], table).toEqual([]);
    }
  });
});
